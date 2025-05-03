<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use App\Traits\VisibleToScopeTrait;

class DailyFollowUp extends Model
{
    use HasFactory, VisibleToScopeTrait;

    protected $table = 'daily_follow_ups';

    protected $fillable = [
        'group_session_id',
        'student_id',
        'homework_status_id',
        'student_behavior_id',
        'daily_study_id',
        'academic_year_id',
        'note',
    ];

    public function groupSession()
    {
        return $this->belongsTo(GroupSession::class, 'group_session_id', 'id');
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id');
    }

    public function homeworkStatus()
    {
        return $this->belongsTo(HomeworkStatus::class, 'homework_status_id');
    }

    public function studentBehavior()
    {
        return $this->belongsTo(StudentBehavior::class, 'student_behavior_id');
    }

    public function dailyStudy()
    {
        return $this->belongsTo(DailyStudy::class, 'daily_study_id');
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function studentAttendance()
    {
        return $this->belongsTo(StudentAttendance::class, 'student_id', 'student_id');
    }
}
