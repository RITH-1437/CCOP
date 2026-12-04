<?php

namespace App\Http\Resources;

use App\Models\Opportunity;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Opportunity
 */
class OpportunityResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $sanctumUser = $request->user('sanctum');
        $isBookmarked = false;
        $userApplication = null;

        if ($sanctumUser !== null) {
            // Check for precomputed attribute (set by RecommendationService) or withExists (from index/show)
            if (array_key_exists('is_bookmarked', $this->resource->getAttributes())) {
                $isBookmarked = (bool) $this->is_bookmarked;
            } elseif ($this->relationLoaded('bookmarks')) {
                $isBookmarked = $this->bookmarks->contains('user_id', $sanctumUser->id);
            } else {
                // Avoid N+1 by checking if we have the is_bookmarked from withExists
                $isBookmarked = $this->bookmarks()->where('user_id', $sanctumUser->id)->exists();
            }

            $application = $this->relationLoaded('applications')
                ? $this->applications->firstWhere('user_id', $sanctumUser->id)
                : $this->applications()->where('user_id', $sanctumUser->id)->first();

            if ($application !== null) {
                $userApplication = [
                    'id' => $application->id,
                    'status' => $application->status,
                    'notes' => $application->notes,
                    'applied_at' => $application->applied_at?->toISOString(),
                    'updated_at' => $application->updated_at?->toISOString(),
                ];
            }
        }

        return [
            'id' => $this->id,
            'category_id' => $this->category_id,
            'organization_id' => $this->organization_id,
            'created_by' => $this->created_by,
            'title' => $this->title,
            'slug' => $this->slug,
            'description' => $this->description,
            'requirements' => $this->requirements,
            'benefits' => $this->benefits,
            'location' => $this->location,
            'deadline' => $this->deadline?->format('Y-m-d'),
            'source_url' => $this->source_url,
            'published_at' => $this->published_at?->toISOString(),
            'status' => $this->status,
            'is_featured' => (bool) $this->is_featured,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'category' => new CategoryResource($this->whenLoaded('category')),
            'organization' => new OrganizationResource($this->whenLoaded('organization')),
            'bookmarks_count' => (int) ($this->bookmarks_count ?? $this->bookmarks()->count()),
            'applications_count' => (int) ($this->applications_count ?? $this->applications()->count()),
            'is_bookmarked' => $isBookmarked,
            'user_application' => $userApplication,
        ];
    }
}
