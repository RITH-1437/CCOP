<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOpportunitySourceRequest extends FormRequest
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
        return [
            'name' => ['required', 'string', 'max:150'],
            'url' => ['required', 'url', 'max:255', 'unique:opportunity_sources,url'],
            'source_type' => ['required', 'string', Rule::in(['json', 'rss', 'html'])],
            'default_category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'default_organization_id' => ['nullable', 'integer', 'exists:organizations,id'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
