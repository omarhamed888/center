@push('styles')
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet" />
    <link href="https://fonts.googleapis.com/css2?family=Almarai:wght@300;400;700&display=swap" rel="stylesheet">
    <style>
        body, input, select, textarea, button, .time-text, .day-text, p, h1, h2, h3, h4, h5, h6, th, td, label, span, div {
            font-family: 'Almarai', sans-serif !important;
            font-weight: 400 !important;
        }

        /* --- Custom Border Styles --- */
        .report-container {
            position: relative;
            padding: 30px; /* Adjust padding as needed to prevent content from touching the border */
            overflow: hidden; /* Ensures pseudo-elements are clipped if they overflow */
            min-height: 100vh; /* Ensures the container takes at least the full viewport height */
            box-sizing: border-box; /* Include padding in the element's total width and height */
            background-color: #ffffff; /* Or whatever background color your content has */
        }

        /* Left Border */
        .report-container::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 40px; /* Width of the blue bar */
            height: 100%;
            background-color: #1a2a6b; /* Dark blue color */
            z-index: 0;
        }

        /* Right Border */
        .report-container::after {
            content: '';
            position: absolute;
            top: 0;
            right: 0;
            width: 40px; /* Width of the blue bar */
            height: 100%;
            background-color: #1a2a6b; /* Dark blue color */
            z-index: 0;
        }

        /* Top-left diamond */
        .report-container .top-left-diamond {
            position: absolute;
            top: 0;
            left: 0;
            width: 80px; /* Adjust size of diamond */
            height: 80px; /* Adjust size of diamond */
            background-color: #f8b32a; /* Yellow/Orange color */
            transform: rotate(45deg);
            transform-origin: top left;
            left: -40px; /* Adjust to position the diamond correctly */
            top: 40px; /* Adjust to position the diamond correctly */
            z-index: 1;
        }
        /* Top-left diamond 2 */
        .report-container .top-left-diamond-2 {
            position: absolute;
            top: 0;
            left: 0;
            width: 50px; /* Adjust size of diamond */
            height: 50px; /* Adjust size of diamond */
            background-color: #f8b32a; /* Yellow/Orange color */
            transform: rotate(45deg);
            transform-origin: top left;
            left: -25px; /* Adjust to position the diamond correctly */
            top: 90px; /* Adjust to position the diamond correctly */
            z-index: 1;
        }


        /* Bottom-right diamond */
        .report-container .bottom-right-diamond {
            position: absolute;
            bottom: 0;
            right: 0;
            width: 80px; /* Adjust size of diamond */
            height: 80px; /* Adjust size of diamond */
            background-color: #f8b32a; /* Yellow/Orange color */
            transform: rotate(45deg);
            transform-origin: bottom right;
            right: -40px; /* Adjust to position the diamond correctly */
            bottom: 40px; /* Adjust to position the diamond correctly */
            z-index: 1;
        }
        /* Bottom-right diamond 2 */
        .report-container .bottom-right-diamond-2 {
            position: absolute;
            bottom: 0;
            right: 0;
            width: 50px; /* Adjust size of diamond */
            height: 50px; /* Adjust size of diamond */
            background-color: #f8b32a; /* Yellow/Orange color */
            transform: rotate(45deg);
            transform-origin: bottom right;
            right: -25px; /* Adjust to position the diamond correctly */
            bottom: 90px; /* Adjust to position the diamond correctly */
            z-index: 1;
        }
        /* Ensuring content stays within the visual bounds and doesn't overlap the fixed elements */
        .report-content {
            position: relative;
            z-index: 2; /* Place content above the border elements */
            padding-left: 50px; /* Space for left border */
            padding-right: 50px; /* Space for right border */
        }

        /* Adjustments for print to ensure borders are included */
        @media print {
            body {
                margin: 0;
                padding: 0;
            }
            .report-container {
                position: relative;
                width: 100%;
                height: auto; /* Allow height to adjust to content */
                padding: 30px; /* Match screen padding */
                box-shadow: none; /* Remove shadow for print */
                background-color: #ffffff;
                -webkit-print-color-adjust: exact; /* Crucial for printing background colors and images */
                color-adjust: exact;
            }

            .report-container::before,
            .report-container::after,
            .report-container .top-left-diamond,
            .report-container .top-left-diamond-2,
            .report-container .bottom-right-diamond,
            .report-container .bottom-right-diamond-2 {
                -webkit-print-color-adjust: exact;
                color-adjust: exact;
            }
        }

    </style>
