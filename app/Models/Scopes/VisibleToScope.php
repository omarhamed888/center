<?php

namespace App\Models\Scopes;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;
use Illuminate\Support\Facades\Schema;

class VisibleToScope implements Scope
{
    /**
     * Apply the scope to a given Eloquent query builder.
     */
    public function apply(Builder $builder, Model $model)
    {
        $guard = auth()->getDefaultDriver();
        $user = auth($guard)->user();

        $model = $builder->getModel();
        $modelClass = get_class($model);
        $modelName = class_basename($modelClass);
        $tableName = $model->getTable();

        if (!$user) {
            return $builder;
        }

        if ($guard === 'teacher' /*&& Schema::hasColumn($tableName, 'teacher_id')*/) {
            if ($model instanceof \App\Models\Teacher) {
                return $builder->where('teachers.id', $user->id);
            }
            if (Schema::hasColumn($tableName, 'teacher_id')) {
                return $builder->where('teacher_id', $user->id);
            }
            if (method_exists($model, 'teacher')) {
                return $builder->whereHas('teacher', function ($query) use ($user) {
                    $query->where('teachers.id', $user->id);
                });
            }
        } elseif ($guard === 'student' /*&& Schema::hasColumn($tableName, 'student_id')*/) {
            if ($model instanceof \App\Models\Student) {
                return $builder->where('students.id', $user->id);
            }
            if (Schema::hasColumn($tableName, 'student_id')) {
                return $builder->where('student_id', $user->id);
            }
            if (method_exists($model, 'student')) {
                return $builder->whereHas('student', function ($query) use ($user) {
                    $query->where('students.id', $user->id);
                });
            }
            // return $builder->where('student_id', $user->id);
        }
        
        return true;
    }
}
