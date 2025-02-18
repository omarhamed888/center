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
        Schema::create('exam_enrollment_grades', function (Blueprint $table) {
            $table->id();
            $table->bigInteger('exam_enrollments_id')->unsigned();
            $table->bigInteger('grade_settings_id')->unsigned();
            $table->integer('min_value'); 
            $table->integer('max_value'); 
            $table->timestamps();
            $table->foreign('exam_enrollments_id')->references('id')->on('exam_enrollments')->onDelete('cascade');
            $table->foreign('grade_settings_id')->references('id')->on('grade_settings')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('exam_enrollment_grades');
    }
};
