<?php

namespace Modules\AdminRoleAuthModule\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use YlsIdeas\FeatureFlags\Facades\Features;

class AdminPermissionsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('permissions')->truncate();
        DB::table('role_has_permissions')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $permissions = [
            // Dashboard
            'View Dashboard',

            // Admins
            'View Admins',
            'Create Admins',
            'Edit Admins',
            'Delete Admins',

            // Admin Roles
            'View Admin Roles',
            'Create Admin Roles',
            'Edit Admin Roles',
            'Delete Admin Roles',

            // General Settings
            'View General Settings',
            'Edit General Settings',
        ];

        if (Features::accessible('languages-feature')) {
            $array = [
                // Languages
                'View Languages',
                'Create Languages',
                'Edit Languages',
                'Delete Languages',
            ];
            $permissions = array_merge($permissions, $array);
        }

        if (Features::accessible('smtp-feature')) {
            $array = [
                // SMTP Settings
                'View SMTP Settings',
                'Edit SMTP Settings',
            ];
            $permissions = array_merge($permissions, $array);
        }

        if (Features::accessible('firebase-feature')) {
            $array = [
                // Firebase Settings
                'View Firebase Settings',
                'Edit Firebase Settings',
            ];
            $permissions = array_merge($permissions, $array);
        }

        if (Features::accessible('file-manager-feature')) {
            $array = [
                // File Manager
                'View File Manager',
            ];
            $permissions = array_merge($permissions, $array);
        }

        foreach($permissions as $permission){
            $row = Permission::updateOrCreate([
                'name' => $permission,
                'guard_name'=> 'admin'
            ],[
                'name' => $permission
            ]);

            $row = Permission::updateOrCreate([
                'name' => $permission,
                'guard_name'=> 'teacher'
            ],[
                'name' => $permission
            ]);

            $row = Permission::updateOrCreate([
                'name' => $permission,
                'guard_name'=> 'student'
            ],[
                'name' => $permission
            ]);
        }
    }
}
