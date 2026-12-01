<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\Bookmark;
use App\Models\Category;
use App\Models\Notification;
use App\Models\Opportunity;
use App\Models\OpportunitySource;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Seeder;

class OpportunitySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $admin = User::where('email', 'admin@ccop.edu.kh')->firstOrFail();
        $student = User::where('email', 'student@ccop.edu.kh')->firstOrFail();
        $bopha = User::where('email', 'bopha.chan@student.rupp.edu.kh')->first();

        $categories = Category::all()->keyBy('slug');
        $organizations = Organization::all()->keyBy('name');

        $opportunitiesData = [
            [
                'slug' => 'wing-bank-fintech-software-engineering-internship',
                'category_slug' => 'internships',
                'organization_name' => 'Wing Bank (Cambodia) Plc',
                'title' => 'Wing Bank FinTech Software Engineering Internship',
                'description' => 'Join Wing Bank’s Core Digital Banking engineering squad in Phnom Penh for a 6-month paid internship building microservices, payment APIs, and internal developer tooling.',
                'requirements' => "- Year 3 or Year 4 undergraduate in Computer Science, Software Engineering, or IT\n- Familiarity with PHP/Laravel, Java, or Node.js and relational databases\n- Strong problem-solving mindset and ability to collaborate in Agile teams",
                'benefits' => "- Monthly internship allowance of $300–$400\n- Mentorship from senior fintech architects\n- Priority fast-track for full-time Graduate Engineer roles",
                'location' => 'Phnom Penh',
                'deadline' => now()->addDays(30)->toDateString(),
                'source_url' => 'https://www.wingbank.com.kh/en/careers',
                'published_at' => now()->subDays(3),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => true,
            ],
            [
                'slug' => 'mptc-techo-digital-talent-scholarship-2026',
                'category_slug' => 'scholarships',
                'organization_name' => 'Ministry of Post and Telecommunications',
                'title' => 'MPTC Techo Digital Talent Scholarship 2026',
                'description' => 'Full undergraduate tuition and living stipend scholarship funded by MPTC for high-potential Cambodian high school graduates and university students pursuing Computer Science, Cybersecurity, and Data Science.',
                'requirements' => "- Cambodian nationality with strong academic transcript (Grade A or B in BacII or GPA >= 3.2)\n- Enrolled or admitted to CADT, ITC, or RUPP STEM programs\n- Demonstrated passion for Cambodia’s digital economy",
                'benefits' => "- 100% tuition fee coverage for up to 4 years\n- Monthly living stipend and laptop grant\n- Guaranteed summer research and ministry internship placements",
                'location' => 'Phnom Penh',
                'deadline' => now()->addDays(45)->toDateString(),
                'source_url' => 'https://mptc.gov.kh/scholarships',
                'published_at' => now()->subDays(5),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => true,
            ],
            [
                'slug' => 'smart-axiata-junior-cloud-devops-engineer',
                'category_slug' => 'jobs',
                'organization_name' => 'Smart Axiata',
                'title' => 'Junior Cloud & DevOps Engineer',
                'description' => 'Build and automate CI/CD pipelines, containerized workloads, and observability stacks supporting Smart Axiata’s digital services across Cambodia.',
                'requirements' => "- Bachelor’s degree in IT, Computer Science, or Telecommunications\n- Hands-on experience with Linux, Docker, GitHub Actions, and AWS or GCP\n- Good English and Khmer communication skills",
                'benefits' => "- Competitive salary with annual performance bonus\n- Comprehensive health insurance and mobile allowance\n- Sponsored cloud certification exams",
                'location' => 'Phnom Penh',
                'deadline' => now()->addDays(25)->toDateString(),
                'source_url' => 'https://www.smart.com.kh/careers',
                'published_at' => now()->subDays(2),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => true,
            ],
            [
                'slug' => 'asean-foundation-digital-youth-fellowship',
                'category_slug' => 'fellowships',
                'organization_name' => 'ASEAN Foundation',
                'title' => 'ASEAN Digital Youth Leadership Fellowship',
                'description' => 'A 12-week hybrid regional fellowship connecting emerging youth leaders from Cambodia and ASEAN member states to design community-driven digital inclusion initiatives.',
                'requirements' => "- Aged 18–28 and residing in an ASEAN member country\n- Track record in university clubs, civic tech, or community volunteering\n- Working proficiency in English",
                'benefits' => "- Seed micro-grant up to $1,500 for community project execution\n- Fully funded regional summit travel and accommodation\n- Cross-border mentorship from ASEAN policy and tech leaders",
                'location' => 'Remote',
                'deadline' => now()->addDays(38)->toDateString(),
                'source_url' => 'https://www.aseanfoundation.org/programs',
                'published_at' => now()->subDays(4),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => true,
            ],
            [
                'slug' => 'cadt-ai-and-data-engineering-bootcamp',
                'category_slug' => 'training-programs',
                'organization_name' => 'Cambodia Academy of Digital Technology',
                'title' => 'CADT Applied AI & Data Engineering Bootcamp',
                'description' => 'An 8-week intensive weekend and evening training cohort covering Python data pipelines, SQL warehousing, and applied machine learning projects tailored for Cambodian industry datasets.',
                'requirements' => "- Basic programming knowledge in Python or another object-oriented language\n- Commitment to attend 80% of live lab sessions\n- Personal laptop capable of running Python environments",
                'benefits' => "- Certificate of Completion jointly endorsed by CADT\n- Real-world capstone portfolio review\n- Access to CADT Innovation Center coworking labs",
                'location' => 'Phnom Penh',
                'deadline' => now()->addDays(20)->toDateString(),
                'source_url' => 'https://www.cadt.edu.kh/training',
                'published_at' => now()->subDays(1),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => false,
            ],
            [
                'slug' => 'itc-siem-reap-smart-tourism-hackathon-workshop',
                'category_slug' => 'workshops',
                'organization_name' => 'Institute of Technology of Cambodia',
                'title' => 'Smart Tourism & Heritage Tech Innovation Workshop',
                'description' => 'Two-day hands-on design thinking and rapid prototyping workshop in Siem Reap bringing together engineering students and local hospitality founders.',
                'requirements' => "- Open to university students and recent graduates across Cambodia\n- Interest in mobile UX, GIS mapping, or sustainable tourism solutions",
                'benefits' => "- Free workshop materials, meals, and local transport support\n- Prizes for top 3 prototype pitches\n- Networking with Siem Reap tech and tourism leaders",
                'location' => 'Siem Reap',
                'deadline' => now()->addDays(15)->toDateString(),
                'source_url' => 'https://itc.edu.kh/events',
                'published_at' => now()->subDays(6),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => false,
            ],
            [
                'slug' => 'cellcard-digital-marketing-and-growth-internship',
                'category_slug' => 'internships',
                'organization_name' => 'Cellcard (CamGSM)',
                'title' => 'Cellcard Digital Marketing & Growth Analytics Intern',
                'description' => 'Support campaign analytics, social media growth experiments, and youth community engagement initiatives for Cellcard’s digital products.',
                'requirements' => "- Undergraduate student in Business, Marketing, Media, or Information Systems\n- Comfort with spreadsheets, Google Analytics, and content creation\n- Creative communicator fluent in Khmer and English",
                'benefits' => "- Monthly stipend and unlimited data SIM package\n- Hands-on experience with nationwide digital campaigns\n- Mentorship from Cellcard brand managers",
                'location' => 'Phnom Penh',
                'deadline' => now()->addDays(28)->toDateString(),
                'source_url' => 'https://www.cellcard.com.kh/en/careers',
                'published_at' => now()->subDays(7),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => false,
            ],
            [
                'slug' => 'rupp-battambang-stem-graduate-research-fellowship',
                'category_slug' => 'fellowships',
                'organization_name' => 'Royal University of Phnom Penh',
                'title' => 'AgriTech & Climate Data Field Research Fellowship',
                'description' => 'A 6-month field and lab fellowship stationed in Battambang collecting agricultural sensor data and building predictive crop yield models with RUPP faculty.',
                'requirements' => "- Graduate or final-year undergraduate in Environmental Science, Data Science, or Engineering\n- Willingness to conduct fieldwork in Battambang province\n- Experience with R, Python, or QGIS",
                'benefits' => "- Monthly research stipend of $450\n- Housing allowance in Battambang\n- Co-authorship opportunity in regional academic journals",
                'location' => 'Battambang',
                'deadline' => now()->addDays(42)->toDateString(),
                'source_url' => 'https://www.rupp.edu.kh/research',
                'published_at' => now()->subDays(8),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => false,
            ],
            [
                'slug' => 'wing-bank-remote-qa-automation-associate',
                'category_slug' => 'jobs',
                'organization_name' => 'Wing Bank (Cambodia) Plc',
                'title' => 'QA Automation Associate (Hybrid / Remote)',
                'description' => 'Design end-to-end automated test suites for mobile banking and web portals using Playwright and Postman/Newman.',
                'requirements' => "- 1+ year of QA or software testing experience (strong internships accepted)\n- Knowledge of automated UI/API testing and CI pipelines\n- High attention to detail",
                'benefits' => "- Flexible hybrid/remote work arrangement\n- 13th-month salary and medical coverage\n- Structured QA career progression path",
                'location' => 'Remote',
                'deadline' => now()->addDays(33)->toDateString(),
                'source_url' => 'https://www.wingbank.com.kh/en/careers/qa',
                'published_at' => now()->subDays(2),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => false,
            ],
            [
                'slug' => 'cadt-cybersecurity-essentials-training-siem-reap',
                'category_slug' => 'training-programs',
                'organization_name' => 'Cambodia Academy of Digital Technology',
                'title' => 'Cybersecurity Defense & Network Hardening Training',
                'description' => 'Practical 4-week training program hosted for provincial university IT students and junior sysadmins in Siem Reap.',
                'requirements' => "- Basic understanding of TCP/IP networking and Linux command line\n- Enrolled in an IT degree or working as junior IT support",
                'benefits' => "- Full scholarship fee waiver for selected participants\n- Access to virtual cyber range lab environments\n- Official CADT training credential",
                'location' => 'Siem Reap',
                'deadline' => now()->addDays(22)->toDateString(),
                'source_url' => 'https://www.cadt.edu.kh/cybersecurity',
                'published_at' => now()->subDays(3),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => false,
            ],
            [
                'slug' => 'rupp-career-readiness-and-scholarship-essay-workshop',
                'category_slug' => 'workshops',
                'organization_name' => 'Royal University of Phnom Penh',
                'title' => 'International Scholarship Essay & CV Clinic Workshop',
                'description' => 'Interactive Saturday workshop guiding Cambodian university students through crafting competitive personal statements, academic CVs, and interview responses.',
                'requirements' => "- Open to Cambodian university students and fresh graduates\n- Bring a draft CV or statement of purpose for live peer and mentor feedback",
                'benefits' => "- 1-on-1 feedback from Chevening, MEXT, and Australia Awards alumni\n- Downloadable CV and motivation letter templates\n- Free admission",
                'location' => 'Phnom Penh',
                'deadline' => now()->addDays(12)->toDateString(),
                'source_url' => 'https://www.rupp.edu.kh/career-center',
                'published_at' => now()->subDay(),
                'status' => Opportunity::STATUS_PUBLISHED,
                'is_featured' => false,
            ],
            [
                'slug' => 'itc-asean-postgraduate-engineering-scholarship-2027',
                'category_slug' => 'scholarships',
                'organization_name' => 'Institute of Technology of Cambodia',
                'title' => 'ITC–ASEAN Postgraduate Engineering Mobility Scholarship',
                'description' => 'Master’s degree mobility scholarship supporting Cambodian engineering graduates for a one-year research exchange across partner ASEAN universities.',
                'requirements' => "- Bachelor’s degree in Engineering or Applied Science with GPA >= 3.0\n- Research proposal aligned with sustainable infrastructure or renewable energy\n- Two academic reference letters",
                'benefits' => "- Round-trip airfare and monthly subsistence grant\n- Tuition waiver at host ASEAN university\n- Lab equipment and conference travel allowance",
                'location' => 'Battambang',
                'deadline' => now()->addDays(60)->toDateString(),
                'source_url' => 'https://itc.edu.kh/scholarships',
                'published_at' => null,
                'status' => Opportunity::STATUS_DRAFT,
                'is_featured' => false,
            ],
        ];

        $seededOpportunities = [];

        foreach ($opportunitiesData as $item) {
            $category = $categories->get($item['category_slug']);
            $organization = $organizations->get($item['organization_name']);

            $seededOpportunities[$item['slug']] = Opportunity::updateOrCreate(
                ['slug' => $item['slug']],
                [
                    'category_id' => $category->id,
                    'organization_id' => $organization->id,
                    'created_by' => $admin->id,
                    'title' => $item['title'],
                    'description' => $item['description'],
                    'requirements' => $item['requirements'],
                    'benefits' => $item['benefits'],
                    'location' => $item['location'],
                    'deadline' => $item['deadline'],
                    'source_url' => $item['source_url'],
                    'published_at' => $item['published_at'],
                    'status' => $item['status'],
                    'is_featured' => $item['is_featured'],
                ]
            );
        }

        // Seed sample bookmarks for demo student
        $bookmarkSlugs = [
            'wing-bank-fintech-software-engineering-internship',
            'mptc-techo-digital-talent-scholarship-2026',
            'cadt-ai-and-data-engineering-bootcamp',
        ];

        foreach ($bookmarkSlugs as $slug) {
            if (isset($seededOpportunities[$slug])) {
                Bookmark::firstOrCreate(
                    [
                        'user_id' => $student->id,
                        'opportunity_id' => $seededOpportunities[$slug]->id,
                    ],
                    [
                        'created_at' => now()->subDays(1),
                    ]
                );
            }
        }

        // Seed sample applications
        Application::updateOrCreate(
            [
                'user_id' => $student->id,
                'opportunity_id' => $seededOpportunities['wing-bank-fintech-software-engineering-internship']->id,
            ],
            [
                'status' => Application::STATUS_REVIEWED,
                'notes' => 'Submitted academic transcript, Laravel portfolio link, and updated CV.',
                'applied_at' => now()->subDays(2),
                'updated_at' => now()->subDay(),
            ]
        );

        Application::updateOrCreate(
            [
                'user_id' => $student->id,
                'opportunity_id' => $seededOpportunities['cadt-ai-and-data-engineering-bootcamp']->id,
            ],
            [
                'status' => Application::STATUS_PENDING,
                'notes' => 'Available for evening and Saturday lab sessions.',
                'applied_at' => now()->subHours(12),
                'updated_at' => now()->subHours(12),
            ]
        );

        if ($bopha !== null) {
            Application::updateOrCreate(
                [
                    'user_id' => $bopha->id,
                    'opportunity_id' => $seededOpportunities['asean-foundation-digital-youth-fellowship']->id,
                ],
                [
                    'status' => Application::STATUS_ACCEPTED,
                    'notes' => 'Selected for cohort orientation following interview.',
                    'applied_at' => now()->subDays(4),
                    'updated_at' => now()->subDay(),
                ]
            );
        }

        // Seed sample notifications
        if (Notification::where('user_id', $student->id)->count() === 0) {
            Notification::create([
                'user_id' => $student->id,
                'title' => 'Application Status Updated',
                'message' => 'Your application for Wing Bank FinTech Software Engineering Internship is now Reviewed.',
                'type' => 'application',
                'action_url' => '/applications',
                'is_read' => false,
                'created_at' => now()->subHours(6),
            ]);

            Notification::create([
                'user_id' => $student->id,
                'title' => 'New Scholarship Matching Your Interests',
                'message' => 'MPTC Techo Digital Talent Scholarship 2026 is open for applications until next month.',
                'type' => 'opportunity',
                'action_url' => '/opportunities/mptc-techo-digital-talent-scholarship-2026',
                'is_read' => true,
                'created_at' => now()->subDays(2),
            ]);
        }

        if (Notification::where('user_id', $admin->id)->count() === 0) {
            Notification::create([
                'user_id' => $admin->id,
                'title' => 'New Student Application Received',
                'message' => 'Sokha Dara applied for CADT Applied AI & Data Engineering Bootcamp.',
                'type' => 'system',
                'action_url' => '/admin/applications',
                'is_read' => false,
                'created_at' => now()->subHours(12),
            ]);
        }

        // Seed 2 sample OpportunitySources
        OpportunitySource::updateOrCreate(
            ['url' => 'https://www.cadt.edu.kh/api/opportunities.json'],
            [
                'name' => 'CADT Digital Opportunities Feed',
                'source_type' => 'json',
                'default_category_id' => $categories->get('training-programs')?->id,
                'default_organization_id' => $organizations->get('Cambodia Academy of Digital Technology')?->id,
                'is_active' => true,
                'last_synced_at' => now()->subHours(8),
                'last_status' => 'success',
                'last_imported_count' => 4,
                'last_error' => null,
            ]
        );

        OpportunitySource::updateOrCreate(
            ['url' => 'https://www.aseanfoundation.org/feed/opportunities.xml'],
            [
                'name' => 'ASEAN Foundation Programs RSS',
                'source_type' => 'rss',
                'default_category_id' => $categories->get('fellowships')?->id,
                'default_organization_id' => $organizations->get('ASEAN Foundation')?->id,
                'is_active' => true,
                'last_synced_at' => now()->subDays(1),
                'last_status' => 'success',
                'last_imported_count' => 2,
                'last_error' => null,
            ]
        );
    }
}
