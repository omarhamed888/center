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
        Schema::table('teacher_transaction_details', function (Blueprint $table) {
            $table->bigInteger('subject_id')->unsigned()->nullable()->after('teacher_id');
            $table->string('payment_type')->nullable()->default('full_time')->after('subject_id');
            $table->foreign('subject_id')->references('id')->on('subjects')->onDelete('set null');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('teacher_transaction_details', function (Blueprint $table) {
            $table->dropForeign(['subject_id']);
            $table->dropColumn(['payment_type', 'subject_id']);
        });
    }
};
