<?php

namespace App\Models\Scopes;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

class VisibleToScope implements Scope
{
    /**
     * Apply the scope to a given Eloquent query builder.
     */
    public function apply(Builder $builder, Model $model)
    {
        $guard = auth()->getDefaultDriver();
        $user = auth($guard)->user();

        $modelClass = get_class($builder->getModel());
        $modelName = class_basename($modelClass);

        if (!$user) {
            return $builder;
        }

        if ($guard === 'teacher') {
            return $builder->where('teacher_id', $user->id);
        } elseif ($guard === 'student') {
            return $builder->where('student_id', $user->id);
        }
        
        return true;
    }
}
