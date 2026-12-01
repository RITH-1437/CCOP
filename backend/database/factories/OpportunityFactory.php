<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\Opportunity;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Opportunity>
 */
class OpportunityFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $title = rtrim(fake()->unique()->sentence(5), '.');

        return [
            'category_id' => Category::factory(),
            'organization_id' => Organization::factory(),
            'created_by' => User::factory(),
            'title' => $title,
            'slug' => Str::slug($title) . '-' . fake()->unique()->numberBetween(1000, 9999),
            'description' => fake()->paragraphs(3, true),
            'requirements' => fake()->paragraphs(2, true),
            'benefits' => fake()->paragraph(),
            'location' => fake()->randomElement([
                'Phnom Penh',
                'Siem Reap',
                'Battambang',
                'Remote',
            ]),
            'deadline' => now()->addDays(fake()->numberBetween(14, 90))->toDateString(),
            'source_url' => fake()->url(),
            'published_at' => now(),
            'status' => Opportunity::STATUS_PUBLISHED,
            'is_featured' => false,
        ];
    }

    /**
     * Indicate that the opportunity is a draft.
     */
    public function draft(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => Opportunity::STATUS_DRAFT,
            'published_at' => null,
        ]);
    }

    /**
     * Indicate that the opportunity is featured.
     */
    public function featured(): static
    {
        return $this->state(fn (array $attributes): array => [
            'is_featured' => true,
        ]);
    }
}
