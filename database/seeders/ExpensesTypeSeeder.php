<?php

namespace Database\Seeders;

use Illuminate\Support\Facades\DB;
use Illuminate\Database\Seeder;
use App\Models\ExpensesType;

class ExpensesTypeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('expenses_types')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        ExpensesType::updateOrCreate([
            'id' => 1
        ],
        [
            'active' => 1,
            'en' => [
                'name' => 'electricity',
            ],
            'ar' => [
                'name' => 'الكهرباء'
            ]
        ]);

        ExpensesType::updateOrCreate([
            'id' => 2
        ],
        [
            'active' => 1,
            'en' => [
                'name' => 'Rent',
            ],
            'ar' => [
                'name' => 'الايجار',
            ]
        ]);
    }
}
