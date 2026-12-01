<?php

namespace App\Services;

use App\Models\Application;
use App\Models\Bookmark;
use App\Models\Category;
use App\Models\Opportunity;
use App\Models\OpportunitySource;
use App\Models\Organization;
use App\Models\User;

class AnalyticsService
{
    /**
     * Build the admin analytics dashboard summary payload.
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $statusCounts = Opportunity::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $applicationStatusCounts = Application::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $byStatus = [];
        foreach (Opportunity::STATUSES as $status) {
            $byStatus[$status] = (int) ($statusCounts[$status] ?? 0);
        }

        $applicationsByStatus = [];
        foreach (Application::STATUSES as $status) {
            $applicationsByStatus[$status] = (int) ($applicationStatusCounts[$status] ?? 0);
        }

        $byCategory = Category::query()
            ->withCount('opportunities')
            ->orderByDesc('opportunities_count')
            ->get()
            ->map(fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'opportunities_count' => (int) $category->opportunities_count,
            ])
            ->values()
            ->all();

        $topOrganizations = Organization::query()
            ->withCount('opportunities')
            ->orderByDesc('opportunities_count')
            ->limit(5)
            ->get()
            ->map(fn (Organization $org): array => [
                'id' => $org->id,
                'name' => $org->name,
                'location' => $org->location,
                'opportunities_count' => (int) $org->opportunities_count,
            ])
            ->values()
            ->all();

        $upcomingDeadlines = Opportunity::query()
            ->active()
            ->whereNotNull('deadline')
            ->with(['category:id,name', 'organization:id,name'])
            ->orderBy('deadline', 'asc')
            ->limit(8)
            ->get()
            ->map(fn (Opportunity $opp): array => [
                'id' => $opp->id,
                'title' => $opp->title,
                'slug' => $opp->slug,
                'deadline' => $opp->deadline?->format('Y-m-d'),
                'category' => $opp->category?->name,
                'organization' => $opp->organization?->name,
            ])
            ->values()
            ->all();

        $recentApplications = Application::query()
            ->with(['user:id,full_name', 'opportunity:id,title,slug'])
            ->latest('applied_at')
            ->limit(5)
            ->get()
            ->map(fn (Application $app): array => [
                'type' => 'application',
                'title' => ($app->user?->full_name ?? 'User') . ' applied to ' . ($app->opportunity?->title ?? 'Opportunity'),
                'status' => $app->status,
                'timestamp' => $app->applied_at?->toISOString(),
            ]);

        $recentOpportunities = Opportunity::query()
            ->with('organization:id,name')
            ->latest('created_at')
            ->limit(5)
            ->get()
            ->map(fn (Opportunity $opp): array => [
                'type' => 'opportunity',
                'title' => 'Opportunity "' . $opp->title . '" (' . ($opp->organization?->name ?? 'Partner') . ')',
                'status' => $opp->status,
                'timestamp' => $opp->created_at?->toISOString(),
            ]);

        $recentActivity = $recentApplications
            ->concat($recentOpportunities)
            ->sortByDesc('timestamp')
            ->take(10)
            ->values()
            ->all();

        return [
            'kpis' => [
                'total_opportunities' => array_sum($byStatus),
                'published_opportunities' => $byStatus[Opportunity::STATUS_PUBLISHED],
                'draft_opportunities' => $byStatus[Opportunity::STATUS_DRAFT],
                'archived_opportunities' => $byStatus[Opportunity::STATUS_ARCHIVED],
                'total_users' => User::query()->count(),
                'total_organizations' => Organization::query()->count(),
                'total_categories' => Category::query()->count(),
                'total_applications' => Application::query()->count(),
                'total_bookmarks' => Bookmark::query()->count(),
                'active_sources' => OpportunitySource::query()->where('is_active', true)->count(),
            ],
            'by_category' => $byCategory,
            'by_status' => $byStatus,
            'applications_by_status' => $applicationsByStatus,
            'top_organizations' => $topOrganizations,
            'upcoming_deadlines' => $upcomingDeadlines,
            'recent_activity' => $recentActivity,
        ];
    }
}
