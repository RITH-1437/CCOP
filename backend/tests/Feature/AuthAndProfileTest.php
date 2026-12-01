<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Bookmark;
use App\Models\Notification;
use App\Models\NotificationPreference;
use App\Models\Opportunity;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthAndProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_with_user_role_and_default_notification_preferences(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'full_name' => 'Sophea Chan',
            'email' => 'sophea@example.com',
            'password' => 'SecretPass123!',
            'password_confirmation' => 'SecretPass123!',
            'phone' => '+85512345678',
            'interests' => ['scholarships', 'internships'],
        ]);

        $response->assertCreated()
            ->assertJsonStructure([
                'message',
                'token',
                'token_type',
                'user' => [
                    'id',
                    'role_id',
                    'role' => ['id', 'name'],
                    'full_name',
                    'email',
                    'phone',
                    'interests',
                    'is_admin',
                ],
            ])
            ->assertJsonPath('token_type', 'Bearer')
            ->assertJsonPath('user.email', 'sophea@example.com')
            ->assertJsonPath('user.role.name', Role::USER)
            ->assertJsonPath('user.is_admin', false)
            ->assertJsonPath('user.interests', ['scholarships', 'internships']);

        $user = User::query()->where('email', 'sophea@example.com')->firstOrFail();

        $this->assertSame(Role::USER, $user->role->name);
        $this->assertDatabaseHas('notification_preferences', [
            'user_id' => $user->id,
            'email_enabled' => true,
            'system_enabled' => true,
            'telegram_enabled' => false,
        ]);
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_register_validates_required_and_unique_fields(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $response = $this->postJson('/api/v1/auth/register', [
            'full_name' => '',
            'email' => 'taken@example.com',
            'password' => 'short',
            'password_confirmation' => 'mismatch',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['full_name', 'email', 'password']);
    }

    public function test_user_can_login_and_invalid_credentials_are_rejected(): void
    {
        $user = User::factory()->create([
            'email' => 'dara@example.com',
            'password' => Hash::make('CorrectPass123!'),
        ]);

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'dara@example.com',
            'password' => 'CorrectPass123!',
        ]);

        $loginResponse->assertOk()
            ->assertJsonStructure(['message', 'user', 'token', 'token_type'])
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('token_type', 'Bearer');

        $wrongPassword = $this->postJson('/api/v1/auth/login', [
            'email' => 'dara@example.com',
            'password' => 'WrongPassword!',
        ]);
        $wrongPassword->assertUnauthorized()
            ->assertJsonPath('message', 'Invalid email or password.');

        $unknownEmail = $this->postJson('/api/v1/auth/login', [
            'email' => 'nobody@example.com',
            'password' => 'CorrectPass123!',
        ]);
        $unknownEmail->assertUnauthorized();

        $invalidPayload = $this->postJson('/api/v1/auth/login', [
            'email' => 'not-an-email',
            'password' => '',
        ]);
        $invalidPayload->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_me_endpoint_returns_authenticated_user_and_activity_stats(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();

        $user = User::factory()->create();
        $opp1 = Opportunity::factory()->create();
        $opp2 = Opportunity::factory()->create();

        Bookmark::create([
            'user_id' => $user->id,
            'opportunity_id' => $opp1->id,
            'created_at' => now(),
        ]);

        Application::create([
            'user_id' => $user->id,
            'opportunity_id' => $opp2->id,
            'status' => Application::STATUS_PENDING,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        Notification::create([
            'user_id' => $user->id,
            'title' => 'Unread 1',
            'message' => 'Body 1',
            'type' => 'system',
            'is_read' => false,
            'created_at' => now(),
        ]);
        Notification::create([
            'user_id' => $user->id,
            'title' => 'Unread 2',
            'message' => 'Body 2',
            'type' => 'system',
            'is_read' => false,
            'created_at' => now(),
        ]);
        Notification::create([
            'user_id' => $user->id,
            'title' => 'Already Read',
            'message' => 'Body 3',
            'type' => 'system',
            'is_read' => true,
            'created_at' => now(),
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/v1/auth/me');

        $response->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('stats.bookmarks_count', 1)
            ->assertJsonPath('stats.applications_count', 1)
            ->assertJsonPath('stats.unread_notifications_count', 2);
    }

    public function test_logout_revokes_current_personal_access_token(): void
    {
        $user = User::factory()->create([
            'email' => 'tokenuser@example.com',
            'password' => Hash::make('Password123!'),
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/auth/me')
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Logged out successfully.');

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();
    }

    public function test_authenticated_user_can_update_profile_and_password(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('OldPass123!'),
        ]);
        Sanctum::actingAs($user);

        $updateResponse = $this->putJson('/api/v1/profile', [
            'full_name' => 'Vannak Sok',
            'phone' => '+85599887766',
            'bio' => 'Computer science senior in Phnom Penh.',
            'interests' => ['fellowships', 'tech'],
        ]);

        $updateResponse->assertOk()
            ->assertJsonPath('user.full_name', 'Vannak Sok')
            ->assertJsonPath('user.phone', '+85599887766')
            ->assertJsonPath('user.bio', 'Computer science senior in Phnom Penh.')
            ->assertJsonPath('user.interests', ['fellowships', 'tech']);

        $this->putJson('/api/v1/profile', [
            'full_name' => '',
            'interests' => 'not-an-array',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['full_name', 'interests']);

        $this->putJson('/api/v1/profile/password', [
            'current_password' => 'WrongOldPass!',
            'password' => 'NewPass123!',
            'password_confirmation' => 'NewPass123!',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['current_password']);

        $this->putJson('/api/v1/profile/password', [
            'current_password' => 'OldPass123!',
            'password' => 'NewPass123!',
            'password_confirmation' => 'NewPass123!',
        ])->assertOk()
            ->assertJsonPath('message', 'Password updated successfully.');

        $this->assertTrue(Hash::check('NewPass123!', $user->fresh()->password));
    }

    public function test_authenticated_user_can_upload_avatar_and_resume_and_invalid_files_are_rejected(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $invalidAvatar = UploadedFile::fake()->create('document.pdf', 100, 'application/pdf');
        $this->postJson('/api/v1/profile/avatar', ['avatar' => $invalidAvatar])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['avatar']);

        $firstAvatar = UploadedFile::fake()->image('avatar1.png', 200, 200);
        $avatarRes1 = $this->postJson('/api/v1/profile/avatar', ['avatar' => $firstAvatar]);
        $avatarRes1->assertOk()
            ->assertJsonStructure(['message', 'profile_photo', 'profile_photo_url', 'user']);

        $firstAvatarPath = $avatarRes1->json('profile_photo');
        Storage::disk('public')->assertExists($firstAvatarPath);

        $secondAvatar = UploadedFile::fake()->image('avatar2.jpg', 200, 200);
        $avatarRes2 = $this->postJson('/api/v1/profile/avatar', ['avatar' => $secondAvatar]);
        $avatarRes2->assertOk();

        $secondAvatarPath = $avatarRes2->json('profile_photo');
        Storage::disk('public')->assertMissing($firstAvatarPath);
        Storage::disk('public')->assertExists($secondAvatarPath);

        $invalidResume = UploadedFile::fake()->create('notes.txt', 50, 'text/plain');
        $this->postJson('/api/v1/profile/resume', ['resume' => $invalidResume])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['resume']);

        $oversizedResume = UploadedFile::fake()->create('huge.pdf', 6000, 'application/pdf');
        $this->postJson('/api/v1/profile/resume', ['resume' => $oversizedResume])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['resume']);

        $firstResume = UploadedFile::fake()->create('cv1.pdf', 300, 'application/pdf');
        $resumeRes1 = $this->postJson('/api/v1/profile/resume', ['resume' => $firstResume]);
        $resumeRes1->assertOk()
            ->assertJsonStructure(['message', 'resume', 'resume_url', 'user']);

        $firstResumePath = $resumeRes1->json('resume');
        Storage::disk('public')->assertExists($firstResumePath);

        $secondResume = UploadedFile::fake()->create('cv2.docx', 300, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        $resumeRes2 = $this->postJson('/api/v1/profile/resume', ['resume' => $secondResume]);
        $resumeRes2->assertOk();

        $secondResumePath = $resumeRes2->json('resume');
        Storage::disk('public')->assertMissing($firstResumePath);
        Storage::disk('public')->assertExists($secondResumePath);
    }
}
