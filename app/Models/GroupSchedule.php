<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GroupSchedule extends Model
{

    protected $casts = [
        'days_of_week' => 'array',
    ];

    protected $fillable = [
        'group_id',
        'days_of_week',
        'start_time',
        'end_time',
    ];

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function getTeacherAttribute()
    {
        $this->group->teacher;
    }

    public function getClassroomAttribute()
    {
        $this->group->classroom;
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
}
