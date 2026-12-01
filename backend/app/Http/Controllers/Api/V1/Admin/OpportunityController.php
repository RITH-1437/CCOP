<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOpportunityRequest;
use App\Http\Requests\UpdateOpportunityRequest;
use App\Http\Resources\OpportunityResource;
use App\Models\Opportunity;
use App\Services\NotificationService;
use App\Services\OpportunityFilterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class OpportunityController extends Controller
{
    /**
     * List all opportunities across statuses with admin filtering and pagination.
     */
    public function index(Request $request, OpportunityFilterService $filterService): JsonResponse
    {
        $query = Opportunity::query()
            ->with(['category', 'organization'])
            ->withCount(['bookmarks', 'applications']);

        $filterService->apply(
            $query,
            $request->only([
                'q',
                'category',
                'organization_id',
                'location',
                'deadline_within',
                'open_only',
                'featured',
                'status',
                'sort',
            ]),
            true
        );

        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);
        $paginator = $query->paginate($perPage);

        return response()->json([
            'data' => OpportunityResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * Create a new opportunity and notify matching users when published.
     */
    public function store(StoreOpportunityRequest $request, NotificationService $notificationService): JsonResponse
    {
        $validated = $request->validated();
        $status = $validated['status'] ?? Opportunity::STATUS_DRAFT;

        $slug = ! empty($validated['slug'])
            ? $validated['slug']
            : $this->generateUniqueSlug($validated['title']);

        $opportunity = Opportunity::create([
            ...$validated,
            'slug' => $slug,
            'created_by' => $request->user()->id,
            'status' => $status,
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
            'published_at' => $status === Opportunity::STATUS_PUBLISHED ? now() : null,
        ]);

        if ($opportunity->status === Opportunity::STATUS_PUBLISHED) {
            $notificationService->notifyNewOpportunity($opportunity);
        }

        return response()->json([
            'message' => 'Opportunity created successfully.',
            'data' => new OpportunityResource(
                $opportunity->load(['category', 'organization'])->loadCount(['bookmarks', 'applications'])
            ),
        ], Response::HTTP_CREATED);
    }

    /**
     * Update an existing opportunity and dispatch notifications if newly published.
     */
    public function update(
        UpdateOpportunityRequest $request,
        Opportunity $opportunity,
        NotificationService $notificationService
    ): JsonResponse {
        $wasPublished = $opportunity->status === Opportunity::STATUS_PUBLISHED;
        $validated = $request->validated();

        if (array_key_exists('slug', $validated) && empty($validated['slug'])) {
            $validated['slug'] = $this->generateUniqueSlug(
                $validated['title'] ?? $opportunity->title,
                $opportunity->id
            );
        }

        $opportunity->fill($validated);

        if ($opportunity->status === Opportunity::STATUS_PUBLISHED && $opportunity->published_at === null) {
            $opportunity->published_at = now();
        }

        $opportunity->save();

        if (! $wasPublished && $opportunity->status === Opportunity::STATUS_PUBLISHED) {
            $notificationService->notifyNewOpportunity($opportunity);
        }

        return response()->json([
            'message' => 'Opportunity updated successfully.',
            'data' => new OpportunityResource(
                $opportunity->load(['category', 'organization'])->loadCount(['bookmarks', 'applications'])
            ),
        ]);
    }

    /**
     * Update only the publication status of an opportunity.
     */
    public function updateStatus(
        Request $request,
        Opportunity $opportunity,
        NotificationService $notificationService
    ): JsonResponse {
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(Opportunity::STATUSES)],
        ]);

        $wasPublished = $opportunity->status === Opportunity::STATUS_PUBLISHED;
        $opportunity->status = $validated['status'];

        if ($opportunity->status === Opportunity::STATUS_PUBLISHED && $opportunity->published_at === null) {
            $opportunity->published_at = now();
        }

        $opportunity->save();

        if (! $wasPublished && $opportunity->status === Opportunity::STATUS_PUBLISHED) {
            $notificationService->notifyNewOpportunity($opportunity);
        }

        return response()->json([
            'message' => 'Opportunity status updated successfully.',
            'data' => new OpportunityResource(
                $opportunity->load(['category', 'organization'])->loadCount(['bookmarks', 'applications'])
            ),
        ]);
    }

    /**
     * Delete an opportunity record.
     */
    public function destroy(Opportunity $opportunity): JsonResponse
    {
        $opportunity->delete();

        return response()->json([
            'message' => 'Opportunity deleted successfully.',
        ]);
    }

    /**
     * Generate a unique URL slug for an opportunity title.
     */
    private function generateUniqueSlug(string $title, ?int $ignoreId = null): string
    {
        $base = Str::slug(Str::limit($title, 200, ''));

        if ($base === '') {
            $base = 'opportunity';
        }

        $slug = $base;
        $counter = 2;

        while (
            Opportunity::query()
                ->where('slug', $slug)
                ->when($ignoreId !== null, fn ($q) => $q->whereKeyNot($ignoreId))
                ->exists()
        ) {
            $slug = Str::limit($base, 240, '') . '-' . $counter;
            $counter++;
        }

        return $slug;
    }
}
