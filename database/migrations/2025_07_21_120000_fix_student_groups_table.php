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

    // Drop foreign keys first
    DB::statement('ALTER TABLE student_groups DROP FOREIGN KEY student_groups_student_id_foreign');
    DB::statement('ALTER TABLE student_groups DROP FOREIGN KEY student_groups_group_id_foreign');

    // Then drop the unique index safely
    try {
        DB::statement('ALTER TABLE student_groups DROP INDEX student_groups_student_id_group_id_unique');
    } catch (\Illuminate\Database\QueryException $e) {
        if ($e->getCode() !== '42000') {
            throw $e;
        }
    }

    // Add new unique index
    DB::statement('ALTER TABLE student_groups ADD UNIQUE student_groups_student_id_academic_year_id_unique(student_id, academic_year_id)');

    // Re-add foreign keys if needed
    DB::statement('ALTER TABLE student_groups ADD CONSTRAINT student_groups_student_id_foreign FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE');
    DB::statement('ALTER TABLE student_groups ADD CONSTRAINT student_groups_group_id_foreign FOREIGN KEY (group_id) REFERENCES `groups`(id) ON DELETE CASCADE');
}
    /**
     * Reverse the migrations.
     */
public function down(): void
{
    try {
        DB::statement('ALTER TABLE student_groups DROP FOREIGN KEY student_groups_student_id_foreign');
        DB::statement('ALTER TABLE student_groups DROP FOREIGN KEY student_groups_group_id_foreign');
    } catch (\Exception $e) {}

    try {
        DB::statement('ALTER TABLE student_groups DROP INDEX student_groups_student_id_academic_year_id_unique');
    } catch (\Exception $e) {}

    try {
        DB::statement('ALTER TABLE student_groups ADD UNIQUE student_groups_student_id_group_id_unique(student_id, group_id)');
    } catch (\Exception $e) {}

    DB::statement('ALTER TABLE student_groups MODIFY id BIGINT UNSIGNED NOT NULL');

    // Re-add foreign keys if needed
    DB::statement('ALTER TABLE student_groups ADD CONSTRAINT student_groups_student_id_foreign FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE');
    DB::statement('ALTER TABLE student_groups ADD CONSTRAINT student_groups_group_id_foreign FOREIGN KEY (group_id) REFERENCES `groups`(id) ON DELETE CASCADE');
}
};
