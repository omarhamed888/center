@include('admin.pages.reports.print.header')

@if(!empty($data['fullRecords']))
    @foreach($data['fullRecords'] as $groupId => $groupData)

        <table class="table table-bordered mb-4 text-md-nowrap" style="margin-bottom: 30px;">
            <thead>
                <tr>
                    <th>{{ __('Session Date Time') }}</th>
                    <th>{{ __('Teacher') }}</th>
                    <th>{{ __('Subject') }}</th>
                    <th>{{ __('Name') }}</th>
                    <th>{{ __('Attendance') }}</th>
                    <th>{{ __('Homework Status') }}</th>
                    <th>{{ __('Student Behavior') }}</th>
                    <th>{{ __('Notes') }}</th>
                </tr>
            </thead>
            <tbody>
                @if (!empty($groupData['sessions']) && isset($groupData['sessions'][0]) && $groupData['sessions'][0]['attendance'] != null)
                    @forelse ($groupData['sessions'] as $record)
                        <tr>
                            <td>{{ $record['session_date']->format('Y-m-d H:i') }}</td>
                            <td>{{ $record['teacher']->name }}</td>
                            <td>{{ $record['subject']->name }}</td>
                            <td>{{ $record['student']->name }}</td>
                            <td>
                                @if ($record['attendance']?->active == 1)
                                    <span class="text-success">&#10004;</span>
                                @else
                                    <span class="text-danger">&#10006;</span>
                                @endif
                            </td>
                            <td>
                                <span class="badge-dynamic" style="background-color: {{ $record['daily_follow_up']?->homeworkStatus->color ?? '' }}; font-weight: bold;">
                                    {{ $record['daily_follow_up']?->homeworkStatus->name ?? '-' }}
                                </span>
                            </td>
                            <td>
                                <span class="badge-dynamic" style="background-color: {{ $record['daily_follow_up']?->studentBehavior->color ?? '' }}; font-weight: bold;">
                                    {{ $record['daily_follow_up']?->studentBehavior->name ?? '-' }}
                                </span>
                            </td>
                            <td>
                                <span class="badge-dynamic" style="background-color: {{ $record['daily_follow_up']?->dailyStudy->color ?? '' }}; font-weight: bold;">
                                    {{ $record['daily_follow_up']?->dailyStudy->name ?? '-' }}
                                </span>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="8" class="text-center">{{ __('No records to show.') }}</td>
                        </tr>
                    @endforelse
                @else
                    <tr>
                        <td colspan="8" class="text-center">{{ __('No records to show.') }}</td>
                    </tr>
                @endif
            </tbody>
        </table>

        @if(isset($data['gradesRecords'][$groupId]))
            <table class="table table-bordered mb-10 text-md-nowrap" style="margin-bottom: 30px;">
                <thead>
                    <tr>
                        <th>{{ __('Exam Name') }}</th>
                        <th>{{ __('Date') }}</th>
                        <th>{{ __('Teacher') }}</th>
                        <th>{{ __('Subject') }}</th>
                        <th>{{ __('Name') }}</th>
                        <th>{{ __('Final Grade') }}</th>
                        <th>{{ __('Grade') }}</th>
                        <th>{{ __('Value') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($data['gradesRecords'][$groupId]['grades'] as $record)
                        <tr>
                            <td>{{ $record->exam_grade->exam_enrollment->name }}</td>
                            <td>{{ $record->exam_date }}</td>
                            <td>{{ $record->teacher_name }}</td>
                            <td>{{ $record->subject_name }}</td>
                            <td>{{ $record->student->name }}</td>
                            <td>{{ $record->final_grade }}</td>
                            <td>{{ $record->exam_grade->grade ?? '-' }}</td>
                            <td>
                                <span class="badge-dynamic" style="background-color: {{ $record->grade_color }}; font-weight: bold;">
                                    {{ $record->grade_name }}
                                </span>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="8" style="text-align: center;">{{ __('No Grades Found') }}</td>
                        </tr>
                    @endforelse
                    @if (count($data['gradesRecords'][$groupId]['grades']) > 0)
                        <tr>
                            <td colspan="5" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                            <td style="font-weight: bold;">
                                {{ collect($data['gradesRecords'][$groupId]['grades'])->sum('final_grade') }}
                            </td>
                            <td style="font-weight: bold;">
                                {{ collect($data['gradesRecords'][$groupId]['grades'])->sum('grade_value') }}
                            </td>
                            <td></td>
                        </tr>
                    @endif
                </tbody>
            </table>
        @endif
    @endforeach

    @php
        $totalFinalGrades = 0;
        $totalStudentGrades = 0;

        if (isset($data['gradesRecords'])) {
            foreach ($data['gradesRecords'] as $groupId => $groupData) {
                $totalFinalGrades += collect($groupData['grades'])->sum('final_grade');
                $totalStudentGrades += collect($groupData['grades'])->sum('grade_value');
            }
        }
    @endphp

    <div class="col-12 table-responsive mt-4">
        <table class="table table-bordered mb-10 text-md-nowrap mt-4" style="margin-bottom: 30px;">
            <thead>
                <tr>
                    <th colspan="4" style="text-align: center;"><h4>{{ __('Total Grades') }}</h4></th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <th width="25%">{{ __('Total Final Grades') }}</th>
                    <td width="25%">{{ $totalFinalGrades }}</td>
                    <th width="25%">{{ __('Total Student Grades') }}</th>
                    <td width="25%">{{ $totalStudentGrades }}</td>
                </tr>
            </tbody>
        </table>
    </div>

    @php
        $totalAmount = 0;
        $totalDiscounted = 0;
        $totalPaid = 0;
        $totalRemain = 0;

        if (isset($data['paymentRecords'])) {
            $totalAmount = collect($data['paymentRecords'])->sum('amount');
            $totalDiscounted = collect($data['paymentRecords'])->sum('discounted');
            $totalPaid = collect($data['paymentRecords'])->sum('paid');
            $totalRemain = collect($data['paymentRecords'])->sum('remain');
        }
    @endphp

    @if(isset($data['paymentRecords']))
        <div class="col-12 table-responsive mt-4">
            <table class="table table-bordered mb-10 text-md-nowrap">
                <thead>
                    <tr>
                        <th>{{ __('Payment Date') }}</th>
                        <th>{{ __('Student Name') }}</th>
                        <th>{{ __('Status') }}</th>
                        <th>{{ __('Amount') }}</th>
                        <th>{{ __('Discounted') }}</th>
                        <th>{{ __('Paid') }}</th>
                        <th>{{ __('Remain') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($data['paymentRecords'] as $record)
                        <tr>
                            <td>{{ $record->payment_date->format('Y-m-d') }}</td>
                            <td>{{ $record->student->name }}</td>
                            <td><span class="badge" style="background-color: {{$record->payment_status->color}}; font-weight: bold;">{{ $record->payment_status->name }}</span></td>
                            <td>{{ number_format($record->amount, 2) }}</td>
                            <td>{{ number_format($record->discounted, 2) }}</td>
                            <td>{{ number_format($record->paid, 2) }}</td>
                            <td>{{ number_format($record->remain, 2) }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="7" class="text-center">{{ __('No records to show.') }}</td>
                        </tr>
                    @endforelse
                    @if(count($data['paymentRecords']) > 0)
                        <tr>
                            <td colspan="3" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                            <td style="font-weight: bold;">{{ number_format($totalAmount, 2) }}</td>
                            <td style="font-weight: bold;">{{ number_format($totalDiscounted, 2) }}</td>
                            <td style="font-weight: bold;">{{ number_format($totalPaid, 2) }}</td>
                            <td style="font-weight: bold;">{{ number_format($totalRemain, 2) }}</td>
                        </tr>
                    @endif
                </tbody>
            </table>
        </div>
    @endif
@endif

@include('admin.pages.reports.print.footer')