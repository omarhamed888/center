@push('styles')
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet" />
    <link href="https://fonts.googleapis.com/css2?family=Almarai:wght@300;400;700&display=swap" rel="stylesheet" />
    <style type="text/css" media="all">
        body,
        body * {
            font-family: 'Almarai', sans-serif !important;
            box-sizing: border-box;
        }

        .select2-container {
            width: 100% !important;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            page-break-inside: avoid;
        }

        th,
        td {
            border: 1px solid #000;
            padding: 8px;
            text-align: center;
            font-size: 16px;
        }

        .report-container {
            margin: 0 auto;
            padding: 20px;
            background: white;
        }

        .container {
            background-color: #f1f1f1 !important;
            page-break-inside: avoid;
        }

        input[type="text"] {
            border: 1px solid #000 !important;
            background-color: #fff !important;
            color: #000 !important;
        }

        img {
            max-width: 100px;
            max-height: 100px;
        }

        /* Print styles */
        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
                margin: 0;
                padding: 0;
            }

            .report-container {
                box-shadow: none !important;
                padding: 0;
                margin: 0 auto;
            }

            input[type="text"] {
                border: none !important;
                background-color: transparent !important;
            }

            .shadow-lg,
            .rounded-lg,
            .p-6,
            .max-w-4xl {
                all: unset;
            }

            .container {
                break-inside: avoid;
                page-break-inside: avoid;
            }

            .no-print {
                display: none !important;
            }

            th {
                background-color: #ddd !important;
            }
        }
    </style>
@endpush

