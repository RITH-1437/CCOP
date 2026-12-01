<?php

namespace Database\Factories;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'role_id' => fn (): int => Role::firstOrCreate(
                ['name' => Role::USER],
                ['description' => 'Regular user role with limited access to the system.']
            )->id,
            'full_name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'phone' => '+855' . fake()->numerify('########'),
            'profile_photo' => null,
            'resume' => '',
            'bio' => fake()->paragraph(),
            'interests' => fake()->randomElements(
                ['internships', 'scholarships', 'jobs', 'fellowships', 'training-programs', 'workshops'],
                fake()->numberBetween(1, 3)
            ),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes): array => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the user should be assigned the Admin role.
     */
    public function admin(): static
    {
        return $this->state(fn (array $attributes): array => [
            'role_id' => Role::firstOrCreate(
                ['name' => Role::ADMIN],
                ['description' => 'Administrator role with full access to the system.']
            )->id,
        ]);
    }
}
