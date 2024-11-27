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

        $images = array('site_logo' => 'logo.png', 'site_icon' => 'icon.png');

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
                'value'    => 'إم تي إيه جيم'
            ],
            'en' => [
                'value'    => 'MTA GYM'
            ]
        ]);

        Setting::updateOrCreate([
            'key'    => 'site_keywords'
        ],[
            'key'    => 'site_keywords',
            'type'   => 'fixed',
            'ar' => [
                'value'    => 'GYM, Sports'
            ]
        ]);

        Setting::updateOrCreate([
            'key'    => 'site_description'
        ],[
            'key'    => 'site_description',
            'type'   => 'text',
            'ar' => [
                'value'    => 'موقع خاص بجيم محلي يهدف لعرض نشاطات الجيم اليومية, والمتابعة مع المشتركين ومراقبة مدى تقدمهم, يتميز الموقع بالوان جذابة ومريحة للنظر بالاضافة الى السهولة في التعامل والانسيابية في التصفح'
            ],
            'en' => [
                'value'    => 'A website for a local gym that aims to display the gym’s daily activities, follow up with members and monitor their progress. The website is characterised by attractive and comfortable colours, in addition to ease of use and smooth browsing.'
            ]
        ]);
    }
}
