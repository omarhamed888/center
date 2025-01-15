<?php

namespace Modules\AdminRoleAuthModule\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RolesSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('roles')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        DB::table('roles')->updateOrInsert(
            ['id' => 1],
            ['name' => 'Super Admin','guard_name' => 'admin']
        );
        
        DB::table('roles')->updateOrInsert(
            ['id' => 2],
            ['name' => 'Employee','guard_name' => 'admin']
        );

        DB::table('roles')->updateOrInsert(
            ['id' => 3],
            ['name' => 'Teacher','guard_name' => 'teacher']
        );

        DB::table('roles')->updateOrInsert(
            ['id' => 4],
            ['name' => 'Student','guard_name' => 'student']
        );

        $super_admin_permissions =  DB::table('permissions')->where('guard_name', 'admin')->get();
        $employee_admin_permissions =  [1, 6, 7, 8, 9];
        $teacher_permissions =  [314, 245, 248, 251, 317, 320, 329];
        $student_permissions =  [312, 318, 321, 330];

        foreach ($super_admin_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 1,
                    'permission_id' => $permission->id
                ]
            );
        }
        
        foreach ($employee_admin_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 2,
                    'permission_id' => $permission
                ]
            );
        }

        foreach ($teacher_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 3,
                    'permission_id' => $permission
                ]
            );
        }

        foreach ($student_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 4,
                    'permission_id' => $permission
                ]
            );
        }
    }
}
