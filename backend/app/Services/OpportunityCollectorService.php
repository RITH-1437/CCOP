<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Opportunity;
use App\Models\OpportunitySource;
use App\Models\Organization;
use App\Models\Role;
use App\Models\User;
use Carbon\Carbon;
use DOMDocument;
use DOMXPath;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use InvalidArgumentException;
use SimpleXMLElement;

class OpportunityCollectorService
{
    public function __construct(
        protected NotificationService $notificationService
    ) {
    }

    /**
     * Sync all active opportunity sources, or a specific source when $sourceId is provided.
     *
     * @return array{imported: int, skipped: int, errors: array<int, string>, sources: Collection<int, OpportunitySource>}
     */
    public function syncAll(?int $sourceId = null): array
    {
        $sources = OpportunitySource::query()
            ->with(['defaultCategory', 'defaultOrganization'])
            ->when(
                $sourceId !== null,
                fn ($q) => $q->whereKey($sourceId),
                fn ($q) => $q->where('is_active', true)
            )
            ->get();

        $totalImported = 0;
        $totalSkipped = 0;
        $errors = [];

        foreach ($sources as $source) {
            $result = $this->syncSource($source);
            $totalImported += $result['imported'];
            $totalSkipped += $result['skipped'];

            if ($result['error'] !== null) {
                $errors[] = "{$source->name}: {$result['error']}";
            }
        }

        return [
            'imported' => $totalImported,
            'skipped' => $totalSkipped,
            'errors' => $errors,
            'sources' => $sources->map->fresh(['defaultCategory', 'defaultOrganization']),
        ];
    }

