<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class HomeworkStatus extends Model implements TranslatableContract
{
    use Translatable, softDeletes;

    protected $table = 'homework_statuses';

    public $translationModel = 'App\Models\HomeworkStatusTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['active', 'color'];

    /*protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('homework_statuses.id', 'DESC'));
    }*/
}
