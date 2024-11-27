<?php

namespace Modules\AdminRoleAuthModule\Database\Seeders;

use Illuminate\Database\Seeder;
use Database\Seeders\AddedPermissionsSeeder;

class AdminRoleAuthModuleDatabaseSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->call([
            AdminPermissionsSeeder::class,
            AddedPermissionsSeeder::class,
            RolesSeeder::class,
            AdminsSeeder::class,
            LanguagesSeeder::class,
            GeneralSettingsSeeder::class,
        ]);
    }
}
