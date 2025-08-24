<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $title ?? __('Monthly Student Report') }}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'DejaVu Sans', Arial, sans-serif;
            direction: rtl;
            text-align: right;
            background-color: #ffffff;
            color: #000;
            font-size: 14px;
            line-height: 1.6;
        }

        .page-container {
            width: 100%;
            max-width: 800px;
            margin: 0 auto;
            padding: 40px 20px;
            background-image: url('{{ asset('assets/LastBackground.png') }}');
            background-size: 100% 100%;
            background-position: center;
            background-repeat: no-repeat;
            min-height: 100vh;
            position: relative;
            background-attachment: scroll;
            border-radius: 8px;
        }

        .header-section {
            text-align: center;
            margin-bottom: 30px;
            padding: 20px 0;
        }

        .logo {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            margin: 0 auto 20px;
            display: block;
        }

        .main-title {
            color: #2e12bb;
            font-size: 32px;
            font-weight: 700;
            margin: 15px 0;
            font-family: Arial, sans-serif;
        }

        .sub-title {
            color: #c58c20;
            font-size: 24px;
            font-weight: 700;
            margin: 10px 0 30px 0;
            font-family: Arial, sans-serif;
        }

        .divider {
            height: 2px;
            background: linear-gradient(90deg, transparent, #d2dbff, transparent);
            margin: 0 auto;
            width: 80%;
        }

        .student-info-section {
            background-color: transparent;
            border-radius: 10px;
            padding: 20px;
            margin-bottom: 25px;
        }

        .info-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 20px;
        }

        .info-input {
            width: 100%;
            padding: 10px 15px;
            border-radius: 6px;
            background-color: #d2dbff;
            font-size: 15px;
            color: #000;
            border: none;
            margin-bottom: 15px;
        }

        .section-title {
            text-align: center;
            color: #000000;
            font-size: 28px;
            font-weight: 700;
            margin: 25px 0;
        }

        .grades-section {
            background-color: transparent;
            border-radius: 10px;
            padding: 20px;
            margin-bottom: 25px;
            overflow-x: auto;
        }

        .grades-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0 10px;
        }

        .grades-table th {
            background-color: #d2dbff;
            color: rgb(0, 0, 0);
            padding: 12px;
            text-align: center;
            font-size: 16px;
            font-weight: 600;
        }

        .grades-table td {
            background-color: #ffffff;
            padding: 12px;
            text-align: center;
            border-radius: 0;
        }

        .grades-table td:first-child {
            border-radius: 6px 0 0 6px;
        }

        .grades-table td:last-child {
            border-radius: 0 6px 6px 0;
        }

        .total-row td {
            background-color: #d2dbff;
            color: rgb(0, 0, 0);
            font-weight: 600;
            padding: 15px;
        }

        .total-row td:first-child {
            border-radius: 6px 0 0 6px;
        }

        .total-row td:last-child {
            border-radius: 0 6px 6px 0;
        }

        .follow-up-section {
            background-color: transparent;
            border-radius: 10px;
            padding: 20px;
            margin-bottom: 25px;
        }

        .follow-up-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            border-radius: 8px;
            overflow: hidden;
        }

        .follow-up-table th {
            background-color: #d2dbff;
            color: rgb(0, 0, 0);
            font-size: 18px;
            font-weight: 600;
            padding: 15px;
            text-align: center;
        }

        .follow-up-table td {
            padding: 12px 15px;
            border-bottom: 1px solid #dee2e6;
            text-align: center;
        }

        .follow-up-table td:first-child {
            background-color: #e7f1ff;
            color: #333;
            font-size: 16px;
            text-align: right;
        }

        .follow-up-table td:last-child {
            background-color: white;
            color: #333;
            font-size: 16px;
            text-align: center;
        }

        .teacher-section {
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 30px 0 20px 0;
        }

        .teacher-info {
            background-color: transparent;
            border-radius: 10px;
            padding: 20px;
            text-align: center;
            max-width: 400px;
            width: 100%;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .teacher-details {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .teacher-name {
            display: flex;
            align-items: center;
            gap: 5px;
        }

        .teacher-name p {
            color: black;
            font-size: 18px;
            font-weight: 600;
            margin: 0;
        }

        .teacher-phone {
            display: flex;
            align-items: center;
            gap: 5px;
        }

        .teacher-phone p {
            color: black;
            font-size: 16px;
            margin: 0;
        }

        .icon {
            color: #f8b32a;
            font-size: 16px;
            margin-bottom: 10px;
        }

        /* Font Awesome icons for PDF */
        .fa-user-tie:before {
            content: "👨‍🏫";
        }
        
        .fa-phone-alt:before {
            content: "📞";
        }

        @page {
            margin: 0;
        }

        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }

            .page-container {
                background: white;
                page-break-inside: avoid;
            }
        }
    </style>
