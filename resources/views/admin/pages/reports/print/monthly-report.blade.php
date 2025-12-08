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
            padding: 10px 25px;
            text-shadow: 0 1px 2px rgba(255,255,255,0.8);
        }

        .header-section {
            text-align: center;
            margin-bottom: 5px;
            padding: 0;
            position: relative;
        }

        .logo {
            width: 80px;
            height: 80px;
            margin: 0 auto 3px;
            display: block;
            object-fit: contain;
            filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));
        }

        .main-title {
            color: #2e12bb;
            font-size: 22px;
            font-weight: 700;
            margin: 2px 0;
            font-family: Arial, sans-serif;
            text-shadow: 2px 2px 4px rgba(255,255,255,0.8);
        }

        .sub-title {
            color: #c58c20;
            font-size: 18px;
            font-weight: 700;
            margin: 2px 0 5px 0;
            font-family: Arial, sans-serif;
            text-shadow: 1px 1px 2px rgba(255,255,255,0.8);
        }

        .divider {
            display: none;
        }

        .student-info-section {
            background-color: transparent;
            border-radius: 8px;
            padding: 8px;
            margin-bottom: 8px;
        }





        .section-title {
            text-align: center;
            color: #000000;
            font-size: 18px;
            font-weight: 700;
            margin: 8px 0 5px 0;
        }

        .grades-section {
            background-color: transparent;
            border-radius: 8px;
            padding: 8px;
            margin-bottom: 8px;
            overflow-x: auto;
        }

        .grades-table {
            width: 85%;
            margin: 0 auto;
            border-collapse: separate;
            border-spacing: 0 3px;
        }

        .grades-table th {
            background-color: rgba(210, 219, 255, 0.9);
            color: rgb(0, 0, 0);
            padding: 6px;
            text-align: center;
            font-size: 13px;
            font-weight: 600;
            border: none;
        }

        .grades-table td {
            background-color: rgba(255, 255, 255, 0.9);
            padding: 6px;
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
            padding: 8px;
        }

        .total-row td:first-child {
            border-radius: 6px 0 0 6px;
        }

        .total-row td:last-child {
            border-radius: 0 6px 6px 0;
        }

        .follow-up-section {
            background-color: transparent;
            border-radius: 8px;
            padding: 8px;
            margin-bottom: 8px;
        }

        .follow-up-table {
            width: 85%;
            margin: 0 auto;
            border-collapse: separate;
            border-spacing: 0;
            border-radius: 6px;
            overflow: hidden;
        }

        .follow-up-table th {
            background-color: rgba(210, 219, 255, 0.9);
            color: rgb(0, 0, 0);
            font-size: 14px;
            font-weight: 600;
            padding: 8px;
            text-align: center;
            border: none;
        }

        .follow-up-table td {
            padding: 6px 8px;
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
            margin: 8px 0 5px 0;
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

        .page-break {
            page-break-after: always;
            break-after: page;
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

            .page-break {
                page-break-after: always;
                break-after: page;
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
                <div class="logo" style="background: linear-gradient(45deg, #1e40af, #3b82f6); display: flex; align-items: center; justify-content: center; font-size: 40px; color: white; border-radius: 50%; border: 3px solid #fbbf24;">
                    🎓
                </div>
            @endif

            <p class="main-title">تقرير الطالب الشهري</p>
            <p class="sub-title">مجموعات التفوق - الأستاذ قطب عبد الله</p>
            <div class="divider"></div>
        </div>

        <!-- Student Information Section -->
        <div class="student-info-section">
            <table style="width: 80%; margin: 0 auto; border-collapse: separate; border-spacing: 0 3px;">
                <tr>
                    <td style="background-color: rgba(210, 219, 255, 0.9); padding: 8px; text-align: center; font-size: 14px; font-weight: 600; border: none; border-radius: 4px 0 0 4px;">
                        اسم الطالب / {{ $student->name ?? '-' }}
                    </td>
                    <td style="background-color: rgba(210, 219, 255, 0.9); padding: 8px; text-align: center; font-size: 14px; font-weight: 600; border: none; border-radius: 0 4px 4px 0;">
                        رقم الهاتف / {{ $student->phone ?? '-' }}
                    </td>
                </tr>
                <tr>
                    <td style="background-color: rgba(210, 219, 255, 0.9); padding: 8px; text-align: center; font-size: 14px; font-weight: 600; border: none; border-radius: 4px 0 0 4px;">
                        الصف الدراسي / {{ $studyClass->name ?? '-' }}
                    </td>
                    <td style="background-color: rgba(210, 219, 255, 0.9); padding: 8px; text-align: center; font-size: 14px; font-weight: 600; border: none; border-radius: 0 4px 4px 0;">
                        الشهر / {{ __($monthName) ?? '-' }}
                    </td>
                </tr>
            </table>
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
                    @php
                        $gradesCollection = is_array($gradesRecords) ? collect($gradesRecords) : $gradesRecords;
                    @endphp
                    @foreach ($gradesCollection as $gradeRecord)
                        @php
                            $gradeData = is_array($gradeRecord) ? $gradeRecord : (array) $gradeRecord;
                        @endphp
                        <tr>
                            <td>{{ $gradeData['exam_name'] ?? '-' }}</td>
                            <td>{{ $gradeData['grade_value'] === null ? '-' : $gradeData['grade_value'] }}</td>
                            <td>{{ $gradeData['final_grade'] ?? '-' }}</td>
                            <td>{{ $gradeData['grade_name'] ?? '-' }}</td>
                        </tr>
                    @endforeach

                    <tr class="total-row">
                        <td>المجموع الكلي</td>
                        <td>{{ $gradesCollection->sum('grade_value') ?? '-' }}</td>
                        <td>{{ $gradesCollection->sum('final_grade') ?? '-' }}</td>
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
                        <td>{{ $studentReports['homeworkRating'] ?? '-' }}</td>
                    </tr>
                    <tr>
                        <td>المذاكرة اليومية خلال الشهر</td>
                        <td>{{ $studentReports['dailyStudyRating'] ?? '-' }}</td>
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
            <table style="width: 65%; margin: 0 auto; border-collapse: separate; border-spacing: 8px;">
                <tr>
                    <td style="background-color: rgba(255, 255, 255, 0.9); padding: 6px 12px; text-align: center; border-radius: 6px; box-shadow: 0 2px 6px rgba(0,0,0,0.15); font-size: 14px;">
                        <span style="color: #2e12bb; font-weight: bold;">♦</span> الأستاذ قطب عبد الله
                    </td>
                    <td style="background-color: rgba(255, 255, 255, 0.9); padding: 6px 12px; text-align: center; border-radius: 6px; box-shadow: 0 2px 6px rgba(0,0,0,0.15); font-size: 14px;">
                        <span style="color: #c58c20; font-weight: bold;">☎</span> 01098393633
                    </td>
                </tr>
            </table>
        </div>


        </div> <!-- End Content Wrapper -->
    </div> <!-- End Page Container -->

    <!-- Page Break for Multiple Students -->
    <div class="page-break"></div>
</body>
</html>
