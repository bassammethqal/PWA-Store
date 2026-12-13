import { PrismaClient, HomepageSectionType, ApplicationStatus, NotificationType } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient({
  datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL,
});

const PERMISSIONS = [
  { key: 'favorites.manage', group: 'user', nameAr: 'إدارة المفضلة', nameEn: 'Manage Favorites' },
  { key: 'reviews.create', group: 'user', nameAr: 'إضافة تقييم وتعليق', nameEn: 'Create Reviews' },
  { key: 'reviews.update_own', group: 'user', nameAr: 'تعديل التقييم الشخصي', nameEn: 'Update Own Review' },
  { key: 'reviews.delete_own', group: 'user', nameAr: 'حذف التقييم الشخصي', nameEn: 'Delete Own Review' },
  { key: 'reports.create', group: 'user', nameAr: 'الإبلاغ عن محتوى', nameEn: 'Report Content' },
  { key: 'developer.dashboard', group: 'developer', nameAr: 'الوصول للوحة المطور', nameEn: 'Access Developer Dashboard' },
  { key: 'apps.submit', group: 'developer', nameAr: 'تقديم تطبيق جديد', nameEn: 'Submit New Application' },
  { key: 'apps.update_own', group: 'developer', nameAr: 'تعديل تطبيقات المطور', nameEn: 'Update Own Applications' },
  { key: 'apps.submit_update', group: 'developer', nameAr: 'إرسال تحديث تطبيق', nameEn: 'Submit Application Update' },
  { key: 'admin.dashboard.view', group: 'admin', nameAr: 'عرض لوحة الإدارة', nameEn: 'View Admin Dashboard' },
  { key: 'apps.manage', group: 'content', nameAr: 'إدارة جميع التطبيقات', nameEn: 'Manage All Applications' },
  { key: 'categories.manage', group: 'content', nameAr: 'إدارة التصنيفات', nameEn: 'Manage Categories' },
  { key: 'homepage.manage', group: 'content', nameAr: 'إدارة الرئيسية والبنرات', nameEn: 'Manage Homepage & Banners' },
  { key: 'apps.review', group: 'review', nameAr: 'مراجعة طلبات التطبيقات', nameEn: 'Review App Submissions' },
  { key: 'updates.review', group: 'review', nameAr: 'مراجعة تحديثات التطبيقات', nameEn: 'Review App Updates' },
  { key: 'developers.review', group: 'review', nameAr: 'مراجعة طلبات المطورين', nameEn: 'Review Developer Requests' },
  { key: 'developers.manage', group: 'users', nameAr: 'إدارة حسابات المطورين', nameEn: 'Manage Developer Accounts' },
  { key: 'users.manage', group: 'users', nameAr: 'إدارة المستخدمين', nameEn: 'Manage Users' },
  { key: 'reviews.moderate', group: 'moderation', nameAr: 'إدارة التعليقات والبلاغات', nameEn: 'Moderate Reviews & Reports' },
  { key: 'notifications.send', group: 'notifications', nameAr: 'إرسال وإدارة الإشعارات', nameEn: 'Send & Manage Notifications' },
  { key: 'analytics.view', group: 'analytics', nameAr: 'عرض الإحصائيات والتقارير', nameEn: 'View Analytics & Reports' },
  { key: 'settings.manage', group: 'system', nameAr: 'إدارة إعدادات المتجر', nameEn: 'Manage Store Settings' },
  { key: 'roles.manage', group: 'system', nameAr: 'إدارة الأدوار والصلاحيات', nameEn: 'Manage Roles & Permissions' },
  { key: 'audit_logs.view', group: 'system', nameAr: 'عرض سجل نشاط الإدارة', nameEn: 'View Admin Activity Logs' },
] as const;

