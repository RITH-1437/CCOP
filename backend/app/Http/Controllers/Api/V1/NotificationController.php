<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateNotificationPreferencesRequest;
use App\Http\Resources\NotificationResource;
use App\Models\Notification;
use App\Models\NotificationPreference;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class NotificationController extends Controller
{
    /**
     * List the authenticated user's notifications with optional unread filter.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $notifications = $user->notifications()
            ->when($request->boolean('unread_only'), fn ($q) => $q->where('is_read', false))
            ->latest('created_at')
            ->paginate($this->perPage($request));

        return NotificationResource::collection($notifications)->additional([
            'meta' => [
                'unread_count' => $user->notifications()->where('is_read', false)->count(),
            ],
        ]);
    }

    /**
     * Mark a single notification as read (ownership enforced via NotificationPolicy).
     */
    public function markRead(Notification $notification): JsonResponse
    {
        Gate::authorize('update', $notification);

        $notification->update(['is_read' => true]);

        return response()->json([
            'message' => 'Notification marked as read.',
            'data' => new NotificationResource($notification),
        ]);
    }

    /**
     * Mark all unread notifications for the authenticated user as read.
     */
    public function markAllRead(Request $request): JsonResponse
    {
        $updated = $request->user()
            ->notifications()
            ->where('is_read', false)
            ->update(['is_read' => true]);

        return response()->json([
            'message' => 'All notifications marked as read.',
            'updated_count' => $updated,
        ]);
    }

    /**
     * Retrieve the authenticated user's notification preferences.
     */
    public function preferences(Request $request): JsonResponse
    {
        $preferences = NotificationPreference::firstOrCreate(
            ['user_id' => $request->user()->id],
            [
                'email_enabled' => true,
                'system_enabled' => true,
                'telegram_enabled' => false,
                'telegram_chat_id' => null,
            ]
        );

        return response()->json([
            'data' => $preferences,
        ]);
    }

    /**
     * Update the authenticated user's notification preferences.
     */
    public function updatePreferences(UpdateNotificationPreferencesRequest $request): JsonResponse
    {
        $preferences = NotificationPreference::updateOrCreate(
            ['user_id' => $request->user()->id],
            $request->validated()
        );

        return response()->json([
            'message' => 'Notification preferences updated.',
            'data' => $preferences,
        ]);
    }
}
