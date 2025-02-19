<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;
use App\Traits\VisibleToScopeTrait;

class Subject extends Model implements TranslatableContract
{
    use Translatable, softDeletes, VisibleToScopeTrait;

    protected $table = 'subjects';

    public $translationModel = 'App\Models\SubjectTranslation';

    public $translatedAttributes = ['name'];

    public $fillable = ['active', 'department_id', 'payment_teacher', 'final_grade', 'grading_type'];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('subjects.id', 'DESC'));
    }

    public function department()
    {
        return $this->belongsTo(Department::class, 'department_id', 'id');
    }

    // public function teacher()
    // {
    //     return $this->belongsTo(Teacher::class, 'teacher_id', 'id');
    // }

    public function groups()
    {
        // return $this->hasMany(Group::class);
        return $this->belongsToMany(Group::class, 'group_teacher_subjects', 'subject_id', 'group_id')->withPivot('academic_year_id');
    }
  
    public function grades()
    {
        return $this->hasMany(Grade::class);
    }

    public function calcGrade($grade)
    {
        $gradingSystem = $this->grades()->where('min_value', '<=', $grade);

        if ($this->grading_type == 'percentage') {
            $percentage = ($grade / $this->final_grade) * 100;
            $gradingSystem = $gradingSystem->where('max_value', '>=', $percentage);
        } else {
            $gradingSystem = $gradingSystem->where('max_value', '>=', $grade);
        }

        $grading = $gradingSystem->first();

        if (!$grading) {
            return collect(['color' => null, 'name' => __('No suitable grade found or the student did not attend the exam')])->toArray();
        } else {
            return $grading->toArray();
        }
    }

    public function schedules()
    {
        return $this->hasMany(GroupSchedule::class);
    }

    public function groupTeacherSubjects()
    {
        return $this->hasMany(GroupTeacherSubject::class);
    }
}