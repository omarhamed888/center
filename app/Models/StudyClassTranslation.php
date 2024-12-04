<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudyClassTranslation extends Model
{
    public $fillable = ['study_class_id', 'name', 'locale'];
}
