<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class UserController extends Controller
{
    /**
     * List registered users with optional search and role filters.
     */
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('q', ''));
        $role = $request->query('role');

        $query = User::query()
            ->with('role')
            ->when($search !== '', function (Builder $builder) use ($search): void {
                $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search));
                $term = '%' . $escaped . '%';

                $builder->where(function (Builder $sub) use ($term): void {
                    $sub->whereRaw('LOWER(full_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(email) LIKE ?', [$term]);
                });
            })
            ->when(! empty($role), function (Builder $builder) use ($role): void {
                if (is_numeric($role)) {
                    $builder->where('role_id', (int) $role);
                } else {
                    $builder->whereHas('role', fn (Builder $r) => $r->where('name', $role));
                }
            })
            ->latest('created_at');

        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);
        $paginator = $query->paginate($perPage);

        return response()->json([
            'data' => UserResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * Update a user's assigned role.
     */
    public function updateRole(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'role_id' => ['required_without:role', 'integer', 'exists:roles,id'],
            'role' => ['required_without:role_id', 'string', 'exists:roles,name'],
        ]);

        $targetRole = ! empty($validated['role_id'])
            ? Role::findOrFail($validated['role_id'])
            : Role::where('name', $validated['role'])->firstOrFail();

        if ($user->id === $request->user()->id && $targetRole->id !== $user->role_id) {
            return response()->json([
                'message' => 'You cannot modify your own role.',
            ], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $user->update(['role_id' => $targetRole->id]);

        return response()->json([
            'message' => 'User role updated successfully.',
            'data' => new UserResource($user->fresh('role')),
        ]);
    }
}
