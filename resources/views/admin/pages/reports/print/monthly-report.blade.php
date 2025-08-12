<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $title ?? __('Monthly Student Report') }}</title>
    <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&display=swap" rel="stylesheet">
    <style type="text/css">
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            background: transparent;
            margin: 0;
            padding: 0;
            direction: rtl;
        }

        .monthly-report-container {
            background: transparent;
            min-height: 100vh;
            position: relative;
            padding: 10px;
            transition: all 0.3s ease;
        }

        .monthly-report-content {
            background: white;
            border-radius: 15px;
            padding: 30px;
            margin: 0 auto;
            max-width: 90%;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            position: relative;
        }

        .report-header {
            text-align: center;
            margin-bottom: 30px;
            font-family: 'Amiri', serif;
        }

        .report-title {
            color: #2e12bb;
            font-size: 30px;
            margin: 10px 0;
        }

        .report-subtitle {
            color: #c58c20;
            font-size: 20px;
            margin: 10px 0;
        }

        .student-info {
            margin: 20px;
        }

        .student-info table {
            width: 100%;
            border-collapse: collapse;
            margin: 15px 0;
        }

        .student-info td {
            padding: 10px;
            border: 1px solid #ddd;
        }

        .student-info input {
            width: 100%;
            font-size: 20px;
            padding: 5px;
            border-radius: 4px;
            background-color: #d2dbff !important;
            border: 1px solid #d2dbff !important;
            text-align: right;
        }

        .grades-section, .follow-up-section {
            margin: 20px;
            background-color: #d2dbff;
            border-radius: 35px;
            padding: 15px;
        }

        .section-title {
            text-align: center;
            color: #000000;
            margin-bottom: 10px;
            font-size: 18px;
        }

        .grades-table, .follow-up-table {
            width: 100%;
            border-collapse: collapse;
            margin: 10px auto;
            background-color: white;
            border-radius: 10px;
            overflow: hidden;
        }

        .grades-table th, .grades-table td,
        .follow-up-table th, .follow-up-table td {
            border: 1px solid #d2dbff;
            padding: 8px;
            text-align: center;
            vertical-align: middle;
        }

        .grades-table thead,
        .follow-up-table thead {
            background-color: #d2dbff;
        }

        .grades-table tbody tr:nth-child(even),
        .follow-up-table tbody tr:nth-child(even) {
            background-color: #f8f9fa;
        }

        .grades-table tbody tr:last-child {
            font-weight: bold;
            background-color: #f1f8ff;
        }

        .grades-table tbody tr:last-child td:last-child {
            background-color: #d2dbff;
            font-weight: bold;
        }

        .teacher-signature {
            text-align: center;
            margin-top: 30px;
            font-size: 18px;
            width: 100%;
        }

        @page {
            size: A4;
            margin: 15mm;
        }

        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
                background: white;
            }

            .monthly-report-content {
                box-shadow: none;
                border: 1px solid #ddd;
                max-width: 100%;
                padding: 20px;
            }
        }
    </style>
</head>
<body>
    <div class="monthly-report-container">
        <div class="monthly-report-content">
            <div class="report-header">
                <div class="report-title">تقرير الطالب الشهري</div>
                <div class="report-subtitle">مجموعات التفوق ... الأستاذ قطب عبد الله</div>
            </div>
            
            <div class="student-info">
                <table>
                    <tr style="height: 80px">
                        <td>
                            <input type="text" value="الهاتف /{{ $student->phone ?? 'رقم الهاتف' }}" readonly>
                        </td>
                        <td>
                            <input type="text" value="اسم الطالب / {{ $student->name ?? 'اسم الطالب' }}" readonly>
                        </td>
                    </tr>
                    <tr style="height: 80px">
                        <td>
                            @php
                                $monthName = $selectedMonth && isset($billingMonths[$selectedMonth]) 
                                    ? $billingMonths[$selectedMonth] 
                                    : 'الشهر';
                            @endphp
                            <input type="text" value="الشهر / {{ $monthName }}" readonly>
                        </td>
                        <td>
                            <input type="text" value="الصف الدراسي / {{ $studyClass->name ?? 'الصف الدراسي' }}" readonly>
                        </td>
                    </tr>
                </table>
            </div>

            <h3 class="section-title">درجات الامتحانات الشهرية</h3>
            <div class="grades-section">
                <table class="grades-table">
                    <thead>
                        <tr>
                            <th>التقدير</th>
                            <th>الدرجة النهائية</th>
                            <th>درجة الطالب</th>
                            <th>اسم الامتحان</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($gradesRecords ?? [] as $gradeRecord)
                            <tr>
                                <td>{{ $gradeRecord->grade_name ?? 'N/A' }}</td>
                                <td>{{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? 'N/A' }}</td>
                                <td>{{ $gradeRecord->grade_value == null ? '-' : $gradeRecord->grade_value ?? 'N/A' }}</td>
                                <td>{{ $gradeRecord->exam_grade->exam_enrollment->name ?? 'N/A' }}</td>
                            </tr>
                        @empty
                            <tr>
                                <td colspan="4" style="text-align: center;">لا توجد درجات متاحة</td>
                            </tr>
                        @endforelse

                        @if(isset($gradesRecords) && $gradesRecords->isNotEmpty())
                            <tr>
                                <td>{{ $mostFrequentGrade ?? '-' }}</td>
                                <td>{{ $gradesRecords->sum('exam_grade.exam_enrollment.final_grade') ?? 'N/A' }}</td>
                                <td>{{ $gradesRecords->sum('grade_value') ?? 'N/A' }}</td>
                                <td>المجموع الكلي</td>
                            </tr>
                        @endif
                    </tbody>
                </table>
            </div>

            <h3 class="section-title">المتابعة اليومية</h3>
            <div class="follow-up-section">
                <table class="follow-up-table">
                    <thead>
                        <tr>
                            <th>التقدير</th>
                            <th>البند</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>{{ $studentReports['absentDays'] ?? 0 }} أيام</td>
                            <td>عدد أيام الغياب</td>
                        </tr>
                        <tr>
                            <td>{{ $studentReports['missingHomework'] ?? '-' }}</td>
                            <td>الواجبات اليومية خلال الشهر</td>
                        </tr>
                        <tr>
                            <td>{{ $studentReports['homeworkRating'] ?? 'جيد جدا' }}</td>
                            <td>المذاكرة اليومية خلال الشهر</td>
                        </tr>
                        <tr>
                            <td>{{ $studentReports['behaviorRating'] ?? '-' }}</td>
                            <td>السلوك العام خلال الشهر</td>
                        </tr>
                        <tr>
                            <td>{{ $studentReports['paymentStatus'] ?? 'N/A' }}</td>
                            <td>حالة دفع المصروفات</td>
                        </tr>
                    </tbody>
                </table>
                <div class="teacher-signature">
                    الأستاذ قطب عبد الله - 01098393633
                </div>
            </div>
        </div>
    </div>
</body>
</html>
