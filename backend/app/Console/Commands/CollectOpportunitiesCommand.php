<?php

namespace App\Console\Commands;

use App\Services\OpportunityCollectorService;
use Illuminate\Console\Command;

class CollectOpportunitiesCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'ccop:collect-opportunities {--source= : Optional OpportunitySource ID to synchronize}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Fetch and import opportunities from configured external sources';

    /**
     * Execute the console command.
     */
    public function handle(OpportunityCollectorService $collectorService): int
    {
        $sourceOption = $this->option('source');
        $sourceId = $sourceOption !== null && $sourceOption !== '' ? (int) $sourceOption : null;

        $result = $collectorService->syncAll($sourceId);

        $this->info("Imported: {$result['imported']}, Skipped: {$result['skipped']}");

        foreach ($result['errors'] as $error) {
            $this->error($error);
        }

        return empty($result['errors']) ? self::SUCCESS : self::FAILURE;
    }
}
