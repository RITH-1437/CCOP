<?php

namespace App\Console\Commands;

use App\Models\Opportunity;
use App\Models\SavedSearch;
use App\Services\NotificationService;
use App\Services\OpportunityFilterService;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;

class SendSavedSearchAlertsCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'ccop:send-saved-search-alerts';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Notify users about newly published opportunities that match their saved searches';

    /**
     * Execute the console command.
     */
    public function handle(
        NotificationService $notificationService,
        OpportunityFilterService $filterService
    ): int {
        $runAt = now();
        $sent = 0;
        $processed = 0;

        SavedSearch::query()
            ->where('notifications_enabled', true)
            ->with(['user.notificationPreference'])
            ->chunkById(100, function ($savedSearches) use ($notificationService, $filterService, $runAt, &$sent, &$processed): void {
                foreach ($savedSearches as $savedSearch) {
                    $processed++;

                    $query = Opportunity::query()
                        ->published()
                        ->with(['category', 'organization']);

                    // On the first run, only consider opportunities created after the search was saved.
                    $since = $savedSearch->last_notified_at ?? $savedSearch->created_at;

                    if ($since !== null) {
                        $query->where(function (Builder $subQuery) use ($since): void {
                            $subQuery->where('created_at', '>=', $since)
                                ->orWhere('updated_at', '>=', $since);
                        });
                    }

                    $filterService->apply($query, $this->normalizeFilters((array) ($savedSearch->filters ?? [])));

                    $opportunities = $query->get();

                    if ($opportunities->isNotEmpty()) {
                        $sent += $notificationService->notifySavedSearchMatches($savedSearch, $opportunities);
                    }

                    // Capture the run start time so opportunities created while this command runs are
                    // picked up next time instead of being skipped.
                    $savedSearch->forceFill(['last_notified_at' => $runAt])->save();
                }
            });

        $this->info("Sent {$sent} saved search alert notification(s) across {$processed} saved search(es).");

        return self::SUCCESS;
    }

    /**
     * Convert persisted UI filter keys into the keys accepted by OpportunityFilterService.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function normalizeFilters(array $filters): array
    {
        if (empty($filters['category']) && ! empty($filters['category_id'])) {
            $filters['category'] = $filters['category_id'];
        }

        if (! array_key_exists('featured', $filters) && array_key_exists('is_featured', $filters)) {
            $filters['featured'] = $filters['is_featured'];
        }

        if (! empty($filters['deadline_window'])) {
            if ($filters['deadline_window'] === 'open') {
                $filters['open_only'] = true;
            } elseif (is_numeric($filters['deadline_window'])) {
                $filters['deadline_within'] = (int) $filters['deadline_window'];
            }
        }

        return array_intersect_key($filters, array_flip([
            'q',
            'category',
            'organization_id',
            'location',
            'deadline_within',
            'open_only',
            'featured',
            'sort',
        ]));
    }
}
