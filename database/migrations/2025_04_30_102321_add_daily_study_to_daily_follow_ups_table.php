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
        Schema::table('daily_follow_ups', function (Blueprint $table) {
            $table->bigInteger('daily_study_id')->unsigned()->nullable()->after('student_behavior_id');
            
            $table->foreign('daily_study_id')->references('id')->on('daily_studys')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('daily_follow_ups', function (Blueprint $table) {
            $table->dropForeign(['daily_study_id']);
            $table->dropColumn('daily_study_id');
        });
    }
};