    /**
     * Fetch, parse, deduplicate, and import opportunities for a single source.
     *
     * @return array{imported: int, skipped: int, error: ?string}
     */
    protected function syncSource(OpportunitySource $source): array
    {
        $imported = 0;
        $skipped = 0;

        try {
            $this->assertSafeExternalUrl($source->url);

            $response = Http::timeout(15)
                ->withoutRedirecting()
                ->withHeaders([
                    'Accept' => 'application/json, application/rss+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8',
                    'User-Agent' => 'CCOP-Collector/1.0',
                ])
                ->get($source->url);

            if (! $response->successful()) {
                throw new \RuntimeException("HTTP status {$response->status()} returned from source.");
            }

            $rawItems = $this->parseFeed($source, $response->body(), $response->json());

            $categoryId = $this->resolveCategoryId($source);
            $organizationId = $this->resolveOrganizationId($source);
            $creatorId = $this->resolveCreatorId();

            foreach ($rawItems as $rawItem) {
                $normalized = $this->normalizeItem($rawItem, $source);

                if ($normalized === null) {
                    $skipped++;
                    continue;
                }

                $slug = $this->generateBaseSlug($normalized['title'], $normalized['source_url']);

                $exists = Opportunity::query()
                    ->where('slug', $slug)
                    ->when(
                        ! empty($normalized['source_url']),
                        fn ($q) => $q->orWhere('source_url', $normalized['source_url'])
                    )
                    ->exists();

                if ($exists) {
                    $skipped++;
                    continue;
                }

                $status = in_array($normalized['status'], [Opportunity::STATUS_PUBLISHED, Opportunity::STATUS_DRAFT], true)
                    ? $normalized['status']
                    : Opportunity::STATUS_DRAFT;

                $opportunity = Opportunity::create([
                    'category_id' => $categoryId,
                    'organization_id' => $organizationId,
                    'created_by' => $creatorId,
                    'title' => $normalized['title'],
                    'slug' => $slug,
                    'description' => $normalized['description'],
                    'requirements' => $normalized['requirements'],
                    'benefits' => $normalized['benefits'],
                    'location' => $normalized['location'],
                    'deadline' => $normalized['deadline'],
                    'source_url' => $normalized['source_url'],
                    'published_at' => $status === Opportunity::STATUS_PUBLISHED ? now() : null,
                    'status' => $status,
                    'is_featured' => false,
                ]);

                if ($status === Opportunity::STATUS_PUBLISHED) {
                    $this->notificationService->notifyNewOpportunity($opportunity);
                }

                $imported++;
            }

            $source->update([
                'last_synced_at' => now(),
                'last_status' => 'success',
                'last_imported_count' => $imported,
                'last_error' => null,
            ]);

            return [
                'imported' => $imported,
                'skipped' => $skipped,
                'error' => null,
            ];
        } catch (\Throwable $e) {
            $source->update([
                'last_synced_at' => now(),
                'last_status' => 'failed',
                'last_imported_count' => 0,
                'last_error' => Str::limit($e->getMessage(), 1000),
            ]);

            return [
                'imported' => 0,
                'skipped' => $skipped,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Validate that the URL uses HTTP/HTTPS and does not target localhost, private, link-local, or metadata endpoints.
     */
    public function assertSafeExternalUrl(string $url): void
    {
        $parsed = parse_url($url);

        if ($parsed === false || empty($parsed['scheme']) || empty($parsed['host'])) {
            throw new InvalidArgumentException('Invalid source URL format.');
        }

        $scheme = strtolower($parsed['scheme']);

        if (! in_array($scheme, ['http', 'https'], true)) {
            throw new InvalidArgumentException('Only http and https source URLs are permitted.');
        }

        $host = strtolower(trim($parsed['host'], '[]'));

        $blockedHosts = [
            'localhost',
            '127.0.0.1',
            '::1',
            '0.0.0.0',
            '169.254.169.254',
            'metadata.google.internal',
            'metadata',
        ];

        if (in_array($host, $blockedHosts, true)) {
            throw new InvalidArgumentException("Blocked unsafe host: {$host}");
        }

        foreach (['.localhost', '.local', '.internal', '.localdomain'] as $suffix) {
            if (str_ends_with($host, $suffix)) {
                throw new InvalidArgumentException("Blocked internal host suffix: {$host}");
            }
        }

        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            if (! $this->isPublicIp($host)) {
                throw new InvalidArgumentException("Blocked private or reserved IP address: {$host}");
            }

            return;
        }

        // Resolve DNS records when available and block any private/link-local targets
        $resolvedIps = $this->resolveHostIps($host);

        foreach ($resolvedIps as $ip) {
            if (! $this->isPublicIp($ip)) {
                throw new InvalidArgumentException("Host {$host} resolved to a non-public IP address ({$ip}).");
            }
        }
    }

    /**
     * Determine whether an IP address is publicly routable.
     */
    protected function isPublicIp(string $ip): bool
    {
        $lower = strtolower($ip);

        if (str_starts_with($lower, '::ffff:')) {
            $mappedIpv4 = substr($lower, 7);

            if (filter_var($mappedIpv4, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false) {
                return filter_var($mappedIpv4, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
            }
        }

        if (str_starts_with($lower, 'fe80:') || str_starts_with($lower, 'fc') || str_starts_with($lower, 'fd')) {
            return false;
        }

        return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
    }

    /**
     * Resolve A/AAAA records for a hostname without throwing if offline/mocked.
     *
     * @return array<int, string>
     */
    protected function resolveHostIps(string $host): array
    {
        $ips = [];
        $records = @dns_get_record($host, DNS_A + DNS_AAAA);

        if (is_array($records)) {
            foreach ($records as $record) {
                if (! empty($record['ip'])) {
                    $ips[] = $record['ip'];
                } elseif (! empty($record['ipv6'])) {
                    $ips[] = $record['ipv6'];
                }
            }
        }

        if (empty($ips)) {
            $v4 = @gethostbynamel($host);

            if (is_array($v4)) {
                $ips = $v4;
            }
        }

        return array_values(array_unique($ips));
    }

    /**
     * Parse raw feed payload according to source_type (json, rss, html).
     *
     * @return array<int, array<string, mixed>>
     */
    protected function parseFeed(OpportunitySource $source, string $body, mixed $json): array
    {
        return match (strtolower((string) $source->source_type)) {
            'json' => $this->parseJsonFeed($body, $json),
            'rss' => $this->parseRssFeed($body),
            'html' => $this->parseHtmlFeed($body, $source->url),
            default => throw new \RuntimeException("Unsupported source_type: {$source->source_type}"),
        };
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function parseJsonFeed(string $body, mixed $json): array
    {
        $data = is_array($json) ? $json : json_decode($body, true);

        if (! is_array($data)) {
            throw new \RuntimeException('Invalid JSON feed payload.');
        }

        foreach (['data', 'items', 'opportunities', 'results', 'jobs'] as $wrapperKey) {
            if (isset($data[$wrapperKey]) && is_array($data[$wrapperKey])) {
                $data = $data[$wrapperKey];
                break;
            }
        }

        return array_values(array_filter($data, 'is_array'));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function parseRssFeed(string $body): array
    {
        $previous = libxml_use_internal_errors(true);
        $xml = simplexml_load_string($body, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOCDATA);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        if ($xml === false) {
            throw new \RuntimeException('Invalid RSS/XML feed payload.');
        }

        $items = [];

        if (isset($xml->channel->item)) {
            foreach ($xml->channel->item as $entry) {
                $items[] = [
                    'title' => (string) ($entry->title ?? ''),
                    'description' => (string) ($entry->description ?? ''),
                    'source_url' => (string) ($entry->link ?? ''),
                    'deadline' => (string) ($entry->deadline ?? $entry->expires ?? ''),
                    'location' => (string) ($entry->location ?? ''),
                ];
            }
        } elseif (isset($xml->entry)) {
            foreach ($xml->entry as $entry) {
                $link = '';

                if (isset($entry->link['href'])) {
                    $link = (string) $entry->link['href'];
                } elseif (isset($entry->link)) {
                    $link = (string) $entry->link;
                }

                $items[] = [
                    'title' => (string) ($entry->title ?? ''),
                    'description' => (string) ($entry->summary ?? $entry->content ?? ''),
                    'source_url' => $link,
                    'deadline' => (string) ($entry->deadline ?? ''),
                    'location' => (string) ($entry->location ?? ''),
                ];
            }
        }

        return $items;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    protected function parseHtmlFeed(string $body, string $baseUrl): array
    {
        if (trim($body) === '') {
            return [];
        }

        $previous = libxml_use_internal_errors(true);
        $dom = new DOMDocument();
        $dom->loadHTML('<?xml encoding="utf-8" ?>' . $body);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $xpath = new DOMXPath($dom);
        $items = [];

        // Prefer structured article/card nodes if present
        $nodes = $xpath->query('//article | //*[contains(@class, "opportunity")] | //*[contains(@class, "job")]');

        if ($nodes !== false && $nodes->length > 0) {
            foreach ($nodes as $node) {
                $heading = $xpath->query('.//h1 | .//h2 | .//h3 | .//a', $node)?->item(0);
                $linkNode = $xpath->query('.//a[@href]', $node)?->item(0);
                $descNode = $xpath->query('.//p', $node)?->item(0);

                $title = trim($heading?->textContent ?? '');
                $href = $linkNode?->attributes?->getNamedItem('href')?->nodeValue ?? '';
                $description = trim($descNode?->textContent ?? '');

                if ($title !== '') {
                    $items[] = [
                        'title' => $title,
                        'description' => $description,
                        'source_url' => $this->resolveUrl($href, $baseUrl),
                    ];
                }
            }
        }

        if (empty($items)) {
            $links = $xpath->query('//a[@href]');

            if ($links !== false) {
                foreach ($links as $link) {
                    $title = trim(preg_replace('/\s+/', ' ', $link->textContent ?? '') ?? '');
                    $href = trim($link->attributes?->getNamedItem('href')?->nodeValue ?? '');

                    if (mb_strlen($title) >= 8 && $href !== '' && ! str_starts_with($href, '#')) {
                        $items[] = [
                            'title' => $title,
                            'description' => '',
                            'source_url' => $this->resolveUrl($href, $baseUrl),
                        ];
                    }
                }
            }
        }

        return $items;
    }

    /**
     * Normalize a raw feed entry into Opportunity attributes.
     *
     * @param  array<string, mixed>  $raw
     * @return array<string, mixed>|null
     */
    protected function normalizeItem(array $raw, OpportunitySource $source): ?array
    {
        $title = trim(strip_tags((string) ($raw['title'] ?? $raw['name'] ?? '')));

        if ($title === '') {
            return null;
        }

        $description = trim(strip_tags((string) ($raw['description'] ?? $raw['summary'] ?? $raw['content'] ?? '')));
        $requirements = isset($raw['requirements']) ? trim(strip_tags((string) $raw['requirements'])) : null;
        $benefits = isset($raw['benefits']) ? trim(strip_tags((string) $raw['benefits'])) : null;
        $location = trim((string) ($raw['location'] ?? $source->defaultOrganization?->location ?? 'Cambodia'));
        $sourceUrl = trim((string) ($raw['source_url'] ?? $raw['url'] ?? $raw['link'] ?? ''));

        if ($sourceUrl !== '') {
            $sourceUrl = Str::limit($this->resolveUrl($sourceUrl, $source->url), 255, '');
        }

        return [
            'title' => Str::limit($title, 255, ''),
            'description' => $description !== '' ? $description : null,
            'requirements' => $requirements !== '' ? $requirements : null,
            'benefits' => $benefits !== '' ? $benefits : null,
            'location' => $location !== '' ? Str::limit($location, 150, '') : 'Cambodia',
            'deadline' => $this->parseDate($raw['deadline'] ?? $raw['closing_date'] ?? null),
            'source_url' => $sourceUrl !== '' ? $sourceUrl : null,
            'status' => isset($raw['status']) ? (string) $raw['status'] : Opportunity::STATUS_DRAFT,
        ];
    }

    protected function parseDate(mixed $value): ?string
    {
        if (empty($value) || ! is_string($value)) {
            return null;
        }

        try {
            return Carbon::parse(trim($value))->toDateString();
        } catch (\Throwable) {
            return null;
        }
    }

    protected function resolveUrl(string $href, string $baseUrl): string
    {
        if ($href === '') {
            return '';
        }

        if (preg_match('#^https?://#i', $href)) {
            return $href;
        }

        $parts = parse_url($baseUrl);

        if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
            return $href;
        }

        $origin = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');

        if (str_starts_with($href, '//')) {
            return $parts['scheme'] . ':' . $href;
        }

        if (str_starts_with($href, '/')) {
            return $origin . $href;
        }

        return $origin . '/' . ltrim($href, '/');
    }

    protected function generateBaseSlug(string $title, ?string $sourceUrl): string
    {
        $slug = Str::slug(Str::limit($title, 200, ''));

        if ($slug === '') {
            $slug = 'opportunity-' . substr(md5($title . ($sourceUrl ?? '')), 0, 12);
        }

        return Str::limit($slug, 255, '');
    }

    protected function resolveCategoryId(OpportunitySource $source): int
    {
        if ($source->default_category_id) {
            return $source->default_category_id;
        }

        return Category::query()->value('id')
            ?? Category::firstOrCreate(
                ['slug' => 'general'],
                ['name' => 'General', 'description' => 'General career and academic opportunities.']
            )->id;
    }

    protected function resolveOrganizationId(OpportunitySource $source): int
    {
        if ($source->default_organization_id) {
            return $source->default_organization_id;
        }

        return Organization::query()->value('id')
            ?? Organization::firstOrCreate(
                ['name' => 'External Partner'],
                ['location' => 'Cambodia', 'description' => 'Imported external opportunity partner.']
            )->id;
    }

    protected function resolveCreatorId(): int
    {
        if (auth()->id()) {
            return (int) auth()->id();
        }

        $adminId = User::query()
            ->whereHas('role', fn ($q) => $q->where('name', Role::ADMIN))
            ->value('id');

        if ($adminId) {
            return (int) $adminId;
        }

        $anyUserId = User::query()->value('id');

        if ($anyUserId) {
            return (int) $anyUserId;
        }

        throw new \RuntimeException('No user exists to assign as creator for imported opportunities.');
    }
}
