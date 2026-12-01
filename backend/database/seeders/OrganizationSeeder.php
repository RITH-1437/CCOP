<?php

namespace Database\Seeders;

use App\Models\Organization;
use Illuminate\Database\Seeder;

class OrganizationSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $organizations = [
            [
                'name' => 'Institute of Technology of Cambodia',
                'logo' => null,
                'website' => 'https://itc.edu.kh',
                'description' => 'Leading public engineering and technology university in Cambodia fostering research, innovation, and industry partnerships.',
                'location' => 'Phnom Penh',
            ],
            [
                'name' => 'Ministry of Post and Telecommunications',
                'logo' => null,
                'website' => 'https://mptc.gov.kh',
                'description' => 'Government ministry driving Cambodia’s digital transformation, telecommunications infrastructure, and digital talent scholarships.',
                'location' => 'Phnom Penh',
            ],
            [
                'name' => 'Wing Bank (Cambodia) Plc',
                'logo' => null,
                'website' => 'https://www.wingbank.com.kh',
                'description' => 'Pioneering digital bank in Cambodia delivering inclusive financial services, mobile payments, and fintech innovation.',
                'location' => 'Phnom Penh',
            ],
            [
                'name' => 'Smart Axiata',
                'logo' => null,
                'website' => 'https://www.smart.com.kh',
                'description' => 'Leading telecommunications and digital lifestyle operator empowering Cambodian youth through tech academies and career programs.',
                'location' => 'Phnom Penh',
            ],
            [
                'name' => 'Cellcard (CamGSM)',
                'logo' => null,
                'website' => 'https://www.cellcard.com.kh',
                'description' => 'Cambodian-owned telecommunications provider supporting digital startups, esports, and graduate talent.',
                'location' => 'Phnom Penh',
            ],
            [
                'name' => 'Royal University of Phnom Penh',
                'logo' => null,
                'website' => 'https://www.rupp.edu.kh',
                'description' => 'Cambodia’s oldest and largest public university offering diverse science, IT, and humanities programs.',
                'location' => 'Phnom Penh',
            ],
            [
                'name' => 'Cambodia Academy of Digital Technology',
                'logo' => null,
                'website' => 'https://www.cadt.edu.kh',
                'description' => 'National digital education and research institution (formerly NIPTICT) advancing computer science and digital entrepreneurship.',
                'location' => 'Phnom Penh',
            ],
            [
                'name' => 'ASEAN Foundation',
                'logo' => null,
                'website' => 'https://www.aseanfoundation.org',
                'description' => 'Regional organization promoting youth leadership, digital literacy, and cross-border fellowships across ASEAN member states.',
                'location' => 'Remote',
            ],
        ];

        foreach ($organizations as $organization) {
            Organization::updateOrCreate(
                ['name' => $organization['name']],
                $organization
            );
        }
    }
}
