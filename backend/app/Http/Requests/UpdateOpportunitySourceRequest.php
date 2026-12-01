<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOpportunitySourceRequest extends FormRequest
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
        $sourceId = $this->route('source')?->id ?? $this->route('source');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'url' => ['sometimes', 'required', 'url', 'max:255', Rule::unique('opportunity_sources', 'url')->ignore($sourceId)],
            'source_type' => ['sometimes', 'required', 'string', Rule::in(['json', 'rss', 'html'])],
            'default_category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'default_organization_id' => ['nullable', 'integer', 'exists:organizations,id'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
