<?php

use App\Repositories\DBStudentTransactionRepository;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

beforeEach(function () {
    Schema::dropIfExists('student_transaction_details');
    Schema::dropIfExists('student_transactions');

    Schema::create('student_transactions', function (Blueprint $blueprint) {
        $blueprint->id();
        $blueprint->string('billing_month');
        $blueprint->unsignedBigInteger('group_id');
        $blueprint->unsignedBigInteger('academic_year_id');
        $blueprint->timestamps();
        $blueprint->softDeletes();
    });

    Schema::create('student_transaction_details', function (Blueprint $blueprint) {
        $blueprint->id();
        $blueprint->unsignedBigInteger('student_transaction_id');
        $blueprint->unsignedBigInteger('student_id');
        $blueprint->dateTime('payment_date')->nullable();
        $blueprint->double('amount')->default(0);
        $blueprint->double('discounted')->default(0);
        $blueprint->double('paid')->default(0);
        $blueprint->double('remain')->default(0);
        $blueprint->unsignedBigInteger('payment_status_id')->nullable();
        $blueprint->timestamps();
        $blueprint->softDeletes();
    });

    DB::table('student_transactions')->insert([
        'id' => 1,
        'billing_month' => '2026-08',
        'group_id' => 10,
        'academic_year_id' => 20,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    DB::table('student_transaction_details')->insert([
        [
            'id' => 1,
            'student_transaction_id' => 1,
            'student_id' => 100,
            'amount' => 500,
            'paid' => 500,
            'remain' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ],
        [
            'id' => 2,
            'student_transaction_id' => 1,
            'student_id' => 200,
            'amount' => 500,
            'paid' => 300,
            'remain' => 200,
            'created_at' => now(),
            'updated_at' => now(),
        ],
    ]);
});

afterEach(function () {
    Schema::dropIfExists('student_transaction_details');
    Schema::dropIfExists('student_transactions');
});

it('only returns transactions belonging to the student on the receipt', function () {
    $transactions = (new DBStudentTransactionRepository)->getStudentTransactions(10, 100);

    expect($transactions)->toHaveCount(1)
        ->and($transactions->first()->student_id)->toBe(100)
        ->and((float) $transactions->first()->paid)->toBe(500.0);
});
