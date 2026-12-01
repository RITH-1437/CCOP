<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\Application
 */
class ApplicationResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'opportunity_id' => $this->opportunity_id,
            'status' => $this->status,
            'notes' => $this->notes,
            'applied_at' => $this->applied_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'opportunity' => new OpportunityResource($this->whenLoaded('opportunity')),
            'user' => new UserResource($this->whenLoaded('user')),
        ];
    }
}
