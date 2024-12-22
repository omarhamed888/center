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
		                    <th width="15%">{{__('Teacher')}}</th><td>{{$session->group->teacher->name}}</td>
		                    <th width="15%">{{__('Subject')}}</th><td>{{$session->group->subject->name}}</td>
		                </tr>
		                <tr>
		                    <th width="15%">{{__('Study Class')}}</th><td>{{$session->group->study_class->name}}</td>
		                    <th width="15%">{{__('Classroom')}}</th><td>{{$session->group->classroom->name}}</td>
		                </tr>
		            </table>

                    <div class="mt-4">
                        <form action="{{ route(auth()->getDefaultDriver().'.group-sessions.daily-follow-up', $session->id) }}" method="POST">
                            @csrf
                            <table class="table table-bordered">
                                <thead>
                                    <tr>
                                        <th>{{__('Name')}}</th>
                                        <th>{{__('Homework Status')}}</th>
                                        <th>{{__('Student Behavior')}}</th>
                                        <th>{{__('Note')}}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                @foreach($students as $student)
                                    <tr>
                                        <td>
                                            {{ $student->student->name }}
                                            <input type="hidden" name="student_ids[]" value="{{ $student->student_id }}">
                                            <input type="hidden" name="session_id" value="{{ $session->id }}">
                                        </td>
                                        <td>
                                            <select name="homework_status_ids[{{ $student->student_id }}]" class="form-control" required>
                                                <option value="" {{ !isset($dailyFollowUpData[$student->student_id]) || !$dailyFollowUpData[$student->student_id]->homework_status_id ? 'selected' : '' }}>
                                                    {{ __('Select Status') }}
                                                </option>
                                                @foreach($homeworkStatus as $status)
                                                    <option value="{{ $status->id }}"
                                                            {{ isset($dailyFollowUpData[$student->student_id]) && $dailyFollowUpData[$student->student_id]->homework_status_id == $status->id ? 'selected' : '' }}>
                                                        {{ $status->name }}
                                                    </option>
                                                @endforeach
                                            </select>
                                        </td>
                                        <td>
                                            <select name="student_behavior_ids[{{ $student->student_id }}]" class="form-control" required>
                                                <option value="" {{ !isset($dailyFollowUpData[$student->student_id]) || !$dailyFollowUpData[$student->student_id]->student_behavior_id ? 'selected' : '' }}>
                                                    {{ __('Select Behaviour') }}
                                                </option>
                                                @foreach($studentBehaviours as $studentBehaviour)
                                                    <option value="{{ $studentBehaviour->id }}"
                                                            {{ isset($dailyFollowUpData[$student->student_id]) && $dailyFollowUpData[$student->student_id]->student_behavior_id == $studentBehaviour->id ? 'selected' : '' }}>
                                                        {{ $studentBehaviour->name }}
                                                    </option>
                                                @endforeach
                                            </select>
                                        </td>
                                        <td>
                                            <textarea name="notes[{{ $student->student_id }}]" class="form-control" rows="2">
                                                {{ isset($dailyFollowUpData[$student->student_id]) ? $dailyFollowUpData[$student->student_id]->note : '' }}
                                            </textarea>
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
@endsection
