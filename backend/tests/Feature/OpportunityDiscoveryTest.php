<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Bookmark;
use App\Models\Category;
use App\Models\Opportunity;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OpportunityDiscoveryTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_opportunities_endpoint_returns_only_published_opportunities(): void
    {
        $published = Opportunity::factory()->create([
            'status' => Opportunity::STATUS_PUBLISHED,
            'title' => 'Published Software Internship',
        ]);
        Opportunity::factory()->create([
            'status' => Opportunity::STATUS_DRAFT,
            'title' => 'Hidden Draft Opportunity',
        ]);
        Opportunity::factory()->create([
            'status' => Opportunity::STATUS_ARCHIVED,
            'title' => 'Hidden Archived Opportunity',
        ]);

        $response = $this->getJson('/api/v1/opportunities');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $published->id)
            ->assertJsonPath('data.0.title', 'Published Software Internship')
            ->assertJsonPath('meta.total', 1);
    }

    public function test_opportunities_can_be_filtered_by_query_category_location_deadline_open_and_featured(): void
    {
        $scholarshipCat = Category::factory()->create(['name' => 'Scholarships', 'slug' => 'scholarships']);
        $internshipCat = Category::factory()->create(['name' => 'Internships', 'slug' => 'internships']);

        $orgA = Organization::factory()->create(['name' => 'Cambodia Tech Foundation']);
        $orgB = Organization::factory()->create(['name' => 'Mekong Institute']);

        $match = Opportunity::factory()->create([
            'category_id' => $scholarshipCat->id,
            'organization_id' => $orgA->id,
            'title' => 'STEM Excellence Award',
            'description' => 'Full tuition support for Cambodian students.',
            'location' => 'Phnom Penh',
            'deadline' => now()->addDays(5)->toDateString(),
            'is_featured' => true,
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        $farDeadline = Opportunity::factory()->create([
            'category_id' => $internshipCat->id,
            'organization_id' => $orgB->id,
            'title' => 'Junior Backend Intern',
            'description' => 'Work on Laravel APIs.',
            'location' => 'Siem Reap',
            'deadline' => now()->addDays(30)->toDateString(),
            'is_featured' => false,
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        $expired = Opportunity::factory()->create([
            'category_id' => $internshipCat->id,
            'organization_id' => $orgB->id,
            'title' => 'Expired Fellowship',
            'location' => 'Remote',
            'deadline' => now()->subDays(3)->toDateString(),
            'is_featured' => false,
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        $noDeadline = Opportunity::factory()->create([
            'category_id' => $internshipCat->id,
            'organization_id' => $orgB->id,
            'title' => 'Rolling Open Volunteer',
            'location' => 'Phnom Penh',
            'deadline' => null,
            'is_featured' => false,
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        // Search by q (title and org name)
        $this->getJson('/api/v1/opportunities?q=STEM')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $match->id);

        $this->getJson('/api/v1/opportunities?q=Cambodia+Tech')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $match->id);

        // Filter by category slug and id
        $this->getJson('/api/v1/opportunities?category=scholarships')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $match->id);

        $this->getJson('/api/v1/opportunities?category=' . $scholarshipCat->id)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $match->id);

        // Filter by location
        $this->getJson('/api/v1/opportunities?location=siem+reap')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $farDeadline->id);

        // Filter by deadline_within (excludes expired, null deadline, and > 7 days)
        $this->getJson('/api/v1/opportunities?deadline_within=7')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $match->id);

        // Filter by open_only (excludes expired, includes null deadline and future deadlines)
        $openResponse = $this->getJson('/api/v1/opportunities?open_only=true')
            ->assertOk()
            ->assertJsonCount(3, 'data');

        $openIds = collect($openResponse->json('data'))->pluck('id')->all();
        $this->assertNotContains($expired->id, $openIds);
        $this->assertContains($noDeadline->id, $openIds);

        // Filter by featured
        $this->getJson('/api/v1/opportunities?featured=true')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $match->id);
    }

    public function test_opportunities_can_be_sorted_by_latest_deadline_and_popular(): void
    {
        $user1 = User::factory()->create();
        $user2 = User::factory()->create();

        $olderMostPopular = Opportunity::factory()->create([
            'title' => 'Popular Opportunity',
            'published_at' => now()->subDays(10),
            'deadline' => now()->addDays(20)->toDateString(),
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        $soonestDeadline = Opportunity::factory()->create([
            'title' => 'Soonest Deadline Opportunity',
            'published_at' => now()->subDays(5),
            'deadline' => now()->addDays(2)->toDateString(),
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        $newestNoDeadline = Opportunity::factory()->create([
            'title' => 'Newest No Deadline',
            'published_at' => now()->subHour(),
            'deadline' => null,
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);

        Bookmark::create(['user_id' => $user1->id, 'opportunity_id' => $olderMostPopular->id, 'created_at' => now()]);
        Bookmark::create(['user_id' => $user2->id, 'opportunity_id' => $olderMostPopular->id, 'created_at' => now()]);
        Application::create([
            'user_id' => $user1->id,
            'opportunity_id' => $olderMostPopular->id,
            'status' => Application::STATUS_PENDING,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        // sort=latest
        $latestIds = collect($this->getJson('/api/v1/opportunities?sort=latest')->json('data'))->pluck('id')->all();
        $this->assertSame([$newestNoDeadline->id, $soonestDeadline->id, $olderMostPopular->id], $latestIds);

        // sort=deadline (soonest first, nulls last)
        $deadlineIds = collect($this->getJson('/api/v1/opportunities?sort=deadline')->json('data'))->pluck('id')->all();
        $this->assertSame([$soonestDeadline->id, $olderMostPopular->id, $newestNoDeadline->id], $deadlineIds);

        // sort=popular (highest bookmarks + applications first)
        $popularIds = collect($this->getJson('/api/v1/opportunities?sort=popular')->json('data'))->pluck('id')->all();
        $this->assertSame($olderMostPopular->id, $popularIds[0]);
    }

    public function test_show_opportunity_enforces_visibility_for_guest_user_and_admin(): void
    {
        $published = Opportunity::factory()->create([
            'slug' => 'published-grant',
            'status' => Opportunity::STATUS_PUBLISHED,
        ]);
        $draft = Opportunity::factory()->draft()->create([
            'slug' => 'secret-draft-grant',
        ]);

        $user = User::factory()->create();
        $admin = User::factory()->admin()->create();

        // Guest
        $this->getJson("/api/v1/opportunities/{$published->slug}")
            ->assertOk()
            ->assertJsonPath('data.slug', 'published-grant');

        $this->getJson("/api/v1/opportunities/{$draft->slug}")->assertNotFound();

        // Regular User
        Sanctum::actingAs($user);
        $this->getJson("/api/v1/opportunities/{$published->slug}")->assertOk();
        $this->getJson("/api/v1/opportunities/{$draft->slug}")->assertNotFound();

        // Admin
        Sanctum::actingAs($admin);
        $this->getJson("/api/v1/opportunities/{$draft->slug}")
            ->assertOk()
            ->assertJsonPath('data.slug', 'secret-draft-grant')
            ->assertJsonPath('data.status', Opportunity::STATUS_DRAFT);
    }

    public function test_categories_organizations_and_stats_endpoints_return_accurate_counts(): void
    {
        $catA = Category::factory()->create(['name' => 'Alpha Category', 'slug' => 'alpha']);
        $catB = Category::factory()->create(['name' => 'Beta Category', 'slug' => 'beta']);

        $orgA = Organization::factory()->create(['name' => 'Alpha Org', 'location' => 'Phnom Penh']);
        $orgB = Organization::factory()->create(['name' => 'Zeta Org', 'location' => 'Battambang']);

        Opportunity::factory()->create([
            'category_id' => $catA->id,
            'organization_id' => $orgA->id,
            'status' => Opportunity::STATUS_PUBLISHED,
            'is_featured' => true,
            'deadline' => now()->addDays(10)->toDateString(),
        ]);
        Opportunity::factory()->create([
            'category_id' => $catA->id,
            'organization_id' => $orgA->id,
            'status' => Opportunity::STATUS_PUBLISHED,
            'is_featured' => false,
            'deadline' => now()->subDays(2)->toDateString(), // published but expired
        ]);
        Opportunity::factory()->draft()->create([
            'category_id' => $catB->id,
            'organization_id' => $orgB->id,
        ]);

        $catResponse = $this->getJson('/api/v1/categories')->assertOk();
        $catResponse->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Alpha Category')
            ->assertJsonPath('data.0.opportunities_count', 2)
            ->assertJsonPath('data.1.name', 'Beta Category')
            ->assertJsonPath('data.1.opportunities_count', 0);

        $orgResponse = $this->getJson('/api/v1/organizations')->assertOk();
        $orgResponse->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Alpha Org')
            ->assertJsonPath('data.0.opportunities_count', 2)
            ->assertJsonPath('data.1.opportunities_count', 0);

        $this->getJson('/api/v1/organizations?q=Battambang')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Zeta Org');

        $this->getJson('/api/v1/opportunities/stats')
            ->assertOk()
            ->assertJsonPath('data.total_opportunities', 2)
            ->assertJsonPath('data.open_opportunities', 1)
            ->assertJsonPath('data.featured_opportunities', 1)
            ->assertJsonPath('data.total_organizations', 2)
            ->assertJsonPath('data.total_categories', 2);
    }

    public function test_recommendations_personalize_by_interests_and_bookmarks_and_exclude_applied(): void
    {
        $this->getJson('/api/v1/recommendations')->assertUnauthorized();

        $scholarships = Category::factory()->create(['name' => 'Scholarships', 'slug' => 'scholarships']);
        $internships = Category::factory()->create(['name' => 'Internships', 'slug' => 'internships']);
        $workshops = Category::factory()->create(['name' => 'Workshops', 'slug' => 'workshops']);

        $user = User::factory()->create([
            'interests' => ['scholarships', 'ai'],
        ]);

        $bookmarkedIntern = Opportunity::factory()->create([
            'category_id' => $internships->id,
            'location' => 'Phnom Penh',
            'title' => 'Data Entry Intern',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(40)->toDateString(),
        ]);
        Bookmark::create([
            'user_id' => $user->id,
            'opportunity_id' => $bookmarkedIntern->id,
            'created_at' => now(),
        ]);

        $alreadyApplied = Opportunity::factory()->create([
            'category_id' => $scholarships->id,
            'title' => 'AI Scholarship Already Applied',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->addDays(10)->toDateString(),
        ]);
        Application::create([
            'user_id' => $user->id,
            'opportunity_id' => $alreadyApplied->id,
            'status' => Application::STATUS_PENDING,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        $topMatch = Opportunity::factory()->create([
            'category_id' => $scholarships->id,
            'location' => 'Phnom Penh',
            'title' => 'AI Research Scholarship',
            'description' => 'Full AI scholarship in Phnom Penh.',
            'status' => Opportunity::STATUS_PUBLISHED,
            'is_featured' => true,
            'deadline' => now()->addDays(5)->toDateString(),
        ]);

        $unrelated = Opportunity::factory()->create([
            'category_id' => $workshops->id,
            'location' => 'Kampot',
            'title' => 'Pottery Basics',
            'description' => 'Traditional crafts.',
            'status' => Opportunity::STATUS_PUBLISHED,
            'is_featured' => false,
            'deadline' => now()->addDays(60)->toDateString(),
        ]);

        // Draft and expired should never be recommended
        Opportunity::factory()->draft()->create(['category_id' => $scholarships->id, 'title' => 'AI Draft']);
        Opportunity::factory()->create([
            'category_id' => $scholarships->id,
            'title' => 'Expired AI Scholarship',
            'status' => Opportunity::STATUS_PUBLISHED,
            'deadline' => now()->subDay()->toDateString(),
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/recommendations?limit=6')->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();

        $this->assertNotContains($alreadyApplied->id, $ids);
        $this->assertSame($topMatch->id, $ids[0]);
        $this->assertContains($unrelated->id, $ids);
        $this->assertGreaterThan(
            array_search($topMatch->id, $ids, true),
            array_search($unrelated->id, $ids, true)
        );
    }
}
