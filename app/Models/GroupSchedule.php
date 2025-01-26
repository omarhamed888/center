<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GroupSchedule extends Model
{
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

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function subject()
    {
        return $this->belongsTo(Subject::class, 'subject_id', 'id');
    }

    public function getTeacherAttribute()
    {
        return $this->group->teacher->name ?? __('N/A');
    }

    public function getClassroomAttribute()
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
}
