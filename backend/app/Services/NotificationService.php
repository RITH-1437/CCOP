<?php

namespace App\Services;

use App\Models\Application;
use App\Models\Bookmark;
use App\Models\Notification;
use App\Models\Opportunity;
use App\Models\SavedSearch;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class NotificationService
{
    /**
     * Notify matching users (or all system-enabled users if no specific matches exist) about a newly published opportunity.
     */
    public function notifyNewOpportunity(Opportunity $opportunity): int
    {
        $opportunity->loadMissing(['category', 'organization']);

        $users = User::query()->with('notificationPreference')->get();

        $matchedUsers = $users->filter(
            fn (User $user): bool => $this->userMatchesOpportunity($user, $opportunity)
        );

        // Fall back to all users with system notifications enabled when the opportunity is general or matches no specific interests
        $recipients = $matchedUsers->isNotEmpty()
            ? $matchedUsers
            : $users->filter(fn (User $user): bool => $this->resolvePreferences($user)['system_enabled']);

        $orgName = $opportunity->organization?->name ?? 'CCOP Partner';
        $title = 'New Opportunity: ' . $opportunity->title;
        $message = sprintf(
            '%s posted "%s"%s.',
            $orgName,
            $opportunity->title,
            $opportunity->deadline ? ' (Deadline: ' . $opportunity->deadline->format('Y-m-d') . ')' : ''
        );
        $actionUrl = '/opportunities/' . $opportunity->slug;

        $sentCount = 0;

        foreach ($recipients as $user) {
            if ($this->dispatchToUser($user, $title, $message, 'opportunity', $actionUrl)) {
                $sentCount++;
            }
        }

        return $sentCount;
    }

    /**
     * Notify the owner of a saved search about new matching opportunities.
     *
     * Existing notifications for the same saved search + opportunity act as a safeguard
     * against duplicate alerts if the command is retried before timestamps are updated.
     *
     * @param  Collection<int, Opportunity>  $opportunities
     */
    public function notifySavedSearchMatches(SavedSearch $savedSearch, Collection $opportunities): int
    {
        $savedSearch->loadMissing('user.notificationPreference');
        $opportunities->loadMissing(['category', 'organization']);

        $user = $savedSearch->user;

        if (! $user) {
            return 0;
        }

        $title = sprintf('New match for "%s"', $savedSearch->name);
        $sentCount = 0;

        foreach ($opportunities as $opportunity) {
            $actionUrl = '/opportunities/' . $opportunity->slug;

            $alreadyNotified = Notification::query()
                ->where('user_id', $user->id)
                ->where('type', 'saved_search')
                ->where('title', $title)
                ->where('action_url', $actionUrl)
                ->exists();

            if ($alreadyNotified) {
                continue;
            }

            $orgName = $opportunity->organization?->name ?? 'CCOP Partner';
            $message = sprintf(
                '%s posted "%s"%s. It matches your saved search "%s".',
                $orgName,
                $opportunity->title,
                $opportunity->deadline ? ' (Deadline: ' . $opportunity->deadline->format('Y-m-d') . ')' : '',
                $savedSearch->name
            );

            if ($this->dispatchToUser($user, $title, $message, 'saved_search', $actionUrl)) {
                $sentCount++;
            }
        }

        return $sentCount;
    }

    /**
     * Send deadline reminder notifications for bookmarked or Pending/Reviewed applications within $daysAhead days.
     */
    public function sendDeadlineReminders(int $daysAhead = 3): int
    {
        $today = now()->toDateString();
        $cutoff = now()->addDays(max(0, $daysAhead))->toDateString();

        $upcomingIds = Opportunity::query()
            ->published()
            ->whereNotNull('deadline')
            ->whereDate('deadline', '>=', $today)
            ->whereDate('deadline', '<=', $cutoff)
            ->pluck('id');

        if ($upcomingIds->isEmpty()) {
            return 0;
        }

        $bookmarks = Bookmark::query()
            ->whereIn('opportunity_id', $upcomingIds)
            ->with(['user.notificationPreference', 'opportunity'])
            ->get();

        $applications = Application::query()
            ->whereIn('opportunity_id', $upcomingIds)
            ->whereIn('status', [Application::STATUS_PENDING, Application::STATUS_REVIEWED])
            ->with(['user.notificationPreference', 'opportunity'])
            ->get();

        // Deduplicate per (user_id, opportunity_id) so a user who both bookmarked and applied receives one reminder
        $pairs = [];

        foreach ($bookmarks as $bookmark) {
            if ($bookmark->user && $bookmark->opportunity) {
                $pairs[$bookmark->user_id . ':' . $bookmark->opportunity_id] = [
                    'user' => $bookmark->user,
                    'opportunity' => $bookmark->opportunity,
                ];
            }
        }

        foreach ($applications as $application) {
            if ($application->user && $application->opportunity) {
                $pairs[$application->user_id . ':' . $application->opportunity_id] = [
                    'user' => $application->user,
                    'opportunity' => $application->opportunity,
                ];
            }
        }

        $sentCount = 0;

        foreach ($pairs as $pair) {
            /** @var User $user */
            $user = $pair['user'];
            /** @var Opportunity $opportunity */
            $opportunity = $pair['opportunity'];
            $actionUrl = '/opportunities/' . $opportunity->slug;

            $alreadySentToday = Notification::query()
                ->where('user_id', $user->id)
                ->where('type', 'deadline')
                ->where('action_url', $actionUrl)
                ->whereDate('created_at', $today)
                ->exists();

            if ($alreadySentToday) {
                continue;
            }

            $deadlineDate = $opportunity->deadline?->format('Y-m-d') ?? $today;
            $title = 'Upcoming Deadline: ' . $opportunity->title;
            $message = sprintf(
                'Reminder: "%s" closes on %s. Make sure your application is submitted in time.',
                $opportunity->title,
                $deadlineDate
            );

            if ($this->dispatchToUser($user, $title, $message, 'deadline', $actionUrl)) {
                $sentCount++;
            }
        }

        return $sentCount;
    }

    /**
     * Dispatch a notification across enabled channels according to user preferences.
     */
    protected function dispatchToUser(
        User $user,
        string $title,
        string $message,
        string $type,
        ?string $actionUrl = null
    ): bool {
        $prefs = $this->resolvePreferences($user);
        $dispatched = false;

        if ($prefs['system_enabled']) {
            Notification::create([
                'user_id' => $user->id,
                'title' => $title,
                'message' => $message,
                'type' => $type,
                'action_url' => $actionUrl,
                'is_read' => false,
                'created_at' => now(),
            ]);

            $dispatched = true;
        }

        if ($prefs['email_enabled']) {
            $this->sendEmailStub($user, $title, $message);
            $dispatched = true;
        }

        if ($prefs['telegram_enabled'] && ! empty($prefs['telegram_chat_id'])) {
            $this->sendTelegramNotification((string) $prefs['telegram_chat_id'], $title, $message);
            $dispatched = true;
        }

        return $dispatched;
    }

    /**
     * Determine whether a user's interests match the opportunity's category, title, or description.
     */
    protected function userMatchesOpportunity(User $user, Opportunity $opportunity): bool
    {
        $interests = collect($user->interests ?? [])
            ->filter(fn ($item): bool => is_string($item) && trim($item) !== '')
            ->map(fn (string $item): string => mb_strtolower(trim($item)));

        if ($interests->isEmpty()) {
            return false;
        }

        $categorySlug = mb_strtolower((string) ($opportunity->category?->slug ?? ''));
        $categoryName = mb_strtolower((string) ($opportunity->category?->name ?? ''));
        $title = mb_strtolower((string) $opportunity->title);
        $description = mb_strtolower((string) ($opportunity->description ?? ''));

        foreach ($interests as $interest) {
            if ($categorySlug !== '' && $categorySlug === $interest) {
                return true;
            }

            if ($categoryName !== '' && str_contains($categoryName, $interest)) {
                return true;
            }

            if (str_contains($title, $interest) || ($description !== '' && str_contains($description, $interest))) {
                return true;
            }
        }

        return false;
    }

    /**
     * Resolve effective notification preferences with defaults when no record exists yet.
     *
     * @return array{system_enabled: bool, email_enabled: bool, telegram_enabled: bool, telegram_chat_id: ?string}
     */
    protected function resolvePreferences(User $user): array
    {
        $pref = $user->notificationPreference;

        return [
            'system_enabled' => $pref ? (bool) $pref->system_enabled : true,
            'email_enabled' => $pref ? (bool) $pref->email_enabled : true,
            'telegram_enabled' => $pref ? (bool) $pref->telegram_enabled : false,
            'telegram_chat_id' => $pref?->telegram_chat_id,
        ];
    }

    /**
     * Send or log email notification.
     */
    protected function sendEmailStub(User $user, string $title, string $message): void
    {
        try {
            Mail::raw($message, function ($mail) use ($user, $title): void {
                $mail->to($user->email, $user->full_name)
                    ->subject($title);
            });
        } catch (\Throwable $e) {
            Log::warning('CCOP email notification fallback log', [
                'user_id' => $user->id,
                'email' => $user->email,
                'title' => $title,
                'error' => $e->getMessage(),
            ]);
        }
    }

    /**
     * Send Telegram notification via Bot API when token is configured, otherwise log a stub entry.
     */
    protected function sendTelegramNotification(string $chatId, string $title, string $message): void
    {
        $botToken = config('services.telegram.bot_token');

        if (empty($botToken)) {
            Log::info('CCOP Telegram notification stub (no bot token configured)', [
                'chat_id' => $chatId,
                'title' => $title,
                'message' => $message,
            ]);

            return;
        }

        try {
            Http::timeout(10)->post("https://api.telegram.org/bot{$botToken}/sendMessage", [
                'chat_id' => $chatId,
                'text' => "{$title}\n\n{$message}",
            ]);
        } catch (\Throwable $e) {
            Log::warning('CCOP Telegram notification failed', [
                'chat_id' => $chatId,
                'title' => $title,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
