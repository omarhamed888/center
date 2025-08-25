<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>شهادة تقدير - مجموعات التفوق</title>
  <style>

    body, html {
    margin: 0; 
    padding: 0; 
    height: 100%;
    font-family: 'Almarai', sans-serif;
    background: #fff;
  }

  .certificate {
    position: relative;
    width: 800px;
    height: 750px;
    margin: 30px auto;
    background-size: cover;
    background-position: center;
    border: 8px solid #f8b32a;
    border-radius: 20px;
    box-shadow: 0 0 25px rgba(0,0,0,0.25);
    color: #263b7e;
    text-align: center;
    padding: 70px 90px;
    background-color: #d2dbff;
  }

  .certificate img.logo {
    position: absolute;
    top: 55px;
    left: 130px;
    width: 150px;
    height: 150px;
  mix-blend-mode: darken;
  }

  .certificate h1 {
    font-size: 70px;
    margin-top: 20px;
    color: #263b7e; 
    font-weight: 700;
  }

  .subtitle {
    font-size: 34px;
    font-weight: 700;
    margin-top: -35px;
    color: #263b7e;
  }

  p {
    font-size: 32px;
    line-height: 2;
    margin: 10px 0;
    color: #263b7e;
    font-weight: 400;
  }

  .highlight {
    font-weight: 700;
    font-size: 42px;
    color: #f8b32a;
  }

  .footer {
    font-size: 25px;
    margin-top: 20px;
    color: #263b7e;
    font-weight: 300;
  }

  .poem-container {
    display: flex;
    justify-content: center;
    gap: 60px;
    font-family: 'Almarai', sans-serif;
    font-size: 18px;
    color: #263b7e;
    margin: 10px 0;
    margin-left: 150px;
    font-weight: 400;
    margin-bottom: -45px;
  }
  .poem-container1 {
    display: flex;
    justify-content: center;
    gap: 60px;
    font-family: 'Almarai', sans-serif;
    font-size: 18px;
    color: #263b7e;
    margin: 10px 0;
    margin-left: 150px;
    font-weight: 400;
    margin-top: -40px;
  }
  </style>
</head>
<body>
  <div class="certificate">
    <div class="logo">مجموعات<br>التفوق</div>

    <div class="certificate-content">
      <div class="poem-container">
        <span>يا طالب العلم سر وارتق القمما</span>
        <span>فالعلم نور لمن جد واهتما</span>
      </div>
      <p style="font-size: 40px; text-align: center; margin-left: 110px;">🎓</p>
      <div class="poem-container1">
        <span>في مجموعات التفوق تلق ما ترتجى</span>
        <span>شرح وبيان، وفكر راق ملهما</span>
      </div>

      <h1>شهادة تقدير</h1>
      <div class="subtitle">مجموعات التفوق</div>
      <p>يسر الأستاذ / <span class="highlight">قطب عبد الله</span> أن يمنح هذه الشهادة</p>
      <p>للطالب/ة/ <span class="highlight">{{ $student->name }}</span></p>
      <p>للمجهود والتفوق والتميّز في</p>
      <p><span class="highlight">{{ $monthName }}</span></p>

      <div class="footer">مع خالص تحياتي / الأستاذ قطب عبد الله</div>
    </div>
  </div>
</body>
</html>