<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>شهادة تقدير</title>
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Scheherazade+New:wght@700&display=swap" rel="stylesheet" />
  <style>
    /* استدعاء الخط من Google Fonts */
    @import url('https://fonts.googleapis.com/css2?family=Almarai:wght@300;400;700&display=swap');

    @page {
      margin: 0;
      size: A4 landscape;
    }

    body, html {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100vh;
      font-family: 'DejaVu Sans', 'Arial Unicode MS', 'Tahoma', 'Arial', sans-serif;
      background: #fff;
      overflow: hidden;
    }

    .certificate {
      position: relative;
      width: 100vw;
      height: 100vh;
      margin: 0;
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
      @endphp
      @if($backgroundBase64)
        background-image: url('{{ $backgroundBase64 }}');
      @else
        background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 50%, #f59e0b 100%);
      @endif
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      color: #1e3a8a;
      padding: 0;
      box-sizing: border-box;
    }

    .certificate-logo {
      position: absolute;
      top: 100px;
      left: 120px;
      width: 130px;
      height: 130px;
      border-radius: 50%;
      object-fit: cover;
      z-index: 15;
    }

    .poem-section {
      position: absolute;
      top: 40px;
      left: 50%;
      transform: translateX(-50%);
      font-family: 'Amiri', 'Times New Roman', serif;
      color: #1e3a8a;
      text-align: center;
      width: 90%;
      max-width: 900px;
      z-index: 10;
    }

    .poem-line {
      display: block;
      text-align: center;
      margin-bottom: 2px;
      padding: 0;
      width: 100%;
      line-height: 1.6;
    }

    .poem-text {
      font-size: 20px;
      font-weight: 300;
      color: #1e3a8a;
      text-shadow: 1px 1px 2px rgba(255, 255, 255, 0.3);
      font-family: 'Amiri', 'Times New Roman', serif;
      line-height: 1.6;
      margin: 0;
      display: block;
    }

    .poem-separator {
      color: #fbbf24;
      font-weight: 600;
      font-size: 22px;
      margin: 0 8px;
    }

    .main-content {
      margin-top: 70px;
      max-width: 700px;
      padding: 0 50px;
      z-index: 5;
      position: relative;
    }

    .main-title {
      font-family: 'DejaVu Sans', 'Arial Unicode MS', 'Tahoma', 'Arial', sans-serif;
      font-size: 70px;
      font-weight: 900;
      color: #1e3a8a;
      margin: 5px 0 5px 0;
      text-shadow: 3px 3px 6px rgba(0,0,0,0.2);
    }

    .subtitle {
      font-family: 'DejaVu Sans', 'Arial Unicode MS', 'Tahoma', 'Arial', sans-serif;
      font-size: 30px;
      font-weight: 700;
      color: #1e3a8a;
      margin-bottom: 8px;
    }

    .certificate-text {
      font-family: 'DejaVu Sans', 'Arial Unicode MS', 'Tahoma', 'Arial', sans-serif;
      font-size: 22px;
      font-weight: 400;
      color: #1e3a8a;
      line-height: 1.3;
      margin: 3px 0;
    }

    .highlight {
      font-weight: 700;
      color: #f59e0b;
      font-size: 26px;
    }

    .student-name-line {
      border-bottom: 2px dotted #1e3a8a;
      display: inline-block;
      min-width: 300px;
      padding: 5px 10px;
      margin: 0 10px;
    }

    .subject-line {
      border-bottom: 2px dotted #1e3a8a;
      display: inline-block;
      min-width: 400px;
      padding: 5px 10px;
      margin: 0 10px;
    }

    .footer-text {
      font-family: 'DejaVu Sans', 'Arial Unicode MS', 'Tahoma', 'Arial', sans-serif;
      font-size: 18px;
      font-weight: 400;
      color: #1e3a8a;
      margin-top: 10px;
      position: absolute;
      bottom: 30px;
      right: 50%;
      transform: translateX(50%);
    }

        /* Print optimizations */
    @media print {
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .certificate {
        width: 100%;
        height: 100%;
        background-size: cover !important;
      }

      .certificate-logo {
        position: absolute !important;
        top: 100px !important;
        left: 120px !important;
        z-index: 15 !important;
      }

      .poem-section {
        position: absolute !important;
        top: 40px !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
        z-index: 10 !important;
      }
    }
  </style>
</head>
<body>
  <div class="certificate">
                        <!-- اللوجو -->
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
        $logoBase64 = '';
      }
    @endphp

    @if($logoBase64)
      <img src="{{ $logoBase64 }}" alt="Logo" class="certificate-logo" />
    @else
      <div class="certificate-logo" style="background: linear-gradient(45deg, #1e40af, #3b82f6); display: flex; align-items: center; justify-content: center; font-size: 40px; color: white; border: 3px solid #fbbf24;">
        ⭐
      </div>
    @endif

    <!-- الأبيات الشعرية -->
    <div class="poem-section">
      <div class="poem-line">
        <span class="poem-text">يا طالب العلم سر وارتق القمما <span class="poem-separator">★</span> فالعلم نور لمن جد واهتما</span>
      </div>
      <div class="poem-line">
        <span class="poem-text">في مجموعات التفوق تلق ما ترتجى <span class="poem-separator">♦</span> شرح وبيان، وفكر راق ملهما</span>
      </div>
    </div>

    <!-- المحتوى الرئيسي -->
    <div class="main-content">
      <h1 class="main-title">شهادة تقدير</h1>
      <div class="subtitle">مجموعات التفوق</div>

      <p class="certificate-text">
        يسر الأستاذ / <span class="highlight">قطب عبد الله</span> أن يمنح هذه الشهادة
      </p>

      <p class="certificate-text">
        للطالب/ة/<span class="student-name-line highlight">{{ $student->name }}</span>
      </p>

      <p class="certificate-text">
        للمجهود والتفوق والتميّز في
      </p>

      <p class="certificate-text">
        <span class="subject-line highlight">{{ $monthName }}</span>
      </p>
    </div>

    <!-- التذييل -->
    <div class="footer-text">
      مع خالص تحياتي / الأستاذ قطب عبد الله
    </div>
  </div>
</body>
</html>
