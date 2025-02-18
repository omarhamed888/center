<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;
use Storage;

class ExamEnrollment extends Model
{
    /** @use HasFactory<\Database\Factories\ExamEnrollmentFactory> */
    use HasFactory, VisibleToScopeTrait;

    protected $table = 'exam_enrollments';

    protected $fillable = [
        'name',
        'image',
        'test_date',
        'group_id',
        'academic_year_id',
        'teacher_id',
        'subject_id',
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('exam_enrollments.name', 'asc'));

        static::creating(function ($model) {
            if (is_null($model->test_date)) {
                $model->test_date = now()->toDateString();
            }
        });
    }

    public function getImageAttribute($value)
    {
        if (!empty($value) && Storage::disk('public')->exists($value)) {
            return Storage::disk('public')->url($value);
        }

        return asset('assets/admin/images/no-image.jpg');
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }

    public function student_grade()
    {
        return $this->hasMany(ExamGrades::class, 'test_id', 'id');
    }

    public function exame_enrollment_grades()
    {
        return $this->hasMany(ExamEnrollmentGrades::class, 'exam_enrollments_id', 'id');
    }

    public function grades()
    {
        return $this->hasMany(ExamEnrollmentGrades::class, 'exam_enrollments_id', 'id');
    }

    public function groupTeacherSubject()
    {
        return $this->hasOne(GroupTeacherSubject::class, 'subject_id', 'subject_id');
    }
}
