<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Casts\Attribute;

class TeacherTransaction extends Model
{
    use SoftDeletes;

    protected $table = 'teacher_transactions';

    protected $fillable = [
        'billing_month',
        'academic_year_id'
    ];

    protected $appends = ['total_amount', 'total_discounted', 'total_paid', 'total_bonus', 'total_total'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('teacher_transactions.billing_month', 'asc'));
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function transactions()
    {
        return $this->hasMany(TeacherTransactionDetail::class);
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

    protected function totalBonus(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->transactions()->sum('bonus')
        );
    }

    protected function totalTotal(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->transactions()->sum('total')
        );
    }
}
