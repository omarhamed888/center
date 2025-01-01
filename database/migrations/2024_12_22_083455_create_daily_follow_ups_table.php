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
        Schema::create('daily_follow_ups', function (Blueprint $table) {
            $table->id();
            $table->bigInteger('group_session_id')->unsigned()->nullable();
            $table->bigInteger('student_id')->unsigned()->nullable();
            $table->bigInteger('homework_status_id')->unsigned()->nullable();
            $table->bigInteger('student_behavior_id')->unsigned()->nullable();
            $table->bigInteger('academic_year_id')->unsigned()->nullable();
            $table->string('note')->nullable();
            $table->timestamps();

            $table->foreign('group_session_id')->references('id')->on('group_sessions')->onDelete('set null');
            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('homework_status_id')->references('id')->on('homework_statuses')->onDelete('set null');
            $table->foreign('student_behavior_id')->references('id')->on('student_behaviors')->onDelete('set null');
            $table->foreign('academic_year_id')->references('id')->on('academic_years')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('daily_follow_ups');
    }
};