const ROLES = [
  {
    key: 'super_admin',
    nameAr: 'المدير العام',
    nameEn: 'Super Admin',
    description: 'يمتلك جميع الصلاحيات بما فيها إدارة الموظفين والصلاحيات وإعدادات النظام',
    isSystem: true,
    permissions: PERMISSIONS.map((p) => p.key),
  },
  {
    key: 'content_manager',
    nameAr: 'مدير المحتوى',
    nameEn: 'Content Manager',
    description: 'يدير التطبيقات والتصنيفات والبنرات ومحتوى الصفحة الرئيسية',
    isSystem: true,
    permissions: ['admin.dashboard.view', 'apps.manage', 'categories.manage', 'homepage.manage', 'analytics.view'],
  },
  {
    key: 'review_moderator',
    nameAr: 'مشرف المراجعة',
    nameEn: 'Review Moderator',
    description: 'يراجع طلبات المطورين والتطبيقات والتحديثات',
    isSystem: true,
    permissions: ['admin.dashboard.view', 'apps.review', 'updates.review', 'developers.review', 'analytics.view'],
  },
  {
    key: 'comment_moderator',
    nameAr: 'مشرف التعليقات',
    nameEn: 'Comment Moderator',
    description: 'يدير التعليقات والبلاغات والمحتوى المخالف',
    isSystem: true,
    permissions: ['admin.dashboard.view', 'reviews.moderate', 'analytics.view'],
  },
  {
    key: 'analytics_viewer',
    nameAr: 'محلل الإحصائيات',
    nameEn: 'Analytics Viewer',
    description: 'يطلع على الإحصائيات والتقارير دون تعديل المحتوى',
    isSystem: true,
    permissions: ['admin.dashboard.view', 'analytics.view'],
  },
  {
    key: 'developer',
    nameAr: 'مطور تطبيقات',
    nameEn: 'Developer',
    description: 'يستطيع إرسال التطبيقات والتحديثات للمراجعة وإدارة تطبيقاته',
    isSystem: true,
    permissions: [
      'favorites.manage',
      'reviews.create',
      'reviews.update_own',
      'reviews.delete_own',
      'reports.create',
      'developer.dashboard',
      'apps.submit',
      'apps.update_own',
      'apps.submit_update',
    ],
  },
  {
    key: 'user',
    nameAr: 'مستخدم',
    nameEn: 'User',
    description: 'مستخدم متجر يضيف للمفضلة ويقيّم ويعلّق بعد تأكيد البريد',
    isSystem: true,
    permissions: ['favorites.manage', 'reviews.create', 'reviews.update_own', 'reviews.delete_own', 'reports.create'],
  },
];

const CATEGORIES = [
  {
    nameEn: 'Education',
    nameAr: 'التعليم',
    slug: 'education',
    descriptionAr: 'تطبيقات تعليمية، لغات، ودورات تفاعلية',
    descriptionEn: 'Educational apps, languages, and interactive courses',
    sortOrder: 1,
    children: [
      { nameEn: 'Languages', nameAr: 'تعلم اللغات', slug: 'education-languages', sortOrder: 1 },
      { nameEn: 'Programming', nameAr: 'البرمجة والتقنية', slug: 'education-programming', sortOrder: 2 },
    ],
  },
  {
    nameEn: 'Productivity',
    nameAr: 'الإنتاجية',
    slug: 'productivity',
    descriptionAr: 'إدارة المهام، الملاحظات، وتنظيم الوقت',
    descriptionEn: 'Task management, notes, and time organization',
    sortOrder: 2,
    children: [
      { nameEn: 'Task Managers', nameAr: 'إدارة المهام', slug: 'productivity-tasks', sortOrder: 1 },
      { nameEn: 'Notes & Docs', nameAr: 'الملاحظات والمستندات', slug: 'productivity-notes', sortOrder: 2 },
    ],
  },
  {
    nameEn: 'Tools',
    nameAr: 'الأدوات',
    slug: 'tools',
    descriptionAr: 'أدوات مساعدة يومية ومحولات وحاسبات',
    descriptionEn: 'Daily utilities, converters, and calculators',
    sortOrder: 3,
    children: [],
  },
  {
    nameEn: 'Health & Fitness',
    nameAr: 'الصحة واللياقة',
    slug: 'health-fitness',
    descriptionAr: 'التمارين، التغذية، وتتبع العادات الصحية',
    descriptionEn: 'Workouts, nutrition, and healthy habit tracking',
    sortOrder: 4,
    children: [],
  },
  {
    nameEn: 'Finance & Business',
    nameAr: 'المال والأعمال',
    slug: 'finance-business',
    descriptionAr: 'إدارة الميزانية، المصاريف، وأدوات الأعمال',
    descriptionEn: 'Budgeting, expense tracking, and business tools',
    sortOrder: 5,
    children: [],
  },
  {
    nameEn: 'Social',
    nameAr: 'التواصل الاجتماعي',
    slug: 'social',
    descriptionAr: 'المجتمعات الرقمية، الدردشة، والتواصل',
    descriptionEn: 'Communities, chat, and social networks',
    sortOrder: 6,
    children: [],
  },
  {
    nameEn: 'Entertainment',
    nameAr: 'الترفيه',
    slug: 'entertainment',
    descriptionAr: 'الصوتيات، البودكاست، والوسائط',
    descriptionEn: 'Audio, podcasts, and media streaming',
    sortOrder: 7,
    children: [],
  },
  {
    nameEn: 'Shopping',
    nameAr: 'التسوق',
    slug: 'shopping',
    descriptionAr: 'متاجر إلكترونية سريعة وتجارب تسوق ذكية',
    descriptionEn: 'Fast e-commerce stores and smart shopping',
    sortOrder: 8,
    children: [],
  },
  {
    nameEn: 'Travel & Navigation',
    nameAr: 'السفر والتنقل',
    slug: 'travel-navigation',
    descriptionAr: 'الخرائط، حجز الرحلات، وأدلة السفر',
    descriptionEn: 'Maps, trip planning, and travel guides',
    sortOrder: 9,
    children: [],
  },
  {
    nameEn: 'Games',
    nameAr: 'الألعاب',
    slug: 'games',
    descriptionAr: 'ألعاب ويب فورية خفيفة بدون تحميل ثقيل',
    descriptionEn: 'Instant lightweight web games',
    sortOrder: 10,
    children: [
      { nameEn: 'Puzzle & Strategy', nameAr: 'الألغاز والذكاء', slug: 'games-puzzle', sortOrder: 1 },
      { nameEn: 'Arcade', nameAr: 'الأركيد', slug: 'games-arcade', sortOrder: 2 },
    ],
  },
];

