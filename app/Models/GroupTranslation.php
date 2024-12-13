<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GroupTranslation extends Model
{
    public $fillable = ['group_id', 'name', 'locale'];
}
