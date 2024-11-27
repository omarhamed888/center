<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class FeaturesSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('features')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $features = [
            'languages-feature',
            'smtp-feature',
            'file-manager-feature',
        ];

        foreach ($features as $feature) {
            DB::table('features')->updateOrInsert(
                ['feature' => $feature],
                ['feature' => $feature,'active_at' => null]
            );
        }
    }
}
