# PWA Store (`pwa-store`)

منصة متجر تطبيقات الويب التقدمية (Progressive Web Apps Store) المبنية بتجربة مستوحاة من Google Play وهوية بصرية مستقلة، مع دعم العربية (`RTL`) والإنجليزية (`LTR`) والوضعين الفاتح والداكن.

## البنية التقنية المعتمدة

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + Vite PWA Plugin (Workbox)
- **Backend:** Node.js + NestJS + TypeScript + Passport JWT (Access + Refresh Tokens) + Throttler
- **Database & Storage:** Supabase PostgreSQL + Supabase Storage + Prisma ORM
- **Push Notifications:** Firebase Cloud Messaging (FCM) + إشعارات داخلية في قاعدة البيانات

## هيكل المستودع

```text
pwa-store/
├── frontend/          # واجهة المتجر، لوحة المطور، ولوحة الإدارة
├── backend/           # خادم NestJS وواجهات REST API
├── database/prisma/   # مخطط قاعدة البيانات، الترحيلات Migrations، والبيانات الأولية Seed
├── docs/              # الوثائق الهندسية وتعليمات Supabase والنسخ الاحتياطي
├── .env.example
└── package.json
```

## التشغيل المحلي السريع

1. **تثبيت الاعتماديات:**
   ```bash
   npm install
   ```
2. **إعداد متغيرات البيئة:**
   - انسخ `.env.example` إلى `backend/.env` وأدخل `DATABASE_URL` و`DIRECT_URL` الخاصين بمشروع Supabase ومفاتيح JWT.
   - انسخ متغيرات `VITE_*` إلى `frontend/.env` عند الحاجة.
3. **تجهيز قاعدة البيانات (Prisma):**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate:deploy
   npm run prisma:seed
   ```
4. **تشغيل بيئة التطوير:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3000/api/v1`
   - Swagger Docs (في التطوير): `http://localhost:3000/api/docs`

راجع [docs/SUPABASE_SETUP_AND_BACKUP.md](docs/SUPABASE_SETUP_AND_BACKUP.md) لتفاصيل ربط Supabase، التخزين، والنسخ الاحتياطي والاستعادة.
