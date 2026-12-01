<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrganizationResource;
use App\Models\Organization;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class OrganizationController extends Controller
{
    /**
     * List organizations with optional search query and published opportunity counts.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = trim((string) $request->query('q', ''));

        $organizations = Organization::query()
            ->when($search !== '', function (Builder $query) use ($search): void {
                $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search));
                $term = '%' . $escaped . '%';

                $query->where(function (Builder $sub) use ($term): void {
                    $sub->whereRaw('LOWER(name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(location, \'\')) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(description, \'\')) LIKE ?', [$term]);
                });
            })
            ->withCount(['opportunities' => fn ($q) => $q->published()])
            ->orderBy('name')
            ->get();

        return OrganizationResource::collection($organizations);
    }
}
