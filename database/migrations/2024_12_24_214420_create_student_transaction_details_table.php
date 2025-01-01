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
        Schema::create('student_transaction_details', function (Blueprint $table) {
            $table->id();
            $table->bigInteger('student_transaction_id')->unsigned()->nullable();
            $table->bigInteger('student_id')->unsigned()->nullable();
            $table->dateTime('payment_date')->nullable();
            $table->double('amount', 8, 2)->default(0.00);
            $table->double('discounted', 8, 2)->default(0.00);
            $table->double('paid', 8, 2)->default(0.00);
            $table->double('remain', 8, 2)->default(0.00);
            $table->unsignedBigInteger('payment_status_id')->nullable()->default(1);
            $table->timestamps();
            $table->foreign('student_transaction_id')->references('id')->on('student_transactions')->onDelete('set null');
            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('payment_status_id')->references('id')->on('payment_statuses')->onDelete('set null');
            $table->softDeletes();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('student_transaction_details');
    }
};
