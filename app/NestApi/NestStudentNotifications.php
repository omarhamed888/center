<?php

namespace App\NestApi;

use App\Models\Notification;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;

/**
 * Resolves student unseen notifications for Blade header (legacy Eloquent or Nest).
 */
final class NestStudentNotifications
{
    use NestIntegrationsAdminBridge;

    /**
     * @return Collection<int, object|Notification>
     */
    public function unseen(Request $request): Collection
    {
        if (! $this->nestIntegrationsEnabled()) {
            $user = Auth::user();
            if ($user === null || ! method_exists($user, 'unseenNotifications')) {
                return collect();
            }

            return $user->unseenNotifications;
        }

        return $this->nestUnseenNotifications($request);
    }
}
