<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;

class StudentAttendance extends Model
{
    use VisibleToScopeTrait;

    public $fillable = ['group_session_id', 'student_id', 'active'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('student_attendances.id', 'DESC'));
    }

    public function session()
    {
        return $this->belongsTo(GroupSession::class, 'group_session_id', 'id');
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id', 'id');
    }

}
