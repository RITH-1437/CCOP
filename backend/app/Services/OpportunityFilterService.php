<?php

namespace App\Services;

use App\Models\Opportunity;
use Illuminate\Database\Eloquent\Builder;

class OpportunityFilterService
{
    /**
     * Apply search, filtering, and sorting criteria to an Opportunity query.
     *
     * @param  Builder<Opportunity>  $query
     * @param  array<string, mixed>  $filters
     * @return Builder<Opportunity>
     */
    public function apply(Builder $query, array $filters, bool $isAdmin = false): Builder
    {
        if (! empty($filters['q'])) {
            $term = '%' . $this->escapeLike(mb_strtolower(trim((string) $filters['q']))) . '%';

            $query->where(function (Builder $sub) use ($term): void {
                $sub->whereRaw('LOWER(title) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(COALESCE(description, \'\')) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(COALESCE(location, \'\')) LIKE ?', [$term])
                    ->orWhereHas('organization', fn (Builder $org) => $org->whereRaw('LOWER(name) LIKE ?', [$term]))
                    ->orWhereHas('category', fn (Builder $cat) => $cat->whereRaw('LOWER(name) LIKE ?', [$term]));
            });
        }

        if (! empty($filters['category'])) {
            $category = trim((string) $filters['category']);

            if (ctype_digit($category)) {
                $query->where('category_id', (int) $category);
            } else {
                $query->whereHas('category', fn (Builder $cat) => $cat->where('slug', $category));
            }
        }

        if (! empty($filters['organization_id']) && is_numeric($filters['organization_id'])) {
            $query->where('organization_id', (int) $filters['organization_id']);
        }

        if (! empty($filters['location'])) {
            $location = '%' . $this->escapeLike(mb_strtolower(trim((string) $filters['location']))) . '%';
            $query->whereRaw('LOWER(COALESCE(location, \'\')) LIKE ?', [$location]);
        }

        if (isset($filters['deadline_within']) && $filters['deadline_within'] !== '' && is_numeric($filters['deadline_within'])) {
            $days = max(0, (int) $filters['deadline_within']);
            $today = now()->startOfDay();

            $query->whereNotNull('deadline')
                ->whereDate('deadline', '>=', $today->toDateString())
                ->whereDate('deadline', '<=', $today->copy()->addDays($days)->toDateString());
        }

        if (array_key_exists('open_only', $filters) && $filters['open_only'] !== null && $filters['open_only'] !== '') {
            $openOnly = filter_var($filters['open_only'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

            if ($openOnly === true) {
                $query->where(function (Builder $sub): void {
                    $sub->whereNull('deadline')
                        ->orWhereDate('deadline', '>=', now()->toDateString());
                });
            }
        }

        if (array_key_exists('featured', $filters) && $filters['featured'] !== null && $filters['featured'] !== '') {
            $featured = filter_var($filters['featured'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

            if ($featured !== null) {
                $query->where('is_featured', $featured);
            }
        }

        if ($isAdmin && ! empty($filters['status']) && in_array($filters['status'], Opportunity::STATUSES, true)) {
            $query->where('status', $filters['status']);
        }

        $sort = $filters['sort'] ?? 'latest';

        return match ($sort) {
            'deadline' => $query
                ->orderByRaw('CASE WHEN deadline IS NULL THEN 1 ELSE 0 END ASC')
                ->orderBy('deadline', 'asc')
                ->orderByDesc('id'),
            'popular' => $query
                ->orderByRaw('((SELECT COUNT(*) FROM bookmarks WHERE bookmarks.opportunity_id = opportunities.id) + (SELECT COUNT(*) FROM applications WHERE applications.opportunity_id = opportunities.id)) DESC')
                ->orderByDesc('published_at')
                ->orderByDesc('id'),
            default => $query
                ->orderByRaw('COALESCE(published_at, created_at) DESC')
                ->orderByDesc('id'),
        };
    }

    /**
     * Escape LIKE wildcard characters in user search input.
     */
    private function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $value);
    }
}
