<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TypeTranslation extends Model
{
    public $fillable = ['type_id', 'name', 'locale'];
    
}
