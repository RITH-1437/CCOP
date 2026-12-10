<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Bookmark;
use App\Models\Category;
use App\Models\Notification;
use App\Models\NotificationPreference;
use App\Models\Opportunity;
use App\Models\OpportunitySource;
use App\Models\Organization;
use App\Models\Role;
use App\Models\User;
use App\Services\OpportunityCollectorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use InvalidArgumentException;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminAndCollectorTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_endpoints_enforce_rbac_for_guests_users_and_admins(): void
    {
        $user = User::factory()->create();
        $admin = User::factory()->admin()->create();
        $category = Category::factory()->create();
        $organization = Organization::factory()->create();
        $source = OpportunitySource::factory()->create([
            'default_category_id' => $category->id,
            'default_organization_id' => $organization->id,
        ]);

        // Unauthenticated -> 401
        $this->getJson('/api/v1/admin/analytics')->assertUnauthorized();
        $this->getJson('/api/v1/admin/opportunities')->assertUnauthorized();
        $this->postJson('/api/v1/admin/sources/sync')->assertUnauthorized();

        // Regular User -> 403 across all admin endpoints
        Sanctum::actingAs($user);
        $this->getJson('/api/v1/admin/analytics')->assertForbidden();
        $this->getJson('/api/v1/admin/opportunities')->assertForbidden();
        $this->postJson('/api/v1/admin/opportunities', [])->assertForbidden();
        $this->postJson('/api/v1/admin/categories', ['name' => 'Blocked'])->assertForbidden();
        $this->postJson('/api/v1/admin/organizations', ['name' => 'Blocked'])->assertForbidden();
        $this->getJson('/api/v1/admin/users')->assertForbidden();
        $this->patchJson("/api/v1/admin/users/{$user->id}/role", ['role' => Role::ADMIN])->assertForbidden();
        $this->getJson('/api/v1/admin/sources')->assertForbidden();
        $this->postJson("/api/v1/admin/sources/{$source->id}/sync")->assertForbidden();
        $this->postJson('/api/v1/admin/sources/sync')->assertForbidden();

        // Admin -> 200
        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/admin/analytics')->assertOk();
        $this->getJson('/api/v1/admin/opportunities')->assertOk();
        $this->getJson('/api/v1/admin/users')->assertOk();
        $this->getJson('/api/v1/admin/sources')->assertOk();
    }

    public function test_admin_analytics_returns_expected_structure_and_kpi_counts(): void
    {
        $admin = User::factory()->admin()->create();
        $user = User::factory()->create();

        $cat = Category::factory()->create();
        $org = Organization::factory()->create();

        $published = Opportunity::factory()->create([
            'category_id' => $cat->id,
            'organization_id' => $org->id,
            'created_by' => $admin->id,
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(10)->toDateString(),
        ]);
        Opportunity::factory()->draft()->create([
            'category_id' => $cat->id,
            'organization_id' => $org->id,
            'created_by' => $admin->id,
        ]);
        Opportunity::factory()->create([
            'category_id' => $cat->id,
            'organization_id' => $org->id,
            'created_by' => $admin->id,
            'status' => Opportunity::STATUS_ARCHIVED,
        ]);

        Bookmark::create([
            'user_id' => $user->id,
            'opportunity_id' => $published->id,
            'created_at' => now(),
        ]);
        Application::create([
            'user_id' => $user->id,
            'opportunity_id' => $published->id,
            'status' => Application::STATUS_PENDING,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        OpportunitySource::factory()->create([
            'default_category_id' => $cat->id,
            'default_organization_id' => $org->id,
            'is_active' => true,
        ]);
        OpportunitySource::factory()->create([
            'default_category_id' => $cat->id,
            'default_organization_id' => $org->id,
            'is_active' => false,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/v1/admin/analytics');

        $response->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'kpis' => [
                        'total_opportunities',
                        'published_opportunities',
                        'draft_opportunities',
                        'archived_opportunities',
                        'total_users',
                        'total_organizations',
                        'total_categories',
                        'total_applications',
                        'total_bookmarks',
                        'active_sources',
                    ],
                    'by_category',
                    'by_status',
                    'applications_by_status',
                    'top_organizations',
                    'upcoming_deadlines',
                    'recent_activity',
                ],
            ])
            ->assertJsonPath('data.kpis.total_opportunities', 3)
            ->assertJsonPath('data.kpis.published_opportunities', 1)
            ->assertJsonPath('data.kpis.draft_opportunities', 1)
            ->assertJsonPath('data.kpis.archived_opportunities', 1)
            ->assertJsonPath('data.kpis.total_users', 2)
            ->assertJsonPath('data.kpis.total_organizations', 1)
            ->assertJsonPath('data.kpis.total_categories', 1)
            ->assertJsonPath('data.kpis.total_applications', 1)
            ->assertJsonPath('data.kpis.total_bookmarks', 1)
            ->assertJsonPath('data.kpis.active_sources', 1)
            ->assertJsonPath('data.applications_by_status.Pending', 1);
    }

    public function test_admin_can_export_analytics_as_csv(): void
    {
        $admin = User::factory()->admin()->create();
        Opportunity::factory()->create([
            'created_by' => $admin->id,
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->get('/api/v1/admin/analytics/export');

        $response->assertOk();
        $response->assertHeader('content-type', 'text/csv; charset=UTF-8');

        $csv = $response->streamedContent();
        $this->assertStringContainsString('Section,Key,Value', $csv);
        $this->assertStringContainsString('KPI,total_opportunities,1', $csv);
        $this->assertStringContainsString('"Opportunities by status",Published,1', $csv);
    }

    public function test_admin_opportunity_crud_and_notifications_on_publish(): void
    {
        Mail::fake();

        $admin = User::factory()->admin()->create();
        $matchingUser = User::factory()->create([
            'interests' => ['scholarships'],
        ]);
        $nonMatchingUser = User::factory()->create([
            'interests' => ['workshops'],
        ]);

        NotificationPreference::create([
            'user_id' => $matchingUser->id,
            'email_enabled' => true,
            'system_enabled' => true,
            'telegram_enabled' => false,
        ]);
        NotificationPreference::create([
            'user_id' => $nonMatchingUser->id,
            'email_enabled' => true,
            'system_enabled' => true,
            'telegram_enabled' => false,
        ]);

        $category = Category::factory()->create(['name' => 'Scholarships', 'slug' => 'scholarships']);
        $organization = Organization::factory()->create();

        Sanctum::actingAs($admin);

        // Creating Published opportunity directly triggers matching user notifications
        $createPublished = $this->postJson('/api/v1/admin/opportunities', [
            'category_id' => $category->id,
            'organization_id' => $organization->id,
            'title' => 'ASEAN Merit Scholarship',
            'description' => 'Full tuition coverage.',
            'location' => 'Phnom Penh',
            'deadline' => now()->addDays(20)->toDateString(),
            'status' => Opportunity::STATUS_PUBLISHED,
            'is_featured' => true,
        ]);

        $createPublished->assertCreated()
            ->assertJsonPath('data.status', Opportunity::STATUS_PUBLISHED)
            ->assertJsonPath('data.slug', 'asean-merit-scholarship');

        $this->assertSame(1, Notification::where('user_id', $matchingUser->id)->where('type', 'opportunity')->count());
        $this->assertSame(0, Notification::where('user_id', $nonMatchingUser->id)->count());

        // Creating Draft does NOT trigger notifications
        $createDraft = $this->postJson('/api/v1/admin/opportunities', [
            'category_id' => $category->id,
            'organization_id' => $organization->id,
            'title' => 'Draft Scholarship',
            'status' => Opportunity::STATUS_DRAFT,
        ]);
        $createDraft->assertCreated()
            ->assertJsonPath('data.status', Opportunity::STATUS_DRAFT);

        $draftId = $createDraft->json('data.id');
        $this->assertSame(1, Notification::where('user_id', $matchingUser->id)->count());

        // Transitioning Draft -> Published via status endpoint triggers notifications
        $this->patchJson("/api/v1/admin/opportunities/{$draftId}/status", [
            'status' => Opportunity::STATUS_PUBLISHED,
        ])->assertOk()
            ->assertJsonPath('data.status', Opportunity::STATUS_PUBLISHED);

        $this->assertSame(2, Notification::where('user_id', $matchingUser->id)->count());

        // Update opportunity details
        $this->putJson("/api/v1/admin/opportunities/{$draftId}", [
            'title' => 'Updated Scholarship Title',
            'location' => 'Siem Reap',
        ])->assertOk()
            ->assertJsonPath('data.title', 'Updated Scholarship Title')
            ->assertJsonPath('data.location', 'Siem Reap');

        // Delete opportunity
        $this->deleteJson("/api/v1/admin/opportunities/{$draftId}")
            ->assertOk();

        $this->assertDatabaseMissing('opportunities', ['id' => $draftId]);
    }

    public function test_admin_categories_organizations_and_users_management(): void
    {
        $admin = User::factory()->admin()->create();
        $regularUser = User::factory()->create(['full_name' => 'Dara Meas']);
        $adminRole = Role::where('name', Role::ADMIN)->firstOrFail();

        Sanctum::actingAs($admin);

        // Category CRUD + delete guard
        $catRes = $this->postJson('/api/v1/admin/categories', [
            'name' => 'Research Grants',
            'description' => 'Academic funding.',
        ])->assertCreated()
            ->assertJsonPath('data.slug', 'research-grants');

        $categoryId = $catRes->json('data.id');

        $this->putJson("/api/v1/admin/categories/{$categoryId}", [
            'name' => 'Research & Innovation Grants',
            'slug' => '',
        ])->assertOk()
            ->assertJsonPath('data.slug', 'research-innovation-grants');

        // Organization CRUD + delete guard
        $orgRes = $this->postJson('/api/v1/admin/organizations', [
            'name' => 'Cambodia Digital Lab',
            'website' => 'https://example.org',
            'location' => 'Phnom Penh',
        ])->assertCreated();

        $organizationId = $orgRes->json('data.id');

        $this->putJson("/api/v1/admin/organizations/{$organizationId}", [
            'location' => 'Remote',
        ])->assertOk()
            ->assertJsonPath('data.location', 'Remote');

        // Attach an opportunity -> deleting category or org must fail with 422
        $opportunity = Opportunity::factory()->create([
            'category_id' => $categoryId,
            'organization_id' => $organizationId,
        ]);

        $this->deleteJson("/api/v1/admin/categories/{$categoryId}")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Cannot delete category because opportunities are assigned to it.');

        $this->deleteJson("/api/v1/admin/organizations/{$organizationId}")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Cannot delete organization because opportunities are assigned to it.');

        // Delete opportunity, then category and organization succeed
        $opportunity->delete();
        $this->deleteJson("/api/v1/admin/categories/{$categoryId}")->assertOk();
        $this->deleteJson("/api/v1/admin/organizations/{$organizationId}")->assertOk();

        // Admin Users listing & role update
        $this->getJson('/api/v1/admin/users?q=Dara&role=User')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $regularUser->id);

        // Cannot modify own role
        $this->patchJson("/api/v1/admin/users/{$admin->id}/role", [
            'role' => Role::USER,
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'You cannot modify your own role.');

        // Promote regular user to Admin
        $this->patchJson("/api/v1/admin/users/{$regularUser->id}/role", [
            'role_id' => $adminRole->id,
        ])->assertOk()
            ->assertJsonPath('data.role.name', Role::ADMIN)
            ->assertJsonPath('data.is_admin', true);
    }

    public function test_collector_service_and_sync_endpoint_import_json_and_rss_and_deduplicate(): void
    {
        Mail::fake();

        $admin = User::factory()->admin()->create();
        $category = Category::factory()->create();
        $organization = Organization::factory()->create(['location' => 'Phnom Penh']);

        Sanctum::actingAs($admin);

        $jsonFeedUrl = 'https://feeds.ccop-test.invalid/opportunities.json';
        $rssFeedUrl = 'https://feeds.ccop-test.invalid/opportunities.rss';

        $jsonSourceRes = $this->postJson('/api/v1/admin/sources', [
            'name' => 'JSON Partner Feed',
            'url' => $jsonFeedUrl,
            'source_type' => 'json',
            'default_category_id' => $category->id,
            'default_organization_id' => $organization->id,
            'is_active' => true,
        ])->assertCreated();

        $jsonSourceId = $jsonSourceRes->json('data.id');

        $rssSource = OpportunitySource::create([
            'name' => 'RSS Partner Feed',
            'url' => $rssFeedUrl,
            'source_type' => 'rss',
            'default_category_id' => $category->id,
            'default_organization_id' => $organization->id,
            'is_active' => true,
        ]);

        $rssXml = <<<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>RSS Feed</title>
    <item>
      <title>RSS Youth Leadership Fellowship</title>
      <description>Regional leadership program.</description>
      <link>https://feeds.ccop-test.invalid/items/rss-1</link>
      <location>Siem Reap</location>
      <deadline>2027-05-15</deadline>
    </item>
  </channel>
</rss>
XML;

        Http::fake([
            $jsonFeedUrl => Http::response([
                'items' => [
                    [
                        'title' => 'Cloud Engineering Internship',
                        'description' => 'Hands-on cloud training.',
                        'url' => 'https://feeds.ccop-test.invalid/items/cloud-intern',
                        'deadline' => '2027-04-30',
                        'status' => Opportunity::STATUS_PUBLISHED,
                    ],
                    [
                        'title' => '', // invalid empty title should be skipped
                        'description' => 'Should be skipped',
                    ],
                ],
            ], 200),
            $rssFeedUrl => Http::response($rssXml, 200, ['Content-Type' => 'application/rss+xml']),
        ]);

        // Sync all active sources via API
        $syncResponse = $this->postJson('/api/v1/admin/sources/sync');

        $syncResponse->assertOk()
            ->assertJsonPath('imported', 2)
            ->assertJsonPath('skipped', 1)
            ->assertJsonPath('errors', []);

        $this->assertDatabaseHas('opportunities', [
            'title' => 'Cloud Engineering Internship',
            'source_url' => 'https://feeds.ccop-test.invalid/items/cloud-intern',
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);
        $this->assertDatabaseHas('opportunities', [
            'title' => 'RSS Youth Leadership Fellowship',
            'source_url' => 'https://feeds.ccop-test.invalid/items/rss-1',
            'location' => 'Siem Reap',
        ]);
        $this->assertDatabaseHas('opportunity_sources', [
            'id' => $jsonSourceId,
            'last_status' => 'success',
            'last_imported_count' => 1,
        ]);

        // A collected published opportunity notifies users just like an admin-published one.
        $this->assertSame(
            1,
            Notification::where('user_id', $admin->id)->where('type', 'opportunity')->count()
        );

        // Re-syncing single source deduplicates existing items
        $resyncResponse = $this->postJson("/api/v1/admin/sources/{$rssSource->id}/sync");
        $resyncResponse->assertOk()
            ->assertJsonPath('imported', 0)
            ->assertJsonPath('skipped', 1)
            ->assertJsonPath('errors', []);
    }

    public function test_collector_blocks_ssrf_urls_and_never_sends_requests(): void
    {
        Http::fake();

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        /** @var OpportunityCollectorService $collector */
        $collector = app(OpportunityCollectorService::class);

        $unsafeUrls = [
            'http://127.0.0.1/feed.json',
            'http://169.254.169.254/latest',
            'http://localhost/feed.json',
            'http://10.0.0.15/feed.json',
            'http://[::1]/feed.json',
            'http://metadata.internal/feed.json',
            'ftp://example.com/feed.json',
        ];

        foreach ($unsafeUrls as $unsafeUrl) {
            $threw = false;
            try {
                $collector->assertSafeExternalUrl($unsafeUrl);
            } catch (InvalidArgumentException) {
                $threw = true;
            }
            $this->assertTrue($threw, "Expected SSRF guard to reject {$unsafeUrl}");
        }

        $loopbackSource = OpportunitySource::factory()->create([
            'name' => 'Loopback SSRF Feed',
            'url' => 'http://127.0.0.1/feed.json',
            'source_type' => 'json',
            'is_active' => true,
        ]);

        $metadataSource = OpportunitySource::factory()->create([
            'name' => 'Metadata SSRF Feed',
            'url' => 'http://169.254.169.254/latest',
            'source_type' => 'json',
            'is_active' => true,
        ]);

        $loopbackSync = $this->postJson("/api/v1/admin/sources/{$loopbackSource->id}/sync");
        $loopbackSync->assertOk()
            ->assertJsonPath('imported', 0);
        $this->assertNotEmpty($loopbackSync->json('errors'));
        $this->assertSame('failed', $loopbackSource->fresh()->last_status);

        $metadataSync = $this->postJson("/api/v1/admin/sources/{$metadataSource->id}/sync");
        $metadataSync->assertOk()
            ->assertJsonPath('imported', 0);
        $this->assertNotEmpty($metadataSync->json('errors'));
        $this->assertSame('failed', $metadataSource->fresh()->last_status);

        Http::assertNothingSent();
    }

    public function test_collect_opportunities_artisan_command_exits_zero_and_imports_items(): void
    {
        User::factory()->admin()->create();

        $feedUrl = 'https://feeds.ccop-test.invalid/cli-feed.json';
        $source = OpportunitySource::factory()->create([
            'name' => 'CLI JSON Feed',
            'url' => $feedUrl,
            'source_type' => 'json',
            'is_active' => true,
        ]);

        Http::fake([
            $feedUrl => Http::response([
                [
                    'title' => 'CLI Collected Scholarship',
                    'description' => 'Imported via artisan command.',
                    'source_url' => 'https://feeds.ccop-test.invalid/cli/1',
                    'status' => Opportunity::STATUS_PUBLISHED,
                ],
            ], 200),
        ]);

        $this->artisan('ccop:collect-opportunities', ['--source' => $source->id])
            ->expectsOutputToContain('Imported: 1, Skipped: 0')
            ->assertExitCode(0);

        $this->assertDatabaseHas('opportunities', [
            'title' => 'CLI Collected Scholarship',
            'source_url' => 'https://feeds.ccop-test.invalid/cli/1',
        ]);
    }
}
