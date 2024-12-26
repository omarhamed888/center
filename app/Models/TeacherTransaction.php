<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use Illuminate\Database\Eloquent\SoftDeletes;

class TeacherTransaction extends Model
{
    use SoftDeletes;

    protected $table = 'teacher_transactions';

    protected $fillable = [
        'billing_month',
        'academic_year_id'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('teacher_transactions.id', 'DESC'));
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function transactions()
    {
        return $this->hasMany(TeacherTransactionDetail::class);
    }
}
