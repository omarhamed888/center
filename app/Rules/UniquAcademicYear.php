<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Contracts\Validation\Rule;
use Illuminate\Support\Facades\DB;

class UniquAcademicYear implements Rule
{
    protected $startDate;
    protected $endDate;
    protected $academicYearId;

    /**
     * Run the validation rule.
     *
     * @param  \Closure(string, ?string=): \Illuminate\Translation\PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        //
    }

    public function __construct($startDate, $endDate, $academicYearId = null)
    {
        $this->startDate = $startDate;
        $this->endDate = $endDate;
        $this->academicYearId = $academicYearId;
    }

    public function passes($attribute, $value)
    {
        $query = DB::table('academic_years')
            ->where(function ($query) {
                $query->whereBetween('start_date', [$this->startDate, $this->endDate])
                      ->orWhereBetween('end_date', [$this->startDate, $this->endDate])
                      ->orWhere(function ($query) {
                          $query->where('start_date', '<=', $this->startDate)
                                ->where('end_date', '>=', $this->endDate);
                      });
            });

        if ($this->academicYearId) {
            $query->where('id', '!=', $this->academicYearId);
        }

        return !$query->exists();
    }

    public function message()
    {
        return __('There is a conflict with an existing period.');
    }
}
