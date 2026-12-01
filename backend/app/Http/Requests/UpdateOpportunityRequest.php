<?php

namespace App\Http\Requests;

use App\Models\Opportunity;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOpportunityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $opportunityId = $this->route('opportunity')?->id ?? $this->route('opportunity');

        return [
            'category_id' => ['sometimes', 'required', 'integer', 'exists:categories,id'],
            'organization_id' => ['sometimes', 'required', 'integer', 'exists:organizations,id'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['sometimes', 'nullable', 'string', 'max:255', Rule::unique('opportunities', 'slug')->ignore($opportunityId)],
            'description' => ['nullable', 'string'],
            'requirements' => ['nullable', 'string'],
            'benefits' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:150'],
            'deadline' => ['nullable', 'date'],
            'source_url' => ['nullable', 'url', 'max:255'],
            'status' => ['sometimes', 'required', 'string', Rule::in(Opportunity::STATUSES)],
            'is_featured' => ['sometimes', 'boolean'],
        ];
    }
}
