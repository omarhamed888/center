<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentStatusTranslation extends Model
{
    public $fillable = ['payment_status_id', 'name', 'locale'];
}
