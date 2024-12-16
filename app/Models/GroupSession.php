<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class GroupSession extends Model
{
    /** @use HasFactory<\Database\Factories\SessionFactory> */
    use HasFactory;

    public $fillable = ['group_id', 'academic_year_id', 'session_date'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('group_sessions.id', 'DESC'));
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function academic_year()
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id', 'id');
    }

    public function session_attendance()
    {
        return $this->hasMany(SessionAttendance::class);
    }
}
