<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use Illuminate\Database\Eloquent\SoftDeletes;
use App\Traits\VisibleToScopeTrait;

class TeacherTransactionDetail extends Model
{
    use SoftDeletes, VisibleToScopeTrait;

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
        'payment_date'
    ];

    protected $casts = [
        'payment_date'  => 'datetime'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('teacher_transaction_details.id', 'DESC'));
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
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
