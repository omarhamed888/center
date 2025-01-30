<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;

class StudentGroup extends Model
{
    /** @use HasFactory<\Database\Factories\GroupFactory> */
    use HasFactory, VisibleToScopeTrait;

    protected $table = 'student_groups';

    protected $fillable = [
        'student_id',
        'group_id',
        'academic_year_id'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('student_groups.id', 'DESC'));
    }

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id', 'id');
    }

    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'id');
    }
}
