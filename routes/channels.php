<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.Student.{id}', function ($student, $id) {
    return (int) $student->id === (int) $id;
});

Broadcast::channel('student.{studentId}', function ($student, $studentId) {
    return (int) $student->id === (int) $studentId;
}, ['guards' => ['student']]);
