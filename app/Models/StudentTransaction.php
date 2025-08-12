<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Casts\Attribute;

class StudentTransaction extends Model
{
    use SoftDeletes;

    protected $table = 'student_transactions';

    protected $fillable = [
        'billing_month',
        'group_id',
        'academic_year_id'
    ];

    protected $appends = ['total_amount', 'total_discounted', 'total_paid', 'total_remain'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('student_transactions.billing_month', 'desc'));
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function transactions()
    {
        return $this->hasMany(StudentTransactionDetail::class);
    }

    protected function totalAmount(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->transactions()->sum('amount')
        );
    }

    protected function totalDiscounted(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->transactions()->sum('discounted')
        );
    }

    protected function totalPaid(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->transactions()->sum('paid')
        );
    }

    protected function totalRemain(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->transactions()->sum('remain')
        );
    }

}
