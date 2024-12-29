<div>
    <div class="row mt-3">
        <div class="mb-3 col-6">
            <label>{{ __('Search For Student') }}</label>
            <input type="text" class="form-control" placeholder="{{ __('Search...') }}" wire:model.live="search" />
        </div>

        @if($studentSelected)
            <div class="mb-3 col-3">
                <label>{{ __('From Date') }}</label>
                <input type="date" class="form-control" wire:model.live="from_date" />
            </div>

            <div class="mb-3 col-3">
                <label>{{ __('To Date') }}</label>
                <input type="date" class="form-control" wire:model.live="to_date" />
            </div>

            <div class="mb-3 col-6">
                <label>{{ __('Student Groups') }}</label>
                <select class="form-control" wire:change="selectGroup($event.target.value)">
                    <option value="" selected>{{ __('Select Group') }}</option>
                    @foreach(explode(', ', $groups) as $group)
                        <option value="{{ $group }}">{{ $group }}</option>
                    @endforeach
                </select>
            </div>

            <div class="mb-3 col-6">
                <label>{{ __('Academic Years') }}</label>
                <select class="form-control" wire:change="selectAcademicYear($event.target.value)">
                    <option value="" selected>{{ __('Select Academic Year') }}</option>
                    @foreach(explode(', ', $academicYears) as $academicYear)
                        <option value="{{ $academicYear }}">{{ $academicYear }}</option>
                    @endforeach
                </select>
            </div>
        @endif
    </div>

    @if($studentSelected && $selectedStudent)
        <h4>{{ __('Student Details') }}</h4>
        <table class="table table-bordered mg-b-0 text-md-nowrap">
            <tr>
                <th width="15%">{{ __('Name') }}</th>
                <td>{{ $selectedStudent->name }}</td>
                <th width="15%">{{ __('Code') }}</th>
                <td>{{ $selectedStudent->code }}</td>
            </tr>
            <tr>
                <th width="15%">{{ __('Study Class') }}</th>
                <td>{{ $studyClasses ?: __('No Study Class Assigned') }}</td>
                <th width="15%">{{ __('Groups') }}</th>
                <td>{{ $groups ?: __('No Groups Assigned') }}</td>
            </tr>
        </table>

        <h4 class="mt-4">{{ __('Student Attendance') }}</h4>
        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>{{ __('Session Date') }}</th>
                    <th>{{ __('Status') }}</th>
                </tr>
            </thead>
            <tbody>
                @forelse($attendances as $attendance)
                    <tr>
                        <td>{{ $attendance->session->session_date->format('Y-m-d') }}</td>
                        <td>
                            {!! $attendance->active
                                ? '<span style="color: green;">&#10003;</span>'
                                : '<span style="color: red;">&#10007;</span>' !!}
                        </td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="2" class="text-center">{{ __('No Attendance Records Found') }}</td>
                    </tr>
                @endforelse
            </tbody>
        </table>
    @else
        @if($search)
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{ __('Name') }}</th>
                        <th>{{ __('Code') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($students as $student)
                        <tr wire:click="selectStudent({{ $student->id }})" style="cursor: pointer;">
                            <td>{{ $student->name }}</td>
                            <td>{{ $student->code }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="2" class="text-center">{{ __('No Data Found') }}</td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        @endif
    @endif
</div>
