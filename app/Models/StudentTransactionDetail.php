<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use Illuminate\Database\Eloquent\SoftDeletes;
use App\Traits\VisibleToScopeTrait;
use OwenIt\Auditing\Contracts\Auditable;
use OwenIt\Auditing\Auditable as track;
use Modules\AdminRoleAuthModule\Models\Admin;
use Carbon\Carbon;

class StudentTransactionDetail extends Model implements Auditable
{
    use track, SoftDeletes, VisibleToScopeTrait;
    
    protected $table = 'student_transaction_details';

    protected $fillable = [
        'student_transaction_id',
        'student_id',
        'amount',
        'discounted',
        'paid',
        'remain',
        'payment_status_id',
        'payment_date'
    ];

    protected $casts = [
        'payment_date'  => 'datetime'
    ];

    protected $auditExclude = [
        'amount',
        'updated_at'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('student_transaction_details.id', 'DESC'));

        static::creating(function ($model) {
            if (is_null($model->payment_date)) {
                $model->payment_date = Carbon::now();
            }
        });

        static::deleting(function ($model) {
            if ($model->isForceDeleting()) {
                activity()
                    ->performedOn($model)
                    ->causedBy(auth()->user())
                    ->log('force deleted');
            } else {
                activity()
                    ->performedOn($model)
                    ->causedBy(auth()->user())
                    ->log('soft deleted');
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

        return in_array($event, ['created', 'updated', 'deleted']);
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id', 'id');
    }

    public function payment_status()
    {
        return $this->belongsTo(PaymentStatus::class, 'payment_status_id', 'id');
    }

    public function transaction()
    {
        return $this->belongsTo(StudentTransaction::class, 'student_transaction_id', 'id');
    }

    public function group()
    {
        return $this->hasOneThrough(
            Group::class,
            StudentTransaction::class, 
            'id', 
            'id', 
            'student_transaction_id', 
            'group_id' 
        );
    }

    public function academic_year()
    {
        return $this->hasOneThrough(
            AcademicYear::class,
            StudentTransaction::class,
            'id',
            'id',
            'student_transaction_id',
            'academic_year_id'
        );
    }
}
