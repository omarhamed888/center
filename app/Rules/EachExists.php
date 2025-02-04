<?php

namespace App\Rules;

use Illuminate\Contracts\Validation\Rule;
use App\Models\Group;

class EachExists implements Rule
{
    /**
     * Determine if the validation rule passes.
     *
     * @param  string  $attribute
     * @param  mixed  $value
     * @return bool
     */
    public function passes($attribute, $value)
    {
        $ids = explode(',', str_replace(' ', '', $value));

        foreach ($ids as $id) {
            $group = Group::find($id);

            if (!$group || !$group->group_schedule()->exists()) {
                return false;
            }
        }

        return true;
    }

    /**
     * Get the validation error message.
     *
     * @return string
     */
    public function message()
    {
        return __('One or more IDs do not exist in the groups table or do not have a schedule.');
    }
}