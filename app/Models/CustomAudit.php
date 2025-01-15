<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use OwenIt\Auditing\Models\Audit as BaseAudit;
use App\Models\PaymentStatus;
use App\Models\ExpensesType;

class CustomAudit extends BaseAudit
{
    protected $appends = ['custom_name', 'new_status', 'old_status', 'replacable_fields', 'admin_name'];

    public function getReplacableFieldsAttribute()
    {
        return ['payment_status_id', 'expenses_type_id'];
    }

    public function getModelData()
    {
        $model = new $this->auditable_type;
        return $model->withTrashed()->findOrFail($this->auditable_id);
    }

    public function getAdminNameAttribute()
    {
        return $this->user->name;
    }

    public function getCustomNameAttribute()
    {
        $query = $this->getModelData();
        if ($this->auditable_type == 'App\Models\StudentTransactionDetail')
            return $query->student->name;
        elseif ($this->auditable_type == 'App\Models\StudentTransactionDetail')
            return $query->teacher->name;
        else 
            return '-';
    }

    public function getNewStatusAttribute()
    {
        if ($this->auditable_type != 'App\Models\Finance') {
            if (isset($this->new_values['payment_status_id']))
                return PaymentStatus::findOrFail($this->new_values['payment_status_id'])->name;
            else
                return '-';
        } else {
            if (isset($this->new_values['expenses_type_id']))
                return ExpensesType::findOrFail($this->new_values['expenses_type_id'])->name;
            else
                return '-';
        }
    }

    public function getOldStatusAttribute()
    {
        if ($this->auditable_type != 'App\Models\Finance') {
            if (isset($this->old_values['payment_status_id']))
                return PaymentStatus::findOrFail($this->old_values['payment_status_id'])->name;
            else
                return '-';
        } else {
            if (isset($this->old_values['expenses_type_id']))
                return ExpensesType::findOrFail($this->old_values['expenses_type_id'])->name;
            else
                return '-';
        }
    }

}
