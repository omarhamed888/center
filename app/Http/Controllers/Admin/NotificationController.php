<?php

namespace App\Http\Controllers\Admin;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\NestApi\NestIntegrationsAdminBridge;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class NotificationController extends Controller
{
    use NestIntegrationsAdminBridge;

    /**
     * Mark a notification as seen.
     */
    public function markAsSeen(Request $request, $id)
    {
        try {
            if ($this->nestIntegrationsEnabled()) {
                return response()->json($this->nestMarkNotificationSeen($request, (string) $id));
            }

            $notification = Notification::findOrFail($id);
            $notification->update(['seen' => 1]);

            return response()->json(['success' => true]);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        }
    }
}
