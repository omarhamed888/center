<?php
namespace Modules\AdminRoleAuthModule\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\AdminRoleAuthModule\Models\Setting;
use Modules\AdminRoleAuthModule\Models\SettingTranslation;
use Storage;
use Config;
use DB;

class GeneralSettingsSeeder extends Seeder
{
    public function run()
    { 
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        Setting::truncate();
        SettingTranslation::truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        Config::set('filesystems.disks.local', array(
            'driver' => 'local',
            'url' => env('APP_URL') . 'seed_images/' ,
            'root' => public_path('seed_images/')
        ));
        $disk = Storage::disk('public');
        $disk2 = Storage::disk('local');

        $images = array('site_logo' => 'logo.png', 'site_icon' => 'icon.png', 'site_background_image' => 'background.jpeg');

        foreach ($images as $key => $image) {
            $disk->exists('/logo/'.$image)?$disk->delete('/logo/'.$image):'';
            if ( $disk2->exists('/'.$image) )
                $disk->writeStream( '/logo/'.$image, $disk2->readStream(''.$image) );
            Setting::updateOrCreate([
                'key'    => $key
            ],[
                'key'    => $key,
                'type'   => 'image',
                'ar' => [
                    'value'    => 'logo/'.$image
                ]
            ]);
        }

        Setting::updateOrCreate([
            'key'    => 'site_name'
        ],[
            'key'    => 'site_name',
            'type'   => 'text',
            'ar' => [
                'value'    => 'مجموعات التفوق'
            ],
            'en' => [
                'value'    => 'AlTafawoq System for Managing Private Tutoring Centers'
            ]
        ]);

        Setting::updateOrCreate([
            'key'    => 'site_keywords'
        ],[
            'key'    => 'site_keywords',
            'type'   => 'fixed',
            'ar' => [
                'value'    => 'teaching, lessones'
            ]
        ]);

        Setting::updateOrCreate([
            'key'    => 'site_description'
        ],[
            'key'    => 'site_description',
            'type'   => 'text',
            'ar' => [
                'value'    => 'ﻫﻮ ﻧﻈﺎﻡ ﻹﺩﺍﺭﺓ ﺍﻟﺠﻮﺍﻧﺐ ﺍﻻﺩﺍﺭﻳﺔ ﻭﺍﻟﻤﺎﻟﻴﺔ ﻟﻤﺮﺍﻛﺰ ﺍﻟﺪﺭﻭﺱ ﺍﻟﺨﺼﻮﺻﻴﺔ ﺑﺎﻟﺘﺮﻛﻴﺰ ﻋﻠﻰ ﺍﻟﻄﻼﺏ ﻭﻣﺠﻤﻮﻋﺎﺗﻬﻢ ﻭﺍﻟﻤﺪﺭﺳﻴﻦ ﻭﻃﻼﺑﻬﻢ ﻭﺍﻟﺠﻮﺍﻧﺐ ﺍﻟﻤﺎﻟﻴﺔ ﻣﻦ ﺟﻬﺔ ﺍﻻﻳﺮﺍﺩﺍﺕ ﻭﺍﻟﻤﺼﺮﻭﻓﺎﺕ ﻭﺣﺴﺎﺏ ﺍﻻﺭﺑﺎﺡ .'
            ],
            'en' => [
                'value'    => 'It is a system for managing the administrative and financial aspects of private tutoring centers, focusing on students and their groups, teachers and their students, and financial aspects in terms of revenues, expenses, and profit calculation.'
            ]
        ]);
    }
}
