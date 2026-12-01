<?php

namespace Database\Factories;

use App\Models\Organization;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Organization>
 */
class OrganizationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->company(),
            'logo' => null,
            'website' => fake()->url(),
            'description' => fake()->paragraph(),
            'location' => fake()->randomElement([
                'Phnom Penh, Cambodia',
                'Siem Reap, Cambodia',
                'Battambang, Cambodia',
                'Remote',
            ]),
        ];
    }
}
