<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin \App\Models\OpportunitySource
 */
class OpportunitySourceResource extends JsonResource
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
            'name' => $this->name,
            'url' => $this->url,
            'source_type' => $this->source_type,
            'default_category_id' => $this->default_category_id,
            'default_organization_id' => $this->default_organization_id,
            'is_active' => (bool) $this->is_active,
            'last_synced_at' => $this->last_synced_at?->toISOString(),
            'last_status' => $this->last_status,
            'last_imported_count' => (int) $this->last_imported_count,
            'last_error' => $this->last_error,
            'default_category' => new CategoryResource($this->whenLoaded('defaultCategory')),
            'default_organization' => new OrganizationResource($this->whenLoaded('defaultOrganization')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