</head>
<body>
    <div class="page-container">
        <!-- Header Section -->
        <div class="header-section">
            <img src="{{ asset('assets/logo.jpg') }}" alt="صورة" class="logo" />
            <p class="main-title">تقرير الطالب الشهري</p>
            <p class="sub-title">مجموعات التفوق - الأستاذ قطب عبد الله</p>
            <div class="divider"></div>
        </div>

        <!-- Student Information Section -->
        <div class="student-info-section">
            <div class="info-grid">
                <div>
                    <input class="info-input" type="text" value="اسم الطالب / {{ $student->name ?? '-' }}" readonly />
                </div>
                <div>
                    <input class="info-input" type="text" value="رقم الهاتف / {{ $student->phone ?? '-' }}" readonly />
                </div>
                <div>
                    <input class="info-input" type="text" value="الصف الدراسي / {{ $studyClass->name ?? '-' }}" readonly />
                </div>
                <div>
                    <input class="info-input" type="text" value="الشهر / {{ $monthName ?? '-' }}" readonly />
                </div>
            </div>
        </div>

        <!-- Grades Section -->
        <h3 class="section-title">درجات الامتحانات الشهرية</h3>
        <div class="grades-section">
            <table class="grades-table">
                <thead>
                    <tr>
                        <th>اسم الامتحان</th>
                        <th>درجة الطالب</th>
                        <th>الدرجة النهائية</th>
                        <th>التقدير</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($gradesRecords as $gradeRecord)
                        <tr>
                            <td>{{ $gradeRecord->exam_grade->exam_enrollment->name ?? '-' }}</td>
                            <td>{{ $gradeRecord->grade_value === null ? '-' : $gradeRecord->grade_value }}</td>
                            <td>{{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? '-' }}</td>
                            <td>{{ $gradeRecord->grade_name ?? '-' }}</td>
                        </tr>
                    @endforeach

                    <tr class="total-row">
                        <td>المجموع الكلي</td>
                        <td>{{ $gradesRecords->sum('grade_value') ?? '-' }}</td>
                        <td>{{ $gradesRecords->sum('exam_grade.exam_enrollment.final_grade') ?? '-' }}</td>
                        <td>{{ $mostFrequentGrade ?? '-' }}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Daily Follow-up Section -->
        <h3 class="section-title">المتابعة اليومية</h3>
        <div class="follow-up-section">
            <table class="follow-up-table">
                <thead>
                    <tr>
                        <th>البند</th>
                        <th>التقدير</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>عدد أيام الغياب</td>
                        <td>{{ $studentReports['absentDays'] ?? 0 }} أيام</td>
                    </tr>
                    <tr>
                        <td>الواجبات اليومية خلال الشهر</td>
                        <td>{{ $studentReports['missingHomework'] ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td>المذاكرة اليومية خلال الشهر</td>
                        <td>{{ $studentReports['homeworkRating'] ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td>السلوك العام خلال الشهر</td>
                        <td>{{ $studentReports['behaviorRating'] ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td>حالة دفع المصروفات</td>
                        <td>{{ $studentReports['paymentStatus'] ?? 'لم يتم الدفع' }}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Teacher Section -->
        <div class="teacher-section">
            <div class="teacher-info">
                <div class="teacher-details">
                    <div class="teacher-name">
                        <span class="icon">👨‍🏫</span>
                        <p>الأستاذ قطب عبد الله</p>
                    </div>
                    <div class="teacher-phone">
                        <span class="icon">📞</span>
                        <p>01098393633</p>
                    </div>
                </div>
            </div>
        </div>

        <!-- Print Date -->
        <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
            تاريخ الطباعة: {{ now()->format('Y-m-d H:i') }}
        </div>
    </div>
</body>
</html>
