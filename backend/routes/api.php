<?php

use App\Http\Controllers\Api\V1\Admin\AnalyticsController;
use App\Http\Controllers\Api\V1\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\V1\Admin\OpportunityController as AdminOpportunityController;
use App\Http\Controllers\Api\V1\Admin\OrganizationController as AdminOrganizationController;
use App\Http\Controllers\Api\V1\Admin\SourceController as AdminSourceController;
use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\ApplicationController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BookmarkController;
use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\OpportunityController;
use App\Http\Controllers\Api\V1\OrganizationController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\RecommendationController;
use App\Http\Controllers\Api\V1\SavedSearchController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // Public authentication endpoints
    Route::post('auth/register', [AuthController::class, 'register']);
    Route::post('auth/login', [AuthController::class, 'login']);

    // Public catalog endpoints
    Route::get('opportunities', [OpportunityController::class, 'index']);
    Route::get('opportunities/stats', [OpportunityController::class, 'stats']);
    Route::get('opportunities/{slug}', [OpportunityController::class, 'show']);
    Route::get('categories', [CategoryController::class, 'index']);
    Route::get('organizations', [OrganizationController::class, 'index']);

    // Authenticated user endpoints
    Route::middleware('auth:sanctum')->group(function (): void {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('auth/me', [AuthController::class, 'me']);

        Route::put('profile', [ProfileController::class, 'update']);
        Route::post('profile/avatar', [ProfileController::class, 'uploadAvatar']);
        Route::post('profile/resume', [ProfileController::class, 'uploadResume']);
        Route::put('profile/password', [ProfileController::class, 'updatePassword']);

        Route::get('recommendations', [RecommendationController::class, 'index']);

        Route::get('bookmarks', [BookmarkController::class, 'index']);
        Route::post('bookmarks/toggle', [BookmarkController::class, 'toggle']);
        Route::delete('bookmarks/{opportunity}', [BookmarkController::class, 'destroy']);

        Route::get('saved-searches', [SavedSearchController::class, 'index']);
        Route::post('saved-searches', [SavedSearchController::class, 'store']);
        Route::put('saved-searches/{savedSearch}', [SavedSearchController::class, 'update']);
        Route::patch('saved-searches/{savedSearch}', [SavedSearchController::class, 'update']);
        Route::delete('saved-searches/{savedSearch}', [SavedSearchController::class, 'destroy']);
        Route::patch('saved-searches/{savedSearch}/notifications', [SavedSearchController::class, 'toggleNotifications']);

        Route::get('applications', [ApplicationController::class, 'index']);
        Route::post('applications', [ApplicationController::class, 'store']);
        Route::put('applications/{application}', [ApplicationController::class, 'update']);
        Route::patch('applications/{application}', [ApplicationController::class, 'update']);
        Route::delete('applications/{application}', [ApplicationController::class, 'destroy']);

        Route::get('notifications', [NotificationController::class, 'index']);
        Route::patch('notifications/{notification}/read', [NotificationController::class, 'markRead']);
        Route::post('notifications/read-all', [NotificationController::class, 'markAllRead']);
        Route::get('notifications/preferences', [NotificationController::class, 'preferences']);
        Route::put('notifications/preferences', [NotificationController::class, 'updatePreferences']);

        // Admin-only endpoints
        Route::prefix('admin')->middleware('admin')->group(function (): void {
            Route::get('analytics', [AnalyticsController::class, 'index']);
            Route::get('analytics/export', [AnalyticsController::class, 'export']);

            Route::get('opportunities', [AdminOpportunityController::class, 'index']);
            Route::post('opportunities', [AdminOpportunityController::class, 'store']);
            Route::put('opportunities/{opportunity}', [AdminOpportunityController::class, 'update']);
            Route::patch('opportunities/{opportunity}', [AdminOpportunityController::class, 'update']);
            Route::patch('opportunities/{opportunity}/status', [AdminOpportunityController::class, 'updateStatus']);
            Route::delete('opportunities/{opportunity}', [AdminOpportunityController::class, 'destroy']);

            Route::post('categories', [AdminCategoryController::class, 'store']);
            Route::put('categories/{category}', [AdminCategoryController::class, 'update']);
            Route::patch('categories/{category}', [AdminCategoryController::class, 'update']);
            Route::delete('categories/{category}', [AdminCategoryController::class, 'destroy']);

            Route::post('organizations', [AdminOrganizationController::class, 'store']);
            Route::put('organizations/{organization}', [AdminOrganizationController::class, 'update']);
            Route::patch('organizations/{organization}', [AdminOrganizationController::class, 'update']);
            Route::delete('organizations/{organization}', [AdminOrganizationController::class, 'destroy']);

            Route::get('users', [AdminUserController::class, 'index']);
            Route::patch('users/{user}/role', [AdminUserController::class, 'updateRole']);

            Route::get('sources', [AdminSourceController::class, 'index']);
            Route::post('sources', [AdminSourceController::class, 'store']);
            Route::put('sources/{source}', [AdminSourceController::class, 'update']);
            Route::patch('sources/{source}', [AdminSourceController::class, 'update']);
            Route::delete('sources/{source}', [AdminSourceController::class, 'destroy']);
            Route::post('sources/sync', [AdminSourceController::class, 'syncAll']);
            Route::post('sources/{source}/sync', [AdminSourceController::class, 'sync']);
        });
    });
});
