<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/**
 * @mixin \App\Models\User
 */
class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $role = $this->role;

        return [
            'id' => $this->id,
            'role_id' => $this->role_id,
            'role' => $role ? [
                'id' => $role->id,
                'name' => $role->name,
            ] : null,
            'full_name' => $this->full_name,
            'email' => $this->email,
            'phone' => $this->phone ?? '',
            'profile_photo' => $this->profile_photo,
            'profile_photo_url' => ! empty($this->profile_photo)
                ? Storage::disk('public')->url($this->profile_photo)
                : null,
            'resume' => $this->resume ?? '',
            'resume_url' => ! empty($this->resume)
                ? Storage::disk('public')->url($this->resume)
                : null,
            'bio' => $this->bio,
            'interests' => $this->interests ?? [],
            'is_admin' => $this->isAdmin(),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
