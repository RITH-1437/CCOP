<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreSavedSearchRequest extends FormRequest
{
    /**
     * Filter keys supported by OpportunityFilterService and the opportunity listing UI.
     *
     * @var list<string>
     */
    public const FILTER_KEYS = [
        'q',
        'category',
        'category_id',
        'organization_id',
        'location',
        'deadline_within',
        'deadline_window',
        'open_only',
        'featured',
        'is_featured',
        'sort',
    ];

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'filters' => ['nullable', 'array:' . implode(',', self::FILTER_KEYS)],
            'filters.q' => ['nullable', 'string', 'max:200'],
            'filters.category' => ['nullable', 'string', 'max:100'],
            'filters.category_id' => ['nullable', 'integer', 'min:1'],
            'filters.organization_id' => ['nullable', 'integer', 'min:1'],
            'filters.location' => ['nullable', 'string', 'max:150'],
            'filters.deadline_within' => ['nullable', 'integer', 'min:0', 'max:365'],
            'filters.deadline_window' => ['nullable', 'in:open,7,14,30'],
            'filters.open_only' => ['nullable', 'boolean'],
            'filters.featured' => ['nullable', 'boolean'],
            'filters.is_featured' => ['nullable', 'boolean'],
            'filters.sort' => ['nullable', 'in:latest,deadline,popular'],
            'notifications_enabled' => ['sometimes', 'boolean'],
        ];
    }
}
