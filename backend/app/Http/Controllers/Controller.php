<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\Request;

abstract class Controller
{
    use AuthorizesRequests;

    /**
     * Resolve a safe page size from the `per_page` query parameter.
     */
    protected function perPage(Request $request, int $default = 15, int $max = 100): int
    {
        $value = $request->query('per_page', $default);

        if (! is_numeric($value)) {
            return $default;
        }

        return max(1, min($max, (int) $value));
    }
}
