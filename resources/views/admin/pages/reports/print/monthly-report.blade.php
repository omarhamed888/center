<style type="text/css">
    .select2-container {
        width: 100% !important;
    }
</style>
<style>
    input[readonly] {
        background-color: #fef9c3;
    }

    .report-container {
        width: 100%;
        max-width: 1500px;
        height: 100%;
        position: relative;
        background-image: url('assets/bg.jpg');
        height: 100%;
        object-fit: cover;
        max-height: 1500px;
        /* reduced from 2000px */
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

    .input {
        font-family: "Montserrat", sans-serif;

        height: 105px;
        padding-left: 2.5rem;
        box-shadow: 0 0 0 1.5px #000000FF, 0 0 25px -17px #000;
        border: 0;
        border-radius: 12px;
        background-color: #f9fafc;
        outline: none;
        color: #080808FF;
        transition: all 0.25s cubic-bezier(0.19, 1, 0.22, 1);
        cursor: text;
        z-index: 0;
    }

    .input::placeholder {
        color: #000000FF;
    }

    .input:hover {
        box-shadow: 0 0 0 2.5px #2f303d, 0px 0px 25px -15px #000;
    }

    .input:active {
        transform: scale(0.95);
    }

    .input:focus {
        box-shadow: 0 0 0 2.5px #2f303d;
    }

    .student-info {
        background-color: #fff5ae;
        padding: 10px;
        text-align: center;
        align-items: center;
        justify-content: center;
        justify-items: center;
        place-items: center;
        border-radius: 8px;
        margin-bottom: 10px;
        padding-left: 20px;
    }



    .grades-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 20px;
    }

    .grades-table th,
    .grades-table td {
        border: 1px solid #d1ebc6;
        padding: 8px;
        text-align: center;
    }

    .grades-table th {
        background-color: #d1ebc6;
    }

    .follow-up-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: -70px;
    }

    .follow-up-table th,
    .follow-up-table td {
        border: 1px solid #ddd;
        padding: 8px;
        text-align: center;
    }

    .follow-up-table th {
        background-color: #f6fee2;
    }

    .footer {
        text-align: center;
        margin-top: 10px;
        /* reduced from 30px */
        font-size: 18px;
        /* reduced font size */
    }

    .logo {
        width: 80px;
        height: 80px;
        border-radius: 50%;
    }

    .card {
        width: 95%;
        background: white;
        border-radius: 200px;
        margin: 15px;
        display: flex;
        color: white;
        justify-content: center;
        position: relative;
        justify-items: center;
        cursor: pointer;
        transition: all 0.3s ease-in-out;
        overflow: hidden;
        box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
    }

    .time-text {
        font-size: 45px;
        margin-top: 0px;
        /* margin-left: 120px; */
        font-weight: 600;
        font-family: 'Gill Sans', 'Gill Sans MT', Calibri, 'Trebuchet MS', sans-serif;
    }

    .day-text {
        font-size: 25px;
        margin-top: 0px;
        /* margin-left: 120px; */
        font-weight: 500;
        font-family: 'Gill Sans', 'Gill Sans MT', Calibri, 'Trebuchet MS', sans-serif;
    }

    .moon {
        font-size: 30px;
        position: absolute;
        right: 10px;
        top: 10px;
        transition: all 0.3s ease-in-out;
        border-radius: 30% !important;
    }

    .card:hover>.moon {
        font-size: 30px;
    }
