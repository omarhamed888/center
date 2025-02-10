<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class ExamEnrollmentGrades extends Model
{
    /** @use HasFactory<\Database\Factories\GradesFactory> */
    use HasFactory;

    protected $table = 'exam_enrollment_grades';

    public $fillable = ['exam_enrollments_id', 'grade_settings_id', 'min_value', 'max_value'];

    protected static function boot() 
    {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('exam_enrollment_grades.id', 'DESC'));
    }

    public function exam_enrollment()
    {
        return $this->belongsTo(ExamEnrollment::class, 'exam_enrollments_id', 'id');
    }

    public function grade_settings()
    {
        return $this->belongsTo(GradeSettings::class, 'grade_settings_id', 'id');
    }
}
