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
const studentId = document.querySelector('meta[name="student-id"]')?.getAttribute('content');
const pusherKey = import.meta.env.VITE_PUSHER_APP_KEY;

if (studentId && pusherKey) {
    const scheme = import.meta.env.VITE_PUSHER_SCHEME ?? 'https';
    const configuredPort = Number(import.meta.env.VITE_PUSHER_PORT ?? (scheme === 'https' ? 443 : 80));
    const echoOptions = {
        broadcaster: 'pusher',
        key: pusherKey,
        cluster: import.meta.env.VITE_PUSHER_APP_CLUSTER ?? 'mt1',
        forceTLS: scheme === 'https',
        wsPort: configuredPort,
        wssPort: configuredPort,
        enabledTransports: ['ws', 'wss'],
        authEndpoint: '/broadcasting/auth',
    };
    if (import.meta.env.VITE_PUSHER_HOST) {
        echoOptions.wsHost = import.meta.env.VITE_PUSHER_HOST;
    }

    window.Echo = new Echo(echoOptions);
    window.Echo.private(`student.${studentId}`)
        .listen('.new.message', (data) => {
            window.dispatchEvent(new CustomEvent('student-notification', { detail: data }));
            if (window.toastr && typeof window.toastr.info === 'function') {
                window.toastr.info(data.message);
            }
        });
}
