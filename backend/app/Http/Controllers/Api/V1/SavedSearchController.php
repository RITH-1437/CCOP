<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSavedSearchRequest;
use App\Http\Requests\UpdateSavedSearchRequest;
use App\Http\Resources\SavedSearchResource;
use App\Models\SavedSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class SavedSearchController extends Controller
{
    /**
     * List the authenticated user's saved searches.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $savedSearches = $request->user()
            ->savedSearches()
            ->latest('created_at')
            ->get();

        return SavedSearchResource::collection($savedSearches);
    }

    /**
     * Save the current opportunity filters for the authenticated user.
     */
    public function store(StoreSavedSearchRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $savedSearch = $request->user()->savedSearches()->create([
            'name' => $validated['name'],
            'filters' => $validated['filters'] ?? [],
            'notifications_enabled' => (bool) ($validated['notifications_enabled'] ?? true),
        ]);

        return response()->json([
            'message' => 'Saved search created successfully.',
            'data' => new SavedSearchResource($savedSearch),
        ], Response::HTTP_CREATED);
    }

    /**
     * Update a saved search (ownership enforced via SavedSearchPolicy).
     */
    public function update(UpdateSavedSearchRequest $request, SavedSearch $savedSearch): JsonResponse
    {
        Gate::authorize('update', $savedSearch);

        $validated = $request->validated();

        if (array_key_exists('filters', $validated)) {
            $validated['filters'] = $validated['filters'] ?? [];
        }

        $savedSearch->update($validated);

        return response()->json([
            'message' => 'Saved search updated successfully.',
            'data' => new SavedSearchResource($savedSearch),
        ]);
    }

    /**
     * Toggle (or explicitly set) alerts for a saved search.
     */
    public function toggleNotifications(Request $request, SavedSearch $savedSearch): JsonResponse
    {
        Gate::authorize('update', $savedSearch);

        $validated = $request->validate([
            'notifications_enabled' => ['sometimes', 'boolean'],
        ]);

        $enabled = array_key_exists('notifications_enabled', $validated)
            ? (bool) $validated['notifications_enabled']
            : ! $savedSearch->notifications_enabled;

        $savedSearch->update(['notifications_enabled' => $enabled]);

        return response()->json([
            'message' => $enabled
                ? 'Saved search alerts enabled.'
                : 'Saved search alerts disabled.',
            'data' => new SavedSearchResource($savedSearch),
        ]);
    }

    /**
     * Delete a saved search (ownership enforced via SavedSearchPolicy).
     */
    public function destroy(SavedSearch $savedSearch): JsonResponse
    {
        Gate::authorize('delete', $savedSearch);

        $savedSearch->delete();

        return response()->json([
            'message' => 'Saved search deleted successfully.',
        ]);
    }
}
