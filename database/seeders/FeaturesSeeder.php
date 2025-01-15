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
            'languages-feature' => null,
            'smtp-feature' => now(),
            'file-manager-feature' => null,
            'firebase-feature' => null,
            'track-financials-feature' => now(),
        ];

        foreach ($features as $feature => $active_at) {
            DB::table('features')->updateOrInsert(
                ['feature' => $feature],
                ['feature' => $feature,'active_at' => $active_at]
            );
        }
    }
}
