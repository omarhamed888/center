<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class GradeSettings extends Model implements TranslatableContract
{
    use Translatable, softDeletes;

    protected $table = 'grade_settings';

    public $translationModel = 'App\Models\GradeSettingTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['active', 'color', 'value'];
}
