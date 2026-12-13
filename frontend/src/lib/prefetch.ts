import { apiClient, getAccessToken } from '../services/api';
import type { ApiEnvelope, AppCardItem, AppDetailItem, BannerItem, CategoryItem, HomepageSectionItem, ReviewItem } from '../types/api';
import { prefetchQuery } from './queryCache';

export interface HomepagePayload {
  banners: BannerItem[];
  sections: HomepageSectionItem[];
  categories: CategoryItem[];
}

export const loadHomePage = () => import('../pages/HomePage').then((m) => ({ default: m.HomePage }));
export const loadCategoriesPage = () =>
  import('../pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage }));
export const loadSearchPage = () => import('../pages/SearchPage').then((m) => ({ default: m.SearchPage }));
export const loadAppDetailPage = () => import('../pages/AppDetailPage').then((m) => ({ default: m.AppDetailPage }));
export const loadFavoritesPage = () => import('../pages/FavoritesPage').then((m) => ({ default: m.FavoritesPage }));
export const loadProfilePage = () => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage }));
export const loadDeveloperPortalPage = () =>
  import('../pages/DeveloperPortalPage').then((m) => ({ default: m.DeveloperPortalPage }));
export const loadAdminDashboardPage = () =>
  import('../pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }));
export const loadLoginPage = () => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage }));
export const loadRegisterPage = () => import('../pages/RegisterPage').then((m) => ({ default: m.RegisterPage }));
export const loadVerifyEmailPage = () =>
  import('../pages/AuthRecoveryPages').then((m) => ({ default: m.VerifyEmailPage }));
export const loadForgotPasswordPage = () =>
  import('../pages/AuthRecoveryPages').then((m) => ({ default: m.ForgotPasswordPage }));
export const loadResetPasswordPage = () =>
  import('../pages/AuthRecoveryPages').then((m) => ({ default: m.ResetPasswordPage }));

export const fetchHomepageData = async (): Promise<HomepagePayload> => {
  const res = await apiClient.get<ApiEnvelope<HomepagePayload>>('/storefront/homepage');
  if (!res.data?.success || !res.data.data) {
    throw new Error('Failed to load homepage');
  }
  return res.data.data;
};

export const fetchCategoriesTree = async (): Promise<CategoryItem[]> => {
  const res = await apiClient.get<ApiEnvelope<CategoryItem[]>>('/categories');
  if (!res.data?.success || !Array.isArray(res.data.data)) {
    throw new Error('Failed to load categories');
  }
  return res.data.data;
};

export const buildSearchCacheKey = (params: {
  q?: string;
  category?: string;
  sort?: string;
  minRating?: string;
}) =>
  `apps:search:q=${params.q || ''}&c=${params.category || ''}&s=${params.sort || 'relevance'}&r=${params.minRating || ''}`;

export const fetchSearchApps = async (params: {
  q?: string;
  category?: string;
  sort?: string;
  minRating?: string;
}): Promise<{ items: AppCardItem[]; total: number }> => {
  const res = await apiClient.get<ApiEnvelope<{ items: AppCardItem[]; meta: { total: number } }>>('/apps', {
    params: {
      search: params.q || undefined,
      category: params.category || undefined,
      sort: params.sort || 'relevance',
      minRating: params.minRating || undefined,
      perPage: 24,
    },
  });
  return {
    items: res.data?.success && res.data.data ? res.data.data.items : [],
    total: res.data?.success && res.data.data ? res.data.data.meta.total : 0,
  };
};

export const fetchAppDetail = async (slug: string): Promise<AppDetailItem | null> => {
  const res = await apiClient.get<ApiEnvelope<AppDetailItem>>(`/apps/${slug}`);
  return res.data?.success && res.data.data ? res.data.data : null;
};

export const fetchAppReviews = async (slug: string): Promise<ReviewItem[]> => {
  const res = await apiClient.get<ApiEnvelope<{ items: ReviewItem[] }>>(`/apps/${slug}/reviews`);
  return res.data?.success && res.data.data ? res.data.data.items : [];
};

export function prefetchRoute(to: string): void {
  if (!to) return;
  const [pathname, searchPart = ''] = to.split('?');

  if (pathname === '/') {
    void loadHomePage();
    prefetchQuery('storefront:homepage', fetchHomepageData, { staleTime: 60_000, persist: true });
    return;
  }

  if (pathname === '/categories') {
    void loadCategoriesPage();
    prefetchQuery('categories:tree', fetchCategoriesTree, { staleTime: 120_000, persist: true });
    return;
  }

  if (pathname === '/search') {
    void loadSearchPage();
    prefetchQuery('categories:tree', fetchCategoriesTree, { staleTime: 120_000, persist: true });
    const sp = new URLSearchParams(searchPart);
    const params = {
      q: sp.get('q') || '',
      category: sp.get('category') || '',
      sort: sp.get('sort') || 'relevance',
      minRating: sp.get('minRating') || '',
    };
    prefetchQuery(buildSearchCacheKey(params), () => fetchSearchApps(params), { staleTime: 30_000 });
    return;
  }

  if (pathname.startsWith('/apps/')) {
    const slug = pathname.slice('/apps/'.length).split('/')[0];
    void loadAppDetailPage();
    if (slug) {
      prefetchQuery(`app:detail:${slug}`, () => fetchAppDetail(slug), { staleTime: 30_000 });
      prefetchQuery(`app:reviews:${slug}`, () => fetchAppReviews(slug), { staleTime: 20_000 });
    }
    return;
  }

  if (pathname === '/favorites') {
    void loadFavoritesPage();
    return;
  }

  if (pathname === '/profile') {
    void loadProfilePage();
    return;
  }

  if (pathname.startsWith('/developer')) {
    void loadDeveloperPortalPage();
    return;
  }

  if (pathname === '/admin') {
    void loadAdminDashboardPage();
    if (getAccessToken()) {
      prefetchQuery(
        'admin:dashboard',
        async () => {
          const res = await apiClient.get<ApiEnvelope<unknown>>('/admin/dashboard');
          return res.data?.data ?? null;
        },
        { staleTime: 20_000 },
      );
    }
    return;
  }

  if (pathname === '/login') {
    void loadLoginPage();
    return;
  }

  if (pathname === '/register') {
    void loadRegisterPage();
  }
}
