<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;

class Subject extends Model implements TranslatableContract
{
    use Translatable, softDeletes, VisibleToScopeTrait;

    protected $table = 'subjects';

    public $translationModel = 'App\Models\SubjectTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['active', 'department_id', 'final_grade', 'grading_type'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('subjects.id', 'DESC'));
    }

    public function department()
    {
        return $this->belongsTo(Department::class, 'department_id', 'id');
    }

    public function groups()
    {
        return $this->hasMany(Group::class);
    }
  
    public function grades()
    {
        return $this->hasMany(Grade::class);
    }

}
