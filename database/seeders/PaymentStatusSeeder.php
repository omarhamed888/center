<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Seeder;
use App\Models\PaymentStatus;

class PaymentStatusSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('payment_statuses')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        PaymentStatus::updateOrCreate([
            'id' => 1
        ],
        [
            'active' => 1,
            'color' => '#DC3545',
            'en' => [
                'name' => 'pending',
            ],
            'ar' => [
                'name' => 'مطالب',
            ]
        ]);

        PaymentStatus::updateOrCreate([
            'id' => 2
        ],
        [
            'active' => 1,
            'color' => '#FD7E14',
            'en' => [
                'name' => 'discount',
            ],
            'ar' => [
                'name' => 'مخفض',
            ]
        ]);

        PaymentStatus::updateOrCreate([
            'id' => 3
        ],
        [
            'active' => 1,
            'color' => '#FFC107',
            'en' => [
                'name' => 'exempt',
            ],
            'ar' => [
                'name' => 'معفى'
            ]
        ]);

        PaymentStatus::updateOrCreate([
            'id' => 4
        ],
        [
            'active' => 1,
            'color' => '#28A745',
            'en' => [
                'name' => 'complete',
            ],
            'ar' => [
                'name' => 'مدفوع'
            ]
        ]);

        PaymentStatus::updateOrCreate([
            'id' => 5
        ],
        [
            'active' => 1,
            'color' => '#0005ff',
            'en' => [
                'name' => 'Bonus',
            ],
            'ar' => [
                'name' => 'حافز'
            ]
        ]);
    }
}
