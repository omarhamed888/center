<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Modules\GroupSession;
use App\Modules\Group;

class CreateSessions extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:create-sessions';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Command description';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        /*$date = now();
        Group::whereHas('group_schedule', function ($q) {
            $q->where('day_of_week')
        })->whereHas('academic_year', function ($q) {
            $q->where('day_of_week')
        });*/
    }
}
