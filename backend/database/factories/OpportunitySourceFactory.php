<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\OpportunitySource;
use App\Models\Organization;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OpportunitySource>
 */
class OpportunitySourceFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->company() . ' Opportunities Feed',
            'url' => fake()->unique()->url(),
            'source_type' => fake()->randomElement(['json', 'rss']),
            'default_category_id' => Category::factory(),
            'default_organization_id' => Organization::factory(),
            'is_active' => true,
            'last_synced_at' => null,
            'last_status' => null,
            'last_imported_count' => 0,
            'last_error' => null,
        ];
    }
}
