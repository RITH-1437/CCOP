<?php

namespace App\Models;

use Database\Factories\OpportunitySourceFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OpportunitySource extends Model
{
    /** @use HasFactory<OpportunitySourceFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'url',
        'source_type',
        'default_category_id',
        'default_organization_id',
        'is_active',
        'last_synced_at',
        'last_status',
        'last_imported_count',
        'last_error',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'last_synced_at' => 'datetime',
            'last_imported_count' => 'integer',
        ];
    }

    /**
     * Get the default category assigned to imported opportunities.
     */
    public function defaultCategory(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'default_category_id');
    }

    /**
     * Get the default organization assigned to imported opportunities.
     */
    public function defaultOrganization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'default_organization_id');
    }
}
