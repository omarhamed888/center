<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClassroomTranslation extends Model
{
    public $fillable = ['classroom_id', 'name', 'locale'];
}