const DEFAULT_HOMEPAGE_SECTIONS = [
  { key: 'featured', titleAr: 'التطبيقات المميزة', titleEn: 'Featured Apps', sectionType: HomepageSectionType.FEATURED, sortOrder: 1 },
  { key: 'recommended', titleAr: 'التطبيقات المقترحة', titleEn: 'Recommended for You', sectionType: HomepageSectionType.RECOMMENDED, sortOrder: 2 },
  { key: 'most_downloaded', titleAr: 'الأكثر تحميلاً', titleEn: 'Most Downloaded', sectionType: HomepageSectionType.MOST_DOWNLOADED, sortOrder: 3 },
  { key: 'top_rated', titleAr: 'الأعلى تقييماً', titleEn: 'Top Rated', sectionType: HomepageSectionType.TOP_RATED, sortOrder: 4 },
  { key: 'newest', titleAr: 'أحدث التطبيقات', titleEn: 'Newest Apps', sectionType: HomepageSectionType.NEWEST, sortOrder: 5 },
  { key: 'recently_updated', titleAr: 'المحدثة مؤخراً', titleEn: 'Recently Updated', sectionType: HomepageSectionType.RECENTLY_UPDATED, sortOrder: 6 },
  { key: 'categories', titleAr: 'التصنيفات الرئيسية', titleEn: 'Browse Categories', sectionType: HomepageSectionType.CATEGORIES, sortOrder: 7 },
  { key: 'games', titleAr: 'عالم الألعاب', titleEn: 'Games', sectionType: HomepageSectionType.GAMES, sortOrder: 8 },
];

const DEFAULT_SETTINGS = [
  { key: 'store.name', value: { ar: 'PWA Store', en: 'PWA Store' } },
  { key: 'store.tagline', value: { ar: 'أذكى · أسهل · معاً', en: 'SMARTER · EASIER · TOGETHER' } },
  { key: 'store.logo_url', value: '/logo.png' },
  {
    key: 'store.colors',
    value: {
      primary: '#2563EB',
      navy: '#182860',
      sky: '#38BDF8',
      yellow: '#FACC15',
      lightBg: '#F8FAFC',
    },
  },
  { key: 'store.default_locale', value: 'ar' },
  { key: 'store.available_locales', value: ['ar', 'en'] },
  { key: 'notifications.fcm_enabled', value: false },
  { key: 'ads.enabled', value: false },
];

// Static 3D app icons live in frontend/public/app-icons/<slug>.svg

async function seedRbac() {
  const permRows = await Promise.all(
    PERMISSIONS.map((perm) =>
      prisma.permission.upsert({
        where: { key: perm.key },
        update: { group: perm.group, nameAr: perm.nameAr, nameEn: perm.nameEn },
        create: perm,
      }),
    ),
  );
  const permissionRecords = new Map(permRows.map((p) => [p.key, p.id]));

  for (const roleDef of ROLES) {
    const role = await prisma.role.upsert({
      where: { key: roleDef.key },
      update: { nameAr: roleDef.nameAr, nameEn: roleDef.nameEn, description: roleDef.description, isSystem: roleDef.isSystem },
      create: { key: roleDef.key, nameAr: roleDef.nameAr, nameEn: roleDef.nameEn, description: roleDef.description, isSystem: roleDef.isSystem },
    });

    const permData = roleDef.permissions
      .map((k) => permissionRecords.get(k))
      .filter((id): id is string => Boolean(id))
      .map((permissionId) => ({ roleId: role.id, permissionId }));

    if (permData.length > 0) {
      await prisma.rolePermission.createMany({ data: permData, skipDuplicates: true });
    }
  }
}

