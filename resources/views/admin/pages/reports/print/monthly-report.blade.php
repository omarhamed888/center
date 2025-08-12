<!DOCTYPE html>
<html dir="rtl" lang="ar">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>تقرير شهري - طباعة</title>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
    <link href="https://fonts.googleapis.com/css2?family=Almarai:wght@300;400;700&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Almarai', sans-serif;
            background: white;
            margin: 0;
            padding: 0;
            min-height: 100vh;
        }

        .report-container {
            padding: 20px;
            border-left: 10px solid #2e12bb;
            border-right: 10px solid #2e12bb;
            min-height: 100vh;
        }

        .header {
            text-align: center;
            margin: 20px 0;
        }

        .header img {
            width: 100px;
            height: 100px;
            border-radius: 50%;
        }

        .title {
            color: #2e12bb;
            font-size: 28px;
            font-weight: 700;
            margin: 10px 0;
        }

        .subtitle {
            color: #c58c20;
            font-size: 22px;
            font-weight: 700;
        }

        .info-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 15px;
            margin: 20px 0;
            background: #f8f9fa;
            padding: 20px;
            border-radius: 10px;
        }

        .info-input {
            background: #d2dbff;
            border: none;
            padding: 10px;
            border-radius: 6px;
            text-align: right;
            width: 100%;
            font-family: 'Almarai', sans-serif;
        }

        table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0 8px;
            margin: 15px 0;
        }

        th {
            background: #d2dbff;
            padding: 12px;
            text-align: center;
            font-weight: 700;
        }

        td {
            background: white;
            padding: 12px;
            text-align: center;
            border: 1px solid #e0e0e0;
        }

        .footer {
            text-align: center;
            margin-top: 30px;
            padding: 20px;
            background: #f8f9fa;
            border-radius: 8px;
            font-size: 18px;
        }

        .footer i {
            color: #c58c20;
            margin-left: 5px;
        }

        @media print {
            body {
                background: none !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }

            .no-print {
                display: none !important;
            }

            .report-container {
                padding: 0;
                border: none;
                box-shadow: none;
            }
        }
    </style>
</head>

<body>
    <div class="report-container">
        <div class="header">
            <img src="{{ asset('assets/logo.jpg') }}" alt="شعار المدرسة">
            <h1 class="title">تقرير الطالب الشهري</h1>
            <p class="subtitle">مجموعات التفوق - الأستاذ قطب عبد الله</p>
        </div>

        <div class="info-grid">
            <input type="text" class="info-input" readonly value="اسم الطالب / {{ $student->name ?? 'N/A' }}">
            <input type="text" class="info-input" readonly value="رقم الهاتف / {{ $student->phone ?? 'N/A' }}">
            <input type="text" class="info-input" readonly value="الصف الدراسي / {{ $studyClass->name ?? 'N/A' }}">
            <input type="text" class="info-input" readonly
                value="الشهر / {{ $selectedMonth ? __($billingMonths[$selectedMonth] ?? 'N/A') : 'N/A' }}">
        </div>

        <h2 style="text-align: center; color: #2e12bb; font-size: 24px; margin: 30px 0 20px 0;">
            درجات الامتحانات الشهرية
        </h2>

        <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <table>
                <thead>
                    <tr>
                        <th>اسم الامتحان</th>
                        <th>درجة الطالب</th>
                        <th>الدرجة النهائية</th>
                        <th>التقدير</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($gradesRecords as $gradeRecord)
                        <tr>
                            <td>{{ $gradeRecord->exam_grade->exam_enrollment->name ?? 'N/A' }}</td>
                            <td>{{ $gradeRecord->grade_value ?? '-' }}</td>
                            <td>{{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? 'N/A' }}</td>
                            <td>{{ $gradeRecord->grade_name ?? 'N/A' }}</td>
                        </tr>
                    @endforeach
                    <tr style="font-weight: bold; background-color: #e9ecef;">
                        <td>المجموع الكلي</td>
                        <td>{{ $gradesRecords->sum('grade_value') ?? 'N/A' }}</td>
                        <td>{{ $gradesRecords->sum('exam_grade.exam_enrollment.final_grade') ?? 'N/A' }}</td>
                        <td>{{ $mostFrequentGrade ?? 'N/A' }}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <h2 style="text-align: center; color: #2e12bb; font-size: 24px; margin: 30px 0 20px 0;">
            المتابعة اليومية
        </h2>

        <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <table>
                <thead>
                    <tr>
                        <th>البند</th>
                        <th>التقييم</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>عدد أيام الغياب</td>
                        <td>{{ $studentReports['absentDays'] ?? 0 }} أيام</td>
                    </tr>
                    <tr>
                        <td>الواجبات اليومية</td>
                        <td>{{ $studentReports['missingHomework'] ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td>المذاكرة اليومية</td>
                        <td>{{ $studentReports['homeworkRating'] ?? 'جيد جداً' }}</td>
                    </tr>
                    <tr>
                        <td>السلوك العام</td>
                        <td>{{ $studentReports['behaviorRating'] ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td>حالة الدفع</td>
                        <td>{{ $studentReports['paymentStatus'] ?? 'N/A' }}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div class="footer">
            <p style="margin: 0;">
                <i class="fas fa-user-tie"></i>
                الأستاذ قطب عبد الله
                <span style="margin: 0 15px;">|</span>
                <i class="fas fa-phone"></i>
                01098393633
            </p>
        </div>
    </div>
</body>

</html>
