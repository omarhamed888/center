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
					<img alt="{{auth()->user()->name}}" class="avatar avatar-xl brround" src="{{auth()->user()->image}}"><span class="avatar-status profile-status bg-green"></span>
				</div>
				<div class="user-info">
					<h4 class="font-weight-semibold mt-3 mb-0">{{auth()->user()->name}}</h4>
					<span class="mb-0 text-muted">{{auth()->user()->user_name}}</span>
				</div>
			</div>
		</div>
		<ul class="side-menu">
			<li class="side-item side-item-category">{{__('Main')}}</li>
			<li class="slide">
				<a class="side-menu__item" href="{{ route(auth()->getDefaultDriver().'.dashboard') }}"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24"><path fill="" d="M13 9V3h8v6zM3 13V3h8v10zm10 8V11h8v10zM3 21v-6h8v6z"/></svg><span class="side-menu__label">{{__('Dashboard')}}</span></a>
			</li>
			@if( auth()->user()->can('View Admin Roles') ||
                auth()->user()->can('View General Settings') ||
                auth()->user()->can('View Languages') ||
                auth()->user()->can('View SMTP Settings') ||
                auth()->user()->can('View File Manager') ||
                auth()->user()->can('View Departments') ||
                auth()->user()->can('View Study Classes') ||
                auth()->user()->can('View Subjects') ||
                auth()->user()->can('View Classrooms') ||
                auth()->user()->can('View StudentBehaviors') ||
                auth()->user()->can('View Types') ||
                auth()->user()->can('View Homework Status') ||
                auth()->user()->can('View Groups') ||
                auth()->user()->can('View Students Groups') ||
                auth()->user()->can('View Expenses Types') ||
                auth()->user()->can('View Payment Status') ||
                auth()->user()->can('View Subject Grades') ||
                auth()->user()->can('View Academic Years') ||
                auth()->user()->can('View Group Schedules') )
			<li class="side-item side-item-category">{{__('Settings & Roles')}}</li>
			@can('View Admin Roles')
				<li class="slide {{request()->segment(2) == 'roles'?'active':''}}">
					<a class="side-menu__item" href="{{ route(auth()->getDefaultDriver().'.roles.index') }}">
						<svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24"><path fill="" d="M6 22q-.825 0-1.412-.587T4 20V10q0-.825.588-1.412T6 8h1V6q0-2.075 1.463-3.537T12 1t3.538 1.463T17 6v2h1q.825 0 1.413.588T20 10v10q0 .825-.587 1.413T18 22zm6-5q.825 0 1.413-.587T14 15t-.587-1.412T12 13t-1.412.588T10 15t.588 1.413T12 17M9 8h6V6q0-1.25-.875-2.125T12 3t-2.125.875T9 6z"/></svg><span class="side-menu__label">{{__('Roles')}}</span></a>
				</li>
			@endcan
			@if( auth()->user()->can('View General Settings') ||
                auth()->user()->can('View Languages') ||
                auth()->user()->can('View SMTP Settings') ||
                auth()->user()->can('View File Manager') ||
                auth()->user()->can('View Departments') ||
                auth()->user()->can('View Study Classes') ||
                auth()->user()->can('View Subjects') ||
                auth()->user()->can('View Classrooms') ||
                auth()->user()->can('View StudentBehaviors') ||
                auth()->user()->can('View Types') ||
                auth()->user()->can('View Homework Status')||
                auth()->user()->can('View Groups') ||
                auth()->user()->can('View Students Groups') ||
                auth()->user()->can('View Homework Status') ||
                auth()->user()->can('View Expenses Types') ||
                auth()->user()->can('View Payment Status') ||
                auth()->user()->can('View Subject Grades') ||
                auth()->user()->can('View Academic Years') ||
                auth()->user()->can('View Group Schedules') )
			<li class="slide">
				<a class="side-menu__item" data-toggle="slide" href="javascript:void(0)"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24"><path fill="" d="M12 15.5A3.5 3.5 0 0 1 8.5 12A3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5a3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.06-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.63.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.06.74 1.69.99l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.63-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64z"/></svg><span class="side-menu__label">{{__('Settings')}}</span><i class="angle fe fe-chevron-down"></i></a>
				<ul class="slide-menu">
					@can('View General Settings')
						<li><a class="slide-item {{request()->segment(3) == 'general-settings'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.general-settings.index') }}">{{__('General Settings')}}</a></li>
					@endcan
					@feature('languages-feature')
						@can('View Languages')
							<li><a class="slide-item {{request()->segment(3) == 'languages'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.languages.index') }}">{{__('Language Settings')}}</a></li>
						@endcan
					@endfeature
					@feature('smtp-feature')
						@can('View SMTP Settings')
							<li><a class="slide-item {{request()->segment(3) == 'smtp-settings'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.smtp-settings.index') }}">{{__('SMTP Settings')}}</a></li>
						@endcan
					@endfeature
					@feature('firebase-feature')
						@can('View Firebase Settings')
							<li><a class="slide-item {{request()->segment(3) == 'firebase-settings'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.firebase-settings.index') }}">{{__('Firebase Settings')}}</a></li>
						@endcan
					@endfeature
					@feature('file-manager-feature')
						@can('View File Manager')
							<li><a class="slide-item {{request()->segment(3) == 'file-manager'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.file-manager.index') }}">{{__('File Manager')}}</a></li>
						@endcan
					@endfeature
					@can('View Departments')
						<li><a class="slide-item {{request()->segment(3) == 'departments'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.departments.index') }}">{{__('Departments Settings')}}</a></li>
					@endcan
					@can('View Study Classes')
                        <li><a class="slide-item {{request()->segment(3) == 'study-classes'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.study-classes.index') }}">{{__('Study Classes Settings')}}</a></li>
					@endcan
					@can('View Subjects')
                        <li><a class="slide-item {{request()->segment(3) == 'subjects'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.subjects.index') }}">{{__('Subjects Settings')}}</a></li>
					@endcan
                    @can('View Classrooms')
                        <li><a class="slide-item {{request()->segment(3) == 'clasrooms'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.classrooms.index') }}">{{__('Classrooms Settings')}}</a></li>
					@endcan
                    @can('View Student Behaviors')
                        <li><a class="slide-item {{request()->segment(3) == 'student-behaviors'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.student-behaviors.index') }}">{{__('Student Behaviors Settings')}}</a></li>
					@endcan
					@can('View Types')
                        <li><a class="slide-item {{request()->segment(3) == 'types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.types.index') }}">{{__('Types Settings')}}</a></li>
					@endcan
					@can('View Homework Status')
                        <li><a class="slide-item {{request()->segment(3) == 'types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.homework-status.index') }}">{{__('Homework Status Settings')}}</a></li>
					@endcan
                    @can('View Groups')
                        <li><a class="slide-item {{request()->segment(3) == 'groups'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.groups.index') }}">{{__('Groups Settings')}}</a></li>
					@endcan
					@can('View Students Groups')
                        <li><a class="slide-item {{request()->segment(3) == 'student-groups'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.student-groups.index') }}">{{__('Students Groups Settings')}}</a></li>
          			@endcan
                    @can('View Expenses Types')
                        <li><a class="slide-item {{request()->segment(3) == 'expenses-types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.expenses-types.index') }}">{{__('Expenses Types Settings')}}</a></li>
					@endcan
                    @can('View Payment Status')
                        <li><a class="slide-item {{request()->segment(3) == 'payment-status'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.payment-status.index') }}">{{__('Payment Status Settings')}}</a></li>
					@endcan
					@can('View Subject Grades')
                        <li><a class="slide-item {{request()->segment(3) == 'grades'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.grades.index') }}">{{__('Subject Grades Settings')}}</a></li>
					@endcan
					@can('View Academic Years')
                        <li><a class="slide-item {{request()->segment(3) == 'academic-years'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.academic-years.index') }}">{{__('Academic Years Settings')}}</a></li>
					@endcan
					@can('View Group Schedules')
                        <li><a class="slide-item {{request()->segment(3) == 'group-schedules'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.group-schedules.index') }}">{{__('Group Schedules Settings')}}</a></li>
					@endcan
				</ul>
			</li>
			@endif
			@endif
			@if( auth()->user()->can('View Admins') ||
				auth()->user()->can('View Teachers') ||
				auth()->user()->can('View Students')
			)
			<li class="side-item side-item-category">{{__('Admins & users')}}</li>
				@can('View Admins')
					<li class="slide {{request()->segment(3) == 'admins'?'active':''}}">
						<a class="side-menu__item" href="{{ route(auth()->getDefaultDriver().'.admins.index') }}"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 26 26"><path fill="" d="M16.563 15.9c-.159-.052-1.164-.505-.536-2.414h-.009c1.637-1.686 2.888-4.399 2.888-7.07c0-4.107-2.731-6.26-5.905-6.26c-3.176 0-5.892 2.152-5.892 6.26c0 2.682 1.244 5.406 2.891 7.088c.642 1.684-.506 2.309-.746 2.396c-3.324 1.203-7.224 3.394-7.224 5.557v.811c0 2.947 5.714 3.617 11.002 3.617c5.296 0 10.938-.67 10.938-3.617v-.811c0-2.228-3.919-4.402-7.407-5.557m-5.516 8.709c0-2.549 1.623-5.99 1.623-5.99l-1.123-.881c0-.842 1.453-1.723 1.453-1.723s1.449.895 1.449 1.723l-1.119.881s1.623 3.428 1.623 6.018c0 .406-3.906.312-3.906-.028"/></svg><span class="side-menu__label">{{__('Admins')}}</span></a>
					</li>
				@endcan
				@can('View Teachers')
				<li class="slide {{request()->segment(3) == 'teachers'?'active':''}}">
					<a class="side-menu__item" href="{{ route(auth()->getDefaultDriver().'.teachers.index') }}"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 26 26"><path fill="" d="M20 17a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H9.46c.35.61.54 1.3.54 2h10v11h-9v2m4-10v2H9v13H7v-6H5v6H3v-8H1.5V9a2 2 0 0 1 2-2zM8 4a2 2 0 0 1-2 2a2 2 0 0 1-2-2a2 2 0 0 1 2-2a2 2 0 0 1 2 2"/></svg><span class="side-menu__label">{{__('Teachers')}}</span></a>
				</li>
				@endcan
				@can('View Students')
				<li class="slide {{request()->segment(3) == 'students'?'active':''}}">
					<a class="side-menu__item" href="{{ route(auth()->getDefaultDriver().'.students.index') }}"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 26 26"><path fill="" d="m16 7.78l-.313.095l-12.5 4.188L.345 13L2 13.53v8.75c-.597.347-1 .98-1 1.72a2 2 0 1 0 4 0c0-.74-.403-1.373-1-1.72v-8.06l2 .655V20c0 .82.5 1.5 1.094 1.97c.594.467 1.332.797 2.218 1.093c1.774.59 4.112.937 6.688.937s4.914-.346 6.688-.938c.886-.295 1.624-.625 2.218-1.093C25.5 21.5 26 20.82 26 20v-5.125l2.813-.938L31.655 13l-2.843-.938l-12.5-4.187zm0 2.095L25.375 13L16 16.125L6.625 13zm-8 5.688l7.688 2.562l.312.094l.313-.095L24 15.562V20c0 .01.004.126-.313.375c-.316.25-.883.565-1.625.813C20.58 21.681 18.395 22 16 22s-4.58-.318-6.063-.813c-.74-.247-1.308-.563-1.624-.812C7.995 20.125 8 20.01 8 20z"/></svg><span class="side-menu__label">{{__('Students')}}</span></a>
				</li>
				@endcan
			@endif
		</ul>
	</div>
</aside>
