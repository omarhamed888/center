<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class Type extends Model implements TranslatableContract
{
    use Translatable, softDeletes;

    protected $table = 'types';

    public $translationModel = 'App\Models\TypeTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['active'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('types.id', 'DESC'));
    }

    public function students()
    {
        return $this->hasMany(Student::class);
    }

}
