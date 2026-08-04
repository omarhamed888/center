<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class Group extends Model implements TranslatableContract
{
    /** @use HasFactory<\Database\Factories\GroupFactory> */
    use HasFactory, Translatable, softDeletes;

    protected $table = 'groups';

    public $translationModel = 'App\Models\GroupTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = [
        'active',
        'academic_year_id',
        'study_class_id',
        'classroom_id',
        'payment_student',
        'student_number',
        'session_number',
    ];

    protected $appends = ['remain'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('groups.id', 'DESC'));
    }

    public function study_class()
    {
        return $this->belongsTo(StudyClass::class, 'study_class_id', 'id');
    }

    /*public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    }*/

    public function classroom()
    {
        return $this->belongsTo(Classroom::class, 'classroom_id', 'id');
    }

    public function student_group()
    {
        return $this->hasMany(StudentGroup::class, 'group_id', 'id');
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function group_schedule()
    {
        return $this->hasMany(GroupSchedule::class);
    }

    public function getRemainAttribute()
    {
        $activeEnrollments = $this->student_group()
            ->where('student_groups.academic_year_id', $this->academic_year_id)
            ->whereHas('student')
            ->count();

        return $this->student_number - $activeEnrollments;
    }

    public function students()
    {
        return $this->hasManyThrough(Student::class, StudentGroup::class, 'group_id', 'id', 'id', 'student_id');
    }

    public function student_transactions()
    {
        return $this->hasMany(StudentTransaction::class);
    }

    public function group_sessions()
    {
        return $this->hasMany(GroupSession::class);
    }

    public function exam_enrollment()
    {
        return $this->hasMany(ExamEnrollment::class);
    }

    public function groupTeacherSubjects()
    {
        return $this->hasMany(GroupTeacherSubject::class, 'group_id', 'id');
    }

    public function subjects()
    {
        return $this->belongsToMany(Subject::class, 'group_teacher_subjects', 'group_id', 'subject_id', )->withPivot('academic_year_id');
    }

    public function teachers()
    {
        return optional($this->subjects()
            ->with('teacher')
            ->get()
            ->pluck('teacher'))
            ->flatten() 
            ->unique();
    }

    public function scopeWithUnscheduledSubjects($query)
    {
        return $query->whereHas('subjects', function ($subjectQuery) {
            $subjectQuery->whereDoesntHave('schedules');
        });
    }

}
