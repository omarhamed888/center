<?php

namespace Modules\AdminRoleAuthModule\Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Modules\AdminRoleAuthModule\Models\Admin;
use Hash;
use Illuminate\Support\Facades\DB;
use Faker\Factory as Faker;
use YlsIdeas\FeatureFlags\Facades\Features;

class AdminsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('admins')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $superadmin = Admin::updateOrCreate([
            'id' => 1
        ], [
            'name'           => 'Super Admin',
            'user_name'      => 'superadmin',
            'phone'          => 01001111111,
            'national_id'    => null,
            'email'          => null,
            'password'       => Hash::make("123456789"),
            'remember_token' => null,
            'image'          => 'admins/default.png'
        ]);

        $employeeadmin = Admin::updateOrCreate([
            'id' => 2
        ], [
            'name'           => 'Employee Admin',
            'user_name'      => 'employeeadmin',
            'phone'          => 01001111113,
            'password'       => Hash::make("123456789"),
            'image'          => 'admins/default.png'
        ]);

        $teacheradmin = Admin::updateOrCreate([
            'id' => 3
        ], [
            'name'           => 'Teacher Admin',
            'user_name'      => 'teacheradmin',
            'phone'          => 01001111112,
            'password'       => Hash::make("123456789"),
            'image'          => 'admins/default.png'
        ]);


        $superadmin->assignRole('Super Admin');
        $employeeadmin->assignRole('Employee Admin');
        $teacheradmin->assignRole('Teacher Admin');
    }
}
