<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;

class GroupSession extends Model
{
    /** @use HasFactory<\Database\Factories\SessionFactory> */
    use HasFactory, VisibleToScopeTrait;

    protected $casts = [
        'session_date'  => 'datetime:Y-m-d H:i'
    ];

    public $fillable = ['group_id', 'teacher_id', 'subject_id', 'academic_year_id', 'session_date'];

    protected $appends = ['count_active'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('group_sessions.session_date', 'DESC'));
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function teacher()
    {
        return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function student_attendance()
    {
        return $this->hasMany(StudentAttendance::class);
    }

    public function getCountActiveAttribute()
    {
        return $this->student_attendance->where('active', 1)->count();
    }

    public function daily_follow_up()
    {
        return $this->hasMany(DailyFollowUp::class);
    }

    public function students()
    {
        return $this->hasManyThrough(Student::class, StudentAttendance::class, 'group_session_id', 'id', 'id', 'student_id');
    }

    public function getStudentData($studentId)
    {
        $this->students()->where('id', $studentId)->first();
    }

}
