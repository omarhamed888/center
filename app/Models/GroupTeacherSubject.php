<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use App\Traits\VisibleToScopeTrait;

class GroupTeacherSubject extends Model
{
    use HasFactory, VisibleToScopeTrait;

    protected $table = 'group_teacher_subjects';

    protected $fillable = [
        'group_id',
        'subject_id',
        'teacher_id',
        'academic_year_id'
    ];

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    }

    public function academicYear()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function grades()
    {
        return $this->hasOneThrough(
            Grade::class,
            Subject::class, 
            'id', 
            'subject_id', 
            'subject_id',
            'id'
        );
    }

    public function scopeUnscheduled($query)
    {
        return $query->whereDoesntHave('schedules');
    }

    public function group_schedule()
    {
        return $this->hasMany(GroupSchedule::class, 'group_id', 'group_id');
    }
}