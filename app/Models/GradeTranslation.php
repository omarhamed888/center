<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GradeTranslation extends Model
{
    public $fillable = ['grade_id', 'locale', 'name'];
}
