<?php

namespace App\Http\Controllers\Admin;

use Illuminate\Http\Request;
use App\Http\Controllers\Controller;
use App\Models\Notification;

class NotificationController extends Controller
{
    /**
     * Mark a notification as seen.
     */
    public function markAsSeen($id)
    {
        $notification = Notification::findOrFail($id);
        $notification->update(['seen' => 1]);

        return response()->json(['success' => true]);
    }
}
