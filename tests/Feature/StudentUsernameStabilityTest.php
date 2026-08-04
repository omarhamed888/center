<?php

use App\Models\Student;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

beforeEach(function () {
    foreach (['students', 'teachers', 'admins'] as $table) {
        Schema::dropIfExists($table);
        Schema::create($table, function (Blueprint $blueprint) use ($table) {
            $blueprint->id();
            $blueprint->string('name');
            $blueprint->string('user_name')->unique();
            $blueprint->string('code')->unique();
            $blueprint->string('password');
            $blueprint->boolean('active')->default(true);
            if ($table === 'students') {
                $blueprint->unsignedBigInteger('type_id')->nullable();
                $blueprint->unsignedBigInteger('payment_status_id')->nullable();
            }
            $blueprint->rememberToken();
            $blueprint->timestamps();
            $blueprint->softDeletes();
        });
    }
});

afterEach(function () {
    foreach (['students', 'teachers', 'admins'] as $table) {
        Schema::dropIfExists($table);
    }
});

it('keeps a student username stable when the same student is updated', function () {
    DB::table('students')->insert([
        'id' => 1,
        'name' => 'Stable Student',
        'user_name' => 'stable_student',
        'code' => 'STABLE-1',
        'password' => 'not-used',
        'active' => true,
        'remember_token' => null,
        'created_at' => now(),
        'updated_at' => now(),
        'deleted_at' => null,
    ]);

    $student = Student::withoutGlobalScopes()->findOrFail(1);
    $student->active = false;
    $student->save();
    $student->active = true;
    $student->save();

    expect(Student::withoutGlobalScopes()->findOrFail(1)->user_name)
        ->toBe('stable_student');
});
