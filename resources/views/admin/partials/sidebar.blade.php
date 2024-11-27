<!-- main-sidebar -->
<div class="app-sidebar__overlay" data-toggle="sidebar"></div>
<aside class="app-sidebar sidebar-scroll">
	<div class="main-sidebar-header active">
		<a class="desktop-logo logo-light active" href="javascript:void(0);"><img src="{{ $settings['site_logo']->getProcessedValue()??'' }}" class="main-logo" alt="logo"></a>
		<a class="logo-icon mobile-logo icon-light active" href="javascript:void(0);"><img src="{{ $settings['site_icon']->getProcessedValue()??'' }}" class="logo-icon" alt="logo"></a>
	</div>
	<div class="main-sidemenu">
		<div class="app-sidebar__user clearfix">
			<div class="dropdown user-pro-body">
				<div class="">
					<img alt="{{auth()->guard('admin')->user()->name}}" class="avatar avatar-xl brround" src="{{auth()->guard('admin')->user()->image}}"><span class="avatar-status profile-status bg-green"></span>
				</div>
				<div class="user-info">
					<h4 class="font-weight-semibold mt-3 mb-0">{{auth()->guard('admin')->user()->name}}</h4>
					<span class="mb-0 text-muted">{{auth()->guard('admin')->user()->user_name}}</span>
				</div>
			</div>
		</div>
		<ul class="side-menu">
			<li class="side-item side-item-category">{{__('Main')}}</li>
			<li class="slide">
				<a class="side-menu__item" href="{{ route('admin.dashboard') }}"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24"><path fill="" d="M13 9V3h8v6zM3 13V3h8v10zm10 8V11h8v10zM3 21v-6h8v6z"/></svg><span class="side-menu__label">{{__('Dashboard')}}</span></a>
			</li>
			@if( auth()->guard('admin')->user()->can('View Admin Roles') || 
                auth()->guard('admin')->user()->can('View General Settings') || 
                auth()->guard('admin')->user()->can('View Languages') ||
                auth()->guard('admin')->user()->can('View SMTP Settings') || 
                auth()->guard('admin')->user()->can('View File Manager') ||
                auth()->guard('admin')->user()->can('View Regions') ||
                auth()->guard('admin')->user()->can('View Branches') )
			<li class="side-item side-item-category">{{__('Settings & Roles')}}</li>
			@can('View Admin Roles')
				<li class="slide {{request()->segment(2) == 'roles'?'active':''}}">
					<a class="side-menu__item" href="{{ route('admin.roles.index') }}">
						<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24"><path fill="" d="M6 22q-.825 0-1.412-.587T4 20V10q0-.825.588-1.412T6 8h1V6q0-2.075 1.463-3.537T12 1t3.538 1.463T17 6v2h1q.825 0 1.413.588T20 10v10q0 .825-.587 1.413T18 22zm6-5q.825 0 1.413-.587T14 15t-.587-1.412T12 13t-1.412.588T10 15t.588 1.413T12 17M9 8h6V6q0-1.25-.875-2.125T12 3t-2.125.875T9 6z"/></svg><span class="side-menu__label">{{__('Roles')}}</span></a>
				</li>
			@endcan
			@if( auth()->guard('admin')->user()->can('View General Settings') || 
                auth()->guard('admin')->user()->can('View Languages') ||
                auth()->guard('admin')->user()->can('View SMTP Settings') || 
                auth()->guard('admin')->user()->can('View File Manager') ||
                auth()->guard('admin')->user()->can('View Regions') ||
                auth()->guard('admin')->user()->can('View Branches') )
			<li class="slide">
				<a class="side-menu__item" data-toggle="slide" href="javascript:void(0)"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24"><path fill="" d="M12 15.5A3.5 3.5 0 0 1 8.5 12A3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5a3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.06-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.63.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.06.74 1.69.99l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.63-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64z"/></svg><span class="side-menu__label">{{__('Settings')}}</span><i class="angle fe fe-chevron-down"></i></a>
				<ul class="slide-menu">
					@can('View General Settings')
						<li><a class="slide-item {{request()->segment(3) == 'general-settings'?'active':''}}" href="{{ route('admin.general-settings.index') }}">{{__('General Settings')}}</a></li>
					@endcan
					@feature('languages-feature')
						@can('View Languages')
							<li><a class="slide-item {{request()->segment(3) == 'languages'?'active':''}}" href="{{ route('admin.languages.index') }}">{{__('Language Settings')}}</a></li>
						@endcan
					@endfeature
					@feature('smtp-feature')
						@can('View SMTP Settings')
							<li><a class="slide-item {{request()->segment(3) == 'smtp-settings'?'active':''}}" href="{{ route('admin.smtp-settings.index') }}">{{__('SMTP Settings')}}</a></li>
						@endcan
					@endfeature
					@feature('file-manager-feature')
						@can('View File Manager')
							<li><a class="slide-item {{request()->segment(3) == 'file-manager'?'active':''}}" href="{{ route('admin.file-manager.index') }}">{{__('File Manager')}}</a></li>
						@endcan
					@endfeature
					@feature('regions-branches-feature')
						@can('View Regions')
							<li><a class="slide-item {{request()->segment(3) == 'regions'?'active':''}}" href="{{ route('admin.regions.index') }}">{{__('Regions Settings')}}</a></li>
						@endcan
						@can('View Branches')
							<li><a class="slide-item {{request()->segment(3) == 'branches'?'active':''}}" href="{{ route('admin.branches.index') }}">{{__('Branches Settings')}}</a></li>
						@endcan
					@endfeature
					@can('View Types')
						<li><a class="slide-item {{request()->segment(3) == 'types'?'active':''}}" href="{{ route('admin.types.index') }}">{{__('Types Settings')}}</a></li>
					@endcan
				</ul>
			</li>
			@endif
			@endif
			<li class="side-item side-item-category">{{__('Admins & users')}}</li>
			@can('View Admins')
				<li class="slide {{request()->segment(3) == 'admins'?'active':''}}">
					<a class="side-menu__item" href="{{ route('admin.admins.index') }}"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 26 26"><path fill="" d="M16.563 15.9c-.159-.052-1.164-.505-.536-2.414h-.009c1.637-1.686 2.888-4.399 2.888-7.07c0-4.107-2.731-6.26-5.905-6.26c-3.176 0-5.892 2.152-5.892 6.26c0 2.682 1.244 5.406 2.891 7.088c.642 1.684-.506 2.309-.746 2.396c-3.324 1.203-7.224 3.394-7.224 5.557v.811c0 2.947 5.714 3.617 11.002 3.617c5.296 0 10.938-.67 10.938-3.617v-.811c0-2.228-3.919-4.402-7.407-5.557m-5.516 8.709c0-2.549 1.623-5.99 1.623-5.99l-1.123-.881c0-.842 1.453-1.723 1.453-1.723s1.449.895 1.449 1.723l-1.119.881s1.623 3.428 1.623 6.018c0 .406-3.906.312-3.906-.028"/></svg><span class="side-menu__label">{{__('Admins')}}</span></a>
				</li>
			@endcan
		</ul>
	</div>
</aside>