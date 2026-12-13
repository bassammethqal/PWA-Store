import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Code2,
  FileCheck2,
  FolderTree,
  History,
  LayoutDashboard,
  LayoutGrid,
  MessageSquareWarning,
  Package,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AppsManagementSection, CategoriesManagementSection } from '../components/admin/AppsCategoriesSection';
import {
  HomepageCurationSection,
  NotificationsManagementSection,
  ReviewsReportsSection,
  SettingsAndAuditSection,
} from '../components/admin/CommunityHomepageSettingsSection';
import { DevelopersManagementSection, UsersRolesManagementSection } from '../components/admin/DevelopersUsersSection';
import { SubmissionsReviewSection, VersionsUpdatesSection } from '../components/admin/ModerationQueueSection';
import { AnalyticsSection, OverviewSection } from '../components/admin/OverviewAnalyticsSection';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';

type AdminTabId =
  | 'dashboard'
  | 'apps'
  | 'submissions'
  | 'developers'
  | 'users'
  | 'categories'
  | 'reviews'
  | 'notifications'
  | 'homepage'
  | 'versions'
  | 'analytics'
  | 'settings'
  | 'audit';

interface AdminNavItem {
  id: AdminTabId;
  labelAr: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

export const AdminDashboardPage: React.FC = () => {
  const { locale } = useLocale();
  const { user, hasPermission } = useAuth();

  const navItems: AdminNavItem[] = useMemo(
    () => [
      {
        id: 'dashboard',
        labelAr: 'لوحة المعلومات',
        labelEn: 'Overview',
        icon: LayoutDashboard,
        visible: hasPermission('admin.dashboard.view'),
      },
      {
        id: 'apps',
        labelAr: 'إدارة التطبيقات',
        labelEn: 'Applications',
        icon: Package,
        visible: hasPermission('apps.manage'),
      },
      {
        id: 'submissions',
        labelAr: 'مراجعة الطلبات',
        labelEn: 'App Reviews',
        icon: FileCheck2,
        visible: hasPermission('apps.review'),
      },
      {
        id: 'versions',
        labelAr: 'الإصدارات والتحديثات',
        labelEn: 'Versions & Updates',
        icon: History,
        visible: hasPermission('updates.review'),
      },
      {
        id: 'developers',
        labelAr: 'إدارة المطورين',
        labelEn: 'Developers',
        icon: Code2,
        visible: hasPermission('developers.review') || hasPermission('developers.manage'),
      },
      {
        id: 'users',
        labelAr: 'المستخدمون والصلاحيات',
        labelEn: 'Users & RBAC',
        icon: Users,
        visible: hasPermission('users.manage') || hasPermission('roles.manage'),
      },
      {
        id: 'categories',
        labelAr: 'التصنيفات',
        labelEn: 'Categories',
        icon: FolderTree,
        visible: hasPermission('categories.manage'),
      },
      {
        id: 'reviews',
        labelAr: 'التعليقات والبلاغات',
        labelEn: 'Reviews & Reports',
        icon: MessageSquareWarning,
        visible: hasPermission('reviews.moderate'),
      },
      {
        id: 'notifications',
        labelAr: 'الإشعارات',
        labelEn: 'Notifications',
        icon: Bell,
        visible: hasPermission('notifications.send'),
      },
      {
        id: 'homepage',
        labelAr: 'الصفحة الرئيسية',
        labelEn: 'Homepage & Banners',
        icon: LayoutGrid,
        visible: hasPermission('homepage.manage'),
      },
      {
        id: 'analytics',
        labelAr: 'الإحصائيات',
        labelEn: 'Analytics',
        icon: BarChart3,
        visible: hasPermission('analytics.view'),
      },
      {
        id: 'settings',
        labelAr: 'إعدادات المتجر',
        labelEn: 'Store Settings',
        icon: Settings,
        visible: hasPermission('settings.manage'),
      },
      {
        id: 'audit',
        labelAr: 'سجل النشاط',
        labelEn: 'Audit Logs',
        icon: ScrollText,
        visible: hasPermission('audit_logs.view'),
      },
    ],
    [hasPermission],
  );

  const visibleItems = navItems.filter((item) => item.visible);
  const [activeTab, setActiveTab] = useState<AdminTabId>(visibleItems[0]?.id ?? 'dashboard');

  const safeActive = visibleItems.some((i) => i.id === activeTab) ? activeTab : visibleItems[0]?.id ?? 'dashboard';

  return (
    <div className="animate-fade-up space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#0F1B44] via-[#182860] to-[#2563EB] p-6 text-white shadow-xl">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        <span className="pointer-events-none absolute top-3.5 start-3.5 h-2.5 w-2.5 border-t-2 border-s-2 border-white/30" />
        <span className="pointer-events-none absolute top-3.5 end-3.5 h-2.5 w-2.5 border-t-2 border-e-2 border-white/30" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20 backdrop-blur-xs">
              <ShieldCheck className="h-7 w-7 text-amber-300" />
            </div>
            <div>
              <h1 className="font-display text-xl font-black sm:text-2xl">
                {locale === 'ar' ? 'لوحة تحكم الإدارة — PWA Store' : 'PWA Store Admin Console'}
              </h1>
              <p className="text-xs text-sky-100">
                {locale === 'ar'
                  ? `متصل بصلاحيات: ${user?.roles.join(' · ') || 'staff'}`
                  : `Signed in with roles: ${user?.roles.join(' · ') || 'staff'}`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {user?.roles.map((r) => (
              <span
                key={r}
                className="rounded-full border border-[#FACC15]/50 bg-[#FACC15]/20 px-3 py-1 font-mono text-[11px] font-bold text-[#FACC15]"
              >
                {r}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200/80 bg-white/95 p-2.5 shadow-xs backdrop-blur-md dark:border-slate-800 dark:bg-[#111936]/95">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = safeActive === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition active:scale-[0.98] ${
                active
                  ? 'border-b-2 border-[#FACC15] bg-gradient-to-r from-[#182860] to-[#2563EB] text-white shadow-sm ring-1 ring-[#FACC15]/60'
                  : 'text-slate-600 hover:bg-[#FACC15]/15 hover:text-[#182860] dark:text-slate-300 dark:hover:bg-[#FACC15]/10 dark:hover:text-[#FACC15]'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#FACC15]' : ''}`} />
              <span>{locale === 'ar' ? item.labelAr : item.labelEn}</span>
            </button>
          );
        })}
      </div>

      <div>
        {safeActive === 'dashboard' && <OverviewSection onNavigateTab={(tab) => setActiveTab(tab as AdminTabId)} />}
        {safeActive === 'apps' && <AppsManagementSection />}
        {safeActive === 'submissions' && <SubmissionsReviewSection />}
        {safeActive === 'versions' && <VersionsUpdatesSection />}
        {safeActive === 'developers' && <DevelopersManagementSection />}
        {safeActive === 'users' && <UsersRolesManagementSection />}
        {safeActive === 'categories' && <CategoriesManagementSection />}
        {safeActive === 'reviews' && <ReviewsReportsSection />}
        {safeActive === 'notifications' && <NotificationsManagementSection />}
        {safeActive === 'homepage' && <HomepageCurationSection />}
        {safeActive === 'analytics' && <AnalyticsSection />}
        {safeActive === 'settings' && <SettingsAndAuditSection mode="settings" />}
        {safeActive === 'audit' && <SettingsAndAuditSection mode="audit" />}
      </div>
    </div>
  );
};
