<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Bookmark;
use App\Models\Notification;
use App\Models\NotificationPreference;
use App\Models\Opportunity;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BookmarkApplicationNotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_toggle_list_and_delete_bookmarks(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $opp1 = Opportunity::factory()->create();
        $opp2 = Opportunity::factory()->create();

        Bookmark::create([
            'user_id' => $otherUser->id,
            'opportunity_id' => $opp2->id,
            'created_at' => now(),
        ]);

        Sanctum::actingAs($user);

        // Toggle ON
        $this->postJson('/api/v1/bookmarks/toggle', ['opportunity_id' => $opp1->id])
            ->assertCreated()
            ->assertJsonPath('bookmarked', true)
            ->assertJsonPath('data.opportunity_id', $opp1->id);

        $this->assertDatabaseHas('bookmarks', [
            'user_id' => $user->id,
            'opportunity_id' => $opp1->id,
        ]);

        // List only authenticated user's bookmarks
        $this->getJson('/api/v1/bookmarks')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.opportunity_id', $opp1->id);

        // Toggle OFF
        $this->postJson('/api/v1/bookmarks/toggle', ['opportunity_id' => $opp1->id])
            ->assertOk()
            ->assertJsonPath('bookmarked', false);

        $this->assertDatabaseMissing('bookmarks', [
            'user_id' => $user->id,
            'opportunity_id' => $opp1->id,
        ]);

        // Toggle ON again and delete by opportunity id
        $this->postJson('/api/v1/bookmarks/toggle', ['opportunity_id' => $opp1->id])->assertCreated();

        $this->deleteJson("/api/v1/bookmarks/{$opp1->id}")
            ->assertOk()
            ->assertJsonPath('message', 'Bookmark removed.');

        // Deleting non-existent or another user's bookmark returns 404
        $this->deleteJson("/api/v1/bookmarks/{$opp2->id}")->assertNotFound();

        // Validation failure
        $this->postJson('/api/v1/bookmarks/toggle', ['opportunity_id' => 999999])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['opportunity_id']);
    }

    public function test_application_lifecycle_duplicate_prevention_and_authorization_policies(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $admin = User::factory()->admin()->create();

        $published = Opportunity::factory()->create(['status' => Opportunity::STATUS_PUBLISHED]);
        $draft = Opportunity::factory()->draft()->create();

        Sanctum::actingAs($owner);

        // Cannot apply to Draft opportunity
        $this->postJson('/api/v1/applications', [
            'opportunity_id' => $draft->id,
        ])->assertUnprocessable();

        // Store application (201)
        $storeResponse = $this->postJson('/api/v1/applications', [
            'opportunity_id' => $published->id,
            'notes' => 'Initial cover note.',
        ]);

        $storeResponse->assertCreated()
            ->assertJsonPath('data.status', Application::STATUS_PENDING)
            ->assertJsonPath('data.notes', 'Initial cover note.');

        $applicationId = $storeResponse->json('data.id');

        // Duplicate prevention (409)
        $this->postJson('/api/v1/applications', [
            'opportunity_id' => $published->id,
        ])->assertStatus(409);

        // List with optional status filter
        $this->getJson('/api/v1/applications?status=Pending')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        // Additional applications are paginated instead of returned in one flat list
        foreach (Opportunity::factory()->count(2)->create([
            'status' => Opportunity::STATUS_PUBLISHED,
        ]) as $extraOpportunity) {
            Application::create([
                'user_id' => $owner->id,
                'opportunity_id' => $extraOpportunity->id,
                'status' => Application::STATUS_PENDING,
                'applied_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $this->getJson('/api/v1/applications?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.total', 3);

        // Owner can update their personal application tracker status and notes
        $this->putJson("/api/v1/applications/{$applicationId}", [
            'status' => Application::STATUS_REVIEWED,
            'notes' => 'Submitted portfolio link.',
        ])->assertOk()
            ->assertJsonPath('data.status', Application::STATUS_REVIEWED)
            ->assertJsonPath('data.notes', 'Submitted portfolio link.');

        // Cross-user policy check (403 on update and delete)
        Sanctum::actingAs($otherUser);
        $this->putJson("/api/v1/applications/{$applicationId}", [
            'notes' => 'Tampering attempt',
        ])->assertForbidden();
        $this->deleteJson("/api/v1/applications/{$applicationId}")->assertForbidden();

        // Admin can also inspect/update if authorized by policy
        Sanctum::actingAs($admin);
        $this->patchJson("/api/v1/applications/{$applicationId}", [
            'status' => Application::STATUS_ACCEPTED,
        ])->assertOk()
            ->assertJsonPath('data.status', Application::STATUS_ACCEPTED);

        // Owner transitions Accepted -> Withdrawn and updates notes, then deletes
        Sanctum::actingAs($owner);
        $this->putJson("/api/v1/applications/{$applicationId}", [
            'status' => Application::STATUS_WITHDRAWN,
            'notes' => 'Accepted another offer.',
        ])->assertOk()
            ->assertJsonPath('data.status', Application::STATUS_WITHDRAWN)
            ->assertJsonPath('data.notes', 'Accepted another offer.');

        $this->deleteJson("/api/v1/applications/{$applicationId}")
            ->assertOk()
            ->assertJsonPath('message', 'Application deleted successfully.');

        $this->assertDatabaseMissing('applications', ['id' => $applicationId]);
    }

    public function test_notifications_list_mark_read_mark_all_read_and_policy_checks(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $n1 = Notification::create([
            'user_id' => $user->id,
            'title' => 'First Alert',
            'message' => 'Body 1',
            'type' => 'opportunity',
            'is_read' => false,
            'created_at' => now()->subMinutes(5),
        ]);
        $n2 = Notification::create([
            'user_id' => $user->id,
            'title' => 'Second Alert',
            'message' => 'Body 2',
            'type' => 'deadline',
            'is_read' => false,
            'created_at' => now(),
        ]);
        $otherNotification = Notification::create([
            'user_id' => $otherUser->id,
            'title' => 'Other User Alert',
            'message' => 'Private',
            'type' => 'system',
            'is_read' => false,
            'created_at' => now(),
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.unread_count', 2);

        $this->getJson('/api/v1/notifications?per_page=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.unread_count', 2);

        // Cross-user policy check
        $this->patchJson("/api/v1/notifications/{$otherNotification->id}/read")
            ->assertForbidden();

        // Mark single notification read
        $this->patchJson("/api/v1/notifications/{$n1->id}/read")
            ->assertOk()
            ->assertJsonPath('data.is_read', true);

        $this->getJson('/api/v1/notifications?unread_only=true')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $n2->id)
            ->assertJsonPath('meta.unread_count', 1);

        // Mark all read (does not touch otherUser's unread notification)
        $this->postJson('/api/v1/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('updated_count', 1);

        $this->assertTrue($n2->fresh()->is_read);
        $this->assertFalse($otherNotification->fresh()->is_read);
    }

    public function test_notification_preferences_can_be_retrieved_and_updated(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        // Creates default preferences on first GET
        $this->getJson('/api/v1/notifications/preferences')
            ->assertOk()
            ->assertJsonPath('data.email_enabled', true)
            ->assertJsonPath('data.system_enabled', true)
            ->assertJsonPath('data.telegram_enabled', false)
            ->assertJsonPath('data.telegram_chat_id', null);

        $this->putJson('/api/v1/notifications/preferences', [
            'email_enabled' => false,
            'system_enabled' => true,
            'telegram_enabled' => true,
            'telegram_chat_id' => '987654321',
        ])->assertOk()
            ->assertJsonPath('data.email_enabled', false)
            ->assertJsonPath('data.system_enabled', true)
            ->assertJsonPath('data.telegram_enabled', true)
            ->assertJsonPath('data.telegram_chat_id', '987654321');

        $this->assertDatabaseHas('notification_preferences', [
            'user_id' => $user->id,
            'email_enabled' => false,
            'system_enabled' => true,
            'telegram_enabled' => true,
            'telegram_chat_id' => '987654321',
        ]);
    }

    public function test_send_deadline_alerts_command_notifies_upcoming_items_and_avoids_same_day_duplicates(): void
    {
        Mail::fake();
        Http::fake();

        $bookmarker = User::factory()->create();
        $applicantPending = User::factory()->create();
        $applicantAccepted = User::factory()->create();

        NotificationPreference::create([
            'user_id' => $bookmarker->id,
            'email_enabled' => true,
            'system_enabled' => true,
            'telegram_enabled' => false,
        ]);
        NotificationPreference::create([
            'user_id' => $applicantPending->id,
            'email_enabled' => true,
            'system_enabled' => true,
            'telegram_enabled' => false,
        ]);
        NotificationPreference::create([
            'user_id' => $applicantAccepted->id,
            'email_enabled' => true,
            'system_enabled' => true,
            'telegram_enabled' => false,
        ]);

        $closingSoon = Opportunity::factory()->create([
            'title' => 'Closing Soon Fellowship',
            'slug' => 'closing-soon-fellowship',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(2)->toDateString(),
        ]);

        $farFuture = Opportunity::factory()->create([
            'title' => 'Far Future Fellowship',
            'slug' => 'far-future-fellowship',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(20)->toDateString(),
        ]);

        // Bookmarker both bookmarked AND applied Pending -> should receive only 1 deduplicated reminder
        Bookmark::create([
            'user_id' => $bookmarker->id,
            'opportunity_id' => $closingSoon->id,
            'created_at' => now(),
        ]);
        Application::create([
            'user_id' => $bookmarker->id,
            'opportunity_id' => $closingSoon->id,
            'status' => Application::STATUS_PENDING,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        // Far future bookmark should NOT trigger with --days=3
        Bookmark::create([
            'user_id' => $bookmarker->id,
            'opportunity_id' => $farFuture->id,
            'created_at' => now(),
        ]);

        // Pending applicant should receive 1 reminder
        Application::create([
            'user_id' => $applicantPending->id,
            'opportunity_id' => $closingSoon->id,
            'status' => Application::STATUS_PENDING,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        // Accepted applicant should NOT receive a deadline reminder
        Application::create([
            'user_id' => $applicantAccepted->id,
            'opportunity_id' => $closingSoon->id,
            'status' => Application::STATUS_ACCEPTED,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        $this->artisan('ccop:send-deadline-alerts', ['--days' => 3])
            ->expectsOutputToContain('Sent 2 deadline reminder notification(s).')
            ->assertExitCode(0);

        $this->assertSame(1, Notification::where('user_id', $bookmarker->id)->where('type', 'deadline')->count());
        $this->assertSame(1, Notification::where('user_id', $applicantPending->id)->where('type', 'deadline')->count());
        $this->assertSame(0, Notification::where('user_id', $applicantAccepted->id)->count());

        // Second run on same day must send 0 duplicates
        $this->artisan('ccop:send-deadline-alerts', ['--days' => 3])
            ->expectsOutputToContain('Sent 0 deadline reminder notification(s).')
            ->assertExitCode(0);

        $this->assertDatabaseCount('notifications', 2);
    }
}
