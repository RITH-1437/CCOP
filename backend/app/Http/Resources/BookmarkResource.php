<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\Bookmark
 */
class BookmarkResource extends JsonResource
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
            'created_at' => $this->created_at?->toISOString(),
            'opportunity' => new OpportunityResource($this->whenLoaded('opportunity')),
        ];
    }
}
