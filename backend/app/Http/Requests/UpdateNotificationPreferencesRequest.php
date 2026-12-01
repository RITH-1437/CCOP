<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateNotificationPreferencesRequest extends FormRequest
{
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
            'email_enabled' => ['sometimes', 'boolean'],
            'system_enabled' => ['sometimes', 'boolean'],
            'telegram_enabled' => ['sometimes', 'boolean'],
            'telegram_chat_id' => ['nullable', 'string', 'max:64'],
        ];
    }
}
