# Courses App — Portable Project

هذا المجلد هو المشروع الجديد الجاهز للنقل والعمل والنشر (Laravel Blade/Livewire + NestJS API).

**المسار:** `D:\1Repos\courses-app`  
**لا يحتوي على:** `.env`، كلمات سر، `node_modules`، أو `vendor` (تُثبَّت محلياً بأمر واحد).

---

## المتطلبات (مرة واحدة على الجهاز)

| أداة | الإصدار |
|------|---------|
| PHP | **8.2+** (يفضّل 8.4) مع امتدادات: `mbstring`, `openssl`, `pdo_mysql`, `tokenizer`, `xml`, `ctype`, `json`, `bcmath`, `fileinfo`, `gd` أو `imagick` |
| Composer | **2.x** |
| Node.js | **20+ LTS** مع `npm` |
| MySQL | **8.0+** (أو Docker عبر `docker-compose.yml`) |
| Git | اختياري لكن مضمّن في المجلد |

اختياري للسيرفر: Nginx أو Apache، Supervisor/PM2 لعملية Nest، SSL.

---

## تشغيل محلي سريع (Windows)

```powershell
cd D:\1Repos\courses-app

# 1) تثبيت الاعتماديات
.\scripts\portable-setup.ps1

# 2) إعداد البيئة
Copy-Item .env.example .env
php artisan key:generate

# عدّل في .env بيانات MySQL فقط (قاعدة معزولة — ليست production)
# DB_* و NEST_DB_* على نفس القاعدة المعزولة عند تفعيل Nest

# 3) قاعدة بيانات (اختر واحداً)
# أ) Docker:
docker compose up -d
# ثم في .env:
#   DB_HOST=127.0.0.1  DB_PORT=3307  DB_DATABASE=courses_app  DB_USERNAME=courses  DB_PASSWORD=courses
#   ونفس القيم لـ NEST_DB_*

# ب) MySQL محلي موجود مسبقاً — أنشئ قاعدة فارغة وحدّث .env

# 4) ترحيلات Laravel فقط على القاعدة المعزولة
php artisan migrate --force
php artisan storage:link

# 5) بناء الأصول وNest
npm.cmd run build
npm.cmd run build:api

# 6) تشغيل التطوير
npm.cmd run start
```

- Laravel: http://127.0.0.1:8000  
- Nest API: http://127.0.0.1:3001  
- Vite: يخدم أصول التطوير تلقائياً مع `npm start`

---

## أوضاع التشغيل المهمة

| المتغير | الافتراضي | المعنى |
|---------|-----------|--------|
| `API_MODE` | `legacy` | الواجهة تستخدم Laravel. غيّر إلى `nest` بعد جاهزية Nest + الجلسات |
| `NEST_DB_ENABLED` | `false` | شغّل Nest على MySQL المعزول فقط |
| `NEST_RUNTIME_*` | `false` | فعّل وحدات Nest تدريجياً (settings / people / groups / …) |

**لا ترفع `.env` للسيرفر عبر Git.** انسخ `.env.example` على السيرفر واملأ الأسرار هناك.

---

## وثائق إضافية

- [REQUIREMENTS.md](REQUIREMENTS.md) — تفاصيل الإصدارات والأوامر
- [DEPLOY.md](DEPLOY.md) — تجهيز السيرفر / staging
- [README-START.md](README-START.md) — أوامر الهجرة الأصلية
- [apps/api/docs/phase-11-staging-runbook.md](apps/api/docs/phase-11-staging-runbook.md) — قائمة تحقق staging
- [apps/api/docs/phase-12-final-review.md](apps/api/docs/phase-12-final-review.md) — بوابة المراجعة النهائية

**Production cutover يحتاج موافقة منفصلة وصريحة.** هذا المجلد يجهّزك للعمل والنشر على بيئة معزولة/staging أولاً.

---

## English summary

1. Install PHP 8.2+, Composer 2, Node 20+, MySQL 8 (or Docker).  
2. Run `.\scripts\portable-setup.ps1` (or `bash scripts/portable-setup.sh`).  
3. `Copy-Item .env.example .env` → `php artisan key:generate` → set DB.  
4. `php artisan migrate --force` → `npm run build` → `npm run build:api` → `npm start`.  
5. Keep `API_MODE=legacy` until Nest DB + auth are verified; then enable Nest flags gradually.
