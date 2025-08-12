@push('styles')
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet" />
    <link href="https://fonts.googleapis.com/css2?family=Almarai:wght@300;400;700&display=swap" rel="stylesheet">
    <style>
        /* Base styles - Mobile First Approach (for screens >= 360px) */
        :root {
            --container-padding: 15px;
            --border-width: 20px;
            --diamond-size: 60px;
        }

        * {
            box-sizing: border-box;
        }

        html,
        body {
            background-image: url("{{ asset('assets/bg.png') }}");
            margin: 0;
            padding: 0;
            width: 100%;
            min-height: 100vh;
            background-color: #f0f0f0;
            font-size: 13px;
            /* Slightly smaller base font size for very small screens */
        }

        /* Background layer */
        body {
            background-image: url("{{ asset('assets/bg.png') }}");
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
            background-attachment: fixed;
            position: relative;
        }

        /* Overlay to ensure content is readable */
        body::before {
            content: '';
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(255, 255, 255, 0.8);
            z-index: 0;
        }

        /* Content wrapper */
        .page-wrapper {
            position: relative;
            min-height: 100vh;
            z-index: 1;
            padding: 0;
            margin: 0 auto;
            max-width: 1400px;
            width: 100%;
            background-color: white;
            /* Add solid background */
        }

        body,
        input,
        select,
        textarea,
        button,
        .time-text,
        .day-text,
        p,
        h1,
        h2,
        h3,
        h4,
        h5,
        h6,
        th,
        td,
        label,
        span,
        div {
            font-family: 'Almarai', sans-serif !important;
            font-weight: 400 !important;
        }

        /* Report Container - Fixed border issue */
        .report-container {
            position: relative;
            padding: 20px 15px;
            overflow-x: hidden;
            min-height: 100vh;
            box-sizing: border-box;
            background-color: rgba(255, 255, 255, 0.95);
            margin: 0;
            width: 100%;
            border-left: 2px solid #1a2a6b;
            border-right: 2px solid #1a2a6b;
            box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
        }

        /* Left and Right borders - Enhanced for better visibility */
        /* .report-container::before,
                .report-container::after {
                    content: '';
                    position: fixed;
                    top: 0;
                    width: 2px;
                    height: 100%;
                    background: linear-gradient(to bottom, #1a2a6b, #4a6bff, #1a2a6b);
                    z-index: 10;
                    pointer-events: none;
                }

                .report-container::before {
                    left: 0;
                }

                .report-container::after {
                    right: 0;
                } */

        /* Content area - Adjusted for new borders */
        .report-content {
            position: relative;
            z-index: 2;
            padding: 0 10px;
            width: 100%;
            max-width: 100%;
            overflow-x: hidden;
        }

        /* Diamonds - Adjusted for mobile, smaller or potentially hidden */
        .report-container .top-left-diamond,
        .report-container .top-left-diamond-2,
        .report-container .bottom-right-diamond,
        .report-container .bottom-right-diamond-2 {
            display: none;
            /* Hide diamonds by default on small screens */
        }

        /* Responsive Breakpoints */
        /* Small devices (landscape phones, 576px and up) */
        @media (min-width: 576px) {

            html,
            body {
                font-size: 14px;
            }

            :root {
                --container-padding: 20px;
                --border-width: 20px;
                /* Keep small on this size */
                --diamond-size: 50px;
            }

            .report-container {
                padding: var(--container-padding) 15px;
                /* Wider side padding */
            }

            .report-content {
                padding: 0 15px;
            }

            .report-content .mb-4.text-center img {
                width: 120px;
                /* Slightly larger image */
                height: 120px;
            }

            .report-content .mb-4.text-center p {
                font-size: 28px;
            }

            .report-content .mb-4.text-center p:last-of-type {
                font-size: 24px;
            }

            /* Student Info Grid - keep single column or adjust if desired */
            .report-content>div[style*="display: grid"] {
                grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
                /* Allow two columns if space allows */
                gap: 15px;
                padding: 20px;
            }

            .report-content>div[style*="justify-content: space-between"] {
                flex-direction: row;
                /* Go back to row layout for teacher info */
                gap: 5px;
            }

            /* Show smaller diamonds */
            .report-container .top-left-diamond,
            .report-container .bottom-right-diamond {
                display: block;
                width: var(--diamond-size);
                height: var(--diamond-size);
                left: calc(-1 * var(--diamond-size) / 2);
                top: calc(var(--diamond-size) / 2);
                /* Adjust top position for visibility */
                bottom: calc(var(--diamond-size) / 2);
                /* Adjust bottom position */
                right: calc(-1 * var(--diamond-size) / 2);
            }

            .report-container .top-left-diamond-2,
            .report-container .bottom-right-diamond-2 {
                display: block;
                width: calc(var(--diamond-size) * 0.7);
                height: calc(var(--diamond-size) * 0.7);
                left: calc(-1 * var(--diamond-size) * 0.35);
                top: calc(var(--diamond-size) * 1);
                /* Adjust position */
                bottom: calc(var(--diamond-size) * 1);
                right: calc(-1 * var(--diamond-size) * 0.35);
            }
        }

        /* Medium devices (tablets, 768px and up) */
        @media (min-width: 768px) {

            html,
            body {
                font-size: 15px;
            }

            :root {
                --container-padding: 30px;
                --border-width: 30px;
                /* Medium border width */
                --diamond-size: 70px;
                /* Medium diamond size */
            }

            .page-wrapper {
                padding: 20px;
                /* Add some padding around the container */
            }

            .report-container {
                border-radius: 10px;
                margin: 0 auto;
                width: 95%;
                max-width: 1400px;
                border-left: 2px solid #1a2a6b;
                border-right: 2px solid #1a2a6b;
                box-shadow: 0 0 15px rgba(0, 0, 0, 0.1);
            }

            .report-content {
                padding: 0 20px;
            }

            /* Show side borders on tablets and up */
            /* .report-container::before,
                    .report-container::after {
                        width: var(--border-width);
                    } */

            .report-content .mb-4.text-center img {
                width: 150px;
                height: 150px;
            }

            .report-content .mb-4.text-center p {
                font-size: 32px;
            }

            .report-content .mb-4.text-center p:last-of-type {
                font-size: 28px;
            }

            /* Adjust diamond sizes and positions */
            .report-container .top-left-diamond,
            .report-container .bottom-right-diamond {
                width: var(--diamond-size);
                height: var(--diamond-size);
                left: calc(-1 * var(--diamond-size) / 2);
                top: calc(var(--diamond-size) / 2);
                bottom: calc(var(--diamond-size) / 2);
                right: calc(-1 * var(--diamond-size) / 2);
            }

            .report-container .top-left-diamond-2,
            .report-container .bottom-right-diamond-2 {
                width: calc(var(--diamond-size) * 0.7);
                height: calc(var(--diamond-size) * 0.7);
                left: calc(-1 * var(--diamond-size) * 0.35);
                top: calc(var(--diamond-size) * 1);
                bottom: calc(var(--diamond-size) * 1);
                right: calc(-1 * var(--diamond-size) * 0.35);
            }

            /* Inputs go back to 3 per row where applicable */
            .report-content .row.mt-3 .col-3,
            .report-content .row.mt-3 .col-lg-3 {
                flex: 0 0 33.3333%;
                max-width: 33.3333%;
                margin-bottom: 0;
                margin-top: 0;
            }

            .report-content>div[style*="display: grid"] {
                grid-template-columns: repeat(2, 1fr);
                /* Two columns for student info */
                gap: 20px;
            }
        }

        /* Large devices (desktops, 992px and up) */
        @media (min-width: 992px) {

            html,
            body {
                font-size: 16px;
            }

            :root {
                --container-padding: 40px;
                --border-width: 40px;
                /* Original border width */
                --diamond-size: 80px;
                /* Original diamond size */
            }

            .report-container {
                padding: var(--container-padding) 30px;
                /* Increased side padding */
            }

            .report-content {
                padding: 0 30px;
            }

            .report-content .mb-4.text-center img {
                width: 160px;
                height: 160px;
            }

            .report-content .mb-4.text-center p {
                font-size: 38px;
            }

            .report-content .mb-4.text-center p:last-of-type {
                font-size: 32px;
            }
        }

        /* Extra large devices (large desktops, 1200px and up) */
        @media (min-width: 1200px) {
            .report-content {
                padding: 0 50px;
                /* Original padding */
            }
        }

        /* Print styles */
        @media print {
            body {
                margin: 0;
                padding: 0;
                background-image: url("{{ asset('assets/bg.png') }}") !important;
                background-size: cover !important;
                background-repeat: no-repeat !important;
                background-position: center center !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }

            .report-container {
                position: relative;
                width: 100% !important;
                height: auto;
                padding: 30px !important;
                margin: 0 !important;
                box-shadow: none;
                background-color: #ffffff !important;
                -webkit-print-color-adjust: exact;
                color-adjust: exact;
            }

            /* .report-container::before,
                    .report-container::after {
                        width: 40px !important; Ensure borders are visible in print
                    } */

            .report-content {
                padding: 0 50px !important;
                /* Ensure original print padding */
            }

            /* Ensure diamonds are visible in print */
            .report-container .top-left-diamond,
            .report-container .top-left-diamond-2,
            .report-container .bottom-right-diamond,
            .report-container .bottom-right-diamond-2 {
                display: block !important;
                /* Force display for print */
                -webkit-print-color-adjust: exact;
                color-adjust: exact;
            }
        }
    </style>
