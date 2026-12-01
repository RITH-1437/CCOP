<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePasswordRequest;
use App\Http\Requests\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ProfileController extends Controller
{
    /**
     * Update authenticated user's profile attributes.
     */
    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        if (array_key_exists('phone', $data) && $data['phone'] === null) {
            $data['phone'] = '';
        }

        $user->update($data);

        return response()->json([
            'message' => 'Profile updated successfully.',
            'user' => new UserResource($user->fresh('role')),
        ]);
    }

    /**
     * Upload and replace the user's avatar image on the public disk.
     */
    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpeg,png,jpg,webp', 'max:2048'],
        ]);

        $user = $request->user();

        if (! empty($user->profile_photo) && Storage::disk('public')->exists($user->profile_photo)) {
            Storage::disk('public')->delete($user->profile_photo);
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $user->update(['profile_photo' => $path]);

        return response()->json([
            'message' => 'Avatar uploaded successfully.',
            'profile_photo' => $path,
            'profile_photo_url' => Storage::disk('public')->url($path),
            'user' => new UserResource($user->fresh('role')),
        ]);
    }

    /**
     * Upload and replace the user's resume document (pdf, doc, docx; max 5MB).
     */
    public function uploadResume(Request $request): JsonResponse
    {
        $request->validate([
            'resume' => ['required', 'file', 'mimes:pdf,doc,docx', 'max:5120'],
        ]);

        $user = $request->user();

        if (! empty($user->resume) && Storage::disk('public')->exists($user->resume)) {
            Storage::disk('public')->delete($user->resume);
        }

        $path = $request->file('resume')->store('resumes', 'public');
        $user->update(['resume' => $path]);

        return response()->json([
            'message' => 'Resume uploaded successfully.',
            'resume' => $path,
            'resume_url' => Storage::disk('public')->url($path),
            'user' => new UserResource($user->fresh('role')),
        ]);
    }

    /**
     * Update the authenticated user's password after verifying current password.
     */
    public function updatePassword(UpdatePasswordRequest $request): JsonResponse
    {
        $request->user()->update([
            'password' => $request->validated('password'),
        ]);

        return response()->json([
            'message' => 'Password updated successfully.',
        ]);
    }
}
