<?php

namespace Database\Factories;

use App\Models\SavedSearch;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SavedSearch>
 */
class SavedSearchFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => fake()->unique()->words(3, true),
            'filters' => [],
            'notifications_enabled' => true,
            'last_notified_at' => null,
        ];
    }

    /**
     * Indicate that alerts are disabled for the saved search.
     */
    public function alertsDisabled(): static
    {
        return $this->state(fn (array $attributes): array => [
            'notifications_enabled' => false,
        ]);
    }
}
