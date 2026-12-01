<?php

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Route;

Route::get('/', function (): JsonResponse {
    return response()->json([
        'name' => 'Cambodia Career Opportunity Platform (CCOP) API',
        'status' => 'ok',
        'version' => 'v1',
    ]);
});
