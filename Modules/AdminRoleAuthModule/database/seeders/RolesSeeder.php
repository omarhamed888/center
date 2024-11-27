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
            ['name' => 'Teacher Admin','guard_name' => 'admin']
        );

        DB::table('roles')->updateOrInsert(
            ['id' => 3],
            ['name' => 'Student Admin','guard_name' => 'admin']
        );

        $super_admin_permissions =  DB::table('permissions')->where('guard_name', 'admin')->get();
        $teacher_admin_permissions =  [];
        $student_admin_permissions =  [];

        foreach ($super_admin_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 1,
                    'permission_id' => $permission->id
                ]
            );
        }

        foreach ($teacher_admin_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 2,
                    'permission_id' => $permission
                ]
            );
        }

        foreach ($student_admin_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 3,
                    'permission_id' => $permission
                ]
            );
        }
    }
}
