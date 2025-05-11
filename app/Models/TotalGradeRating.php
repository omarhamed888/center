<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class TotalGradeRating extends Model
{
    use HasFactory;

    protected $table = 'total_grade_ratings';

    public $fillable = ['total_grades_id', 'grade_settings_id', 'min_value', 'max_value'];

    protected static function boot() 
    {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('total_grade_ratings.id', 'DESC'));
    }

    public function total_grades()
    {
        return $this->belongsTo(TotalGrades::class, 'total_grades_id', 'id');
    }

    public function grade_settings()
    {
        return $this->belongsTo(GradeSettings::class, 'grade_settings_id', 'id');
    }
}