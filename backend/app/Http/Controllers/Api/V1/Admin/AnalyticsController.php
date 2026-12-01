<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\AnalyticsService;
use Illuminate\Http\JsonResponse;

class AnalyticsController extends Controller
{
    /**
     * Return the platform analytics summary for administrators.
     */
    public function index(AnalyticsService $analyticsService): JsonResponse
    {
        return response()->json([
            'data' => $analyticsService->summary(),
        ]);
    }
}
