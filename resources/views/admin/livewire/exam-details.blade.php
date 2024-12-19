<div>
    <div class="form-group mb-3 col-6">
        <label for="test_id">{{ __('Select Exam') }}</label>
        <select wire:change="getExamDetails($event.target.value)" class="form-control" required 
            {{ $test_id ? 'disabled' : '' }}>
            <option value="{{ $test_id ? $test_id : '' }}">{{ $test_id ? $testName : __('Select Exam') }}</option>
            @foreach($exams as $exam)
                <option value="{{ $exam->id }}" 
                        {{ $exam->id == $test_id ? 'selected' : '' }}>
                    {{ $exam->name }}
                </option>
            @endforeach
        </select>
    </div>

    @if($examDetails)
        <div class="group-details mt-4">
            <h5>{{__('Exam Details')}}</h5>
            <div class="row">
                <div class="col-md-4">
                    <strong>{{__('Name')}}:</strong> {{ $examDetails->name }}
                </div>
                <div class="col-md-4">
                    <strong>{{__('Date')}}:</strong> {{ $examDetails->test_date }}
                </div>
                <div class="col-md-4">
                    <strong>{{__('Teacher')}}:</strong> {{ $examDetails->teacher->name }}
                </div>
                <div class="col-md-4">
                    <strong>{{__('Subject')}}:</strong> {{ $examDetails->subject->name }}
                </div>
                <div class="col-md-4 mt-2">
                    <strong>{{__('Group')}}:</strong> {{ $examDetails->group->name }}
                </div>

                <input type="hidden" name="test_id" value="{{ $examDetails->id }}">
            </div>
        </div>

        <div class="mt-4">
            <h5>{{__('Students in Group')}}: {{ $examDetails->group->name }}</h5>
            
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{__('Name')}}</th>
                        <th>{{__('Grade')}}</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($students as $studentGroup)
                        <tr>
                            <td>
                                {{ $studentGroup->student->name }}
                                <input type="hidden" name="student_ids[]" value="{{ $studentGroup->student->id }}">
                            </td>
                            <td>
                            <input
                                wire:model.debounce.500ms="grades.{{ $studentGroup->student->id }}"
                                wire:change="updateGrade({{ $studentGroup->student->id }}, $event.target.value)"
                                type="number"
                                name="grades[]"
                                class="form-control"
                                placeholder="{{__('Enter grade')}}"
                                min="0"
                                step= .5 
                                value="{{ $grades[$studentGroup->student->id] ?? '' }}"
                            />
                            </td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif

    @include('adminroleauthmodule::includes.save-buttons')
</div>
