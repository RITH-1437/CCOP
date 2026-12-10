<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreApplicationRequest;
use App\Http\Requests\UpdateApplicationRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\Opportunity;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class ApplicationController extends Controller
{
    /**
     * List applications submitted by the authenticated user (optionally filtered by status).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $status = $request->query('status');

        $applications = $request->user()
            ->applications()
            ->with(['opportunity.category', 'opportunity.organization'])
            ->when(
                is_string($status) && in_array($status, Application::STATUSES, true),
                fn ($q) => $q->where('status', $status)
            )
            ->latest('applied_at')
            ->paginate($this->perPage($request));

        return ApplicationResource::collection($applications);
    }

    /**
     * Submit a new application for a published opportunity (409 if already applied).
     */
    public function store(StoreApplicationRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();
        $opportunityId = (int) $validated['opportunity_id'];

        $alreadyApplied = Application::query()
            ->where('user_id', $user->id)
            ->where('opportunity_id', $opportunityId)
            ->exists();

        if ($alreadyApplied) {
            return response()->json([
                'message' => 'You have already applied to this opportunity.',
            ], Response::HTTP_CONFLICT);
        }

        $opportunity = Opportunity::query()->findOrFail($opportunityId);

        if ($opportunity->status !== Opportunity::STATUS_PUBLISHED) {
            return response()->json([
                'message' => 'This opportunity is not open for applications.',
            ], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $application = Application::create([
            'user_id' => $user->id,
            'opportunity_id' => $opportunityId,
            'status' => $validated['status'] ?? Application::STATUS_PENDING,
            'notes' => $validated['notes'] ?? null,
            'applied_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'message' => 'Application submitted successfully.',
            'data' => new ApplicationResource($application->load(['opportunity.category', 'opportunity.organization'])),
        ], Response::HTTP_CREATED);
    }

    /**
     * Update an existing application (ownership enforced via ApplicationPolicy).
     */
    public function update(UpdateApplicationRequest $request, Application $application): JsonResponse
    {
        Gate::authorize('update', $application);

        $validated = $request->validated();

        $application->fill($validated);
        $application->updated_at = now();
        $application->save();

        return response()->json([
            'message' => 'Application updated successfully.',
            'data' => new ApplicationResource($application->load(['opportunity.category', 'opportunity.organization'])),
        ]);
    }

    /**
     * Delete an application (ownership enforced via ApplicationPolicy).
     */
    public function destroy(Application $application): JsonResponse
    {
        Gate::authorize('delete', $application);

        $application->delete();

        return response()->json([
            'message' => 'Application deleted successfully.',
        ]);
    }
}
