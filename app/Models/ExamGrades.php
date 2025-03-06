<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;

class ExamGrades extends Model
{
    /** @use HasFactory<\Database\Factories\ExamGradesFactory> */
    use HasFactory, VisibleToScopeTrait;

    protected $table = 'exam_grades';

    protected $fillable = [
        'test_id',
        'student_id',
        'grade',
        'academic_year_id',
        'attend',
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('exam_grades.id', 'DESC'));
    }

    public function exam_enrollment()
    {
        return $this->belongsTo(ExamEnrollment::class, 'test_id', 'id');
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id', 'id');
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }
    
}
