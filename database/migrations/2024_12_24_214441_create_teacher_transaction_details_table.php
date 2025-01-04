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
        Schema::create('teacher_transaction_details', function (Blueprint $table) {
            $table->id();
            $table->bigInteger('teacher_transaction_id')->unsigned()->nullable();
            $table->bigInteger('group_id')->unsigned()->nullable();
            $table->bigInteger('teacher_id')->unsigned()->nullable();
            $table->dateTime('payment_date')->nullable();
            $table->double('amount', 8, 2)->default(0.00);
            $table->double('discounted', 8, 2)->default(0.00);
            $table->double('bonus', 8, 2)->default(0.00);
            $table->double('paid', 8, 2)->default(0.00);
            $table->double('total', 8, 2)->default(0.00);
            $table->unsignedBigInteger('payment_status_id')->nullable()->default(1);
            $table->timestamps();
            $table->foreign('teacher_transaction_id')->references('id')->on('teacher_transactions')->onDelete('set null');
            $table->foreign('group_id')->references('id')->on('groups')->onDelete('set null');
            $table->foreign('teacher_id')->references('id')->on('teachers')->onDelete('set null');
            $table->foreign('payment_status_id')->references('id')->on('payment_statuses')->onDelete('set null');
            $table->softDeletes();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('teacher_transaction_details');
    }
};
