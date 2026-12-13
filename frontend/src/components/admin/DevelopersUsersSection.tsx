import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLocale } from '../../contexts/LocaleContext';
import { apiClient } from '../../services/api';
import type { ApiEnvelope } from '../../types/api';
import {
  extractApiError,
  type AdminDeveloperProfileItem,
  type AdminDeveloperRequestItem,
  type AdminRoleItem,
  type AdminUserItem,
  type PermissionItem,
} from './adminTypes';

export const DevelopersManagementSection: React.FC = () => {
  const { locale } = useLocale();
  const { hasPermission } = useAuth();
  const canReview = hasPermission('developers.review');
  const canManage = hasPermission('developers.manage');

  const [tab, setTab] = useState<'requests' | 'profiles'>(canReview ? 'requests' : 'profiles');
  const [reqStatusFilter, setReqStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [requests, setRequests] = useState<AdminDeveloperRequestItem[]>([]);
  const [developers, setDevelopers] = useState<AdminDeveloperProfileItem[]>([]);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRequests = async (filter = reqStatusFilter) => {
    if (!canReview) return;
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<AdminDeveloperRequestItem[]>>('/admin/developers/requests', {
        params: filter === 'ALL' ? undefined : { status: filter },
      });
      if (res.data?.success && res.data.data) setRequests(res.data.data);
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to load developer requests'));
    } finally {
      setLoading(false);
    }
  };

  const loadProfiles = async () => {
    if (!canManage) return;
    setLoading(true);
    try {
      const res = await apiClient.get<ApiEnvelope<AdminDeveloperProfileItem[]>>('/admin/developers', {
        params: { search: search.trim() || undefined },
      });
      if (res.data?.success && res.data.data) setDevelopers(res.data.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'requests') void loadRequests(reqStatusFilter);
    else void loadProfiles();
  }, [tab, reqStatusFilter]);

  const handleApproveRequest = async (id: string) => {
    setFeedback(null);
    try {
      await apiClient.post(`/admin/developers/requests/${id}/approve`);
      setFeedback(locale === 'ar' ? 'تم قبول طلب المطور وتفعيل لوحة المطور.' : 'Developer request approved.');
      await loadRequests();
    } catch (err) {
      setFeedback(extractApiError(err, 'Approval failed'));
    }
  };

  const handleRejectRequest = async (id: string) => {
    const reason = (rejectReasons[id] || '').trim();
    if (reason.length < 5) {
      setFeedback(locale === 'ar' ? 'أدخل سبب الرفض (5 أحرف على الأقل).' : 'Enter rejection reason (min 5 chars).');
      return;
    }
    setFeedback(null);
    try {
      await apiClient.post(`/admin/developers/requests/${id}/reject`, { reason });
      setFeedback(locale === 'ar' ? 'تم رفض الطلب وإرسال إشعار للمستخدم.' : 'Developer request rejected.');
      await loadRequests();
    } catch (err) {
      setFeedback(extractApiError(err, 'Rejection failed'));
    }
  };

  const handleToggleSuspend = async (dev: AdminDeveloperProfileItem) => {
    try {
      await apiClient.patch(`/admin/developers/${dev.id}/status`, { isSuspended: !dev.isSuspended });
      await loadProfiles();
    } catch (err) {
      setFeedback(extractApiError(err, 'Update failed'));
    }
  };

  const handleToggleVerify = async (dev: AdminDeveloperProfileItem) => {
    try {
      await apiClient.patch(`/admin/developers/${dev.id}/status`, { isVerified: !dev.isVerified });
      await loadProfiles();
    } catch (err) {
      setFeedback(extractApiError(err, 'Update failed'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'إدارة المطورين وطلبات الانضمام' : 'Developers & Onboarding'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'مراجعة طلبات الترقية إلى مطور، وتوثيق أو إيقاف حسابات المطورين ومتابعة تطبيقاتهم'
              : 'Review join requests, verify or suspend developer accounts, and view developer apps'}
          </p>
        </div>

        <div className="flex gap-2">
          {canReview && (
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                tab === 'requests'
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
              }`}
            >
              {locale === 'ar' ? 'طلبات الانضمام' : 'Join Requests'}
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={() => setTab('profiles')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                tab === 'profiles'
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
              }`}
            >
              {locale === 'ar' ? 'حسابات المطورين' : 'Developer Accounts'}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {tab === 'requests' && canReview ? (
        <>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['ALL', locale === 'ar' ? 'الكل' : 'All'],
                ['PENDING', locale === 'ar' ? 'قيد المراجعة' : 'Pending'],
                ['APPROVED', locale === 'ar' ? 'مقبول' : 'Approved'],
                ['REJECTED', locale === 'ar' ? 'مرفوض' : 'Rejected'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setReqStatusFilter(val)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  reqStatusFilter === val
                    ? 'bg-[#FACC15] text-[#182860] shadow-xs'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#111936]">
            {locale === 'ar' ? 'لا توجد طلبات مطورين حالياً.' : 'No developer requests.'}
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                      {req.displayName} {req.studioName ? `(${req.studioName})` : ''}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {req.contactEmail} · @{req.user.username} ({req.user.email})
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                      req.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : req.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{req.bio}</p>
                {req.websiteUrl && (
                  <a
                    href={req.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs font-bold text-[#2563EB] underline"
                  >
                    {req.websiteUrl}
                  </a>
                )}

                {req.status === 'PENDING' && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => void handleApproveRequest(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {locale === 'ar' ? 'موافقة وتفعيل المطور' : 'Approve'}
                    </button>
                    <input
                      value={rejectReasons[req.id] || ''}
                      onChange={(e) => setRejectReasons((p) => ({ ...p, [req.id]: e.target.value }))}
                      placeholder={locale === 'ar' ? 'سبب الرفض...' : 'Rejection reason...'}
                      className="min-w-48 flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => void handleRejectRequest(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {locale === 'ar' ? 'رفض' : 'Reject'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={locale === 'ar' ? 'ابحث باسم المطور أو الاستوديو...' : 'Search developers...'}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-3 text-xs dark:border-slate-700 dark:bg-[#111936] dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadProfiles()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'بحث' : 'Search'}
            </button>
          </div>

          <div className="space-y-3">
            {developers.map((dev) => (
              <div
                key={dev.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                      {dev.displayName} {dev.studioName ? `· ${dev.studioName}` : ''}
                    </h3>
                    <p className="text-xs text-slate-500">
                      @{dev.user.username} · {dev.user.email} · {dev.applications.length}{' '}
                      {locale === 'ar' ? 'تطبيقات' : 'apps'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleVerify(dev)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                        dev.isVerified
                          ? 'bg-blue-100 text-[#2563EB] dark:bg-blue-950/60 dark:text-sky-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {dev.isVerified
                        ? locale === 'ar'
                          ? 'موثق'
                          : 'Verified'
                        : locale === 'ar'
                          ? 'توثيق'
                          : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleSuspend(dev)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                        dev.isSuspended
                          ? 'bg-rose-600 text-white'
                          : 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      <Ban className="h-3.5 w-3.5" />
                      {dev.isSuspended
                        ? locale === 'ar'
                          ? 'إلغاء الإيقاف'
                          : 'Unsuspend'
                        : locale === 'ar'
                          ? 'إيقاف الحساب'
                          : 'Suspend'}
                    </button>
                  </div>
                </div>
                {dev.applications.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {dev.applications.map((a) => (
                      <span
                        key={a.id}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        {locale === 'ar' ? a.nameAr : a.nameEn} (v{a.currentVersion})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const UsersRolesManagementSection: React.FC = () => {
  const { locale } = useLocale();
  const { hasPermission } = useAuth();
  const canUsers = hasPermission('users.manage');
  const canRoles = hasPermission('roles.manage');

  const [tab, setTab] = useState<'users' | 'roles'>(canUsers ? 'users' : 'roles');
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [roles, setRoles] = useState<AdminRoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [selectedUser, setSelectedUser] = useState<
    (AdminUserItem & { _count?: { reviews: number; favorites: number; installationEvents: number; authSessions: number } }) | null
  >(null);
  const [assignRoleMap, setAssignRoleMap] = useState<Record<string, string[]>>({});
  const [newRole, setNewRole] = useState({ key: '', nameAr: '', nameEn: '', description: '' });
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadUsers = async () => {
    if (!canUsers) return;
    const res = await apiClient.get<ApiEnvelope<{ items: AdminUserItem[] }>>('/users', {
      params: { search: search.trim() || undefined, role: roleFilter || undefined, perPage: 35 },
    });
    if (res.data?.success && res.data.data) {
      setUsers(res.data.data.items);
      const nextMap: Record<string, string[]> = {};
      for (const u of res.data.data.items) {
        nextMap[u.id] = u.roles.map((r) => r.key);
      }
      setAssignRoleMap(nextMap);
    }
  };

  const loadRolesAndPerms = async () => {
    if (!canRoles) return;
    const [rRes, pRes] = await Promise.all([
      apiClient.get<ApiEnvelope<AdminRoleItem[]>>('/roles'),
      apiClient.get<ApiEnvelope<PermissionItem[]>>('/roles/permissions'),
    ]);
    if (rRes.data?.success && rRes.data.data) setRoles(rRes.data.data);
    if (pRes.data?.success && pRes.data.data) setPermissions(pRes.data.data);
  };

  useEffect(() => {
    if (canUsers) void loadUsers();
    if (canRoles) void loadRolesAndPerms();
  }, []);

  const handleToggleUserStatus = async (u: AdminUserItem) => {
    setFeedback(null);
    try {
      await apiClient.patch(`/users/${u.id}/status`, { isActive: !u.isActive });
      await loadUsers();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to update user status'));
    }
  };

  const handleInspectUser = async (id: string) => {
    try {
      const res = await apiClient.get<
        ApiEnvelope<
          AdminUserItem & { _count?: { reviews: number; favorites: number; installationEvents: number; authSessions: number } }
        >
      >(`/users/${id}`);
      if (res.data?.success && res.data.data) setSelectedUser(res.data.data);
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to load user details'));
    }
  };

  const handleSaveUserRoles = async (userId: string) => {
    const roleKeys = assignRoleMap[userId] || [];
    if (roleKeys.length === 0) return;
    try {
      await apiClient.post('/roles/assign', { userId, roleKeys });
      setFeedback(locale === 'ar' ? 'تم تحديث أدوار المستخدم.' : 'User roles updated.');
      await loadUsers();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to assign roles'));
    }
  };

  const handleToggleRolePerm = async (role: AdminRoleItem, permKey: string) => {
    const current = role.rolePermissions.map((rp) => rp.permission.key);
    const next = current.includes(permKey) ? current.filter((k) => k !== permKey) : [...current, permKey];
    try {
      await apiClient.patch(`/roles/${role.id}/permissions`, { permissionKeys: next });
      await loadRolesAndPerms();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to update role permissions'));
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/roles', {
        ...newRole,
        permissionKeys: ['admin.dashboard.view', 'analytics.view'],
      });
      setNewRole({ key: '', nameAr: '', nameEn: '', description: '' });
      setFeedback(locale === 'ar' ? 'تم إنشاء الدور الجديد.' : 'Role created.');
      await loadRolesAndPerms();
    } catch (err) {
      setFeedback(extractApiError(err, 'Failed to create role'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#182860] dark:text-white">
            {locale === 'ar' ? 'إدارة المستخدمين والصلاحيات (RBAC)' : 'Users & RBAC Permissions'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {locale === 'ar'
              ? 'إدارة الحسابات والحظر وتعيين الأدوار وتخصيص مصفوفة الصلاحيات'
              : 'Manage user accounts, bans, role assignments, and custom permission matrices'}
          </p>
        </div>
        <div className="flex gap-2">
          {canUsers && (
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
                tab === 'users'
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'المستخدمون' : 'Users'}
            </button>
          )}
          {canRoles && (
            <button
              type="button"
              onClick={() => setTab('roles')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
                tab === 'roles'
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111936] dark:text-slate-300'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'الأدوار والصلاحيات' : 'Roles & Permissions'}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-bold text-[#182860] dark:border-blue-900 dark:bg-blue-950/40 dark:text-sky-200">
          {feedback}
        </div>
      )}

      {tab === 'users' && canUsers ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={locale === 'ar' ? 'بحث بالبريد أو اسم المستخدم...' : 'Search email or username...'}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-3 text-xs dark:border-slate-700 dark:bg-[#111936] dark:text-white"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-[#111936] dark:text-white"
            >
              <option value="">{locale === 'ar' ? 'كل الأدوار' : 'All Roles'}</option>
              {roles.map((r) => (
                <option key={r.id} value={r.key}>
                  {locale === 'ar' ? r.nameAr : r.nameEn}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadUsers()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'تصفية' : 'Filter'}
            </button>
          </div>

          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-[#111936]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => void handleInspectUser(u.id)}
                      className="text-sm font-extrabold text-[#182860] hover:underline dark:text-white"
                    >
                      {u.profile ? `${u.profile.firstName} ${u.profile.lastName}` : u.username} (@{u.username})
                    </button>
                    <p className="text-xs text-slate-500">
                      {u.email} · {u.emailVerifiedAt ? 'Verified' : 'Unverified'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        u.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {u.isActive ? (locale === 'ar' ? 'نشط' : 'Active') : locale === 'ar' ? 'محظور' : 'Suspended'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleToggleUserStatus(u)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                      {u.isActive ? (locale === 'ar' ? 'حظر' : 'Suspend') : locale === 'ar' ? 'إلغاء الحظر' : 'Activate'}
                    </button>
                  </div>
                </div>

                {canRoles && roles.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {roles.map((r) => {
                      const assigned = (assignRoleMap[u.id] || []).includes(r.key);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() =>
                            setAssignRoleMap((prev) => {
                              const cur = prev[u.id] || [];
                              const next = cur.includes(r.key) ? cur.filter((k) => k !== r.key) : [...cur, r.key];
                              return { ...prev, [u.id]: next };
                            })
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            assigned
                              ? 'bg-[#182860] text-white dark:bg-[#2563EB]'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {locale === 'ar' ? r.nameAr : r.nameEn}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => void handleSaveUserRoles(u.id)}
                      className="ms-auto rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      {locale === 'ar' ? 'حفظ الأدوار' : 'Save Roles'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleCreateRole(e)}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-[#111936]"
          >
            <input
              required
              pattern="^[a-z0-9_]+$"
              value={newRole.key}
              onChange={(e) => setNewRole({ ...newRole, key: e.target.value })}
              placeholder="role_key (snake_case)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            />
            <input
              required
              value={newRole.nameAr}
              onChange={(e) => setNewRole({ ...newRole, nameAr: e.target.value })}
              placeholder={locale === 'ar' ? 'اسم الدور بالعربية' : 'Arabic Role Name'}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            />
            <input
              required
              value={newRole.nameEn}
              onChange={(e) => setNewRole({ ...newRole, nameEn: e.target.value })}
              placeholder={locale === 'ar' ? 'اسم الدور بالإنجليزية' : 'English Role Name'}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B1224] dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'إنشاء دور مخصص' : 'Create Custom Role'}
            </button>
          </form>

          <div className="space-y-4">
            {roles.map((role) => {
              const rolePermKeys = new Set(role.rolePermissions.map((rp) => rp.permission.key));
              const isSuper = role.key === 'super_admin';
              return (
                <div
                  key={role.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111936]"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-[#2563EB]" />
                      <h3 className="text-sm font-extrabold text-[#182860] dark:text-white">
                        {locale === 'ar' ? role.nameAr : role.nameEn} ({role.key})
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500">
                      {role._count.userRoles} {locale === 'ar' ? 'مستخدم' : 'users'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {permissions.map((perm) => {
                      const active = rolePermKeys.has(perm.key);
                      return (
                        <button
                          key={perm.id}
                          type="button"
                          disabled={isSuper}
                          onClick={() => void handleToggleRolePerm(role, perm.key)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'bg-[#2563EB] text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          } disabled:opacity-75`}
                        >
                          {locale === 'ar' ? perm.nameAr : perm.nameEn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111936]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#182860] dark:text-white">
                @{selectedUser.username}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold dark:bg-slate-800"
              >
                {locale === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <p>Email: {selectedUser.email}</p>
              <p>Created: {new Date(selectedUser.createdAt).toLocaleString()}</p>
              <p>Reviews: {selectedUser._count?.reviews ?? 0}</p>
              <p>Favorites: {selectedUser._count?.favorites ?? 0}</p>
              <p>Install Events: {selectedUser._count?.installationEvents ?? 0}</p>
              <p>Active Sessions: {selectedUser._count?.authSessions ?? 0}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
