<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class StudyClass extends Model implements TranslatableContract
{
    use Translatable, softDeletes;

    protected $table = 'study_classes';

    public $translationModel = 'App\Models\StudyClassTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['active'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('study_classes.id', 'DESC'));
    }

    public function groups()
    {
        return $this->hasMany(Group::class);
    }
}
