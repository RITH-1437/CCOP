<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOrganizationRequest;
use App\Http\Requests\UpdateOrganizationRequest;
use App\Http\Resources\OrganizationResource;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

class OrganizationController extends Controller
{
    /**
     * Create a new partner organization.
     */
    public function store(StoreOrganizationRequest $request): JsonResponse
    {
        $organization = Organization::create($request->validated());

        return response()->json([
            'message' => 'Organization created successfully.',
            'data' => new OrganizationResource($organization),
        ], Response::HTTP_CREATED);
    }

    /**
     * Update an existing partner organization.
     */
    public function update(UpdateOrganizationRequest $request, Organization $organization): JsonResponse
    {
        $organization->update($request->validated());

        return response()->json([
            'message' => 'Organization updated successfully.',
            'data' => new OrganizationResource($organization),
        ]);
    }

    /**
     * Delete an organization only if no opportunities belong to it.
     */
    public function destroy(Organization $organization): JsonResponse
    {
        if ($organization->opportunities()->exists()) {
            return response()->json([
                'message' => 'Cannot delete organization because opportunities are assigned to it.',
            ], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $organization->delete();

        return response()->json([
            'message' => 'Organization deleted successfully.',
        ]);
    }
}
