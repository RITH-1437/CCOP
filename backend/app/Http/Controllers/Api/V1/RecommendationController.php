<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\OpportunityResource;
use App\Services\RecommendationService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class RecommendationController extends Controller
{
    /**
     * Return personalized opportunity recommendations for the authenticated user.
     */
    public function index(Request $request, RecommendationService $recommendationService): AnonymousResourceCollection
    {
        $limit = min(max((int) $request->integer('limit', 6), 1), 12);
        $recommendations = $recommendationService->forUser($request->user(), $limit);

        return OpportunityResource::collection($recommendations);
    }
}