<div class="w-full max-w-4xl mb-4 shadow-lg rounded-lg p-6 relative" style="max-width: 1200px;">
    <div class="card items-center" style="margin-top: 40px!important; margin-bottom: 10px;">
        <div class="card items-center" style="margin-top: 40px!important; margin-bottom: 10px;">
            <div class="row"
                style="display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 20px 0;">
                <div style="margin: 10px 0;">
                    <img src="assets/logo.jpg" class="moon mx-auto"
                        style="width: 100px; height: 100px; object-fit: contain; margin-bottom: 15px;" />
                </div>

                <div style="margin: 10px 0;">
                    <p class="day-text" style="color: #2e12bb; font-size: 30px; margin: 10px 0;">
                        تقرير الطالب الشهري
                    </p>
                </div>

                <div style="margin: 10px 0;">
                    <p class="day-text" style="color: #c58c20; font-size: 20px; margin: 10px 0;">
                        مجموعات التفوق ... الأستاذ قطب عبد الله
                    </p>
                </div>
            </div>
        </div>
    </div>

    <div class="student-info" style="margin-right:20px ;margin-left:20px ;">
        <table class="table table-bordered">
            <tr style="height: 160px!important">
                <td dir="rtl">
                <input type="text" value="الهاتف /{{ $student->phone ?? 'رقم الهاتف' }}" readonly
                style="width: 50%; font-size: 20px; padding: 5px; border-radius: 4px; background-color: #d2dbff !important; border: 1px solid #d2dbff !important;">
                    </td>
                <td dir="rtl">
                    <input type="text" value="اسم الطالب / {{ $student->name ?? 'اسم الطالب' }}" placeholder="/اسم الطالب"
                        style="width: 50%; font-size: 20px; padding: 5px; border-radius: 4px; background-color: #d2dbff !important; border: 1px solid #d2dbff !important;">
                </td>
            </tr>
            <tr>
                <td dir="rtl">
                    <input type="text"
                        value="الشهر / {{ $selectedMonth ? __($billingMonths[$selectedMonth] ?? 'الشهر/') : ' الشهر' }}"
                        placeholder="/الشهر"
                        style="width: 50%; font-size: 20px; padding: 5px; border-radius: 4px; background-color: #d2dbff !important; border: 1px solid #d2dbff !important;">
                </td>
                <td dir="rtl">
                    <input type="text" value=" الصف الدراسي / {{ $studyClass->name ?? 'الصف الدراسي' }}"
                        placeholder="/الصف الدراسي"
                        style="width: 50%; font-size: 20px; padding: 5px; border-radius: 4px; background-color: #d2dbff !important; border: 1px solid #d2dbff !important;">
                </td>
            </tr>
        </table>
    </div>

    <h3 style="text-align: center; color: #000000; margin-bottom: 10px; font-size: 18px;">درجات الامتحانات الشهرية
    </h3>
    <div class="container "
        style="border-radius: 35px ;margin-right:20px ;margin-left:20px ;height: 150px;place-items: center;background-color:#d2dbff ">
        <table class="grades-table" style="margin: 10px auto; width: 95%; border-collapse: collapse; font-size: 13px;">
            <thead class="thead" style="background-color: #d2dbff;">
                <tr>
                    <th style="border: 1px solid #d2dbff; padding: 5px; text-align: center;">التقدير</th>
                    <th style="border: 1px solid #d2dbff; padding: 5px; text-align: center;">الدرجة النهائية</th>
                    <th style="border: 1px solid #d2dbff; padding: 5px; text-align: center;">درجة الطالب</th>
                    <th style="border: 1px solid #d2dbff; padding: 5px; text-align: center;">اسم الامتحان</th>
                </tr>
            </thead>
            <tbody class="tbody">
                @foreach ($gradesRecords as $gradeRecord)
                    <tr>
                        <td
                            style="border: 1px solid #d2dbff; padding: 5px; text-align: center; vertical-align: middle;">
                            {{ $gradeRecord->grade_name ?? 'N/A' }}
                        </td>
                        <td
                            style="border: 1px solid #d2dbff; padding: 5px; text-align: center; vertical-align: middle;">
                            {{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? 'N/A' }}
                        </td>
                        <td
                            style="border: 1px solid #d2dbff; padding: 5px; text-align: center; vertical-align: middle;">
                            {{ $gradeRecord->grade_value == null ? '-' : $gradeRecord->grade_value ?? 'N/A' }}
                        </td>
                        <td
                            style="border: 1px solid #d2dbff; padding: 5px; text-align: center; vertical-align: middle; background-color: #f8f9fa;">
                            {{ $gradeRecord->exam_grade->exam_enrollment->name ?? 'N/A' }}
                        </td>
                    </tr>
                @endforeach

                <tr style="font-weight: bold; background-color: #f1f8ff;">
                    <td style="border: 1px solid #d2dbff; padding: 5px; text-align: center; vertical-align: middle;">
                        {{ $mostFrequentGrade ?? '-' }}</td>
                    <td style="border: 1px solid #d2dbff; padding: 5px; text-align: center; vertical-align: middle;">
                        {{ $gradesRecords->sum('exam_grade.exam_enrollment.final_grade') ?? 'N/A' }}
                    </td>
                    <td style="border: 1px solid #d2dbff; padding: 5px; text-align: center; vertical-align: middle;">
                        {{ $gradesRecords->sum('grade_value') ?? 'N/A' }}
                    </td>
                    <td
                        style="padding: 5px; text-align: center; vertical-align: middle; font-weight: bold; background-color: #d2dbff;">
                        المجموع الكلي
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
    <h3 style="text-align: center; color: #000000; margin-bottom: 10px; font-size: 18px;">المتابعة اليومية</h3>
    <div class="container"
        style="background-color: #ffffff;height: 90px;border-radius: 35px ;height: 120px;place-items: center;padding: 15px;margin-left:20px;margin-right:20px">
        <table class="follow-up-table" style="background-color: #d2dbff; margin: 0 auto; width: 90%;">
            <thead>
                <tr>
                    <th style="font-size: 18px; text-align: center;">التقدير</th>
                    <th style="font-size: 18px; text-align: center;">البند</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td style="text-align: center;">{{ $studentReports['absentDays'] ?? 0 }} أيام</td>
                    <td style="text-align: center;">عدد أيام الغياب</td>
                </tr>
                <tr>
                    <td style="text-align: center;">{{ $studentReports['missingHomework'] ?? '-' }}</td>
                    <td style="text-align: center;">الواجبات اليومية خلال الشهر</td>
                </tr>
                <tr>
                    <td style="font-size: 18px; text-align: center;">
                        {{ $studentReports['homeworkRating'] ?? 'جيد جدا' }}</td>
                    <td style="font-size: 18px; text-align: center;">المذاكرة اليومية خلال الشهر</td>
                </tr>
                <tr>
                    <td style="font-size: 18px; text-align: center;">{{ $studentReports['behaviorRating'] ?? '-' }}
                    </td>
                    <td style="font-size: 18px; text-align: center;">السلوك العام خلال الشهر</td>
                </tr>
                <tr>
                    <td style="font-size: 18px; text-align: center;">{{ $studentReports['paymentStatus'] ?? 'N/A' }}
                    </td>
                    <td style="font-size: 18px; text-align: center;">حالة دفع المصروفات</td>
                </tr>
            </tbody>
        </table>
        <div style="text-align: center; margin-top: 20px; font-size: 18px; width: 100%;">
            الأستاذ قطب عبد الله - 01098393633
        </div>
    </div>
</div>
