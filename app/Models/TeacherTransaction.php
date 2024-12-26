<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class TeacherTransaction extends Model
{
    protected $table = 'teacher_transactions';

    protected $fillable = [
        'billing_month',
        'teacher_id',
        'group_id',
        'academic_year_id',
        'amount',
        'discounted',
        'bonus',
        'paid',
        'payment_status_id',
        'payment_date'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('teacher_transactions.id', 'DESC'));
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function payment_status()
    {
        return $this->belongsTo(PaymentStatus::class, 'payment_status_id', 'id');
    }
}