@endpush

{{-- The single root element for Livewire --}}
<div class="report-container" x-data x-init="$nextTick(() => initSelect2Drop());">
    <div class="top-left-diamond"></div>
    <div class="top-left-diamond-2"></div>
    <div class="bottom-right-diamond"></div>
    <div class="bottom-right-diamond-2"></div>

    <div class="report-content">
        {{-- All your existing content goes here, nested inside report-content --}}
        <div class="row mt-3">
            <div class="mb-3 col-3">
                <label>{{ __('Academic Years') }}</label>
                <select class="form-control" wire:model="selectedAcademicYearId" wire:change="selectAcademicYear($event.target.value)">
                    <option value="" selected>{{ __('Select Academic Year') }}</option>
                    @foreach($academicYears as $academicYear)
                        <option value="{{ $academicYear->id }}">{{ $academicYear->name }}</option>
                    @endforeach
                </select>
            </div>

            <div class="mb-3 col-3">
                <label>{{ __('Month') }}</label>
                <select class="form-control" wire:model="selectedMonth" wire:change="monthChanged($event.target.value)">
                    <option value="" selected>{{ __('Select') }}</option>
                    @foreach($billingMonths as $key => $month)
                        <option value="{{ $key }}">{{ __($month) }}</option>
                    @endforeach
                </select>
            </div>

            <div class="mb-3 col-3">
                <label>{{ __('Groups') }}</label>
                <select class="form-control select2" wire:model="selectedGroupId" wire:change="selectGroup($event.target.value)">
                    <option value="" selected>{{ __('Select Group') }}</option>
                    @foreach($filteredGroups as $group)
                        <option value="{{ $group->id }}">{{ $group->name }}</option>
                    @endforeach
                </select>
            </div>

            <div class="col-lg-3 mg-t-20 mg-lg-t-0">
                <div class="form-group w-100" wire:ignore>
                    <label class="form-label mb-2">{{__('Students')}}</label>
                    <select class="form-control select2-multi" wire:model="student_id" multiple="multiple">
                        <option value="all" selected>{{ __('All') }}</option>
                        @foreach($filteredStudents as $student)
                            <option value="{{ $student->id }}">{{ $student->name }}</option>
                        @endforeach
                    </select>
                </div>
            </div>
        </div>

        <div wire:loading wire:target="selectGroup, fetchFullRecords, monthChanged, selectAcademicYear" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
            <div class="spinner-border" role="status">
                <span class="sr-only">{{__('Loading...')}}</span>
            </div>
        </div>

        @if ($fullRecords)
            <button class="no-print btn btn-primary mb-4" wire:click="generatePdf">
                <i class="fas fa-print ml-2"></i>{{__('Print PDF')}}
            </button>

            @foreach($fullRecords as $studentId => $record)
                @php
                    $firstSession = $record['sessions']->first();
                    $student = $firstSession['student'] ?? null;
                    $group = $record['group'] ?? null;
                    $studyClass = $group->study_class ?? null;
                    $academicYear = $group->academic_year ?? null;
                @endphp


                <div class="mb-4 text-center">
                    <img src="{{ url('assets/logo.jpg') }}" alt="صورة" class="moon rounded-full w-40 h-40 mx-auto" />

                    <p style="color: #2e12bb; font-family: 'Arial', sans-serif; font-size: 38px; font-weight: 700; margin: 15px 0;">
                        تقرير الطالب الشهري
                    </p>

                    <p style="color: #c58c20; font-family: 'Arial', sans-serif; font-size: 32px; font-weight: 700; margin: 10px 0;">
                        مجموعات التفوق - الأستاذ قطب عبد الله
                    </p>
                </div>

                <div style="background-color: #f8f9fa; border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
                        @php
                            $inputBg = '#d2dbff';
                        @endphp

                        <div style="margin-bottom: 15px;">
                            <input
                                style="width: 100%; padding: 10px 15px;  border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                type="text"
                                placeholder="اسم الطالب"
                                value="{{ $student->name ?? '-' }}"
                                readonly />
                        </div>

                        <div style="margin-bottom: 15px;">
                            <input
                                style="width: 100%; padding: 10px 15px;  border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                type="text"
                                placeholder="التليفون"
                                value="{{ $student->phone ?? '-' }}"
                                readonly />
                        </div>

                        <div style="margin-bottom: 15px;">
                            <input
                                style="width: 100%; padding: 10px 15px;  border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                type="text"
                                placeholder="الصف الدراسي"
                                value="{{ $studyClass->name ?? '-' }}"
                                readonly />
                        </div>

                        <div style="margin-bottom: 15px;">
                            <input
                                style="width: 100%; padding: 10px 15px;  border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                type="text"
                                placeholder="الشهر"
                                value="{{ $month ?? '-' }}"
                                readonly />
                        </div>
                    </div>
                </div>


                <h3 style="text-align: center; color: #000000; font-size: 32px; font-weight: 700; margin: 25px 0;">
                    درجات الامتحانات الشهرية
                </h3>

                <div style="background-color: #f8f9fa; border-radius: 10px; padding: 20px; margin-bottom: 25px; overflow-x: auto;">
                    <table style="width: 100%; border-collapse: separate; border-spacing: 0 10px;">
                        <thead>
                            <tr>
                                <th style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">اسم الامتحان</th>
                                <th style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">درجة الطالب</th>
                                <th style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">الدرجة النهائية</th>
                                <th style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">التقدير</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach($gradesRecords->where('student.id', $studentId) as $gradeRecord)
                            <tr>
                                <td style="background-color: #ffffff; padding: 12px; text-align: center; border-radius: 6px 0 0 6px;">
                                    {{ $gradeRecord->exam_grade->exam_enrollment->name ?? '-' }}
                                </td>
                                <td style="background-color: #ffffff; padding: 0; text-align: center;">
                                    <input style="width: 100%; padding: 12px; border: none; background: transparent; text-align: center;"
                                        type="text"
                                        value="{{ $gradeRecord->grade_value == null ? '-' : ($gradeRecord->grade_value ?? '-') }}"
                                        readonly />
                                </td>
                                <td style="background-color: #ffffff; padding: 0; text-align: center;">
                                    <input style="width: 100%; padding: 12px; border: none; background: transparent; text-align: center;"
                                        type="text"
                                        value="{{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? '-' }}"
                                        readonly />
                                </td>
                                <td style="background-color: #ffffff; padding: 0; text-align: center; border-radius: 0 6px 6px 0;">
                                    <input style="width: 100%; padding: 12px; border: none; background: transparent; text-align: center;"
                                        type="text"
                                        value="{{ $gradeRecord->grade_name ?? '-' }}"
                                        readonly />
                                </td>
                            </tr>
                            @endforeach

                            <tr>
                                <td style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 15px; text-align: center; border-radius: 6px 0 0 6px; font-weight: 600;">
                                    المجموع الكلي
                                </td>
                                <td style="background-color: white; padding: 0; text-align: center;">
                                    <input style="width: 100%; padding: 12px; border: 1px solid #e0e0e0; border-radius: 6px; text-align: center;"
                                        type="text"
                                        value="{{ $gradesRecords->where('student.id', $studentId)->sum('grade_value') ?? '-' }}"
                                        readonly />
                                </td>
                                <td style="background-color: white; padding: 0; text-align: center;">
                                    <input style="width: 100%; padding: 12px; border: 1px solid #e0e0e0; border-radius: 6px; text-align: center;"
                                        type="text"
                                        value="{{ $gradesRecords->where('student.id', $studentId)->sum('exam_grade.exam_enrollment.final_grade') ?? '-' }}"
                                        readonly />
                                </td>
                                <td style="background-color: white; padding: 0; text-align: center; border-radius: 0 6px 6px 0;">
                                    <input style="width: 100%; padding: 12px; border: 1px solid #e0e0e0; border-radius: 6px; text-align: center;"
                                        type="text"
                                        value="{{ $this->getMostFrequentGrade($gradesRecords->where('student.id', $studentId)) }}"
                                        readonly />
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <h3 style="text-align: center; color: rgb(0, 0, 0); font-size: 32px; font-weight: 700; margin: 25px 0 20px 0;">
                    المتابعة اليومية
                </h3>
                <div style="background-color: #f8f9fa; border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                    <div style="overflow-x: auto;">
                        <table style="width: 100%; border-collapse: separate; border-spacing: 0; border-radius: 8px; overflow: hidden;">
                            <thead>
                                <tr>
                                    <th style="background-color: #d2dbff; color: rgb(0, 0, 0); font-size: 18px; font-weight: 600; padding: 15px; text-align: center;">
                                        البند
                                    </th>
                                    <th style="background-color: #d2dbff; color: rgb(0, 0, 0); font-size: 18px; font-weight: 600; padding: 15px; text-align: center;">
                                        القيمة
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                        عدد أيام الغياب
                                    </td>
                                    <td style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                        {{ $studentReports[$studentId]['absentDays'] ?? 0 }} أيام
                                    </td>
                                </tr>
                                <tr>
                                    <td style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                        الواجبات اليومية خلال الشهر
                                    </td>
                                    <td style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                        {{ $studentReports[$studentId]['missingHomework'] ?? '-' }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                        المذاكرة اليومية خلال الشهر
                                    </td>
                                    <td style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                        {{ $studentReports[$studentId]['homeworkRating'] ?? '-' }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                        السلوك العام خلال الشهر
                                    </td>
                                    <td style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                        {{ $studentReports[$studentId]['behaviorRating'] ?? '-' }}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                        حالة دفع المصروفات
                                    </td>
                                    <td style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                        {{ $studentReports[$studentId]['paymentStatus'] }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                <div style="display: flex; justify-content: center; align-items: center; margin: 30px 0 20px 0;">
                    <div style="background-color: #f8f9fa; border-radius: 10px; padding: 20px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1); max-width: 400px; width: 100%;">

                        <div style="display: flex; justify-content: space-between; align-items: center;">

                            <div style="display: flex; align-items: center; gap: 5px;">
                                <i class="fas fa-user-tie" style="color: #f8b32a; font-size: 24px; margin-bottom: 10px;"></i>

                                <p style="color: black; font-size: 18px; font-weight: 600; margin: 0;">
                                    الأستاذ قطب عبد الله
                                </p>
                            </div>

                            <div style="display: flex; align-items: center; gap: 5px;">
                                <i class="fas fa-phone-alt" style="color: #f8b32a;"></i>
                                <p style="color: black; font-size: 16px; margin: 0;">
                                    01098393633
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

            @endforeach
            @if($this->shouldPaginate())
                <div class="mt-4">
                    {{ $this->paginationLinks }}
                    </div>
                </div>
            @endif
        @endif
    </div>
</div>

@push('js')
    <script type="text/javascript">
        function initSelect2Drop() {
            $('.select2-multi').select2({
                language: "{{ app()->getLocale() }}",
                dir: "{{ session()->get('rtl', 1)?'rtl':'ltr' }}",
                placeholder: "{{ __('Search...') }}",
            });

            $('.select2-multi').on('change', function (e) {
                let studentIds = $(this).val();

                if (studentIds && studentIds.includes('all') && studentIds.length > 1) {
                    studentIds = ['all'];
                    $(this).val(['all']).trigger('change');
                }

                @this.set('student_id', studentIds || [], true);
                @this.call('fetchFullRecords', true);
            });
        }

        Livewire.on('updateSelect2Options', (options) => {
            const $select = $('.select2-multi');
            $select.empty();

            options.forEach((option) => {
                option.forEach((one) => {
                    const newOption = new Option(one.name, one.id, false, false);
                    $select.append(newOption);
                });
            });

            if (!@this.student_id || @this.student_id.includes('all')) {
                $select.val(['all']).trigger('change');
            } else {
                $select.val(@this.student_id).trigger('change');
            }

            $select.select2('destroy');
            $select.select2();
        });
    </script>
@endpush
