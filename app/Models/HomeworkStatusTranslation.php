<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HomeworkStatusTranslation extends Model
{
    public $fillable = ['homework_status_id', 'name', 'locale'];
}
