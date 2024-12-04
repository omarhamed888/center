<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class Department extends Model implements TranslatableContract
{
    use Translatable, softDeletes;
    
    protected $table = 'departments';

    public $translationModel = 'App\Models\DepartmentTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['active'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('departments.id', 'DESC'));
    }

    public function subjects()
    {
        return $this->hasMany(Subject::class);
    }
}
