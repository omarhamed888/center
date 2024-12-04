<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentBehaviorTranslation extends Model
{
    public $fillable = ['student_behavior_id', 'name', 'locale'];
}
