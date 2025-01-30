<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Admin;
use OwenIt\Auditing\Contracts\Auditable;
use OwenIt\Auditing\Auditable as track;
use OwenIt\Auditing\Models\Audit;
use App\Traits\VisibleToScopeTrait;
use Carbon\Carbon;

class TeacherTransactionDetail extends Model implements Auditable
{
    use track, SoftDeletes, VisibleToScopeTrait;

    protected $table = 'teacher_transaction_details';

    protected $fillable = [
        'teacher_transaction_id',
        'teacher_id',
        'group_id',
        'amount',
        'discounted',
        'bonus',
        'paid',
        'total',
        'payment_status_id',
        'payment_date',
        'payment_type',
        'subject_id'
    ];

    protected $casts = [
        'payment_date'  => 'datetime'
    ];

    protected $auditExclude = [
        'amount',
        'updated_at',
        'teacher_transaction_id',
        'teacher_id',
        'total',
        'payment_date',
        'group_id',
        'payment_type',
        'subject_id',
        'id'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('teacher_transaction_details.id', 'DESC'));

        static::creating(function ($model) {
            if (is_null($model->payment_date)) {
                $model->payment_date = Carbon::now();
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

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }

    public function payment_status()
    {
        return $this->belongsTo(PaymentStatus::class, 'payment_status_id', 'id');
    }

    public function transaction()
    {
        return $this->belongsTo(TeacherTransaction::class, 'teacher_transaction_id', 'id');
    }
}
