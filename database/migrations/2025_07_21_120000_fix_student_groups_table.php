<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     * This version uses raw SQL statements to avoid issues with Doctrine/DBAL.
     */
    public function up(): void
    {
        DB::statement('ALTER TABLE student_groups MODIFY id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT');

        try {
            DB::statement('ALTER TABLE student_groups DROP INDEX student_groups_student_id_group_id_unique');
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->getCode() !== '42000') {
                 throw $e;
            }
        }

        DB::statement('ALTER TABLE student_groups ADD UNIQUE student_groups_student_id_academic_year_id_unique(student_id, academic_year_id)');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        try {
            DB::statement('ALTER TABLE student_groups DROP INDEX student_groups_student_id_academic_year_id_unique');
        } catch (\Exception $e) {}

        try {
             DB::statement('ALTER TABLE student_groups ADD UNIQUE student_groups_student_id_group_id_unique(student_id, group_id)');
        } catch (\Exception $e) {}

        DB::statement('ALTER TABLE student_groups MODIFY id BIGINT UNSIGNED NOT NULL');
    }
};