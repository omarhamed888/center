<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('student_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('billing_month');
            $table->bigInteger('student_id')->unsigned()->nullable();
            $table->bigInteger('group_id')->unsigned()->nullable();
            $table->bigInteger('academic_year_id')->unsigned()->nullable();
            $table->dateTime('payment_date')->nullable();
            $table->double('amount', 8, 2)->default(0.00);
            $table->double('discounted', 8, 2)->default(0.00);
            $table->double('paid', 8, 2)->default(0.00);
            $table->double('remain', 8, 2)->default(0.00);
            $table->unsignedBigInteger('payment_status_id')->nullable()->default(1);
            $table->timestamps();
            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('group_id')->references('id')->on('groups')->onDelete('set null');
            $table->foreign('academic_year_id')->references('id')->on('academic_years')->onDelete('set null');
            $table->foreign('payment_status_id')->references('id')->on('payment_statuses')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('student_transactions');
    }
};
