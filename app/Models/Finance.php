<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use OwenIt\Auditing\Contracts\Auditable;
use OwenIt\Auditing\Auditable as track;
use OwenIt\Auditing\Models\Audit;
use Modules\AdminRoleAuthModule\Models\Admin;

class Finance extends Model implements Auditable
{
    /** @use HasFactory<\Database\Factories\FinanceFactory> */
    use track, HasFactory, softDeletes;

    protected $table = 'finances';

    public $fillable = ['expenses_type_id', 'value', 'note', 'finance_date'];

    protected $attributes = [
        'finance_date' => null,
    ];

    protected $auditExclude = [
        'id'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('finances.id', 'DESC'));

        static::creating(function ($model) {
            if (is_null($model->finance_date)) {
                $model->finance_date = now()->toDateString();
            }
        });
    }

    public function resolveUser()
    {
        $user = auth()->user();
        return $user instanceof Admin ? $user : null;
    }

    protected $auditEvents = [
        'created',
        'updated',
        'deleted',
    ];

    public function isActuallyDirty(): bool
    {
        $excludedFields = $this->auditExclude ?? [];

        $dirtyFields = array_keys($this->getDirty());

        foreach ($dirtyFields as $field) {
            if (!in_array($field, $excludedFields)) {
                return true;
            }
        }

        return false;
    }

    protected function isEventAuditable(?string $event): bool
    {
        if (is_null($event)) {
            return false;
        }

        if ($event === 'updated') {
            return $this->isActuallyDirty();
        }

        return in_array($event, $this->auditEvents);
    }

    public function expenses_type()
    {
        return $this->belongsTo(ExpensesType::class, 'expenses_type_id', 'id');
    }

}
