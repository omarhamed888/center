<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GradeSettingTranslation extends Model
{
    public $fillable = ['grade_settings_id', 'name', 'locale'];
}
