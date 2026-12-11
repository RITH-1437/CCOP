<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Notification;
use App\Models\NotificationPreference;
use App\Models\Opportunity;
use App\Models\Organization;
use App\Models\SavedSearch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SavedSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_create_list_update_and_delete_saved_searches(): void
    {
        $user = User::factory()->create();
        $otherSearch = SavedSearch::factory()->create();

        Sanctum::actingAs($user);

        $storeResponse = $this->postJson('/api/v1/saved-searches', [
            'name' => 'Remote Laravel internships',
            'filters' => [
                'q' => 'Laravel',
                'category' => 'internships',
                'organization_id' => 42,
                'location' => 'Phnom Penh',
                'deadline_window' => '30',
                'sort' => 'deadline',
            ],
            'notifications_enabled' => true,
        ]);

        $storeResponse->assertCreated()
            ->assertJsonPath('data.name', 'Remote Laravel internships')
            ->assertJsonPath('data.filters.q', 'Laravel')
            ->assertJsonPath('data.filters.deadline_window', '30')
            ->assertJsonPath('data.notifications_enabled', true);

        $savedSearchId = $storeResponse->json('data.id');

        $this->assertDatabaseHas('saved_searches', [
            'id' => $savedSearchId,
            'user_id' => $user->id,
            'name' => 'Remote Laravel internships',
            'notifications_enabled' => true,
        ]);

        // The list is scoped to the authenticated user.
        $this->getJson('/api/v1/saved-searches')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $savedSearchId);

        // PUT and PATCH both update the saved search.
        $this->putJson("/api/v1/saved-searches/{$savedSearchId}", [
            'name' => 'Updated search',
            'filters' => ['q' => 'Data', 'open_only' => true],
            'notifications_enabled' => false,
        ])->assertOk()
            ->assertJsonPath('data.name', 'Updated search')
            ->assertJsonPath('data.filters.q', 'Data')
            ->assertJsonPath('data.filters.open_only', true)
            ->assertJsonPath('data.notifications_enabled', false);

        $this->patchJson("/api/v1/saved-searches/{$savedSearchId}", [
            'name' => 'Patched search',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Patched search');

        // Explicit notification toggle.
        $this->patchJson("/api/v1/saved-searches/{$savedSearchId}/notifications", [
            'notifications_enabled' => true,
        ])->assertOk()
            ->assertJsonPath('data.notifications_enabled', true);

        // Omitting the value flips the current state.
        $this->patchJson("/api/v1/saved-searches/{$savedSearchId}/notifications")
            ->assertOk()
            ->assertJsonPath('data.notifications_enabled', false);

        $this->deleteJson("/api/v1/saved-searches/{$savedSearchId}")
            ->assertOk()
            ->assertJsonPath('message', 'Saved search deleted successfully.');

        $this->assertDatabaseMissing('saved_searches', ['id' => $savedSearchId]);
        $this->assertDatabaseHas('saved_searches', ['id' => $otherSearch->id]);
    }

    public function test_saved_search_validation_and_authentication_are_enforced(): void
    {
        $this->getJson('/api/v1/saved-searches')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/saved-searches', [
            'name' => str_repeat('a', 101),
            'filters' => ['sort' => 'bogus'],
            'notifications_enabled' => 'yes please',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'filters.sort', 'notifications_enabled']);
    }

    public function test_saved_search_ownership_is_enforced_for_updates_deletes_and_notification_toggles(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $savedSearch = SavedSearch::factory()->for($owner)->create();

        Sanctum::actingAs($intruder);

        $this->getJson('/api/v1/saved-searches')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->putJson("/api/v1/saved-searches/{$savedSearch->id}", [
            'name' => 'Tampered name',
        ])->assertForbidden();

        $this->patchJson("/api/v1/saved-searches/{$savedSearch->id}", [
            'notifications_enabled' => false,
        ])->assertForbidden();

        $this->patchJson("/api/v1/saved-searches/{$savedSearch->id}/notifications", [
            'notifications_enabled' => false,
        ])->assertForbidden();

        $this->deleteJson("/api/v1/saved-searches/{$savedSearch->id}")->assertForbidden();

        $savedSearch->refresh();
        $this->assertSame($owner->id, $savedSearch->user_id);
        $this->assertTrue($savedSearch->notifications_enabled);
    }

    public function test_saved_search_alert_command_notifies_matching_new_opportunities_and_avoids_duplicates(): void
    {
        Mail::fake();

        $user = User::factory()->create();

        NotificationPreference::create([
            'user_id' => $user->id,
            'email_enabled' => true,
            'system_enabled' => true,
            'telegram_enabled' => false,
        ]);

        $internships = Category::factory()->create(['name' => 'Internships', 'slug' => 'internships']);
        $scholarships = Category::factory()->create(['name' => 'Scholarships', 'slug' => 'scholarships']);
        $organization = Organization::factory()->create(['name' => 'Mekong Tech']);

        $savedSearch = SavedSearch::factory()->for($user)->create([
            'name' => 'Laravel internships',
            'filters' => [
                'q' => 'Laravel',
                'category' => 'internships',
                'deadline_window' => '30',
            ],
            'notifications_enabled' => true,
            'last_notified_at' => now()->subHour(),
        ]);

        // Disabled search with identical filters must not notify.
        SavedSearch::factory()->for($user)->alertsDisabled()->create([
            'name' => 'Disabled Laravel search',
            'filters' => $savedSearch->filters,
            'last_notified_at' => now()->subHour(),
        ]);

        $matching = Opportunity::factory()->create([
            'category_id' => $internships->id,
            'organization_id' => $organization->id,
            'title' => 'Laravel Developer Internship',
            'slug' => 'laravel-developer-internship',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(10)->toDateString(),
        ]);

        // Wrong category, draft status, and old records should not match.
        Opportunity::factory()->create([
            'category_id' => $scholarships->id,
            'title' => 'Laravel Scholarship',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(10)->toDateString(),
        ]);

        Opportunity::factory()->draft()->create([
            'category_id' => $internships->id,
            'title' => 'Laravel Internship Draft',
            'deadline' => now()->addDays(10)->toDateString(),
        ]);

        $oldMatching = Opportunity::factory()->create([
            'category_id' => $internships->id,
            'title' => 'Old Laravel Internship',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(10)->toDateString(),
        ]);
        $oldMatching->timestamps = false;
        $oldMatching->forceFill([
            'created_at' => now()->subHours(2),
            'updated_at' => now()->subHours(2),
        ])->save();

        $this->artisan('ccop:send-saved-search-alerts')
            ->expectsOutputToContain('Sent 1 saved search alert notification(s)')
            ->assertExitCode(0);

        $this->assertDatabaseCount('notifications', 1);

        $notification = Notification::query()->firstOrFail();
        $this->assertSame($user->id, $notification->user_id);
        $this->assertSame('saved_search', $notification->type);
        $this->assertSame('/opportunities/laravel-developer-internship', $notification->action_url);
        $this->assertStringContainsString('Laravel Developer Internship', $notification->message);
        $this->assertStringContainsString('Laravel internships', $notification->message);
        $this->assertNotNull($savedSearch->fresh()->last_notified_at);

        // Repeated runs do not resend the same alert.
        $this->artisan('ccop:send-saved-search-alerts')
            ->expectsOutputToContain('Sent 0 saved search alert notification(s)')
            ->assertExitCode(0);

        $this->assertDatabaseCount('notifications', 1);

        // Even if the timestamp is rewound, the existing notification safeguard prevents duplicates.
        $savedSearch->forceFill(['last_notified_at' => now()->subHour()])->save();

        $this->artisan('ccop:send-saved-search-alerts')
            ->expectsOutputToContain('Sent 0 saved search alert notification(s)')
            ->assertExitCode(0);

        $this->assertDatabaseCount('notifications', 1);

        // A genuinely new matching opportunity is picked up on the next run.
        $this->travel(10)->minutes();

        Opportunity::factory()->create([
            'category_id' => $internships->id,
            'title' => 'Senior Laravel Engineer',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(12)->toDateString(),
        ]);

        $this->artisan('ccop:send-saved-search-alerts')
            ->expectsOutputToContain('Sent 1 saved search alert notification(s)')
            ->assertExitCode(0);

        $this->assertDatabaseCount('notifications', 2);
        $this->assertSame(2, Notification::where('user_id', $user->id)->where('type', 'saved_search')->count());
    }
}
