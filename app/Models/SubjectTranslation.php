<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubjectTranslation extends Model
{
    public $fillable = ['subject_id', 'name', 'locale'];
}
