<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Repositories\DBDepartmentsRepository;
use App\Repositories\DBTeachersRepository;
use App\Repositories\DBStudentsRepository;

class RepositoryServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->app->bind('DepartmentCrudRepository', function($app) {
            return new DBDepartmentsRepository();
        });

        $this->app->bind('TeacherCrudRepository', function($app) {
            return new DBTeachersRepository();
        });

        $this->app->bind('StudentCrudRepository', function($app) {
            return new DBStudentsRepository();
        });
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        //
    }
}
