<style>
    .report-container {
        width: 100%;
        max-width: 800px;
        margin: 0 auto;
        position: relative;
    }

    .report-header {
        text-align: center;
        margin-bottom: 20px;
    }

    .report-title {
        font-size: 24px;
        font-weight: bold;
        color: rgb(47, 47, 97);
    }

    .report-subtitle {
        font-size: 18px;
        color: rgb(47, 47, 97);
    }

    .student-info {
        background-color: #fef9c3;
        padding: 15px;
        border-radius: 8px;
        margin-bottom: 20px;
    }

    .grades-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 20px;
    }

    .grades-table th,
    .grades-table td {
        border: 1px solid #ddd;
        padding: 8px;
        text-align: center;
    }

    .grades-table th {
        background-color: #f0fdf4;
    }

    .follow-up-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 20px;
    }

    .follow-up-table th,
    .follow-up-table td {
        border: 1px solid #ddd;
        padding: 8px;
        text-align: center;
    }

    .follow-up-table th {
        background-color: #fee2e2;
    }

    .footer {
        text-align: center;
        margin-top: 30px;
    }

    .logo {
        width: 80px;
        height: 80px;
        border-radius: 50%;
    }
</style>
<div class="report-container">


    <div class="report-header">

        <div class="report-title">
        تقرير الطالب الشهري
        </div>
        <div class="report-subtitle">
        مجموعات التفوق ... الأستاذ قطب عبد الله
        </div>

    </div>

    <div class="student-info">
        <table width="100%">
            <tr style="height: 400px!important">
                <td width="50%" >
                    <label>اسم الطالب:</label><br/>
                    <input type="text" value="{{ $student->name ?? 'N/A' }}" readonly style="width: 50%; padding: 5px; border: 1px solid #ddd; border-radius: 4px;">
                </td>
                <td width="50%">
                    <label>التليفون:</label><br/>
                    <input type="text" value="{{ $student->phone ?? 'N/A' }}" readonly style="width: 50%; padding: 5px; border: 1px solid #ddd; border-radius: 4px;">
                </td>
            </tr>
            <tr>
                <td>
                    <label>الصف الدراسي:</label><br/>
                    <input type="text" value="{{ $studyClass->name ?? 'N/A' }}" readonly style="width: 50%; padding: 5px; border: 1px solid #ddd; border-radius: 4px;">
                </td>
                <td>
                    <label>الشهر:</label><br/>
                    <input type="text" value="{{ $selectedMonth ? ($billingMonths[$selectedMonth] ?? 'N/A') : 'N/A' }}" readonly style="width: 50%; padding: 5px; border: 1px solid #ddd; border-radius: 4px;">
                </td>
            </tr>
        </table>
    </div>

    <h3 style="text-align: center; color: #1d4ed8; margin-bottom: 15px;">درجات الامتحانات الشهرية</h3>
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
            @foreach($gradesRecords as $gradeRecord)
            <tr>
                <td>{{ $gradeRecord->grade_name ?? 'N/A' }}</td>
                <td>{{ $gradeRecord->grade_value == null ? '-' : ($gradeRecord->grade_value ?? 'N/A') }}</td>
                <td>{{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? 'N/A' }}</td>
                <td>{{ $gradeRecord->exam_grade->exam_enrollment->name ?? 'N/A' }}</td>
            </tr>
            @endforeach
            <tr style="font-weight: bold;">
                <td>{{ $mostFrequentGrade }}</td>
                <td>{{ $gradesRecords->sum('grade_value') ?? 'N/A' }}</td>
                <td>{{ $gradesRecords->sum('exam_grade.exam_enrollment.final_grade') ?? 'N/A' }}</td>
                <td>المجموع الكلي</td>
            </tr>
        </tbody>
    </table>

    <h3 style="text-align: center; color: #1d4ed8; margin-bottom: 15px; font-size: 20px;">المتابعة اليومية</h3>
    <table class="follow-up-table">
        <thead>
            <tr>
                <th style="font-size: 18px;">القيمة</th>
                <th style="font-size: 18px;">البند</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>{{ $studentReports['absentDays'] ?? 0 }} أيام</td>
                <td>عدد أيام الغياب</td>
            </tr>
            <tr>
                <td>{{ $studentReports['missingHomework'] ?? 0 }} لم يؤدى</td>
                <td>الواجبات اليومية خلال الشهر</td>
            </tr>
            <tr>
                <td style="font-size: 18px;">{{ $studentReports['homeworkRating'] ?? 'جيد جدا' }}</td>
                <td style="font-size: 18px;">المذاكرة اليومية خلال الشهر</td>
            </tr>
            <tr>
                <td style="font-size: 18px;">{{ $studentReports['behaviorRating'] ?? '-' }}</td>
                <td style="font-size: 18px;">السلوك العام خلال الشهر</td>
            </tr>
            <tr>
                <td style="font-size: 18px;">{{ $studentReports['paymentStatus'] ?? 'N/A' }}</td>
                <td style="font-size: 18px;">حالة دفع المصروفات</td>
            </tr>
        </tbody>
    </table>

    <div class="footer">
        <div style="font-weight: bold; font-size: 18px;">الأستاذ قطب عبد الله</div>
        <div>01098393633</div>
    </div>
</div>