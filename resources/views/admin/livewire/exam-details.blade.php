<div>
    <div class="form-group mb-3 col-6">
        <label for="test_id">{{ __('Select Exam') }}</label>
        <select wire:change="getExamDetails($event.target.value)" class="form-control" required
        {{ $isUpdated ? 'disabled' : '' }}>
        <option value="{{ $test_id ? $test_id : '' }}">
            @if ($isUpdated)
                {{ $test_id ? $testName : '' }}
            @else
                {{ __('Select Exam') }}
            @endif
        </option>
        @foreach($exams as $exam)
            <option value="{{ $exam->id }}" {{ $exam->id == $test_id ? 'selected' : '' }}>
                {{ $exam->name }}
            </option>
        @endforeach
    </select>
    </div>

    @if($examDetails?->group)
        <input type="hidden" name="test_id" value="{{ $examDetails->id }}">
        <input type="hidden" name="academic_year_id" value="{{$examDetails->group->academic_year_id}}" >
        <label>{{ __('Exam Details') }}</label>
        <table class="table table-bordered mg-b-0 text-md-nowrap">
            <tr>
                <th width="15%">{{__('Name')}}</th><td>{{$examDetails->name}}</td>
                <th width="15%">{{__('Date')}}</th><td>{{$examDetails->test_date}}</td>
            </tr>
            <tr>
                <th width="15%">{{__('Teacher')}}</th><td>{{$examDetails->teacher?->name ?? __('N/A')}}</td>
                <th width="15%">{{__('Subject')}}</th><td>{{$examDetails->subject?->name ?? __('N/A')}}</td>
            </tr>
            <tr>
                <th width="15%">{{__('Group')}}</th><td>{{$examDetails->group->name}}</td>
                <th width="15%">{{__('Final Grade')}}</th><td>{{$examDetails->final_grade}}</td>
            </tr>
        </table>

        <div class="mt-4">
            <h5>{{__('Students in Group')}}: {{ $examDetails->group->name }}</h5>

            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{__('Name')}}</th>
                        <th>{{__('Attend')}}</th>
                        <th>{{__('Grade')}}</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($students as $studentGroup)
                        @if($studentGroup->student)
                            <tr>
                                <td>
                                    {{ $studentGroup->student?->name ?? 'N/A' }}
                                    <input type="hidden" name="student_ids[]" value="{{ $studentGroup->student?->id ?? '' }}">
                                </td>
                                <td>
                                    <input
                                        type="checkbox"
                                        wire:model="attend.{{ $studentGroup->student?->id }}"
                                        name="attend[{{ $studentGroup->student?->id }}]"
                                        value="1"
                                        wire:change="toggleAttendance({{ $studentGroup->student?->id }})"
                                        @if(isset($attend[$studentGroup->student?->id]) && $attend[$studentGroup->student?->id]) checked @endif
                                    />
                                </td>
                                <td>
                                    <input
                                        wire:model="grades.{{ $studentGroup->student?->id }}"
                                        type="text"
                                        name="grades[]"
                                        class="form-control"
                                        placeholder="{{__('Enter grade')}}"
                                        value="{{ $grades[$studentGroup->student?->id] ?? '' }}"
                                        wire:keyup.debounce.250ms="checkMaxGrade({{ $studentGroup->student?->id }})"
                                        @if(!isset($attend[$studentGroup->student?->id]) || !$attend[$studentGroup->student?->id]) readonly @endif
                                    />
                                </td>
                            </tr>
                        @endif
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif

    @include('adminroleauthmodule::includes.save-buttons')
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('alert',(data)=>{
            var data = data[0];
            toastr[data.type](data.message);
        });
    </script>
@endpush
