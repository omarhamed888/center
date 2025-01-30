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
        Schema::table('groups', function (Blueprint $table) {
            $table->dropForeign(['subject_id']);
            $table->dropForeign(['teacher_id']);

            $table->dropColumn('subject_id');
            $table->dropColumn('teacher_id');
            $table->dropColumn('payment_teacher');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('groups', function (Blueprint $table) {
            $table->bigInteger('subject_id')->unsigned()->nullable()->after('study_class_id');
            $table->bigInteger('teacher_id')->unsigned()->nullable()->after('subject_id');
            $table->decimal('payment_teacher', 8, 2)->default(0.00)->after('active');

            $table->foreign('subject_id')->references('id')->on('subjects')->onDelete('set null');
            $table->foreign('teacher_id')->references('id')->on('teachers')->onDelete('set null');
        });
    }
};