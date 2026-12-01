<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CategoryController extends Controller
{
    /**
     * List all categories with published opportunity counts.
     */
    public function index(): AnonymousResourceCollection
    {
        $categories = Category::query()
            ->withCount(['opportunities' => fn ($q) => $q->published()])
            ->orderBy('name')
            ->get();

        return CategoryResource::collection($categories);
    }
}
