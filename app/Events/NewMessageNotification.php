<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Broadcasting\PrivateChannel;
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

        Notification::create([
            'student_id' => $studentId,
            'message' => $message,
        ]);
    }

    public function broadcastOn()
    {
        // return new PrivateChannel('student.' . $this->studentId);
    }

    public function broadcastAs()
    {
        return 'new.message';
    }
}
