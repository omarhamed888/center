<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class Finance extends Model
{
    /** @use HasFactory<\Database\Factories\FinanceFactory> */
    use HasFactory, softDeletes;

    protected $table = 'finances';

    public $fillable = ['expenses_type_id', 'value', 'note', 'finance_date'];

    protected $attributes = [
        'finance_date' => null,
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

    public function expenses_type()
    {
        return $this->belongsTo(ExpensesType::class, 'expenses_type_id', 'id');
    }

}
