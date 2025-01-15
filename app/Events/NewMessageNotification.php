<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
use App\Models\Notification;
use App\Models\Student;

class NewMessageNotification implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public $message;
    public $studentId;

    public function __construct($message, $studentId)
    {
        $this->message = $message;
        $this->studentId = $studentId;

        // Store the notification in the database
        Notification::create([
            'student_id' => $studentId,
            'message' => $message,
        ]);
    }

    public function broadcastOn()
    {
        // Use a private channel for the specific student
        return new PrivateChannel('student.' . $this->studentId);
    }

    public function broadcastAs()
    {
        return 'new.message';
    }
}
