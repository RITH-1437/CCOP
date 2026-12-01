<?php

namespace App\Services;

use App\Models\Opportunity;
use App\Models\User;
use Illuminate\Support\Collection;

class RecommendationService
{
    /**
     * Recommend up to $limit published open opportunities tailored to a user.
     *
     * @return Collection<int, Opportunity>
     */
    public function forUser(User $user, int $limit = 6): Collection
    {
        $appliedIds = $user->applications()
            ->pluck('opportunity_id')
            ->all();

        $bookmarkedOpportunities = $user->bookmarkedOpportunities()
            ->select('opportunities.id', 'opportunities.category_id', 'opportunities.location')
            ->get();

        $bookmarkedIds = $bookmarkedOpportunities->pluck('id')->all();

        $appliedOpportunities = empty($appliedIds)
            ? collect()
            : Opportunity::query()
                ->whereIn('id', $appliedIds)
                ->select('id', 'category_id', 'location')
                ->get();

        $historyOpportunities = $bookmarkedOpportunities->concat($appliedOpportunities);

        $preferredCategoryIds = $historyOpportunities
            ->pluck('category_id')
            ->filter()
            ->unique()
            ->values()
            ->all();

        $preferredLocations = $historyOpportunities
            ->pluck('location')
            ->filter()
            ->map(fn (string $loc): string => mb_strtolower(trim($loc)))
            ->unique()
            ->values()
            ->all();

        $interests = collect($user->interests ?? [])
            ->filter(fn ($item): bool => is_string($item) && trim($item) !== '')
            ->map(fn (string $item): string => mb_strtolower(trim($item)))
            ->unique()
            ->values()
            ->all();

        $candidates = Opportunity::query()
            ->active()
            ->when(! empty($appliedIds), fn ($q) => $q->whereNotIn('id', $appliedIds))
            ->with(['category', 'organization'])
            ->withCount(['bookmarks', 'applications'])
            ->get();

        $today = now()->startOfDay();

        return $candidates
            ->map(function (Opportunity $opportunity) use (
                $interests,
                $preferredCategoryIds,
                $preferredLocations,
                $bookmarkedIds,
                $today
            ): array {
                $score = 0;

                $categorySlug = mb_strtolower((string) ($opportunity->category?->slug ?? ''));
                $categoryName = mb_strtolower((string) ($opportunity->category?->name ?? ''));
                $title = mb_strtolower((string) $opportunity->title);
                $description = mb_strtolower((string) ($opportunity->description ?? ''));
                $location = mb_strtolower(trim((string) ($opportunity->location ?? '')));

                // (a) User interests matching category slug, title, or description
                foreach ($interests as $interest) {
                    if ($categorySlug !== '' && $categorySlug === $interest) {
                        $score += 5;
                    } elseif ($categoryName !== '' && str_contains($categoryName, $interest)) {
                        $score += 4;
                    }

                    if (str_contains($title, $interest)) {
                        $score += 3;
                    }

                    if ($description !== '' && str_contains($description, $interest)) {
                        $score += 2;
                    }
                }

                // (b) Categories and locations from bookmarked/applied history
                if (in_array($opportunity->category_id, $preferredCategoryIds, true)) {
                    $score += 4;
                }

                if ($location !== '' && in_array($location, $preferredLocations, true)) {
                    $score += 3;
                }

                // (c) Prioritize featured and upcoming deadlines
                if ($opportunity->is_featured) {
                    $score += 2;
                }

                if ($opportunity->deadline !== null) {
                    $daysUntil = (int) $today->diffInDays($opportunity->deadline->copy()->startOfDay(), false);

                    if ($daysUntil >= 0 && $daysUntil <= 14) {
                        $score += 2;
                    } elseif ($daysUntil > 14 && $daysUntil <= 30) {
                        $score += 1;
                    }
                }

                // Attach precomputed attribute so OpportunityResource avoids N+1 bookmark queries
                $opportunity->setAttribute('is_bookmarked', in_array($opportunity->id, $bookmarkedIds, true));

                return [
                    'opportunity' => $opportunity,
                    'score' => $score,
                    'featured' => $opportunity->is_featured ? 1 : 0,
                    'deadline_ts' => $opportunity->deadline?->timestamp ?? PHP_INT_MAX,
                    'published_ts' => $opportunity->published_at?->timestamp ?? $opportunity->created_at?->timestamp ?? 0,
                ];
            })
            ->sort(function (array $a, array $b): int {
                if ($a['score'] !== $b['score']) {
                    return $b['score'] <=> $a['score'];
                }

                if ($a['featured'] !== $b['featured']) {
                    return $b['featured'] <=> $a['featured'];
                }

                if ($a['deadline_ts'] !== $b['deadline_ts']) {
                    return $a['deadline_ts'] <=> $b['deadline_ts'];
                }

                return $b['published_ts'] <=> $a['published_ts'];
            })
            ->take($limit)
            ->pluck('opportunity')
            ->values();
    }
}
