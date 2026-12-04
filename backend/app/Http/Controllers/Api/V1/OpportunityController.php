<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\OpportunityResource;
use App\Models\Category;
use App\Models\Opportunity;
use App\Models\Organization;
use App\Services\OpportunityFilterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class OpportunityController extends Controller
{
    /**
     * List published opportunities with search, filtering, sorting, and pagination.
     */
    public function index(Request $request, OpportunityFilterService $filterService): JsonResponse
    {
        $query = Opportunity::query()
            ->published()
            ->with(['category', 'organization'])
            ->withCount(['bookmarks', 'applications']);

        if ($sanctumUser = $request->user('sanctum')) {
            $query->withExists([
                'bookmarks as is_bookmarked' => fn ($q) => $q->where('user_id', $sanctumUser->id),
            ])->with([
                'applications' => fn ($q) => $q->where('user_id', $sanctumUser->id),
            ]);
        }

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
                'sort',
            ]),
            false
        );

        $perPage = min(max((int) $request->integer('per_page', 12), 1), 50);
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
     * Show a single opportunity by slug (non-published visible only to admins).
     */
    public function show(Request $request, string $slug): OpportunityResource
    {
        $query = Opportunity::query()
            ->where('slug', $slug)
            ->with(['category', 'organization'])
            ->withCount(['bookmarks', 'applications']);

        if ($sanctumUser = $request->user('sanctum')) {
            $query->withExists([
                'bookmarks as is_bookmarked' => fn ($q) => $q->where('user_id', $sanctumUser->id),
            ])->with([
                'applications' => fn ($q) => $q->where('user_id', $sanctumUser->id),
            ]);
        }

        $opportunity = $query->firstOrFail();

        if ($opportunity->status !== Opportunity::STATUS_PUBLISHED && ! $request->user('sanctum')?->isAdmin()) {
            abort(Response::HTTP_NOT_FOUND, 'Opportunity not found.');
        }

        return new OpportunityResource($opportunity);
    }

    /**
     * Return public platform opportunity statistics.
     */
    public function stats(): JsonResponse
    {
        return response()->json([
            'data' => [
                'total_opportunities' => Opportunity::query()->published()->count(),
                'open_opportunities' => Opportunity::query()->active()->count(),
                'featured_opportunities' => Opportunity::query()->active()->where('is_featured', true)->count(),
                'total_organizations' => Organization::query()->count(),
                'total_categories' => Category::query()->count(),
            ],
        ]);
    }
}
