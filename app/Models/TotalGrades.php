<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\AdminRoleAuthModule\Models\Scopes\RecordOrderScope;

class TotalGrades extends Model
{
    use HasFactory;

    protected $table = 'total_grades';

    protected $fillable = [
        'final_grade', 
        'grading_type'
    ];

    protected static function boot() {
        parent::boot();
        static::addGlobalScope(new RecordOrderScope('total_grades.final_grade', 'asc'));
    }

    public function ratings()
    {
        return $this->hasMany(TotalGradeRating::class, 'total_grades_id');
    }
}