<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>شهادة تقدير</title>
    <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Scheherazade+New:wght@700&display=swap" rel="stylesheet" />
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Almarai:wght@300;400;700&display=swap');

        @page {
            size: A4 landscape;
            margin: 0;
        }

        body, html {
            margin: 0;
            padding: 0;
            width: 297mm;
            height: 210mm;
            font-family: 'DejaVu Sans', 'Arial Unicode MS', 'Tahoma', 'Arial', sans-serif;
            background: #fff;
        }

        .certificate {
            width: 297mm;
            height: 210mm;
            display: flex;
            flex-direction: column;
            justify-content: center;  /* ✅ توسيط عمودي */
            align-items: center;      /* ✅ توسيط أفقي */
            text-align: center;
            color: #1e3a8a;
            box-sizing: border-box;
            position: relative;

            @php
            $backgroundPath = public_path('assets/image.jpeg');
            $backgroundBase64 = '';
            try {
              if (file_exists($backgroundPath) && is_readable($backgroundPath)) {
                $backgroundData = file_get_contents($backgroundPath);
                if ($backgroundData !== false) {
                  $backgroundBase64 = 'data:image/jpeg;base64,' . base64_encode($backgroundData);
                }
              }
            } catch (\Exception $e) {
              $backgroundBase64 = '';
            }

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
              $logoBase64 = '';
            }
            @endphp
            @if($backgroundBase64)
            background-image: url('{{ $backgroundBase64 }}');
            @else
            background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 50%, #f59e0b 100%);
            @endif
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
        }

         .poem-section {
            margin-bottom: 15px;
            padding: 3px 0;
            font-family: 'Scheherazade New', 'Times New Roman', serif;
            color: #1e3a8a;
            width: 90%;
            max-width: 260mm;
            display: flex;
            flex-direction: column;
            align-items: center; /* محاذاة النص في المنتصف */
            justify-content: center;
        }

        .poem-text {
            font-size: 18pt;
            font-weight: 700;
            text-shadow: 1px 1px 2px rgba(255,255,255,0.3);
            margin: 2px 0;
            text-align: center; /* تأكد من محاذاة النص في المنتصف */
            width: 100%; /* تأكد من أن النص يأخذ العرض الكامل */
        }

        .poem-separator {
            color: #fbbf24;
            font-weight: 700;
            font-size: 22pt;
            margin: 0 5px;
        }

        .certificate-logo {
            width: 40mm;
            height: 40mm;
            margin-bottom: 10px;
            object-fit: contain;
            display: block;
            margin-left: auto;
            margin-right: auto;
        }

        .main-content {
            margin-top: 3px;
            max-width: 210mm;
            padding: 0 8mm;
        }

        .main-title {
            font-size: 42pt; /* ✅ تصغير العنوان لتوفير المساحة */
            font-weight: 900;
            color: #1e3a8a;
            margin: 3px 0;
            text-shadow: 3px 3px 6px rgba(0,0,0,0.2);
        }

        .subtitle {
            font-size: 42pt; /* ✅ تصغير العنوان الفرعي لتوفير المساحة */
            font-weight: 900;
            margin-bottom: 8px;
        }

        .certificate-text {
            font-size: 22pt; /* ✅ تصغير نص الشهادة لتوفير المساحة */
            font-weight: 400;
            margin: 3px 0;
        }

        .highlight {
            font-weight: 700;
            color: #f59e0b;
            font-size: 26pt; /* ✅ تصغير النص المميز لتوفير المساحة */
        }

        .student-name-line, .subject-line {
            border-bottom: 2px dotted #1e3a8a;
            display: inline-block;
            padding: 3px 5px;
        }

        .student-name-line { min-width: 90mm; }
        .subject-line { min-width: 100mm; }

        .footer-text {
            margin-top: 20px;
            font-size: 18pt;
            font-weight: bold; /* ✅ تصغير الفوتر لتوفير المساحة */
            position: absolute;
            bottom: 8mm;
            right: 50%;
            transform: translateX(50%);
        }

        @media print {
            body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
        }
    </style>
</head>
<body>
    <div class="certificate">
        @if($logoBase64)
          <img src="{{ $logoBase64 }}" alt="Logo" class="certificate-logo" />
        @else
          <div class="certificate-logo" style="background: linear-gradient(45deg, #1e40af, #3b82f6); display: flex; align-items: center; justify-content: center; font-size: 24pt; color: white; border: 3px solid #fbbf24;">
            ⭐
          </div>
        @endif

        <div class="poem-section">
          <p class="poem-text">يا طالب العلم سر وارتق القمما <span class="poem-separator"> ★ </span> فالعلم نور لمن جد واهتما</p>
          <p class="poem-text">في مجموعات التفوق تلق ما ترتجى <span class="poem-separator"> ♦ </span> شرح وبيان، وفكر راق ملهما</p>
        </div>

        <div class="main-content">
          <h1 class="main-title">شهادة تقدير</h1>
          <div class="subtitle">مجموعات التفوق</div>
          <p class="certificate-text">يسر الأستاذ / <span class="highlight">قطب عبد الله</span> أن يمنح هذه الشهادة</p>
          <p class="certificate-text">للطالب/ة/       <span class="student-name-line highlight">{{ $student->name }}</span></p>
          <p class="certificate-text" >للمجهود والتفوق والتميّز في شهر <span class="subject-line highlight">{{ __($monthName) }}</span></p>
          <p class="certificate-text"></p>
        </div>

        <div class="footer-text">
          مع خالص تحياتي / الأستاذ قطب عبد الله
        </div>
    </div>
</body>
</html>
