<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AcademicYearTranslation extends Model
{
    public $fillable = ['academic_year_id', 'name', 'locale'];
}
