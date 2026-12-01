<?php

namespace App\Console\Commands;

use App\Services\NotificationService;
use Illuminate\Console\Command;

class SendDeadlineAlertsCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'ccop:send-deadline-alerts {--days=3 : Number of days ahead to check for closing deadlines}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Send deadline reminder notifications for bookmarked and active applications';

    /**
     * Execute the console command.
     */
    public function handle(NotificationService $notificationService): int
    {
        $days = max(0, (int) $this->option('days'));
        $sent = $notificationService->sendDeadlineReminders($days);

        $this->info("Sent {$sent} deadline reminder notification(s).");

        return self::SUCCESS;
    }
}
