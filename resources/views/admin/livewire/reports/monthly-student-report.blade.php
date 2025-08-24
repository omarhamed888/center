@push('styles')
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet" />
    <link href="https://fonts.googleapis.com/css2?family=Almarai:wght@300;400;700&display=swap" rel="stylesheet" />
    <style>
        .pagination-controls .btn-group {
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            border-radius: 8px;
            overflow: hidden;
        }

        .pagination-controls .btn {
            border-radius: 0 !important;
            font-weight: 500;
        }

        .pagination-info {
            background: #f8f9fa;
            padding: 8px 12px;
            border-radius: 6px;
            font-size: 14px;
        }

        @media print {
            .no-print {
                display: none !important;
            }
        }
    </style>
@endpush

<div class="page-wrapper">
    <div class="report-container" x-data x-init="$nextTick(() => initSelect2Drop());">
        <div class="top-left-diamond"></div>
        <div class="top-left-diamond-2"></div>
        <div class="bottom-right-diamond"></div>
        <div class="bottom-right-diamond-2"></div>
        <div class="report-content-wrapper">

            <div class="report-content">

                <div class="row mt-3">
                    <div class="mb-3 col-3">
                        <label>{{ __('Academic Years') }}</label>
                        <select class="form-control" wire:model="selectedAcademicYearId"
                            wire:change="selectAcademicYear($event.target.value)">
                            <option value="" selected>{{ __('Select Academic Year') }}</option>
                            @foreach ($academicYears as $academicYear)
                                <option value="{{ $academicYear->id }}">{{ $academicYear->name }}</option>
                            @endforeach
                        </select>
                    </div>

                    <div class="mb-3 col-3">
                        <label>{{ __('Month') }}</label>
                        <select class="form-control" wire:model="selectedMonth"
                            wire:change="monthChanged($event.target.value)">
                            <option value="" selected>{{ __('Select') }}</option>
                            @foreach ($billingMonths as $key => $month)
                                <option value="{{ $key }}">{{ __($month) }}</option>
                            @endforeach
                        </select>
                    </div>

                    <div class="mb-3 col-3">
                        <label>{{ __('Groups') }}</label>
                        <select class="form-control select2" wire:model="selectedGroupId"
                            wire:change="selectGroup($event.target.value)">
                            <option value="" selected>{{ __('Select Group') }}</option>
                            @foreach ($filteredGroups as $group)
                                <option value="{{ $group->id }}">{{ $group->name }}</option>
                            @endforeach
                        </select>
                    </div>

                    <div class="col-lg-3 mg-t-20 mg-lg-t-0">
                        <div class="form-group w-100" wire:ignore>
                            <label class="form-label mb-2">{{ __('Students') }}</label>
                            <select class="form-control select2-multi" wire:model="student_id" multiple="multiple">
                                <option value="all" selected>{{ __('All') }}</option>
                                @foreach ($filteredStudents as $student)
                                    <option value="{{ $student->id }}">{{ $student->name }}</option>
                                @endforeach
                            </select>
                        </div>
                    </div>
                </div>

                <div wire:loading wire:target="selectGroup, fetchFullRecords, monthChanged, selectAcademicYear"
                    class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
                    <div class="spinner-border" role="status">
                        <span class="sr-only">{{ __('Loading...') }}</span>
                    </div>
                </div>


                                <!-- Debug Info Panel -->
                @if ($showDebugInfo)
                    <div class="alert alert-info" style="margin-bottom: 20px;">
                        <h5><i class="fas fa-bug"></i> معلومات التشخيص</h5>
                        <ul>
                            <li><strong>معرف المجموعة:</strong> {{ $selectedGroupId ?? 'غير محدد' }}</li>
                            <li><strong>معرف السنة الأكاديمية:</strong> {{ $selectedAcademicYearId ?? 'غير محدد' }}</li>
                            <li><strong>الشهر المحدد:</strong> {{ $selectedMonth ?? 'غير محدد' }}</li>
                            <li><strong>عدد سجلات الطلاب:</strong> {{ count($fullRecords ?? []) }}</li>
                            <li><strong>عدد تقارير الطلاب:</strong> {{ count($studentReports ?? []) }}</li>
                            <li><strong>عدد سجلات الدرجات:</strong> {{ count($gradesRecords ?? []) }}</li>
                            <li><strong>الطلاب المحددين:</strong>
                                @if(empty($student_id))
                                    غير محدد (سيتم طباعة جميع الطلاب)
                                @elseif(is_array($student_id) && in_array('all', $student_id))
                                    جميع الطلاب
                                @elseif(is_array($student_id))
                                    {{ implode(', ', $student_id) }}
                                @else
                                    {{ $student_id }}
                                @endif
                            </li>
                            <li><strong>عدد أشهر الفوترة:</strong> {{ count($billingMonths ?? []) }}</li>
                        </ul>
                        <button class="btn btn-sm btn-secondary" wire:click="debugPrintData">
                            <i class="fas fa-times"></i> إخفاء
                        </button>
                    </div>
                @endif

                @if ($fullRecords)
                    <!-- Print Button -->
                    <div style="margin-bottom: 20px; text-align: right;">
                        <button class="no-print btn btn-primary"
                            wire:click="generatePdf"
                            wire:loading.attr="disabled"
                            wire:target="generatePdf"
                            @if(empty($fullRecords)) disabled title="{{ __('Please select group and load data first') }}" @endif>
                            <span wire:loading.remove wire:target="generatePdf">
                                <i class="fas fa-print ml-2"></i>{{ __('Print PDF') }}
                                @if(empty($fullRecords))
                                    <small class="d-block">({{ __('No data loaded') }})</small>
                                @endif
                            </span>
                            <span wire:loading wire:target="generatePdf">
                                <i class="fas fa-spinner fa-spin ml-2"></i>{{ __('Generating PDF...') }}
                            </span>
                        </button>
                    </div>



                    <div class="mb-4 text-center" style="padding: 20px 0;">
                        <img src="{{ url('assets/logo.jpg') }}" alt="صورة" class="moon rounded-full w-40 h-40 mx-auto"
                            style="margin-bottom: 20px;" />
                        <p
                            style="color: #2e12bb; font-family: 'Arial', sans-serif; font-size: 38px; font-weight: 700; margin: 15px 0;">
                            تقرير الطالب الشهري
                        </p>
                        <p
                            style="color: #c58c20; font-family: 'Arial', sans-serif; font-size: 32px; font-weight: 700; margin: 10px 0 30px 0;">
                            مجموعات التفوق - الأستاذ قطب عبد الله
                        </p>
                        <div
                            style="height: 2px; background: linear-gradient(90deg, transparent, #d2dbff, transparent); margin: 0 auto; width: 80%;">
                        </div>
                    </div>

                    <div class="side-bordered-wrapper"
                        style="position: relative; padding: 40px 0; background-image: url('{{ asset('assets/LastBackground.png') }}'); background-size:100% 100%; background-position: center; background-repeat: no-repeat; min-height: 100vh; border-radius: 8px; background-attachment: scroll;">

                        <div class="report-bordered-content"
                            style=" background-color: rgba(255, 255, 255, 0); padding: 20px 40px; border-radius: 8px;">
                            <div class="conditional-border-wrapper">


                                @foreach ($fullRecords as $studentId => $record)
                                    @php
                                        $firstSession = $record['sessions']->first();
                                        $student = $firstSession['student'] ?? null;
                                        $group = $record['group'] ?? null;
                                        $studyClass = $group->study_class ?? null;
                                        $academicYear = $group->academic_year ?? null;
                                    @endphp





                                    <div
                                        style="background-color:transparent; border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                                        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
                                            @php
                                                $inputBg = '#d2dbff';
                                            @endphp

                                            <div style="margin-bottom: 15px;">
                                                <input
                                                    style="width: 100%; padding: 10px 15px; border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                                    type="text" placeholder="/اسم الطالب"
                                                    value="اسم الطالب / {{ $student->name ?? '-' }}" readonly />
                                            </div>

                                            <div style="margin-bottom: 15px;">
                                                <input
                                                    style="width: 100%; padding: 10px 15px; border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                                    type="text" placeholder="التليفون"
                                                    value="رقم الهاتف /{{ $student->phone ?? '-' }}" readonly />
                                            </div>

                                            <div style="margin-bottom: 15px;">
                                                <input
                                                    style="width: 100%; padding: 10px 15px; border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                                    type="text" placeholder="الصف الدراسي"
                                                    value=" الصف الدراسي / {{ $studyClass->name ?? '-' }}" readonly />
                                            </div>

                                            <div style="margin-bottom: 15px;">
                                                <input
                                                    style="width: 100%; padding: 10px 15px; border-radius: 6px; background-color: {{ $inputBg }}; font-size: 15px; color: #000;"
                                                    type="text" placeholder="الشهر" value="الشهر / {{ $month ?? '-' }}"
                                                    readonly />
                                            </div>
                                        </div>
                                    </div>


                                    <h3
                                        style="text-align: center; color: #000000; font-size: 32px; font-weight: 700; margin: 25px 0;">
                                        درجات الامتحانات الشهرية
                                    </h3>

                                    <div
                                        style="background-color:transparent; border-radius: 10px; padding: 20px; margin-bottom: 25px; overflow-x: auto;">
                                        <table style="width: 90%; margin: 0 auto; border-collapse: separate; border-spacing: 0 10px;">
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
                                                @foreach ($gradesRecords->where('student.id', $studentId) as $gradeRecord)
                                                    <tr>
                                                        <td
                                                            style="background-color: #ffffff; padding: 12px; text-align: center; border-radius: 6px 0 0 6px;">
                                                            {{ $gradeRecord->exam_grade->exam_enrollment->name ?? '-' }}
                                                        </td>
                                                        <td style="background-color: #ffffff; padding: 0; text-align: center;">
                                                            <input
                                                                style="width: 100%; padding: 12px; border: none; background: transparent; text-align: center;"
                                                                type="text"
                                                                value="{{ $gradeRecord->grade_value == null ? '-' : $gradeRecord->grade_value ?? '-' }}"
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
                                                                type="text" value="{{ $gradeRecord->grade_name ?? '-' }}"
                                                                readonly />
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
                                    <div
                                        style="background-color: transparent; border-radius: 10px; padding: 20px; margin-bottom: 25px;">
                                        <div style="overflow-x: auto;">
                                            <table
                                                style="width: 90%; margin: 0 auto; border-collapse: separate; border-spacing: 0; border-radius: 8px; overflow: hidden;">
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
                                    <div
                                        style="display: flex; justify-content: center; align-items: center; margin: 30px 0 20px 0;">
                                        <div
                                            style="background-color: transparent; border-radius: 10px; padding: 20px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1); max-width: 400px; width: 100%;">

                                            <div style="display: flex; justify-content: space-between; align-items: center;">

                                                <div style="display: flex; align-items: center; gap: 5px;">
                                                    <i class="fas fa-user-tie"
                                                        style="color: #f8b32a; font-size: 16px; margin-bottom: 10px;"></i>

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
                            </div> <!-- end report-content -->
                        </div> <!-- end side-bordered-wrapper -->

                        <!-- Bottom Pagination Controls -->
                        <div class="d-flex justify-content-between align-items-center mt-4 no-print">
                            <div class="pagination-info">
                                <span class="text-muted">
                                                                    عرض {{ $currentPageStart }} - {{ $currentPageEnd }}
                                من {{ $totalStudents }} طالب
                                </span>
                            </div>
                            <div class="pagination-controls">
                                <div class="btn-group" role="group">
                                    <button type="button" class="btn btn-outline-primary btn-sm"
                                            wire:click="previousPage"
                                            @if($currentPage <= 1) disabled @endif>
                                        <i class="fas fa-chevron-right"></i> السابق
                                    </button>

                                    <span class="btn btn-outline-secondary btn-sm disabled">
                                        صفحة {{ $currentPage }} من {{ $totalPages }}
                                    </span>

                                    <button type="button" class="btn btn-outline-primary btn-sm"
                                            wire:click="nextPage"
                                            @if($currentPage >= $totalPages) disabled @endif>
                                        التالي <i class="fas fa-chevron-left"></i>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Bottom border -->
                        <div></div>

                        <!-- Top border -->
                        <div></div>
                @endif
                </div>
            </div>
        </div>
    </div>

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

            // Handle console log event
            Livewire.on('console-log', (event) => {
                console.log('Debug Data:', event[0].data);
                console.table(event[0].data);
            });
        </script>
    @endpush