async function seedCategories() {
  const slugToId = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const parent = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { nameAr: cat.nameAr, nameEn: cat.nameEn, descriptionAr: cat.descriptionAr, descriptionEn: cat.descriptionEn, sortOrder: cat.sortOrder, isActive: true },
      create: { nameAr: cat.nameAr, nameEn: cat.nameEn, slug: cat.slug, descriptionAr: cat.descriptionAr, descriptionEn: cat.descriptionEn, sortOrder: cat.sortOrder, isActive: true },
    });
    slugToId.set(cat.slug, parent.id);

    for (const sub of cat.children) {
      const child = await prisma.category.upsert({
        where: { slug: sub.slug },
        update: { parentId: parent.id, nameAr: sub.nameAr, nameEn: sub.nameEn, sortOrder: sub.sortOrder, isActive: true },
        create: { parentId: parent.id, nameAr: sub.nameAr, nameEn: sub.nameEn, slug: sub.slug, sortOrder: sub.sortOrder, isActive: true },
      });
      slugToId.set(sub.slug, child.id);
    }
  }
  return slugToId;
}

async function seedHomepageAndSettings() {
  for (const section of DEFAULT_HOMEPAGE_SECTIONS) {
    await prisma.homepageSection.upsert({
      where: { key: section.key },
      update: { titleAr: section.titleAr, titleEn: section.titleEn, sectionType: section.sectionType, sortOrder: section.sortOrder },
      create: { key: section.key, titleAr: section.titleAr, titleEn: section.titleEn, sectionType: section.sectionType, sortOrder: section.sortOrder, isVisible: true },
    });
  }
  for (const setting of DEFAULT_SETTINGS) {
    await prisma.appSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: { key: setting.key, value: setting.value as object },
    });
  }
}

async function seedCoreAccounts() {
  if (process.env.NODE_ENV === 'production' && !process.env.SEED_ADMIN_PASSWORD) {
    return null;
  }

  const demoPassword = process.env.SEED_ADMIN_PASSWORD || process.env.SEED_DEMO_PASSWORD || 'PwaStore#2026';
  const passwordHash = await argon2.hash(demoPassword);

  const [superAdminRole, moderatorRole, developerRole, userRole] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { key: 'super_admin' } }),
    prisma.role.findUniqueOrThrow({ where: { key: 'review_moderator' } }),
    prisma.role.findUniqueOrThrow({ where: { key: 'developer' } }),
    prisma.role.findUniqueOrThrow({ where: { key: 'user' } }),
  ]);

  const upsertUser = async (data: { email: string; username: string; firstName: string; lastName: string; roleId: string }) => {
    const user = await prisma.user.upsert({
      where: { email: data.email },
      update: { isActive: true, emailVerifiedAt: new Date() },
      create: {
        email: data.email,
        username: data.username,
        passwordHash,
        emailVerifiedAt: new Date(),
        isActive: true,
        profile: { create: { firstName: data.firstName, lastName: data.lastName, preferredLocale: 'ar', preferredTheme: 'light' } },
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: data.roleId } },
      update: {},
      create: { userId: user.id, roleId: data.roleId },
    });
    return user;
  };

  await upsertUser({ email: 'admin@pwastore.local', username: 'superadmin', firstName: 'المدير', lastName: 'العام', roleId: superAdminRole.id });
  await upsertUser({ email: 'moderator@pwastore.local', username: 'reviewer', firstName: 'مشرف', lastName: 'المراجعة', roleId: moderatorRole.id });
  const devUser = await upsertUser({ email: 'developer@pwastore.local', username: 'ahmed_dev', firstName: 'أحمد', lastName: 'المطور', roleId: developerRole.id });
  const regularUser = await upsertUser({ email: 'user@pwastore.local', username: 'sara_user', firstName: 'سارة', lastName: 'العلي', roleId: userRole.id });

  const devProfile = await prisma.developerProfile.upsert({
    where: { userId: devUser.id },
    update: { isVerified: true },
    create: {
      userId: devUser.id,
      displayName: 'أحمد للبرمجيات',
      studioName: 'Noor Web Labs',
      contactEmail: 'developer@pwastore.local',
      websiteUrl: 'https://noorlabs.example.com',
      bio: 'استوديو تطوير تطبيقات الويب التقدمية السريعة والمتوافقة مع العربية.',
      isVerified: true,
    },
  });

  return { devProfile, regularUser };
}

