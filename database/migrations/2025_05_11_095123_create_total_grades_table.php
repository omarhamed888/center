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
        Schema::create('total_grades', function (Blueprint $table) {
            $table->id();
            $table->integer('final_grade')->default(0);
            $table->enum('grading_type', ['percentage', 'absolute'])->default('absolute');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('total_grades');
    }
};