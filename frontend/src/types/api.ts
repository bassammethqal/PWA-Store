export interface UserProfile {
  userId: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  phone?: string | null;
  bio?: string | null;
  country?: string | null;
  city?: string | null;
  preferredLocale: 'ar' | 'en';
  preferredTheme: 'light' | 'dark';
}

export interface DeveloperProfileSummary {
  id: string;
  displayName: string;
  studioName?: string | null;
  websiteUrl?: string | null;
  isVerified: boolean;
  isSuspended?: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  emailVerified: boolean;
  emailVerifiedAt?: string | null;
  isActive: boolean;
  roles: string[];
  permissions: string[];
  profile?: UserProfile | null;
  developerProfile?: DeveloperProfileSummary | null;
}

export interface CategoryItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  icon3dUrl?: string | null;
  sortOrder?: number;
  appsCount?: number;
  children?: CategoryItem[];
}

export interface AppVersionItem {
  id: string;
  versionNumber: string;
  appUrl: string;
  manifestUrl: string;
  releaseNotesAr?: string | null;
  releaseNotesEn?: string | null;
  fixesImprovements?: string | null;
  releaseDate: string;
  isCurrent: boolean;
}

export interface AppImageItem {
  id: string;
  imageUrl: string;
  caption?: string | null;
  deviceType: 'MOBILE' | 'TABLET' | 'DESKTOP';
  sortOrder: number;
}

export interface AppCardItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  publisherName: string;
  shortDescriptionAr: string;
  shortDescriptionEn?: string | null;
  iconUrl?: string | null;
  appUrl: string;
  manifestUrl: string;
  currentVersion: string;
  isFeatured: boolean;
  supportsOffline: boolean;
  isPwaInstallable: boolean;
  installClicksCount: number;
  confirmedInstallsCount: number;
  ratingAverage: number;
  reviewsCount: number;
  lastUpdatedAt?: string | null;
  createdAt?: string;
  primaryCategory?: CategoryItem | null;
  categories?: CategoryItem[];
  developer?: DeveloperProfileSummary | null;
}

export interface AppDetailItem extends AppCardItem {
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  features?: string[] | null;
  privacyPolicyUrl?: string | null;
  releaseDate?: string | null;
  viewsCount: number;
  images: AppImageItem[];
  versions: AppVersionItem[];
  similarApps: AppCardItem[];
}

export interface ReviewItem {
  id: string;
  applicationId: string;
  userId: string;
  rating: number;
  comment?: string | null;
  developerReply?: string | null;
  repliedAt?: string | null;
  createdAt: string;
  user: {
    id: string;
    username: string;
    profile?: {
      firstName: string;
      lastName: string;
      avatarUrl?: string | null;
    } | null;
  };
}

export interface BannerItem {
  id: string;
  titleAr: string;
  titleEn?: string | null;
  subtitleAr?: string | null;
  subtitleEn?: string | null;
  imageUrl?: string | null;
  targetUrl?: string | null;
  targetApplication?: AppCardItem | null;
}

export interface HomepageSectionItem {
  id: string;
  key: string;
  titleAr: string;
  titleEn: string;
  sectionType: string;
  apps: AppCardItem[];
}

export interface NotificationItem {
  id: string;
  type: string;
  titleAr: string;
  titleEn?: string | null;
  bodyAr: string;
  bodyEn?: string | null;
  actionUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: unknown;
  meta?: {
    page?: number;
    perPage?: number;
    total?: number;
    totalPages?: number;
  };
}