@endpush

{{-- The single root element for Livewire --}}
<div class="page-wrapper">
    <div class="report-container" x-data x-init="$nextTick(() => initSelect2Drop());">

        <!-- Remove the diamond elements if not needed -->
        <div class="top-left-diamond" style="display: none;"></div>
        <div class="top-left-diamond-2" style="display: none;"></div>
        <div class="bottom-right-diamond" style="display: none;"></div>
        <div class="bottom-right-diamond-2" style="display: none;"></div>

        <div class="report-content">
            {{-- All your existing content goes here, nested inside report-content --}}
            <div class="row mt-3">
                <div class="mb-3 col-3">
                    <label>{{ __('Academic Years') }}</label>
                    <select class="form-control" wire:model="selectedAcademicYearId"
                        wire:change="selectAcademicYear($event.target.value)">
                        <option value="" selected>{{ __('Select Academic Year') }}</option>
                        @foreach($academicYears as $academicYear)
                            <option value="{{ $academicYear->id }}">{{ $academicYear->name }}</option>
                        @endforeach
                    </select>
                </div>

                <div class="mb-3 col-3">
                    <label>{{ __('Month') }}</label>
                    <select class="form-control" wire:model="selectedMonth"
                        wire:change="monthChanged($event.target.value)">
                        <option value="" selected>{{ __('Select') }}</option>
                        @foreach($billingMonths as $key => $month)
                            <option value="{{ $key }}">{{ __($month) }}</option>
                        @endforeach
                    </select>
                </div>

                <div class="mb-3 col-3">
                    <label>{{ __('Groups') }}</label>
                    <select class="form-control select2" wire:model="selectedGroupId"
                        wire:change="selectGroup($event.target.value)">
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

            <div wire:loading wire:target="selectGroup, fetchFullRecords, monthChanged, selectAcademicYear"
                class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
                <div class="spinner-border" role="status">
                    <span class="sr-only">{{__('Loading...')}}</span>
                </div>
            </div>

            @if ($fullRecords)
                <div class="d-flex gap-2 mb-4">
                    <button type="button" class="btn btn-primary" wire:click="generatePdf" wire:loading.attr="disabled">
                        <i class="fas fa-file-pdf ml-2"></i>
                        <span wire:loading.remove>{{ __('Print PDF') }}</span>
                        <span wire:loading>{{ __('Generating PDF...') }}</span>
                    </button>
                    <button type="button" class="btn btn-success no-print" onclick="window.print()">
                        <i class="fas fa-print ml-2"></i>{{ __('Print') }}
                    </button>
                </div>

                <div style="
                        position: relative;
                        padding: 20px 15px;
                        min-height: 100vh;
                        width: 100%;
                        border-left: 10px solid #2e12bb !important;
                        border-right: 10px solid #2e12bb !important;
                        background-color: white;
                        box-shadow: 0 0 10px rgba(0,0,0,0.1);
                        margin: 20px 0;">

                    <div style="
                        position: relative;
                        padding: 20px 15px;
                        min-height: 100vh;
                        width: 100%;
                        border-left: 10px solid #c58c20 !important;
                        border-right: 10px solid #c58c20 !important;
                        background-color: white;
                        box-shadow: 0 0 10px rgba(0,0,0,0.1);
                        margin: 20px 0;">
                        @foreach($fullRecords as $studentId => $record)
                            @php
                                $firstSession = $record['sessions']->first();
                                $student = $firstSession['student'] ?? null;
                                $group = $record['group'] ?? null;
                                $studyClass = $group->study_class ?? null;
                                $academicYear = $group->academic_year ?? null;
                            @endphp


                            <div class="mb-4 text-center">
                                <img src="{{ url('assets/logo.jpg') }}" alt="صورة"
                                    class="moon rounded-full w-40 h-40 mx-auto" />

                                <p
                                    style="color: #2e12bb; font-family: 'Arial', sans-serif; font-size: 38px; font-weight: 700; margin: 15px 0;">
                                    تقرير الطالب الشهري
                                </p>

                                <p
                                    style="color: #c58c20; font-family: 'Arial', sans-serif; font-size: 32px; font-weight: 700; margin: 10px 0;">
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
                                            type="text" placeholder="/اسم الطالب"
                                            value="اسم الطالب / {{ $student->name ?? '-' }}" readonly />
                                    </div>

                                    <div style="margin-bottom: 15px;">
                                        <input
                                            style="width: 100%; padding: 10px 15px;  border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                            type="text" placeholder="التليفون" value="رقم الهاتف /{{ $student->phone ?? '-' }}"
                                            readonly />
                                    </div>

                                    <div style="margin-bottom: 15px;">
                                        <input
                                            style="width: 100%; padding: 10px 15px;  border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                            type="text" placeholder="الصف الدراسي"
                                            value=" الصف الدراسي / {{ $studyClass->name ?? '-' }}" readonly />
                                    </div>

                                    <div style="margin-bottom: 15px;">
                                        <input
                                            style="width: 100%; padding: 10px 15px;  border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                            type="text" placeholder="الشهر" value="الشهر / {{ $month ?? '-' }}" readonly />
                                    </div>
                                </div>
                            </div>


                            <h3 style="text-align: center; color: #000000; font-size: 32px; font-weight: 700; margin: 25px 0;">
                                درجات الامتحانات الشهرية
                            </h3>

                            <div
                                style="background-color: #f8f9fa; border-radius: 10px; padding: 20px; margin-bottom: 25px; overflow-x: auto;">
                                <table style="width: 100%; border-collapse: separate; border-spacing: 0 10px;">
                                    <thead>
                                        <tr>
                                            <th
                                                style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">
                                                اسم الامتحان</th>
                                            <th
                                                style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">
                                                درجة الطالب</th>
                                            <th
                                                style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">
                                                الدرجة النهائية</th>
                                            <th
                                                style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 12px; text-align: center; font-size: 16px;">
                                                التقدير</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach($gradesRecords->where('student.id', $studentId) as $gradeRecord)
                                            <tr>
                                                <td
                                                    style="background-color: #ffffff; padding: 12px; text-align: center; border-radius: 6px 0 0 6px;">
                                                    {{ $gradeRecord->exam_grade->exam_enrollment->name ?? '-' }}
                                                </td>
                                                <td style="background-color: #ffffff; padding: 0; text-align: center;">
                                                    <input
                                                        style="width: 100%; padding: 12px; border: none; background: transparent; text-align: center;"
                                                        type="text"
                                                        value="{{ $gradeRecord->grade_value == null ? '-' : ($gradeRecord->grade_value ?? '-') }}"
                                                        readonly />
                                                </td>
                                                <td style="background-color: #ffffff; padding: 0; text-align: center;">
                                                    <input
                                                        style="width: 100%; padding: 12px; border: none; background: transparent; text-align: center;"
                                                        type="text"
                                                        value="{{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? '-' }}"
                                                        readonly />
                                                </td>
                                                <td
                                                    style="background-color: #ffffff; padding: 0; text-align: center; border-radius: 0 6px 6px 0;">
                                                    <input
                                                        style="width: 100%; padding: 12px; border: none; background: transparent; text-align: center;"
                                                        type="text" value="{{ $gradeRecord->grade_name ?? '-' }}" readonly />
                                                </td>
                                            </tr>
                                        @endforeach

                                        <tr>
                                            <td
                                                style="background-color: #d2dbff; color: rgb(0, 0, 0); padding: 15px; text-align: center; border-radius: 6px 0 0 6px; font-weight: 600;">
                                                المجموع الكلي
                                            </td>
                                            <td style="background-color: white; padding: 0; text-align: center;">
                                                <input
                                                    style="width: 100%; padding: 12px; border: 1px solid #e0e0e0; border-radius: 6px; text-align: center;"
                                                    type="text"
                                                    value="{{ $gradesRecords->where('student.id', $studentId)->sum('grade_value') ?? '-' }}"
                                                    readonly />
                                            </td>
                                            <td style="background-color: white; padding: 0; text-align: center;">
                                                <input
                                                    style="width: 100%; padding: 12px; border: 1px solid #e0e0e0; border-radius: 6px; text-align: center;"
                                                    type="text"
                                                    value="{{ $gradesRecords->where('student.id', $studentId)->sum('exam_grade.exam_enrollment.final_grade') ?? '-' }}"
                                                    readonly />
                                            </td>
                                            <td
                                                style="background-color: white; padding: 0; text-align: center; border-radius: 0 6px 6px 0;">
                                                <input
                                                    style="width: 100%; padding: 12px; border: 1px solid #e0e0e0; border-radius: 6px; text-align: center;"
                                                    type="text"
                                                    value="{{ $this->getMostFrequentGrade($gradesRecords->where('student.id', $studentId)) }}"
                                                    readonly />
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <h3
                                style="text-align: center; color: rgb(0, 0, 0); font-size: 32px; font-weight: 700; margin: 25px 0 20px 0;">
                                المتابعة اليومية
                            </h3>
                            <div style="background-color: #f8f9fa; border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                                <div style="overflow-x: auto;">
                                    <table
                                        style="width: 100%; border-collapse: separate; border-spacing: 0; border-radius: 8px; overflow: hidden;">
                                        <thead>
                                            <tr>
                                                <th
                                                    style="background-color: #d2dbff; color: rgb(0, 0, 0); font-size: 18px; font-weight: 600; padding: 15px; text-align: center;">
                                                    البند
                                                </th>
                                                <th
                                                    style="background-color: #d2dbff; color: rgb(0, 0, 0); font-size: 18px; font-weight: 600; padding: 15px; text-align: center;">
                                                    التقدير
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td
                                                    style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                                    عدد أيام الغياب
                                                </td>
                                                <td
                                                    style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                                    {{ $studentReports[$studentId]['absentDays'] ?? 0 }} أيام
                                                </td>
                                            </tr>
                                            <tr>
                                                <td
                                                    style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                                    الواجبات اليومية خلال الشهر
                                                </td>
                                                <td
                                                    style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                                    {{ $studentReports[$studentId]['missingHomework'] ?? '-' }}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td
                                                    style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                                    المذاكرة اليومية خلال الشهر
                                                </td>
                                                <td
                                                    style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                                    {{ $studentReports[$studentId]['homeworkRating'] ?? '-' }}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td
                                                    style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                                    السلوك العام خلال الشهر
                                                </td>
                                                <td
                                                    style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                                    {{ $studentReports[$studentId]['behaviorRating'] ?? '-' }}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td
                                                    style="background-color: #e7f1ff; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: right;">
                                                    حالة دفع المصروفات
                                                </td>
                                                <td
                                                    style="background-color: white; color: #333; font-size: 16px; padding: 12px 15px; border-bottom: 1px solid #dee2e6; text-align: center;">
                                                    {{ $studentReports[$studentId]['paymentStatus'] }}
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div style="display: flex; justify-content: center; align-items: center; margin: 30px 0 20px 0;">
                                <div
                                    style="background-color: #f8f9fa; border-radius: 10px; padding: 20px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1); max-width: 400px; width: 100%;">

                                    <div style="display: flex; justify-content: space-between; align-items: center;">

                                        <div style="display: flex; align-items: center; gap: 5px;">
                                            <i class="fas fa-user-tie"
                                                style="color: #f8b32a; font-size: 24px; margin-bottom: 10px;"></i>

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
                    </div> <!-- End of bordered container -->

                </div> <!-- End of bordered container -->
            @endif
        </div>
    </div>
</div>

@push('scripts')
    <script>
        document.addEventListener('livewire:initialized', () => {
            @this.on('showPdf', (event) => {
                // Create a hidden link element
                const link = document.createElement('a');
                link.href = 'data:application/pdf;base64,' + event.pdfData;
                link.download = event.fileName;
                
                // Append to body, click and remove
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            });
        });
    </script>
@endpush

@push('js')
    <script type="text/javascript">
        function initSelect2Drop() {
            $('.select2-multi').select2({
                language: "{{ app()->getLocale() }}",
                dir: "{{ session()->get('rtl', 1) ? 'rtl' : 'ltr' }}",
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
