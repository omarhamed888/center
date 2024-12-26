<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class StudentTransaction extends Model
{
    protected $table = 'student_transactions';

    protected $fillable = [
        'billing_month',
        'student_id',
        'group_id',
        'academic_year_id',
        'amount',
        'discounted',
        'paid',
        'remain',
        'payment_status_id',
        'payment_date'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('student_transactions.id', 'DESC'));
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id', 'id');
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
