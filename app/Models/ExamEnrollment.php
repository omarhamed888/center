<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class ExamEnrollment extends Model
{
    /** @use HasFactory<\Database\Factories\ExamEnrollmentFactory> */
    use HasFactory;

    protected $table = 'exam_enrollments';

    protected $fillable = [
        'name', 
        'image', 
        'test_date', 
        'group_id'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('exam_enrollments.id', 'DESC'));
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }

    public function academic_year()
    {
        return $this->belongsTo(Group::class, 'academic_year_id', 'id');
    }

    public function teacher()
    {
        return $this->belongsTo(Group::class, 'teacher_id', 'id');
    }

    public function subject()
    {
        return $this->belongsTo(Group::class, 'subject_id', 'id');
    }
}
