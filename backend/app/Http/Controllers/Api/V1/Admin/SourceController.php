<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOpportunitySourceRequest;
use App\Http\Requests\UpdateOpportunitySourceRequest;
use App\Http\Resources\OpportunitySourceResource;
use App\Models\OpportunitySource;
use App\Services\OpportunityCollectorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\Response;

class SourceController extends Controller
{
    /**
     * List all configured opportunity feed sources.
     */
    public function index(): AnonymousResourceCollection
    {
        $sources = OpportunitySource::query()
            ->with(['defaultCategory', 'defaultOrganization'])
            ->latest('created_at')
            ->get();

        return OpportunitySourceResource::collection($sources);
    }

    /**
     * Create a new opportunity feed source.
     */
    public function store(StoreOpportunitySourceRequest $request): JsonResponse
    {
        $source = OpportunitySource::create($request->validated());

        return response()->json([
            'message' => 'Opportunity source created successfully.',
            'data' => new OpportunitySourceResource($source->load(['defaultCategory', 'defaultOrganization'])),
        ], Response::HTTP_CREATED);
    }

    /**
     * Update an existing opportunity feed source.
     */
    public function update(UpdateOpportunitySourceRequest $request, OpportunitySource $source): JsonResponse
    {
        $source->update($request->validated());

        return response()->json([
            'message' => 'Opportunity source updated successfully.',
            'data' => new OpportunitySourceResource($source->load(['defaultCategory', 'defaultOrganization'])),
        ]);
    }

    /**
     * Delete an opportunity feed source.
     */
    public function destroy(OpportunitySource $source): JsonResponse
    {
        $source->delete();

        return response()->json([
            'message' => 'Opportunity source deleted successfully.',
        ]);
    }

    /**
     * Trigger synchronization for a single opportunity feed source.
     */
    public function sync(OpportunitySource $source, OpportunityCollectorService $collectorService): JsonResponse
    {
        $result = $collectorService->syncAll($source->id);

        return response()->json([
            'message' => empty($result['errors']) ? 'Source synced successfully.' : 'Source sync completed with errors.',
            'imported' => $result['imported'],
            'skipped' => $result['skipped'],
            'errors' => $result['errors'],
            'data' => new OpportunitySourceResource($source->fresh(['defaultCategory', 'defaultOrganization'])),
        ]);
    }

    /**
     * Trigger synchronization across all active opportunity feed sources.
     */
    public function syncAll(OpportunityCollectorService $collectorService): JsonResponse
    {
        $result = $collectorService->syncAll();

        return response()->json([
            'message' => empty($result['errors']) ? 'All active sources synced successfully.' : 'Source sync completed with errors.',
            'imported' => $result['imported'],
            'skipped' => $result['skipped'],
            'errors' => $result['errors'],
            'sources' => OpportunitySourceResource::collection($result['sources']),
        ]);
    }
}
