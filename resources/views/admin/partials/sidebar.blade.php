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
                auth()->user()->can('View Admins') ||
                auth()->user()->can('View Teachers') ||
                auth()->user()->can('View Students') )
			<li class="slide {{request()->segment(2) == 'users'?'is-expanded':''}}">
				<a class="side-menu__item {{request()->segment(2) == 'users'?'active':''}}" data-toggle="slide" href="javascript:void(0)"><svg class="side-menu__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="" d="M10 12c2.21 0 4-1.79 4-4s-1.79-4-4-4s-4 1.79-4 4s1.79 4 4 4m0-6a2 2 0 1 1 0 4c-1.11 0-2-.89-2-2s.9-2 2-2m2 14H2v-3c0-2.67 5.33-4 8-4c1 0 2.38.19 3.71.56c-.3.56-.48 1.18-.5 1.83c-.98-.29-2.1-.49-3.21-.49c-2.97 0-6.1 1.46-6.1 2.1v1.1H12zm8.8-3v-1.5c0-1.4-1.4-2.5-2.8-2.5s-2.8 1.1-2.8 2.5V17c-.6 0-1.2.6-1.2 1.2v3.5c0 .7.6 1.3 1.2 1.3h5.5c.7 0 1.3-.6 1.3-1.2v-3.5c0-.7-.6-1.3-1.2-1.3m-1.3 0h-3v-1.5c0-.8.7-1.3 1.5-1.3s1.5.5 1.5 1.3z"/></svg><span class="side-menu__label">{{__('Users & Roles')}}</span><i class="angle fe fe-chevron-down"></i></a>
				<ul class="slide-menu">
					@can('View Admin Roles')
						<li><a class="slide-item {{request()->segment(3) == 'roles'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.roles.index') }}">{{__('Roles')}}</a></li>
					@endcan
					@if(config('identity.mode') === 'nest' && config('identity.nest.runtime_authorization_enabled') === true)
						<li><a class="slide-item {{request()->segment(3) == 'authorization' && request()->segment(4) == 'job-titles'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.authorization.job-titles') }}">{{__('Job Titles')}}</a></li>
						<li><a class="slide-item {{request()->segment(3) == 'authorization' && request()->segment(4) == 'roles'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.authorization.roles') }}">{{__('Authorization Roles')}}</a></li>
						<li><a class="slide-item {{request()->segment(3) == 'authorization' && request()->segment(4) == 'principals'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.authorization.principals') }}">{{__('Effective Access')}}</a></li>
						<li><a class="slide-item {{request()->segment(3) == 'authorization' && request()->segment(4) == 'audit'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.authorization.audit') }}">{{__('Authorization Audit')}}</a></li>
					@endif
					@can('View Admins')
						<li><a class="slide-item {{request()->segment(3) == 'admins'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.admins.index') }}">{{__('Admins')}}</a></li>
					@endcan
					@can('View Teachers')
						<li><a class="slide-item {{request()->segment(3) == 'teachers'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.teachers.index') }}">{{__('Teachers')}}</a></li>
					@endcan
					@can('View Students')
						<li><a class="slide-item {{request()->segment(3) == 'students'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.students.index') }}">{{__('Students')}}</a></li>
					@endcan
				</ul>
			</li>
			@endif

			@if( auth()->user()->can('View Site Settings') ||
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
                auth()->user()->can('View Expenses Types') ||
                auth()->user()->can('View Payment Status') ||
                auth()->user()->can('View Academic Years') ||
                auth()->user()->can('View Grade Setting')||
                auth()->user()->can('View Daily Studys')||
                auth()->user()->can('View Total Grades'))
			<li class="slide {{request()->segment(2) == 'settings'?'is-expanded':''}}">
				<a class="side-menu__item" data-toggle="slide" href="javascript:void(0)"><svg xmlns="http://www.w3.org/2000/svg" class="side-menu__icon" viewBox="0 0 24 24"><path fill="" d="M12 15.5A3.5 3.5 0 0 1 8.5 12A3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5a3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.06-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.63.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.06.74 1.69.99l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.63-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64z"/></svg><span class="side-menu__label">{{__('General Settings')}}</span><i class="angle fe fe-chevron-down"></i></a>
				<ul class="slide-menu">
					@can('View Site Settings')
						<li><a class="slide-item {{request()->segment(3) == 'general-settings'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.general-settings.index') }}">{{__('Site Settings')}}</a></li>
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
					@can('View Student Behaviors')
                        <li><a class="slide-item {{request()->segment(3) == 'daily-studies'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.daily-studies.index') }}">{{__('Daily Studies Settings')}}</a></li>
					@endcan
					@can('View Types')
                        <li><a class="slide-item {{request()->segment(3) == 'types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.types.index') }}">{{__('Types Settings')}}</a></li>
					@endcan
					@can('View Homework Status')
                        <li><a class="slide-item {{request()->segment(3) == 'types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.homework-status.index') }}">{{__('Homework Status Settings')}}</a></li>
					@endcan
                    @can('View Expenses Types')
                        <li><a class="slide-item {{request()->segment(3) == 'expenses-types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.expenses-types.index') }}">{{__('Expenses Types Settings')}}</a></li>
					@endcan
                    @can('View Payment Status')
                        <li><a class="slide-item {{request()->segment(3) == 'payment-status'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.payment-status.index') }}">{{__('Payment Status Settings')}}</a></li>
					@endcan
					<!-- @can('View Subject Grades')
                        <li><a class="slide-item {{request()->segment(3) == 'grades'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.grades.index') }}">{{__('Subject Grades Settings')}}</a></li>
					@endcan -->
					@can('View Academic Years')
                        <li><a class="slide-item {{request()->segment(3) == 'academic-years'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.academic-years.index') }}">{{__('Academic Years Settings')}}</a></li>
					@endcan
					@can('View Grade Setting')
                        <li><a class="slide-item {{request()->segment(3) == 'types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.grade-settings.index') }}">{{__('Exam Grade Settings')}}</a></li>
					@endcan
					@can('View Total Grades')
                        <li><a class="slide-item {{request()->segment(3) == 'types'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.total-grades.index') }}">{{__('Total Grades Settings')}}</a></li>
					@endcan
				</ul>
			</li>
			@endif
			@if(auth()->user()->can('View Groups') ||
                auth()->user()->can('View Group Schedules') ||
                auth()->user()->can('View Students Groups') ||
                auth()->user()->can('View Group Sessions') ||
                auth()->user()->can('View Exam Enrollment') ||
                auth()->user()->can('View Exam Grades') )
            <li class="slide {{request()->segment(2) == 'student-affairs'?'is-expanded':''}}">
				<a class="side-menu__item" data-toggle="slide" href="javascript:void(0)">
					<svg class="side-menu__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="" d="M1 20v-2.8q0-.85.438-1.562T2.6 14.55q1.55-.775 3.15-1.162T9 13t3.25.388t3.15 1.162q.725.375 1.163 1.088T17 17.2V20zm18 0v-3q0-1.1-.612-2.113T16.65 13.15q1.275.15 2.4.513t2.1.887q.9.5 1.375 1.112T23 17v3zM9 12q-1.65 0-2.825-1.175T5 8t1.175-2.825T9 4t2.825 1.175T13 8t-1.175 2.825T9 12m10-4q0 1.65-1.175 2.825T15 12q-.275 0-.7-.062t-.7-.138q.675-.8 1.038-1.775T15 8t-.362-2.025T13.6 4.2q.35-.125.7-.163T15 4q1.65 0 2.825 1.175T19 8"/></svg><span class="side-menu__label">{{__('Student Affairs Department')}}</span><i class="angle fe fe-chevron-down"></i></a>
				<ul class="slide-menu">
					@can('View Groups')
                        <li><a class="slide-item {{request()->segment(3) == 'groups'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.groups.index') }}">{{__('Groups')}}</a></li>
					@endcan
					@can('View Group Schedules')
                        <li><a class="slide-item {{request()->segment(3) == 'group-schedules'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.group-schedules.index') }}">{{__('Group Schedules')}}</a></li>
					@endcan
					@can('View Students Groups')
                        <li><a class="slide-item {{request()->segment(3) == 'student-groups'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.student-groups.index') }}">{{__('Students Groups')}}</a></li>
          			@endcan
          			@can('View Group Sessions')
                        <li><a class="slide-item {{request()->segment(3) == 'group-sessions'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.group-sessions.index') }}">{{__('Group Sessions')}}</a></li>
          			@endcan
          			@can('View Exam Enrollment')
                        <li><a class="slide-item {{request()->segment(3) == 'exam-enrollment'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.exam-enrollment.index') }}">{{__('Exam Enrollments')}}</a></li>
          			@endcan
          			@can('View Exam Grades')
                        <li><a class="slide-item {{request()->segment(3) == 'exam-grade'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.exam-grade.index') }}">{{__('Exam Grades')}}</a></li>
          			@endcan
				</ul>
			</li>
			@endif
            @if(auth()->user()->can('View Expenses') ||
                auth()->user()->can('View Student Transactions') ||
                auth()->user()->can('View Teacher Transactions') )
            <li class="slide {{request()->segment(2) == 'financial-management'?'is-expanded':''}}">
				<a class="side-menu__item" data-toggle="slide" href="javascript:void(0)">
                    <svg class="side-menu__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="" d="M12 12.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7M10.5 16a1.5 1.5 0 1 1 3 0a1.5 1.5 0 0 1-3 0"/><path fill="" d="M17.526 5.116L14.347.659L2.658 9.997L2.01 9.99V10H1.5v12h21V10h-.962l-1.914-5.599zM19.425 10H9.397l7.469-2.546l1.522-.487zM15.55 5.79L7.84 8.418l6.106-4.878zM3.5 18.169v-4.34A3 3 0 0 0 5.33 12h13.34a3 3 0 0 0 1.83 1.83v4.34A3 3 0 0 0 18.67 20H5.332A3.01 3.01 0 0 0 3.5 18.169"/></svg><span class="side-menu__label">{{__('Financial Management')}}</span><i class="angle fe fe-chevron-down"></i></a>
				<ul class="slide-menu">
					@can('View Expenses')
                        <li><a class="slide-item {{request()->segment(3) == 'expences'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.expences.index') }}">{{__('Expenses')}}</a></li>
					@endcan
					@can('View Student Transactions')
                        <li><a class="slide-item {{request()->segment(3) == 'group-transactions'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.group-transactions.index') }}">{{__('Transactions by Group')}}</a></li>
                        <li><a class="slide-item {{request()->segment(3) == 'student-transactions'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.student-transactions.index') }}">{{__('Transactions by Student')}}</a></li>
					@endcan
					@can('View Teacher Transactions')
                        <li><a class="slide-item {{request()->segment(3) == 'teacher-group-transactions'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.teacher-group-transactions.index') }}">{{__('Teacher Group Transactions')}}</a></li>
					@endcan
				</ul>
			</li>
			@endif
			@if(auth()->user()->can('View Expenses Report') ||
                auth()->user()->can('View Student Payment Report') ||
                auth()->user()->can('View Teacher Payment Report') ||
                auth()->user()->can('View Student Attendance Report') ||
                auth()->user()->can('View Student Daily Follow Up Report') ||
                auth()->user()->can('View Students Without Groups Report') ||
                auth()->user()->can('View Students With Groups Report') ||
                auth()->user()->can('View Students Grades Report') ||
                auth()->user()->can('View Students Report') ||
                auth()->user()->can('View Teachers Report') ||
                auth()->user()->can('View Schedules Report') ||
                auth()->user()->can('View Statistics Report') ||
                auth()->user()->can('View Full Report') ||
                auth()->user()->can('View Student In All Groups Report')||
                auth()->user()->can('View Exam Grades Report')||
                auth()->user()->can('View Monthly Student Report') )
            <li class="slide {{request()->segment(2) == 'reports'?'is-expanded':''}}">
                <a class="side-menu__item" data-toggle="slide" href="javascript:void(0)">
                    <svg class="side-menu__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill=""><rect width="5" height="18" x="16" y="3" rx="2"/><rect width="5" height="12" x="9.5" y="9" rx="2"/><rect width="5" height="5" x="3" y="16" rx="2"/></g></svg><span class="side-menu__label">{{__('Reports')}}</span><i class="angle fe fe-chevron-down"></i></a>
                <ul class="slide-menu">
                	@can('View Expenses Report')
                        <li><a class="slide-item {{request()->segment(3) == 'center-expenses'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.center-expenses') }}">{{__('Expenses Report')}}</a></li>
                    @endcan
                    @can('View Student Payment Report')
                        <li><a class="slide-item {{request()->segment(3) == 'students-payments'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.students-payments') }}">{{__('Student Payment Report')}}</a></li>
                    @endcan
                    @can('View Teacher Payment Report')
                        <li><a class="slide-item {{request()->segment(3) == 'teachers-payments'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.teachers-payments') }}">{{__('Teacher Payment Report')}}</a></li>
                    @endcan
                    @can('View Student Attendance Report')
                        <li><a class="slide-item {{request()->segment(3) == 'attendance-absence'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.attendance-absence') }}">{{__('Student Attendance Report')}}</a></li>
                    @endcan
                    @can('View Student Daily Follow Up Report')
                        <li><a class="slide-item {{request()->segment(3) == 'daily-follow-up'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.daily-follow-up') }}">{{__('Student Daily Follow Up Report')}}</a></li>
                    @endcan
                    @can('View Students Without Groups Report')
                        <li><a class="slide-item {{request()->segment(3) == 'students-without-groups'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.students-without-groups') }}">{{__('Students Without Groups Report')}}</a></li>
                    @endcan
                    @can('View Students With Groups Report')
                        <li><a class="slide-item {{request()->segment(3) == 'students-with-groups'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.students-with-groups') }}">{{__('Students With Groups Report')}}</a></li>
                    @endcan
                    @can('View Students Grades Report')
                        <li><a class="slide-item {{request()->segment(3) == 'students-grades'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.students-grades') }}">{{__('Students Grades Report')}}</a></li>
                    @endcan
                    @can('View Students Report')
                        <li><a class="slide-item {{request()->segment(3) == 'students'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.students') }}">{{__('Students Report')}}</a></li>
                    @endcan
                    @can('View Teachers Report')
                        <li><a class="slide-item {{request()->segment(3) == 'teachers'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.teachers') }}">{{__('Teachers Report')}}</a></li>
                    @endcan
                    @can('View Schedules Report')
                        <li><a class="slide-item {{request()->segment(3) == 'schedules'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.schedules') }}">{{__('Schedules Report')}}</a></li>
                    @endcan
                    @can('View Statistics Report')
                        <li><a class="slide-item {{request()->segment(3) == 'statistics'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.statistics') }}">{{__('Statistics Report')}}</a></li>
                    @endcan
                    @can('View Track Financials Report')
                        <li><a class="slide-item {{request()->segment(3) == 'track-financials'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.track-financials') }}">{{__('Track Financials Report')}}</a></li>
                    @endcan
                    @can('View Full Report')
                        <li><a class="slide-item {{request()->segment(3) == 'detailes-student-report'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.detailes-student-report') }}">{{__('Full Student Report')}}</a></li>
                    @endcan
					@can('View Student In All Groups Report')
                        <li><a class="slide-item {{request()->segment(3) == 'student-report-in-all-groups'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.student-in-all-groups') }}">{{__('Student In All Groups Report')}}</a></li>
                    @endcan
					@can('View Exam Grades Report')
                        <li><a class="slide-item {{request()->segment(3) == 'exam-grades-report'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.exam-grades') }}">{{__('Exam Grades Report')}}</a></li>
                    @endcan
					@can('View Monthly Student Report')
                        <li><a class="slide-item {{request()->segment(3) == 'monthly-student-report'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.monthly-student-report') }}">{{__('Monthly Student Report')}}</a></li>
                    @endcan
                </ul>
            </li>
            @endif
			@if(auth()->user()->can('View Transactions Sheet') ||
                auth()->user()->can('View Exam Grades Sheet') ||
                auth()->user()->can('View Attendance Sheet') ||
                auth()->user()->can('View Students Sheet') ||
                auth()->user()->can('View Late Dues Sheet') ||
                auth()->user()->can('View Students Codes Sheet'))
            <li class="slide {{request()->segment(2) == 'sheets-management'?'is-expanded':''}}">
				<a class="side-menu__item" data-toggle="slide" href="javascript:void(0)">
					<svg class="side-menu__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="" d="M21 5c0-1.103-.897-2-2-2H5c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2h14c1.103 0 2-.897 2-2zM5 19V5h14l.002 14z"/><path fill="" d="M7 7h1.998v2H7zm4 0h6v2h-6zm-4 4h1.998v2H7zm4 0h6v2h-6zm-4 4h1.998v2H7zm4 0h6v2h-6z"/></svg><span class="side-menu__label">{{__('Sheets Management')}}</span><i class="angle fe fe-chevron-down"></i></a>
				<ul class="slide-menu">
					@can('View Transactions Sheet')
                        <li><a class="slide-item {{request()->segment(3) == 'transaction-sheet'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.transaction-sheet') }}">{{__('Transactions Sheet')}}</a></li>
					@endcan
					@can('View Exam Grades Sheet')
                        <li><a class="slide-item {{request()->segment(3) == 'exam-grades-sheet'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.exam-grades-sheet') }}">{{__('Exam Grades Sheet')}}</a></li>
					@endcan
					@can('View Attendance Sheet')
                        <li><a class="slide-item {{request()->segment(3) == 'attendance-sheet'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.attendance-sheet') }}">{{__('Attendance Sheet')}}</a></li>
					@endcan
					@can('View Students Sheet')
                        <li><a class="slide-item {{request()->segment(3) == 'student-sheet'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.student-sheet') }}">{{__('Students Sheet')}}</a></li>
					@endcan
					@can('View Late Dues Sheet')
                        <li><a class="slide-item {{request()->segment(3) == 'late-due-sheet'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.late-due-sheet') }}">{{__('Late Dues Sheet')}}</a></li>
					@endcan
					@can('View Students Codes Sheet')
                        <li><a class="slide-item {{request()->segment(3) == 'students-codes-sheet'?'active':''}}" href="{{ route(auth()->getDefaultDriver().'.students-codes-sheet') }}">{{__('Students Codes Sheet')}}</a></li>
					@endcan
				</ul>
			</li>
			@endif
		</ul>
	</div>
</aside>
