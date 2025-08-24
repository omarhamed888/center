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
            color: #000;
            font-size: 14px;
            line-height: 1.6;
            min-height: 100vh;
            background: transparent;
        }

                                        .page-container {
            width: 100%;
            max-width: 800px;
            margin: 0 auto;
            min-height: 100vh;
            position: relative;
        }

        .content-wrapper {
            position: relative;
            z-index: 1;
            padding: 40px 20px;
            text-shadow: 0 1px 2px rgba(255,255,255,0.8);
        }

        .header-section {
            text-align: center;
            margin-bottom: 35px;
            padding: 25px 0;
            position: relative;
        }

        .logo {
            width: 120px;
            height: 120px;
            margin: 0 auto 25px;
            display: block;
            object-fit: contain;
            filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));
        }

        .main-title {
            color: #2e12bb;
            font-size: 36px;
            font-weight: 700;
            margin: 20px 0;
            font-family: Arial, sans-serif;
            text-shadow: 2px 2px 4px rgba(255,255,255,0.8);
            background-color: rgba(255, 255, 255, 0.9);
            padding: 10px 20px;
            border-radius: 10px;
            display: inline-block;
            border: 2px solid rgba(46, 18, 187, 0.3);
        }

        .sub-title {
            color: #c58c20;
            font-size: 28px;
            font-weight: 700;
            margin: 15px 0 35px 0;
            font-family: Arial, sans-serif;
            text-shadow: 1px 1px 2px rgba(255,255,255,0.8);
            background-color: rgba(255, 255, 255, 0.9);
            padding: 8px 16px;
            border-radius: 8px;
            display: inline-block;
            border: 2px solid rgba(197, 140, 32, 0.3);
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
            padding: 8px 12px;
            border-radius: 4px;
            background-color: rgba(255, 255, 255, 0.9);
            font-size: 14px;
            color: #000;
            border: none;
            margin-bottom: 10px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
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
            border-spacing: 0 5px;
        }

        .grades-table th {
            background-color: rgba(210, 219, 255, 0.9);
            color: rgb(0, 0, 0);
            padding: 8px;
            text-align: center;
            font-size: 14px;
            font-weight: 600;
            border: none;
        }

        .grades-table td {
            background-color: rgba(255, 255, 255, 0.9);
            padding: 8px;
            text-align: center;
            border: none;
            border-radius: 0;
        }

        .grades-table td:first-child {
            border-radius: 4px 0 0 4px;
        }

        .grades-table td:last-child {
            border-radius: 0 4px 4px 0;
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
            border-radius: 6px;
            overflow: hidden;
        }

        .follow-up-table th {
            background-color: rgba(210, 219, 255, 0.9);
            color: rgb(0, 0, 0);
            font-size: 16px;
            font-weight: 600;
            padding: 10px;
            text-align: center;
            border: none;
        }

        .follow-up-table td {
            padding: 8px 10px;
            border: none;
            text-align: center;
            background-color: rgba(255, 255, 255, 0.8);
        }

        .follow-up-table td:first-child {
            background-color: rgba(231, 241, 255, 0.9);
            color: #333;
            font-size: 14px;
            text-align: right;
        }

        .follow-up-table td:last-child {
            background-color: rgba(255, 255, 255, 0.9);
            color: #333;
            font-size: 14px;
            text-align: center;
        }

        .teacher-section {
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 30px 0 20px 0;
        }

        .teacher-info {
            background-color: rgba(255, 255, 255, 0.9);
            border-radius: 15px;
            padding: 15px 30px;
            max-width: 400px;
            width: 100%;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            border: 1px solid rgba(255, 255, 255, 0.3);
        }

        .teacher-details {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 30px;
        }

        .teacher-item p {
            color: #333;
            font-size: 16px;
            font-weight: 500;
            margin: 0;
            text-align: center;
        }

        .icon {
            color: #f8b32a;
            font-size: 16px;
            margin-bottom: 10px;
        }

                                /* Teacher icon styles like in the image */
        .teacher-icon {
            display: inline-block;
            width: 20px;
            height: 20px;
            background: #f8b32a;
            border-radius: 3px;
            text-align: center;
            line-height: 20px;
            font-size: 12px;
            color: white;
            font-weight: bold;
            margin-left: 5px;
        }

        .teacher-icon.user-icon::after {
            content: "أ";
        }

        .teacher-icon.phone-icon::after {
            content: "ت";
        }

        @page {
            margin: 0;
        }

                        /* Decorative background pattern */
        .page-container::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background:
                radial-gradient(circle at 20% 50%, rgba(210, 219, 255, 0.3) 0%, transparent 50%),
                radial-gradient(circle at 80% 20%, rgba(46, 18, 187, 0.1) 0%, transparent 50%),
                radial-gradient(circle at 40% 80%, rgba(197, 140, 32, 0.1) 0%, transparent 50%);
            z-index: -1;
            border-radius: 8px;
        }

        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }

            .page-container {
                page-break-inside: avoid;
            }
        }
    </style>
</head>
<body>
                <div class="page-container">
        <!-- Content Wrapper -->
        <div class="content-wrapper">
            <!-- Header Section -->
        <div class="header-section">
            @php
                $logoPath = public_path('assets/no-removebg-preview.png');
                $logoBase64 = '';
                try {
                    if (file_exists($logoPath) && is_readable($logoPath)) {
                        $logoData = file_get_contents($logoPath);
                        if ($logoData !== false) {
                            $logoBase64 = 'data:image/png;base64,' . base64_encode($logoData);
                        }
                    }
                } catch (\Exception $e) {
                    // Fallback to emoji if logo fails to load
                    $logoBase64 = '';
                }
            @endphp

            @if($logoBase64)
                <img src="{{ $logoBase64 }}" alt="مجموعات التفوق" class="logo" />
            @else
                <div class="logo" style="background: linear-gradient(45deg, #1e40af, #3b82f6); display: flex; align-items: center; justify-content: center; font-size: 48px; color: white; border-radius: 50%; border: 4px solid #fbbf24;">
                    🎓
                </div>
            @endif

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
                    <div class="teacher-item">
                        <p>👨‍🏫 الأستاذ قطب عبد الله</p>
                    </div>
                    <div class="teacher-item">
                        <p>📞 01098393633</p>
                    </div>
                </div>
            </div>
        </div>

            <!-- Print Date -->
            <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
                تاريخ الطباعة: {{ now()->format('Y-m-d H:i') }}
            </div>
        </div> <!-- End Content Wrapper -->
    </div> <!-- End Page Container -->
</body>
</html>
