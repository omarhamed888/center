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
        Schema::create('total_grade_ratings', function (Blueprint $table) {
            $table->id();
            $table->bigInteger('total_grades_id')->unsigned();
            $table->bigInteger('grade_settings_id')->unsigned();
            $table->integer('min_value'); 
            $table->integer('max_value'); 
            $table->timestamps();
            
            $table->foreign('total_grades_id')->references('id')->on('total_grades')->onDelete('cascade');
            $table->foreign('grade_settings_id')->references('id')->on('grade_settings')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('total_grade_ratings');
    }
};