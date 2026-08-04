<?php

namespace Modules\AdminRoleAuthModule\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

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

        DB::table('role_has_permissions')->whereIn('role_id', [1, 2, 3, 4])->delete();

        $super_admin_permissions = DB::table('permissions')->where('guard_name', 'admin')->get();
        $employee_admin_permissions = [
            'View Dashboard',
            'View Admin Roles',
            'Create Admin Roles',
            'Edit Admin Roles',
            'Delete Admin Roles',
        ];
        $teacher_permissions = [
            'View Dashboard',
            'View Group Sessions',
            'Create Group Sessions',
            'Edit Group Sessions',
            'Edit Students Attendance',
            'View Exam Enrollment',
            'View Exam Grades',
            'Create Exam Grades',
            'Edit Exam Grades',
            'View Student Attendance Report',
            'View Student Daily Follow Up Report',
            'View Students Grades Report',
            'View Schedules Report',
        ];
        $student_permissions = [
            'View Dashboard',
        ];

        foreach ($super_admin_permissions as $key => $permission) {
            DB::table('role_has_permissions')->updateOrInsert(
                [
                    'role_id' => 1,
                    'permission_id' => $permission->id
                ]
            );
        }
        
        $this->assignPermissionsByName(2, 'admin', $employee_admin_permissions);
        $this->assignPermissionsByName(3, 'teacher', $teacher_permissions);
        $this->assignPermissionsByName(4, 'student', $student_permissions);
    }

    private function assignPermissionsByName(int $roleId, string $guardName, array $permissionNames): void
    {
        $permissions = DB::table('permissions')
            ->where('guard_name', $guardName)
            ->whereIn('name', $permissionNames)
            ->get(['id', 'name']);

        $missingPermissions = array_values(array_diff(
            $permissionNames,
            $permissions->pluck('name')->all()
        ));

        if ($missingPermissions !== []) {
            throw new RuntimeException(sprintf(
                'Cannot seed %s role; missing permissions: %s',
                $guardName,
                implode(', ', $missingPermissions)
            ));
        }

        foreach ($permissions as $permission) {
            DB::table('role_has_permissions')->updateOrInsert([
                'role_id' => $roleId,
                'permission_id' => $permission->id,
            ]);
        }
    }
}