async function seedDevelopmentSampleData(
  categoryMap: Map<string, string>,
  accounts: { devProfile: { id: string }; regularUser: { id: string } },
) {
  if (process.env.NODE_ENV === 'production') return;
  const { devProfile, regularUser } = accounts;

  const sampleApps = [
    {
      slug: 'monjez-tasks',
      nameAr: 'منجز — إدارة المهام',
      nameEn: 'Monjez Tasks',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'نظّم يومك ومشاريعك بسلاسة مع تقنية بومودورو والتذكيرات الذكية.',
      shortDescriptionEn: 'Organize your day and projects seamlessly with Pomodoro and smart reminders.',
      descriptionAr: 'تطبيق إنتاجية عربي متكامل يساعدك على تقسيم المهام، ضبط جلسات التركيز، ومتابعة إنجازك الأسبوعي دون الحاجة لتثبيت تطبيقات ثقيلة.',
      descriptionEn: 'Complete bilingual productivity PWA with task lists, Pomodoro focus timers, and offline local sync.',
      features: ['يعمل دون اتصال بالإنترنت', 'مؤقت بومودورو مدمج', 'مزامنة سريعة وخفيفة'],
      appUrl: 'https://monjez.pwa.app/',
      manifestUrl: 'https://monjez.pwa.app/manifest.json',
      categorySlug: 'productivity',
      iconUrl: '/app-icons/monjez-tasks.svg',
      isFeatured: true,
      supportsOffline: true,
      version: '1.3.0',
      ratingAverage: 4.9,
      reviewsCount: 1,
      installClicksCount: 840,
      confirmedInstallsCount: 620,
      daysAgo: 1,
    },
    {
      slug: 'arab-chess-tactics',
      nameAr: 'شطرنج العرب التكتيكي',
      nameEn: 'Arab Chess Tactics',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'العب الشطرنج ضد الذكاء الاصطناعي وحل ألغازاً تكتيكية يومية.',
      shortDescriptionEn: 'Play chess against AI and solve daily tactical puzzles offline.',
      descriptionAr: 'لعبة شطرنج متقدمة تدعم مستويات متعددة من الذكاء الاصطناعي مع تحديات تكتيكية يومية لرفع مهارتك.',
      descriptionEn: 'Tactical chess PWA featuring adaptive AI levels and daily endgame puzzles.',
      features: ['لعب أوفلاين بالكامل', 'ألغاز تكتيكية يومية', 'رسوم سلسة لجميع الشاشات'],
      appUrl: 'https://chess.pwa.app/',
      manifestUrl: 'https://chess.pwa.app/manifest.json',
      categorySlug: 'games',
      iconUrl: '/app-icons/arab-chess-tactics.svg',
      isFeatured: true,
      supportsOffline: true,
      version: '2.1.0',
      ratingAverage: 4.8,
      reviewsCount: 1,
      installClicksCount: 1290,
      confirmedInstallsCount: 910,
      daysAgo: 2,
    },
    {
      slug: 'masareefi-budget',
      nameAr: 'مصاريفي — تتبع الميزانية',
      nameEn: 'Masareefi Budget',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'سجل مصروفاتك اليومية وراقب ميزانيتك الشهرية برسوم واضحة.',
      shortDescriptionEn: 'Track daily expenses and monitor your monthly budget with clear charts.',
      descriptionAr: 'تطبيق مالي يتيح لك تصنيف المصروفات وضبط الحدود الشهرية مع دعم العملات العربية وحماية البيانات.',
      descriptionEn: 'Smart personal finance PWA for budgeting, expense categorization, and savings goals.',
      features: ['تقارير إنفاق شهرية', 'دعم العملات العربية', 'تخزين محلي آمن'],
      appUrl: 'https://masareefi.pwa.app/',
      manifestUrl: 'https://masareefi.pwa.app/manifest.json',
      categorySlug: 'finance-business',
      iconUrl: '/app-icons/masareefi-budget.svg',
      isFeatured: true,
      supportsOffline: true,
      version: '1.4.2',
      ratingAverage: 4.7,
      reviewsCount: 1,
      installClicksCount: 670,
      confirmedInstallsCount: 490,
      daysAgo: 3,
    },
    {
      slug: 'doroob-academy',
      nameAr: 'دروب لتعليم البرمجة',
      nameEn: 'Doroob Code Lab',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'دروس تفاعلية وتمارين برمجية لتعلم تطوير الويب بالعربية.',
      shortDescriptionEn: 'Interactive lessons and coding challenges to master web development.',
      descriptionAr: 'أكاديمية تفاعلية تقدم مسارات منظمة في HTML وCSS وTypeScript مع تطبيق مباشر داخل المتصفح.',
      descriptionEn: 'Interactive coding academy PWA with hands-on exercises and instant feedback.',
      features: ['محرر كود تفاعلي', 'مسارات تعليمية متدرجة', 'شهادات إتمام رقمية'],
      appUrl: 'https://doroob.pwa.app/',
      manifestUrl: 'https://doroob.pwa.app/manifest.json',
      categorySlug: 'education',
      iconUrl: '/app-icons/doroob-academy.svg',
      isFeatured: false,
      supportsOffline: true,
      version: '1.2.0',
      ratingAverage: 4.9,
      reviewsCount: 1,
      installClicksCount: 950,
      confirmedInstallsCount: 710,
      daysAgo: 4,
    },
    {
      slug: 'khotwati-health',
      nameAr: 'خطواتي — الصحة واللياقة',
      nameEn: 'Khotwati Fitness',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'متابعة النشاط اليومي، شرب الماء، وجداول التمارين المنزلية.',
      shortDescriptionEn: 'Track daily activity, hydration reminders, and home workout routines.',
      descriptionAr: 'رفيقك الصحي لبناء عادات يومية صحية عبر تذكيرات لطيفة وخطط تمارين مرنة.',
      descriptionEn: 'Personal wellness PWA with hydration tracking, step goals, and guided exercises.',
      features: ['تذكير شرب الماء', 'تمارين بدون معدات', 'إحصائيات أسبوعية'],
      appUrl: 'https://khotwati.pwa.app/',
      manifestUrl: 'https://khotwati.pwa.app/manifest.json',
      categorySlug: 'health-fitness',
      iconUrl: '/app-icons/khotwati-health.svg',
      isFeatured: false,
      supportsOffline: true,
      version: '1.1.0',
      ratingAverage: 4.6,
      reviewsCount: 0,
      installClicksCount: 410,
      confirmedInstallsCount: 280,
      daysAgo: 6,
    },
    {
      slug: 'converter-pro',
      nameAr: 'محول العملات والوحدات',
      nameEn: 'Quick Unit & Currency',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'تحويل فوري للعملات والقياسات الفيزيائية والوقت بضغطة واحدة.',
      shortDescriptionEn: 'Instant converter for currencies, metric units, and timezones.',
      descriptionAr: 'أداة خفيفة وسريعة لتحويل أكثر من 150 وحدة قياس وعملة مع عمل كامل دون اتصال للوحدات.',
      descriptionEn: 'Ultra-fast utility PWA supporting 150+ units and offline conversion.',
      features: ['تحويل فوري', 'واجهة عربية وإنجليزية', '0 ميجابايت استهلاك'],
      appUrl: 'https://converter.pwa.app/',
      manifestUrl: 'https://converter.pwa.app/manifest.json',
      categorySlug: 'tools',
      iconUrl: '/app-icons/converter-pro.svg',
      isFeatured: false,
      supportsOffline: true,
      version: '2.0.1',
      ratingAverage: 4.8,
      reviewsCount: 0,
      installClicksCount: 730,
      confirmedInstallsCount: 540,
      daysAgo: 5,
    },
    {
      slug: 'word-arena-ar',
      nameAr: 'ساحة الكلمات الذكية',
      nameEn: 'Word Arena Puzzle',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'ألغاز كلمات عربية وتحديات يومية تنمي حصيلتك اللغوية.',
      shortDescriptionEn: 'Daily Arabic & English word puzzles to sharpen your mind.',
      descriptionAr: 'لعبة ذكاء خفيفة تعمل بسلاسة على الهواتف والأجهزة اللوحية دون تحميل ملفات كبيرة.',
      descriptionEn: 'Lightweight puzzle PWA with daily brain teasers and streak tracking.',
      features: ['تحدي يومي متجدد', 'يدعم العربية والإنجليزية', 'حفظ التقدم تلقائياً'],
      appUrl: 'https://words.pwa.app/',
      manifestUrl: 'https://words.pwa.app/manifest.json',
      categorySlug: 'games',
      iconUrl: '/app-icons/word-arena-ar.svg',
      isFeatured: false,
      supportsOffline: true,
      version: '1.5.0',
      ratingAverage: 4.5,
      reviewsCount: 0,
      installClicksCount: 580,
      confirmedInstallsCount: 410,
      daysAgo: 7,
    },
    {
      slug: 'majlis-community',
      nameAr: 'مجلس — ديوانية التقنية',
      nameEn: 'Majlis Tech Forum',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'مجتمعات حوارية عربية متخصصة في التقنية وريادة الأعمال.',
      shortDescriptionEn: 'Focused tech and entrepreneurship discussion communities.',
      descriptionAr: 'مساحة نقاش هادئة ومنظمة للمطورين والمبدعين لتبادل الخبرات والمقالات التقنية.',
      descriptionEn: 'Clean discussion PWA for developers, designers, and founders.',
      features: ['نقاشات مصنفة', 'إشعارات فورية', 'وضع قراءة ليلي'],
      appUrl: 'https://majlis.pwa.app/',
      manifestUrl: 'https://majlis.pwa.app/manifest.json',
      categorySlug: 'social',
      iconUrl: '/app-icons/majlis-community.svg',
      isFeatured: false,
      supportsOffline: false,
      version: '1.0.4',
      ratingAverage: 4.4,
      reviewsCount: 0,
      installClicksCount: 320,
      confirmedInstallsCount: 215,
      daysAgo: 8,
    },
    {
      slug: 'atheer-podcast',
      nameAr: 'أثير البودكاست العربي',
      nameEn: 'Atheer Podcasts',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'استمع لبرامج البودكاست الثقافية والتقنية بجودة عالية.',
      shortDescriptionEn: 'Stream curated cultural and tech podcasts seamlessly.',
      descriptionAr: 'مشغل بودكاست تقدمي يتيح المتابعة السريعة وضبط سرعة التشغيل وحفظ الحلقات.',
      descriptionEn: 'Modern audio PWA with playback speed control and episode queue.',
      features: ['جودة صوت نقية', 'تشغيل في الخلفية', 'مكتبة عربية منتقاة'],
      appUrl: 'https://atheer.pwa.app/',
      manifestUrl: 'https://atheer.pwa.app/manifest.json',
      categorySlug: 'entertainment',
      iconUrl: '/app-icons/atheer-podcast.svg',
      isFeatured: false,
      supportsOffline: true,
      version: '1.2.1',
      ratingAverage: 4.7,
      reviewsCount: 0,
      installClicksCount: 495,
      confirmedInstallsCount: 360,
      daysAgo: 2,
    },
    {
      slug: 'rihla-travel',
      nameAr: 'رحلة — مخطط السفر الذكي',
      nameEn: 'Rihla Trip Planner',
      publisherName: 'Noor Web Labs',
      shortDescriptionAr: 'خطط مسار رحلاتك واحفظ تذاكرك وخرائطك للوصول دون إنترنت.',
      shortDescriptionEn: 'Plan itineraries and access travel checklists offline.',
      descriptionAr: 'تطبيق سفر يساعد المسافرين على تنظيم الجداول اليومية وحفظ قوائم الأمتعة.',
      descriptionEn: 'Travel companion PWA with offline itineraries and packing lists.',
      features: ['جداول رحلات أوفلاين', 'قوائم تجهيز ذكية', 'تنبيهات المواعيد'],
      appUrl: 'https://rihla.pwa.app/',
      manifestUrl: 'https://rihla.pwa.app/manifest.json',
      categorySlug: 'travel-navigation',
      iconUrl: '/app-icons/rihla-travel.svg',
      isFeatured: false,
      supportsOffline: true,
      version: '1.1.5',
      ratingAverage: 4.6,
      reviewsCount: 0,
      installClicksCount: 280,
      confirmedInstallsCount: 195,
      daysAgo: 9,
    },
  ];

  const createdAppIds: string[] = [];

  for (let idx = 0; idx < sampleApps.length; idx++) {
    const app = sampleApps[idx];
    const catId = categoryMap.get(app.categorySlug);
    if (!catId) continue;

    const updatedDate = new Date(Date.now() - app.daysAgo * 86400 * 1000);

    const upserted = await prisma.application.upsert({
      where: { slug: app.slug },
      update: {
        nameAr: app.nameAr,
        nameEn: app.nameEn,
        shortDescriptionAr: app.shortDescriptionAr,
        shortDescriptionEn: app.shortDescriptionEn,
        descriptionAr: app.descriptionAr,
        descriptionEn: app.descriptionEn,
        features: app.features,
        iconUrl: app.iconUrl,
        currentVersion: app.version,
        isFeatured: app.isFeatured,
        supportsOffline: app.supportsOffline,
        ratingAverage: app.ratingAverage,
        reviewsCount: app.reviewsCount,
        installClicksCount: app.installClicksCount,
        confirmedInstallsCount: app.confirmedInstallsCount,
        lastUpdatedAt: updatedDate,
      },
      create: {
        developerId: devProfile.id,
        publisherName: app.publisherName,
        nameAr: app.nameAr,
        nameEn: app.nameEn,
        slug: app.slug,
        shortDescriptionAr: app.shortDescriptionAr,
        shortDescriptionEn: app.shortDescriptionEn,
        descriptionAr: app.descriptionAr,
        descriptionEn: app.descriptionEn,
        features: app.features,
        appUrl: app.appUrl,
        manifestUrl: app.manifestUrl,
        iconUrl: app.iconUrl,
        currentVersion: app.version,
        releaseDate: new Date(Date.now() - 30 * 86400 * 1000),
        lastUpdatedAt: updatedDate,
        status: ApplicationStatus.APPROVED,
        isPublished: true,
        isFeatured: app.isFeatured,
        supportsOffline: app.supportsOffline,
        ratingAverage: app.ratingAverage,
        reviewsCount: app.reviewsCount,
        installClicksCount: app.installClicksCount,
        confirmedInstallsCount: app.confirmedInstallsCount,
        categories: { create: [{ categoryId: catId, isPrimary: true }] },
      },
    });

    createdAppIds.push(upserted.id);

    await prisma.applicationVersion.upsert({
      where: { applicationId_versionNumber: { applicationId: upserted.id, versionNumber: '1.0.0' } },
      update: {},
      create: {
        applicationId: upserted.id,
        versionNumber: '1.0.0',
        appUrl: app.appUrl,
        manifestUrl: app.manifestUrl,
        releaseNotesAr: 'الإطلاق الأول المستقر على متجر PWA Store.',
        releaseNotesEn: 'Initial stable release on PWA Store.',
        releaseDate: new Date(Date.now() - 30 * 86400 * 1000),
        isCurrent: app.version === '1.0.0',
      },
    });

    if (app.version !== '1.0.0') {
      await prisma.applicationVersion.upsert({
        where: { applicationId_versionNumber: { applicationId: upserted.id, versionNumber: app.version } },
        update: { isCurrent: true, releaseDate: updatedDate },
        create: {
          applicationId: upserted.id,
          versionNumber: app.version,
          appUrl: app.appUrl,
          manifestUrl: app.manifestUrl,
          releaseNotesAr: 'تحسينات في الأداء وسرعة الاستجابة ودعم العمل دون اتصال.',
          releaseNotesEn: 'Performance improvements, faster load times, and offline enhancements.',
          fixesImprovements: 'إصلاح أخطاء المزامنة وتحسين العرض على الشاشات الصغيرة.',
          releaseDate: updatedDate,
          isCurrent: true,
        },
      });
    }

    if (app.reviewsCount > 0) {
      await prisma.review.upsert({
        where: { applicationId_userId: { applicationId: upserted.id, userId: regularUser.id } },
        update: {},
        create: {
          applicationId: upserted.id,
          userId: regularUser.id,
          rating: 5,
          comment: 'تطبيق سريع جداً وخفيف على الجهاز ويعمل بسلاسة رائعة!',
        },
      });
    }

    if (app.isFeatured) {
      await prisma.banner.upsert({
        where: { id: upserted.id },
        update: {
          titleAr: `تطبيق مميز: ${app.nameAr}`,
          titleEn: `Featured: ${app.nameEn}`,
          subtitleAr: app.shortDescriptionAr,
          subtitleEn: app.shortDescriptionEn,
          sortOrder: idx + 1,
          isActive: true,
        },
        create: {
          id: upserted.id,
          titleAr: `تطبيق مميز: ${app.nameAr}`,
          titleEn: `Featured: ${app.nameEn}`,
          subtitleAr: app.shortDescriptionAr,
          subtitleEn: app.shortDescriptionEn,
          targetApplicationId: upserted.id,
          sortOrder: idx + 1,
          isActive: true,
        },
      });
    }
  }

  // Welcome notification for demo regular user
  const notifCount = await prisma.notification.count({ where: { userId: regularUser.id } });
  if (notifCount === 0) {
    await prisma.notification.create({
      data: {
        userId: regularUser.id,
        type: NotificationType.SYSTEM,
        titleAr: 'مرحباً بك في PWA Store',
        titleEn: 'Welcome to PWA Store',
        bodyAr: 'يمكنك الآن حفظ تطبيقاتك المفضلة وتلقي تنبيهات التحديثات الجديدة فور اعتمادها.',
        bodyEn: 'Save your favorite PWAs and receive instant update notifications.',
        actionUrl: '/',
      },
    });
  }
}

async function main() {
  console.log('Seeding PWA Store database...');
  await seedRbac();
  const categoryMap = await seedCategories();
  await seedHomepageAndSettings();
  const accounts = await seedCoreAccounts();

  if (process.env.SEED_SAMPLE_APPS === 'true' && accounts) {
    console.log('SEED_SAMPLE_APPS=true detected; seeding sample applications...');
    await seedDevelopmentSampleData(categoryMap, accounts);
  } else {
    console.log('Skipping demo sample applications (set SEED_SAMPLE_APPS=true to include them).');
  }
  console.log('Seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
