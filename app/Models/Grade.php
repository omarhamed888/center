<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class Grade extends Model
{
    /** @use HasFactory<\Database\Factories\GradesFactory> */
    use HasFactory, Translatable;

    protected $table = 'grades';

    public $translationModel = 'App\Models\GradeTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['subject_id', 'color', 'min_value', 'max_value'];

    protected static function boot() 
    {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('grades.id', 'DESC'));
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }
}
