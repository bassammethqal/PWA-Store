# دليل إعداد Supabase والنسخ الاحتياطي والاستعادة — PWA Store

## 1. إعداد مشروع Supabase PostgreSQL

1. أنشئ مشروعاً جديداً في لوحة تحكم Supabase واختر المنطقة الأقرب للمستخدمين.
2. من **Project Settings → Database → Connection String**:
   - انسخ رابط **Transaction Pooler (Port 6543)** وأضف `?pgbouncer=true&connection_limit=10` وضعه في `DATABASE_URL`.
   - انسخ رابط **Session / Direct Connection (Port 5432)** وضعه في `DIRECT_URL` (مطلوب لأوامر Prisma Migrations).
3. من **Project Settings → API**:
   - انسخ `Project URL` إلى `SUPABASE_URL`.
   - انسخ `service_role` key إلى `SUPABASE_SERVICE_ROLE_KEY` داخل `backend/.env` فقط.
   - **تحذير أمني:** يُمنع منعاً باتاً وضع `SUPABASE_SERVICE_ROLE_KEY` أو `DATABASE_URL` في `frontend/.env` أو أي ملف عميل.
4. من **Storage**:
   - أنشئ Bucket باسم `pwa-assets` (أو الاسم المحدد في `SUPABASE_STORAGE_BUCKET`) واجعله **Public** لعرض أيقونات ولقطات شاشة التطبيقات المعتمدة، مع تقييد عمليات الرفع والحذف لتتم حصراً عبر Backend باستخدام `service_role` بعد التحقق من نوع وحجم الملف.

## 2. تشغيل الترحيلات والبيانات الأولية (Migrations & Seed)

```bash
# توليد Prisma Client
npm run prisma:generate

# التحقق من صحة المخطط
npm run prisma:validate

# تطبيق الترحيلات على قاعدة بيانات Supabase
npm run prisma:migrate:deploy

# تعبئة البيانات الأولية (الأدوار، الصلاحيات، التصنيفات، الإعدادات، وأقسام الرئيسية)
npm run prisma:seed
```

> **ملاحظة:** في بيئة الإنتاج (`NODE_ENV=production`) لا يُنشئ السكربت أي حسابات تجريبية بكلمات مرور افتراضية؛ يجب إنشاء المدير العام بأمر إداري آمن أو عبر متغيرات مخصصة.

## 3. سياسات الأمان والوصول (Supabase RLS)

بما أن الاتصال بقاعدة البيانات يتم عبر خادم **NestJS** باستخدام سلسلة الاتصال الخاصة بـ Prisma، فإن طبقة الوصول والتحقق من الصلاحيات (RBAC + Ownership) تُنفذ داخل NestJS Guards وServices.
في حال تفعيل Supabase Data API (PostgREST) مستقبلاً، يجب تفعيل Row Level Security (RLS) على كافة الجداول ومنع أي وصول مجهول مباشر لغير الجداول المخصصة، وعدم الاعتماد على RLS وحدها كبديل عن تحقق Backend.

## 4. خطة النسخ الاحتياطي والاستعادة (Backup & Restore)

### أ) حسب خطة Supabase المستخدمة:
- **الخطة المجانية (Free):** لا توفر نسخاً احتياطياً تلقائياً يومياً داخل المنصة؛ لذا يجب جدولة نسخ احتياطي منطقي دوري عبر `pg_dump`.
- **خطة Pro فأعلى:** تفعّل النسخ الاحتياطي التلقائي اليومي (Daily Backups) مع خيار **Point-in-Time Recovery (PITR)** للعودة إلى أي لحظة زمنية.

### ب) النسخ الاحتياطي اليدوي / المجدول (`pg_dump`):
```bash
# نسخ احتياطي مضغوط لقاعدة البيانات (يستخدم DIRECT_URL)
pg_dump "$DIRECT_URL" --format=custom --no-owner --no-privileges -f "backup_pwa_store_$(date +%Y%m%d_%H%M).dump"
```

### ج) الاستعادة (`pg_restore`):
```bash
# اختبار الاستعادة أولاً على قاعدة Staging
pg_restore --dbname="$STAGING_DIRECT_URL" --clean --if-exists --no-owner --no-privileges backup_pwa_store_YYYYMMDD_HHMM.dump
```

### د) أفضل ممارسات التشغيل:
1. الاحتفاظ بنسخ يومية لمدة 14 يوماً، وأسبوعية لمدة 8 أسابيع في تخزين مشفر خارج الخادم.
2. إجراء **اختبار استعادة شهري (Restore Drill)** على قاعدة تجريبية للتأكد من سلامة النسخ.
3. أخذ نسخة احتياطية إلزامية قبل تشغيل أي `prisma migrate deploy` في الإنتاج.
4. بالنسبة لمحتوى `Supabase Storage` (الأيقونات ولقطات الشاشة)، يُنصح بمزامنة دورية عبر أداة S3-compatible / CLI إلى مخزن احتياطي ثانوي.
