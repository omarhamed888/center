<?php

namespace Database\Seeders;

// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Modules\AdminRoleAuthModule\Database\Seeders\AdminRoleAuthModuleDatabaseSeeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            PermissionGroupSeeder::class,
            AdminRoleAuthModuleDatabaseSeeder::class,
            // PaymentStatusSeeder::class,
            // PaymentSettingsSeeder::class,
            /*ClearTablesSeeder::class,
            // AcademicYearSeeder::class,
            TypeSeeder::class,
            // TeacherSeeder::class,
            // StudentSeeder::class,
            DepartmentSeeder::class,
            StudyClassSeeder::class,
            SubjectSeeder::class,
            // ClassroomSeeder::class,
            StudentBehaviorSeeder::class,
            HomeworkStatusSeeder::class,
            ExpensesTypeSeeder::class,*/
            // GroupSeeder::class,
            // GroupScheduleSeeder::class,
            // StudentGroupSeeder::class,
        ]);
    }
}
