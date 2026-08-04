<?php

use App\Imports\ExamGradesImport;

it('validates attendance separately from the exam id during grade imports', function () {
    $rules = (new ExamGradesImport)->rules();

    expect($rules)->toHaveKey('*.test_id', 'required|exists:exam_enrollments,id')
        ->and($rules)->toHaveKey('*.attend', 'required|boolean');
});
