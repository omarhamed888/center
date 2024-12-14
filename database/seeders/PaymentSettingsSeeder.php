<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Seeder;
use App\Models\PaymentSetting;

class PaymentSettingsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('payment_settings')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        PaymentSetting::updateOrCreate([
            'id' => 1
        ],
        [
            'name' => 'monthly',
        ]);
    }
}
