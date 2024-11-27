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
        $user = auth()->user();

        $modelClass = get_class($builder->getModel());
        $modelName = class_basename($modelClass);

        if (!$user) {
            return $builder;
        }

        return true;
    }
}