</style>
<div class="report-container">
    <div class="w-full max-w-4xl mb-4 shadow-lg rounded-lg p-6 relative">
        <div class="card items-center ">
            <div class="row">

                <p class="time-text "
                    style="margin-left: 25%;margin-bottom: -5px;color: rgb(47, 47, 97); font-size: 35px;">
                    <span><img src="assets/no-removebg-preview.png" class="moon border-radius border"
                            style="height: 100px;width: 100px; float: right; background-color: transparent;border-radius: 30% !important;border:100px;  margin-right: 10px; margin-bottom: -50px;" />
                        تقرير الطالب الشهري </span>

                </p>
                <p class="day-text" style="margin-top: -70px;margin-left: 20%;color: rgb(47, 47, 97); font-size: 25px;">
                    مجموعات التفوق ... الأستاذ قطب عبد الله
                </p>

            </div>

        </div>

        <div class="student-info" style="margin-right:20px ;margin-left:20px ;">
            <table class="table table-bordered">
                <tr style="height: 200px!important"> <!-- reduced height from 400px -->
                    <td dir="rtl">
                        <label>التليفون</label><br />
                        <input type="text" value="{{ $student->phone ?? 'N/A' }}" readonly
                            style="width: 50%;font-size: 20px; padding: 5px;  border-radius: 4px;">
                    </td>
                    <td dir="rtl">
                        <label>اسم الطالب</label><br />
                        <input type="text" value="{{ $student->name ?? 'N/A' }}" readonly
                            style="width: 50%;font-size: 20px; padding: 5px;  border-radius: 4px;">
                    </td>
                </tr>
                <tr>
                    <td dir="rtl">
                        <label>الشهر</label><br />
                        <input type="text"
                            value="{{ $selectedMonth ? __($billingMonths[$selectedMonth] ?? 'N/A') : 'N/A' }}" readonly
                            style="width: 50%;font-size: 20px; padding: 5px;  border-radius: 4px;">
                    </td>
                    <td dir="rtl">
                        <label>الصف الدراسي</label><br />
                        <input type="text" value="{{ $studyClass->name ?? 'N/A' }}" readonly
                            style="width: 50%;font-size: 20px; padding: 5px;  border-radius: 4px;">
                    </td>
                </tr>
            </table>
        </div>

        <h3 style="text-align: center; color: #1d4ed8; margin-bottom: 10px; font-size: 18px;">درجات الامتحانات الشهرية
        </h3>
        <div class="container "
            style="border-radius: 35px ;margin-right:20px ;margin-left:20px ;height: 150px;place-items: center;background-color:#d1ebc6 ">
            <table class="grades-table" style="margin: 20px;">
                <thead class="thead" style="border: #d1ebc6;border-radius: 35px ;">
                    <tr style="border: #d1ebc6;border-radius: 35px ;">
                        <th style="border: #d1ebc6;border-radius: 35px ;">التقدير</th>
                        <th style="border: #d1ebc6;border-radius: 35px ;">الدرجة النهائية</th>
                        <th style="border: #d1ebc6;border-radius: 35px ;">درجة الطالب</th>
                        <th style="border: #d1ebc6;border-radius: 35px ;">اسم الامتحان</th>
                    </tr>
                </thead>
                <tbody class="tbody">
                    @foreach ($gradesRecords as $gradeRecord)
                        <tr>
                            <td>
                                <div> {{ $gradeRecord->grade_name ?? 'N/A' }}</div>
                            </td>
                            <td>
                                {{ $gradeRecord->exam_grade->exam_enrollment->final_grade ?? 'N/A' }}</td>
                            <td>
                                {{ $gradeRecord->grade_value == null ? '-' : $gradeRecord->grade_value ?? 'N/A' }}</td>
                            <td>
                                {{ $gradeRecord->exam_grade->exam_enrollment->name ?? 'N/A' }}
                            </td>
                        </tr>
                    @endforeach
                    <tr style=" border: #d1ebc6;font-weight: bold;">
                        <td style="border: black;">{{ $mostFrequentGrade }}</td>
                        <td style="border: black;">
                            {{ $gradesRecords->sum('exam_grade.exam_enrollment.final_grade') ?? 'N/A' }}</td>
                        <td style="border: black;">{{ $gradesRecords->sum('grade_value') ?? 'N/A' }}</td>
                        <td style="border: black;">المجموع الكلي</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <h3 style="text-align: center; color: #1d4ed8; margin-bottom: 10px; font-size: 16px;">المتابعة اليومية</h3>
        <div class="container"
            style="background-color: #f15942;height: 90px;margin-right:20px ;margin-left:20px ;border-radius: 35px ;height: 150px;place-items: center;padding-top:10px;padding-left:10px;padding-right:10px;">
            <table class="follow-up-table" style="background-color: white;">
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
                        <td>{{ $studentReports['missingHomework'] ?? '-' }}</td>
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
            <img alt="شعار" class="border-2 border-white" style="height: 50px;width: 50px;border-radius: 50%"
                src="assets/no-removebg-preview.png" />
            <img alt="أوراق درجات" style="padding-left:445px;border-radius: 20px;height: 100px;width: 100px;"
                src="assets/a.jpg" />
        </div>

        <div class="footer" style="margin-top: -2;font-size: 22px">
            <span>الأستاذ قطب عبد الله<span> - 01098393633</span>
            </span>
        </div>
    </div>