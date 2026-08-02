<?php

namespace App\Identity;

use App\Models\Student;
use App\Models\Teacher;
use Illuminate\Contracts\Auth\Authenticatable;
use Modules\AdminRoleAuthModule\Models\Admin;

final class LocalIdentityProfileResolver
{
    public function resolve(IdentityPrincipal $principal): ?Authenticatable
    {
        $model = match ($principal->type) {
            IdentityType::Admin => Admin::class,
            IdentityType::Teacher => Teacher::class,
            IdentityType::Student => Student::class,
        };

        /** @var Authenticatable|null $profile */
        $profile = $model::query()
            ->withoutGlobalScopes()
            ->whereKey($principal->id)
            ->where('active', 1)
            ->whereNull('deleted_at')
            ->first();

        if ($profile === null || (string) $profile->getAuthIdentifier() !== $principal->id) {
            return null;
        }

        return $profile;
    }
}
