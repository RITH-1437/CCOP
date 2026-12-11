<?php

namespace App\Http\Requests;

class UpdateSavedSearchRequest extends StoreSavedSearchRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $rules = parent::rules();

        $rules['name'] = ['sometimes', 'string', 'max:100'];
        $rules['filters'] = ['sometimes', 'array:' . implode(',', self::FILTER_KEYS)];

        return $rules;
    }
}
