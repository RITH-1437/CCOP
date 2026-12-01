<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookmarkResource;
use App\Models\Bookmark;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\Response;

class BookmarkController extends Controller
{
    /**
     * List the authenticated user's bookmarked opportunities.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $bookmarks = $request->user()
            ->bookmarks()
            ->with(['opportunity.category', 'opportunity.organization'])
            ->latest('created_at')
            ->get();

        return BookmarkResource::collection($bookmarks);
    }

    /**
     * Toggle a bookmark for the given opportunity_id.
     */
    public function toggle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'opportunity_id' => ['required', 'integer', 'exists:opportunities,id'],
        ]);

        $userId = $request->user()->id;
        $opportunityId = (int) $validated['opportunity_id'];

        $existing = Bookmark::query()
            ->where('user_id', $userId)
            ->where('opportunity_id', $opportunityId)
            ->first();

        if ($existing !== null) {
            $existing->delete();

            return response()->json([
                'bookmarked' => false,
                'message' => 'Bookmark removed.',
            ]);
        }

        $bookmark = Bookmark::create([
            'user_id' => $userId,
            'opportunity_id' => $opportunityId,
            'created_at' => now(),
        ]);

        return response()->json([
            'bookmarked' => true,
            'message' => 'Opportunity bookmarked.',
            'data' => new BookmarkResource($bookmark->load(['opportunity.category', 'opportunity.organization'])),
        ], Response::HTTP_CREATED);
    }

    /**
     * Remove a bookmark by opportunity_id for the authenticated user.
     */
    public function destroy(Request $request, int $opportunity): JsonResponse
    {
        $deleted = Bookmark::query()
            ->where('user_id', $request->user()->id)
            ->where('opportunity_id', $opportunity)
            ->delete();

        if ($deleted === 0) {
            return response()->json([
                'message' => 'Bookmark not found.',
            ], Response::HTTP_NOT_FOUND);
        }

        return response()->json([
            'message' => 'Bookmark removed.',
        ]);
    }
}
