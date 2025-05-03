<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DailyStudyTranslation extends Model
{
    public $fillable = ['daily_study_id', 'name', 'locale'];
}
