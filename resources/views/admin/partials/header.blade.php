<!-- main-header opened -->
<div class="main-header sticky side-header nav nav-item">
    <div class="container-fluid">
        <div class="main-header-left ">
            <div class="responsive-logo">
                <a href="javascript:void(0);"><img src="{{ $settings['site_logo']->getProcessedValue()??'' }}" class="logo-1" alt="logo"></a>
                <a href="javascript:void(0);"><img src="{{ $settings['site_icon']->getProcessedValue()??'' }}" class="logo-2" alt="logo"></a>
            </div>
            <div class="app-sidebar__toggle" data-toggle="sidebar">
                <a class="open-toggle" href="#"><i class="header-icon fe fe-align-left"></i></a>
                <a class="close-toggle" href="#"><i class="header-icons fe fe-x"></i></a>
            </div>
        </div>
        <div class="main-header-right">

            @include('admin.partials.languages')

            <div class="nav nav-item navbar-nav-right ml-auto">
                <div class="nav-link" id="bs-example-navbar-collapse-1">
                    <form class="navbar-form" role="search">
                        <div class="input-group">
                            <input type="text" class="form-control" placeholder="Search">
                            <span class="input-group-btn">
                                <button type="reset" class="btn btn-default">
                                    <i class="fas fa-times"></i>
                                </button>
                                <button type="submit" class="btn btn-default nav-link resp-btn">
                                    <svg xmlns="http://www.w3.org/2000/svg" class="header-icon-svgs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-search"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                                </button>
                            </span>
                        </div>
                    </form>
                </div>

                @if(auth()->getDefaultDriver() === 'student')
                    @php
                        $unseenNotifications = app(\App\NestApi\NestStudentNotifications::class)->unseen(request());
                        $notificationCount = $unseenNotifications->count();
                    @endphp
                    <div class="dropdown nav-item main-header-notification">
                        <a class="new nav-link" href="#">
                            <svg xmlns="http://www.w3.org/2000/svg" class="header-icon-svgs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-bell">
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                                <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                            </svg>
                            @if($notificationCount > 0)
                                <span class="pulse"></span>
                            @endif
                        </a>
                        <div class="dropdown-menu dropdown-menu-right">
                            <div class="menu-header-content bg-primary text-right">
                                <div class="d-flex">
                                    <h6 class="dropdown-title mb-1 tx-15 text-white font-weight-semibold">{{__('Notifications')}}</h6>
                                </div>
                                <p class="dropdown-title-text subtext mb-0 text-white op-6 pb-0 tx-12">{{__('You have')}} {{ $notificationCount }} {{__('unread Notifications')}}</p>
                            </div>
                            <div class="main-notification-list Notification-scroll" style="max-height: 263px; position: relative; overflow-x: scroll;">
                                @foreach($unseenNotifications as $notification)
                                    <a class="d-flex p-3 border-bottom notification-item" href="#" data-notification-id="{{ $notification->id }}">
                                        <div style="max-height: 40px;" class="notifyimg bg-pink">
                                            <i class="la la-file-alt text-white"></i>
                                        </div>
                                        <div class="mr-3">
                                            <h5 class="notification-label mb-1">{{ __($notification->message) }}</h5>
                                            <div class="notification-subtext">{{ $notification->created_at?->diffForHumans() }}</div>
                                        </div>
                                    </a>
                                @endforeach
                            </div>
                        </div>
                    </div>
                @endif

                <div class="nav-item full-screen fullscreen-button">
                    <a class="new nav-link full-screen-link" href="#"><svg xmlns="http://www.w3.org/2000/svg" class="header-icon-svgs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-maximize"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg></a>
                </div>
                <div class="dropdown main-profile-menu nav nav-item nav-link">
                    <a class="profile-user d-flex" href=""><img alt="{{auth()->user()->name}}" src="{{auth()->user()->image}}"></a>
                    <div class="dropdown-menu">
                        <div class="main-header-profile bg-primary p-3">
                            <div class="d-flex wd-100p">
                                <div class="main-img-user"><img alt="{{auth()->user()->name}}" src="{{auth()->user()->image}}" class=""></div>
                                <div class="mr-3 my-auto">
                                    <h6>{{auth()->user()->name}}</h6><span>{{auth()->user()->user_name}}</span>
                                </div>
                            </div>
                        </div>
                        <a class="dropdown-item" href="{{route(auth()->getDefaultDriver().'.'.auth()->getDefaultDriver().'s.show', auth()->user()->id)}}"><i class="bx bx-user-circle"></i>{{__('Profile')}}</a>
                        <a class="dropdown-item" href="{{route(auth()->getDefaultDriver().'.password.confirm')}}"><i class="bx bx-lock"></i> {{__('Lockscreen')}}</a>
                        <form method="post" action="{{ route(auth()->getDefaultDriver().'.logout') }}">
                            @csrf
                            <button type="submit" class="dropdown-item"><i class="bx bx-log-out"></i> {{__('Sign Out')}}</button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
<!-- /main-header -->

<script>
document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.notification-item').forEach(function (item) {
        item.addEventListener('click', function (e) {
            e.preventDefault();

            const notificationId = item.getAttribute('data-notification-id');

            fetch(`/student/notifications/mark-as-seen/${notificationId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': '{{ csrf_token() }}'
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    item.remove();

                    const notificationCount = document.querySelector('.pulse');
                    if (notificationCount) {
                        const count = parseInt(notificationCount.textContent);
                        if (count > 1) {
                            notificationCount.textContent = count - 1;
                        } else {
                            notificationCount.remove();
                        }
                    }

                    const unreadCount = document.querySelector('.dropdown-title-text');
                    if (unreadCount) {
                        const currentCount = parseInt(unreadCount.textContent.match(/\d+/)[0]);
                        if (currentCount > 1) {
                            unreadCount.textContent = unreadCount.textContent.replace(
                                currentCount,
                                currentCount - 1
                            );
                        } else {
                            unreadCount.textContent = "{{ __('You have 0 unread Notifications') }}";
                        }
                    }
                }
            })
            .catch(error => {
                console.error('Error marking notification as seen:', error);
            });
        });
    });
});
</script>
