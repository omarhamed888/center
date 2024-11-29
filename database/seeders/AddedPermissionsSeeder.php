<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use YlsIdeas\FeatureFlags\Facades\Features;

class AddedPermissionsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        $permissions = [
            
        ];

        if (Features::accessible('regions-branches-feature')) {
            $array = [
                // Regions
                'View Regions',
                'Create Regions',
                'Edit Regions',
                'Delete Regions',

                // Branches
                'View Branches',
                'Create Branches',
                'Edit Branches',
                'Delete Branches',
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
