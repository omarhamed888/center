<?php

namespace Modules\AdminRoleAuthModule\Providers;

use Illuminate\Support\ServiceProvider;
use Modules\AdminRoleAuthModule\Repositories\DBAdminsRepository;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;
use Modules\AdminRoleAuthModule\Repositories\DBRolesRepository;
use Modules\AdminRoleAuthModule\RepositoryInterface\LanguagesRepositoryInterface;
use Modules\AdminRoleAuthModule\Repositories\DBLanguagesRepository;
use Modules\AdminRoleAuthModule\RepositoryInterface\SettingsRepositoryInterface;
use Modules\AdminRoleAuthModule\Repositories\DBSettingsRepository;

class RepositoryServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->app->bind('AdminCrudRepository', function($app) {
            return new DBAdminsRepository();
        });
        $this->app->bind(RolesRepositoryInterface::class, DBRolesRepository::class);
        $this->app->bind(LanguagesRepositoryInterface::class, DBLanguagesRepository::class);
        $this->app->bind(SettingsRepositoryInterface::class, DBSettingsRepository::class);
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        //
    }
}
