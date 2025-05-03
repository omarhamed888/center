@extends('admin.layouts.master')
@section('page_title', __("Daily Follow-Up"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Student Affairs Department'), __('Daily Follow-Up')]])
@endsection

@section('content')
    	<div class="row row-sm">
    		<div class="col-xl-12">
    			<div class="card mg-b-20">
    				<div class="card-header pb-0">
    					<div class="d-flex justify-content-between">
    						<h4 class="card-title mg-b-0">{{__('Daily Follow-Up')}}</h4>
    						<i class="mdi mdi-dots-horizontal text-gray"></i>
    					</div>
    				</div>
    				<div class="card-body">
    					<table class="table table-bordered mg-b-0 text-md-nowrap">
    						<tr>
    		                    <th width="15%">{{__('Date & Time')}}</th><td>{{$session->session_date}}</td>
    		                    <th width="15%">{{__('Group')}}</th><td>{{$session->group->name}}</td>
    		                </tr>
    		                <tr>
    		                    <th width="15%">{{__('Teacher')}}</th><td>{{$session->teacher->name}}</td>
    		                    <th width="15%">{{__('Subject')}}</th><td>{{$session->subject->name}}</td>
    		                </tr>
    		                <tr>
    		                    <th width="15%">{{__('Study Class')}}</th><td>{{$session->group->study_class->name}}</td>
    		                    <th width="15%">{{__('Classroom')}}</th><td>{{$session->group->classroom->name}}</td>
    		                </tr>
    		            </table>

                        <div class="mt-4">
                        <form action="{{ route(auth()->getDefaultDriver().'.group-sessions.daily-follow-up', $session->id) }}" method="POST" data-parsley-validate>
                            @csrf
                            <input type="hidden" name="session_id" value="{{ $session->id }}">
                            <table class="table table-bordered">
                                <thead>
                                    <tr>
                                        <th>{{__('Name')}}</th>
                                        <th>{{__('Homework Status')}}</th>
                                        <th>{{__('Student Behavior')}}</th>
                                        <th>{{__('Daily Study')}}</th>
                                        <th>{{__('Note')}}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @foreach($session->students as $student)
                                        <tr>
                                            <td>
                                                {{ $student->name }}
                                                <input type="hidden" name="student_ids[]" value="{{ $student->id }}">
                                            </td>
                                            <td>
                                                <select name="homework_status_ids[{{ $student->id }}]" class="form-control" required>
                                                    @foreach($homeworkStatus as $status)
                                                        <option value="{{ $status->id }}" {{ $student->daily_follow_up($session->id)?($student->daily_follow_up($session->id)->homework_status_id == $status->id ? 'selected' : '') : '' }}>
                                                            {{ $status->name }}
                                                        </option>
                                                    @endforeach
                                                </select>
                                            </td>
                                            <td>
                                                <select name="student_behavior_ids[{{ $student->id }}]" class="form-control" required>
                                                    @foreach($studentBehaviours as $studentBehaviour)
                                                        <option value="{{ $studentBehaviour->id }}" {{ $student->daily_follow_up($session->id)? ($student->daily_follow_up($session->id)->student_behavior_id == $studentBehaviour->id ? 'selected' : '') :'' }}>
                                                            {{ $studentBehaviour->name }}
                                                        </option>
                                                    @endforeach
                                                </select>
                                            </td>
                                            <td>
                                                <select name="daily_study_ids[{{ $student->id }}]" class="form-control" required>
                                                    @foreach($dailyStudies as $dailyStudy)
                                                        <option value="{{ $dailyStudy->id }}" {{ $student->daily_follow_up($session->id)? ($student->daily_follow_up($session->id)->daily_study_id == $dailyStudy->id ? 'selected' : '') :'' }}>
                                                            {{ $dailyStudy->name }}
                                                        </option>
                                                    @endforeach
                                                </select>
                                            </td>
                                            <td>
                                                <textarea name="notes[{{ $student->id }}]" class="form-control" rows="2">{{ $student->daily_follow_up($session->id) ? $student->daily_follow_up($session->id)->note : '' }}</textarea>
                                            </td>
                                        </tr>
                                    @endforeach
                                </tbody>
                            </table>
                            <div class="col-12 row pr-4">
                                <button class="btn ripple btn-primary ml-3" type="submit" name="save" value="close">{{__('Save & Exit')}}</button>
                                <button class="btn ripple btn-success ml-3" type="submit" name="save" value="continue">{{__('Save & Continue')}}</button>
                            </div>
                        </form>
                        </div>
    				</div>
    			</div>
    		</div>
        </div>
    </div>
</div>
@endsection
