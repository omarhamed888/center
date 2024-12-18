<div>
    <div class="form-group mb-3 col-6">
        <label for="test_id">{{__('Select Exam')}}</label>
        <select wire:change="getExamDetails($event.target.value)" class="form-control">
            <option value="">Select Exam</option>
            @foreach($exams as $exam)
                <option value="{{ $exam->id }}">{{ $exam->name }}</option>
            @endforeach
        </select>
    </div>

    @if($examDetails)
    <div class="mt-4">
        <h3>Exam Details</h3>
        <p><strong>Name:</strong> {{ $examDetails->name }}</p>
        <p><strong>Test Date:</strong> {{ $examDetails->test_date }}</p>
        <p><strong>Teacher:</strong> {{ $examDetails->teacher->name }}</p>
        <p><strong>Subject:</strong> {{ $examDetails->subject->name }}</p>
        <p><strong>Group:</strong> {{ $examDetails->group->name }}</p>

        <input type="hidden" name="test_id" value="{{ $examDetails->id }}">
    </div>

    <div class="mt-4">
        <h4>Students in Group: {{ $examDetails->group->name }}</h4>
        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Grade</th>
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
                                type="number"
                                name="grades[]"
                                class="form-control"
                                placeholder="Enter grade"
                                min="0"
                            />
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
    @include('adminroleauthmodule::includes.save-buttons')

    @endif
</div>
