<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DepartmentTranslation extends Model
{
    public $fillable = ['department_id', 'name', 'locale'];
}
