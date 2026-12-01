<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $categories = [
            [
                'name' => 'Internships',
                'slug' => 'internships',
                'icon' => 'briefcase',
                'description' => 'Paid and academic internship placements across technology, finance, NGOs, and public institutions in Cambodia.',
            ],
            [
                'name' => 'Scholarships',
                'slug' => 'scholarships',
                'icon' => 'graduation-cap',
                'description' => 'Local and international undergraduate, master’s, and research scholarships open to Cambodian students.',
            ],
            [
                'name' => 'Jobs',
                'slug' => 'jobs',
                'icon' => 'laptop',
                'description' => 'Graduate and early-career full-time roles in software engineering, digital marketing, finance, and operations.',
            ],
            [
                'name' => 'Fellowships',
                'slug' => 'fellowships',
                'icon' => 'award',
                'description' => 'Leadership, policy, civic-tech, and regional ASEAN fellowships for emerging Cambodian changemakers.',
            ],
            [
                'name' => 'Training Programs',
                'slug' => 'training-programs',
                'icon' => 'book-open',
                'description' => 'Intensive bootcamps, digital skills academies, and vocational upskilling cohorts.',
            ],
            [
                'name' => 'Workshops',
                'slug' => 'workshops',
                'icon' => 'users',
                'description' => 'Short-term seminars, hackathons, career clinics, and technical workshops.',
            ],
        ];

        foreach ($categories as $category) {
            Category::updateOrCreate(
                ['slug' => $category['slug']],
                $category
            );
        }
    }
}
