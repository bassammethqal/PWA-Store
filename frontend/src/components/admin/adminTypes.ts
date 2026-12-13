export interface ChartPoint {
  date: string;
  views: number;
  installClicks: number;
  confirmedInstalls: number;
}

export interface DashboardPayload {
  kpis: {
    totalUsers: number;
    totalDevelopers: number;
    pendingDeveloperRequests: number;
    publishedApps: number;
    pendingApps: number;
    pendingUpdates: number;
    totalReviews: number;
    averageRating: number;
    totalPageViews: number;
    totalInstallClicks: number;
    totalConfirmedInstalls: number;
    pendingReports: number;
  };
  chartSeries: ChartPoint[];
  categoryBreakdown: Array<{
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    appsCount: number;
  }>;
  recentActivity: AuditLogItem[];
}

export interface AnalyticsPayload {
  summary: {
    totalUsers: number;
    totalApps: number;
    publishedApps: number;
    pendingQueueCount: number;
    totalPageViews: number;
    totalInstallClicks: number;
    totalConfirmedInstalls: number;
    averageRating: number;
  };
  timeSeries: ChartPoint[];
  topApps: Array<{
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    viewsCount: number;
    installClicksCount: number;
    confirmedInstallsCount: number;
    ratingAverage: number;
    reviewsCount: number;
  }>;
  platformBreakdown: Array<{ platform: string; count: number }>;
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  actor?: {
    id: string;
    username: string;
    email: string;
    profile?: { firstName: string; lastName: string } | null;
  } | null;
}

export interface AdminAppItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  publisherName: string;
  shortDescriptionAr: string;
  shortDescriptionEn?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  features?: string[] | null;
  appUrl: string;
  manifestUrl: string;
  iconUrl?: string | null;
  privacyPolicyUrl?: string | null;
  currentVersion: string;
  status: 'DRAFT' | 'PENDING_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
  isPublished: boolean;
  isFeatured: boolean;
  isSponsored: boolean;
  supportsOffline: boolean;
  isPwaInstallable: boolean;
  installClicksCount: number;
  confirmedInstallsCount: number;
  viewsCount: number;
  ratingAverage: number;
  reviewsCount: number;
  updatedAt: string;
  developer?: {
    id: string;
    displayName: string;
    studioName?: string | null;
    isVerified: boolean;
  };
  categories?: Array<{
    isPrimary: boolean;
    category: { id: string; slug: string; nameAr: string; nameEn: string };
  }>;
  images?: Array<{ id: string; imageUrl: string; caption?: string | null; sortOrder: number }>;
  _count?: { versions: number; reviews: number };
}

export interface AdminCategoryItem {
  id: string;
  parentId?: string | null;
  nameAr: string;
  nameEn: string;
  slug: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  icon3dUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
  parent?: { id: string; nameAr: string; nameEn: string; slug: string } | null;
  _count?: { children: number; applicationCategories: number };
}

export interface AdminDeveloperRequestItem {
  id: string;
  displayName: string;
  studioName?: string | null;
  contactEmail: string;
  phone?: string | null;
  websiteUrl?: string | null;
  socialLinks?: Record<string, string> | null;
  bio: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
  user: {
    id: string;
    email: string;
    username: string;
    emailVerifiedAt?: string | null;
    profile?: { firstName: string; lastName: string } | null;
  };
}

export interface AdminDeveloperProfileItem {
  id: string;
  displayName: string;
  studioName?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  bio?: string | null;
  isVerified: boolean;
  isSuspended: boolean;
  createdAt: string;
  user: {
    id: string;
    email: string;
    username: string;
    isActive: boolean;
    lastLoginAt?: string | null;
  };
  applications: Array<{
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    status: string;
    isPublished: boolean;
    currentVersion: string;
    ratingAverage: number | string;
  }>;
}

export interface AdminUserItem {
  id: string;
  email: string;
  username: string;
  emailVerifiedAt?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  profile?: { firstName: string; lastName: string; city?: string | null; phone?: string | null } | null;
  roles: Array<{ id: string; key: string; nameAr: string; nameEn: string }>;
}

export interface AdminRoleItem {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  description?: string | null;
  isSystem: boolean;
  rolePermissions: Array<{ permission: { id: string; key: string; group: string; nameAr: string; nameEn: string } }>;
  _count: { userRoles: number };
}

export interface PermissionItem {
  id: string;
  key: string;
  group: string;
  nameAr: string;
  nameEn: string;
}

export interface AdminReviewItem {
  id: string;
  rating: number;
  comment?: string | null;
  isHidden: boolean;
  createdAt: string;
  application: { id: string; slug: string; nameAr: string; nameEn: string };
  user: {
    id: string;
    username: string;
    email: string;
    profile?: { firstName: string; lastName: string } | null;
  };
  _count?: { reports: number };
}

export interface AdminReportItem {
  id: string;
  targetType: 'REVIEW' | 'APPLICATION';
  reason: string;
  details?: string | null;
  status: 'PENDING' | 'RESOLVED' | 'DISMISSED';
  resolutionNote?: string | null;
  createdAt: string;
  reporter?: { id: string; username: string; email: string } | null;
  application?: { id: string; slug: string; nameAr: string; nameEn: string } | null;
  review?: {
    id: string;
    rating: number;
    comment?: string | null;
    isHidden: boolean;
    deletedAt?: string | null;
    user: { id: string; username: string };
  } | null;
}

export interface AdminBannerItem {
  id: string;
  titleAr: string;
  titleEn?: string | null;
  subtitleAr?: string | null;
  subtitleEn?: string | null;
  imageUrl?: string | null;
  targetApplicationId?: string | null;
  targetUrl?: string | null;
  placement: 'HERO' | 'MID_PAGE' | 'AD_SLOT_RESERVED';
  sortOrder: number;
  isActive: boolean;
  targetApplication?: { id: string; slug: string; nameAr: string; nameEn: string } | null;
}

export interface AdminHomepageSectionItem {
  id: string;
  key: string;
  titleAr: string;
  titleEn: string;
  sectionType: string;
  sortOrder: number;
  isVisible: boolean;
  config?: Record<string, unknown> | null;
  applications: Array<{
    sortOrder: number;
    application: { id: string; slug: string; nameAr: string; nameEn: string; iconUrl?: string | null };
  }>;
}

export interface NotificationTemplate {
  key: string;
  nameAr: string;
  nameEn: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

export function extractApiError(err: unknown, fallback: string): string {
  const anyErr = err as { response?: { data?: { message?: string | string[] } } };
  const msg = anyErr?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' · ');
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}
