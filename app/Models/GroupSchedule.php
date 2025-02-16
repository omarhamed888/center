<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use App\Traits\VisibleToScopeTrait;

class GroupSchedule extends Model
{

    use VisibleToScopeTrait;

    protected $casts = [
        'start_time' => 'datetime:H:i:s',
        'end_time' => 'datetime:H:i:s',
    ];

    protected $fillable = [
        'group_id',
        'subject_id',
        'day_of_week',
        'start_time',
        'end_time',
    ];

    protected $appends = ['academic_year'];

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }

    public function getClassroomNameAttribute()
    {
        return $this->group->classroom->name ?? __('N/A');
    }

    public function getAcademicYearAttribute()
    {
        return $this->group->academic_year;
    }

    public function getDayNameAttribute()
    {
        return [
            __('Sunday'), __('Monday'), __('Tuesday'), __('Wednesday'), __('Thursday'), __('Friday'), __('Saturday')
        ][$this->days_of_week] ?? __('Unknown');
    }

    public function getStartTimeAttribute($value)
    {
        return \Carbon\Carbon::createFromFormat('H:i:s', $value)->format('H:i');
    }

    public function getEndTimeAttribute($value)
    {
        return \Carbon\Carbon::createFromFormat('H:i:s', $value)->format('H:i');
    }

    public function academicYear()
    {
        return $this->hasOneThrough(
            AcademicYear::class,
            Group::class, 
            'id', 
            'id', 
            'group_id',
            'academic_year_id'
        );
    }

    public function teacher()
    {
        return $this->hasOneThrough(
            Teacher::class,
            GroupTeacherSubject::class, 
            'subject_id', // Foreign key on group_teacher_subjects table
            'id', // Foreign key on teachers table
            'subject_id', // Local key on group_schedules table
            'teacher_id' // Local key on group_teacher_subjects table
        )->where('group_teacher_subjects.group_id', $this->group_id)
        ->where('group_teacher_subjects.academic_year_id', getCurrentAcademicYear());
    }

    public function students()
    {
        return $this->hasManyThrough(
            StudentGroup::class,
            Group::class,
            'id',
            'group_id', 
            'group_id', 
            'id' 
        );
    }

    public function groupTeacherSubjects()
    {
        return $this->hasMany(GroupTeacherSubject::class, 'subject_id', 'subject_id');
    }

    public function getTeacherNameAttribute()
    {
        $teacher = $this->groupTeacherSubjects
            ->where('group_id', $this->group_id)
            ->where('academic_year_id', getCurrentAcademicYear())
            ->first();

        return $teacher->teacher->name;
    }


    public function getSubjectNameAttribute()
    {
        $subject = $this->groupTeacherSubjects
            ->where('group_id', $this->group_id)
            ->where('academic_year_id', getCurrentAcademicYear())
            ->first();

        return $subject->subject->name;
    }

}
