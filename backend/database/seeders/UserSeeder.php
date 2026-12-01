<?php

namespace Database\Seeders;

use App\Models\NotificationPreference;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $adminRole = Role::firstOrCreate(
            ['name' => Role::ADMIN],
            ['description' => 'Administrator role with full access to the system.']
        );

        $userRole = Role::firstOrCreate(
            ['name' => Role::USER],
            ['description' => 'Regular user role with limited access to the system.']
        );

        $admin = User::updateOrCreate(
            ['email' => 'admin@ccop.edu.kh'],
            [
                'role_id' => $adminRole->id,
                'full_name' => 'CCOP Administrator',
                'email_verified_at' => now(),
                'password' => Hash::make('Password123!'),
                'phone' => '+85512345678',
                'profile_photo' => null,
                'resume' => '',
                'bio' => 'Platform administrator managing verified career, scholarship, and training opportunities across Cambodia.',
                'interests' => ['internships', 'scholarships', 'jobs', 'fellowships'],
            ]
        );

        NotificationPreference::updateOrCreate(
            ['user_id' => $admin->id],
            [
                'email_enabled' => true,
                'system_enabled' => true,
                'telegram_enabled' => false,
                'telegram_chat_id' => null,
            ]
        );

        $student = User::updateOrCreate(
            ['email' => 'student@ccop.edu.kh'],
            [
                'role_id' => $userRole->id,
                'full_name' => 'Sokha Dara',
                'email_verified_at' => now(),
                'password' => Hash::make('Password123!'),
                'phone' => '+85598765432',
                'profile_photo' => null,
                'resume' => 'resumes/sokha-dara-cv.pdf',
                'bio' => 'Senior Computer Science student at ITC interested in backend engineering, fintech internships, and postgraduate scholarships.',
                'interests' => ['internships', 'scholarships', 'training-programs'],
            ]
        );

        NotificationPreference::updateOrCreate(
            ['user_id' => $student->id],
            [
                'email_enabled' => true,
                'system_enabled' => true,
                'telegram_enabled' => false,
                'telegram_chat_id' => null,
            ]
        );

        $extraStudents = [
            [
                'full_name' => 'Bopha Chan',
                'email' => 'bopha.chan@student.rupp.edu.kh',
                'phone' => '+85577234567',
                'bio' => 'Data science undergraduate at RUPP exploring analytics fellowships and AI workshops.',
                'interests' => ['fellowships', 'workshops', 'scholarships'],
            ],
            [
                'full_name' => 'Vannak Pich',
                'email' => 'vannak.pich@cadt.edu.kh',
                'phone' => '+85589345678',
                'bio' => 'Digital business and cybersecurity student at CADT seeking entry-level tech roles.',
                'interests' => ['jobs', 'internships', 'training-programs'],
            ],
            [
                'full_name' => 'Sreymom Keo',
                'email' => 'sreymom.keo@itc.edu.kh',
                'phone' => '+85515456789',
                'bio' => 'Civil engineering graduate preparing for ASEAN development fellowships and local workshops.',
                'interests' => ['fellowships', 'scholarships', 'workshops'],
            ],
        ];

        foreach ($extraStudents as $studentData) {
            $user = User::updateOrCreate(
                ['email' => $studentData['email']],
                [
                    'role_id' => $userRole->id,
                    'full_name' => $studentData['full_name'],
                    'email_verified_at' => now(),
                    'password' => Hash::make('Password123!'),
                    'phone' => $studentData['phone'],
                    'profile_photo' => null,
                    'resume' => '',
                    'bio' => $studentData['bio'],
                    'interests' => $studentData['interests'],
                ]
            );

            NotificationPreference::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'email_enabled' => true,
                    'system_enabled' => true,
                    'telegram_enabled' => false,
                    'telegram_chat_id' => null,
                ]
            );
        }
    }
}
