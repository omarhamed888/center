// import axios from 'axios';
// import Echo from 'laravel-echo';
// import Pusher from 'pusher-js';

// // Set up Axios
// window.axios = axios;
// window.axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';

// // Set up Pusher and Laravel Echo
// window.Pusher = Pusher;

// window.Echo = new Echo({
//     broadcaster: 'pusher',
//     key: process.env.MIX_PUSHER_APP_KEY,
//     cluster: process.env.MIX_PUSHER_APP_CLUSTER,
//     forceTLS: true
// });

// // Listen for the NewMessageNotification event
// window.Echo.channel('notifications')
//     .listen('.new.message', (data) => {
//         console.log('New Notification:', data.message);

//         // Display the notification to the user
//         alert(data.message); // Or use a toast library like Toastr
//     });

//     window.Echo = new Echo({
//         broadcaster: 'pusher',
//         key: process.env.MIX_PUSHER_APP_KEY,
//         cluster: process.env.MIX_PUSHER_APP_CLUSTER,
//         forceTLS: true,
//         enabledTransports: ['ws', 'wss'], // Force WebSocket transport
//         disableStats: true, // Disable stats to reduce noise in logs
//     });

//     // Enable Pusher logging
//     window.Pusher.logToConsole = true;

import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

window.Pusher = Pusher;

window.Echo = new Echo({
    broadcaster: 'pusher',
    key: process.env.MIX_PUSHER_APP_KEY,
    cluster: process.env.MIX_PUSHER_APP_CLUSTER,
    forceTLS: true,
});

// Get the authenticated user's ID (student's user_id)
const studentId = document.querySelector('meta[name="student-id"]').getAttribute('content');

// Listen for the private channel
window.Echo.private(`user.${studentId}`)
    .listen('.new.message', (data) => {
        console.log('New Notification:', data.message);

        // Display the notification to the student
        alert(data.message); // Or use a toast library like Toastr
    });
