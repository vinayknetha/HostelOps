import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Users,
  BarChart3,
  RefreshCw,
  DollarSign,
  Calendar,
  CheckCircle,
  AlertCircle,
  XCircle,
  Search,
  Filter,
  UserCog,
  Eye,
  Shield,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import {
  superAdminService,
  TenantSummaryDto,
  GlobalAnalyticsDto,
  UserSummaryDto,
  PagedResponse,
  ImpersonationMode,
} from '../services/api';
import { useAuthStore, ROLES } from '../store';

type TabType = 'overview' | 'tenants' | 'users';

export function SuperAdminDashboardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { hasRole, startImpersonation, isAuthenticated } = useAuthStore();

  const [activeTab, setActiveTab] = useState<TabType>(
    (searchParams.get('tab') as TabType) || 'overview'
  );
  const [tenants, setTenants] = useState<TenantSummaryDto[]>([]);
  const [analytics, setAnalytics] = useState<GlobalAnalyticsDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User browser state
  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [userPagination, setUserPagination] = useState({ page: 1, pageSize: 20, totalCount: 0 });
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [selectedTenantId, setSelectedTenantId] = useState(searchParams.get('tenantId') || '');
  const [selectedRole, setSelectedRole] = useState(searchParams.get('role') || '');
  const [activeOnly, setActiveOnly] = useState(true);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState(searchTerm);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Impersonation dialog
  const [impersonateUser, setImpersonateUser] = useState<UserSummaryDto | null>(null);
  const [impersonationMode, setImpersonationMode] = useState<ImpersonationMode>('view_only');
  const [isImpersonating, setIsImpersonating] = useState(false);

  // Quick impersonation (bypasses dialog)
  const handleQuickImpersonate = async (user: UserSummaryDto, mode: ImpersonationMode) => {
    if (!user.canImpersonate) return;
    setIsImpersonating(true);
    setError(null);

    try {
      const response = await superAdminService.startImpersonation({
        targetUserId: user.id,
        mode,
      });

      startImpersonation(
        {
          id: response.session.id,
          adminUserId: response.session.adminUserId,
          adminUserName: response.session.adminUserName,
          targetUserId: response.session.targetUserId,
          targetUserName: response.session.targetUserName,
          targetUserEmail: response.session.targetUserEmail,
          targetUserRoles: response.session.targetUserRoles,
          targetTenantId: response.session.targetTenantId,
          targetTenantName: response.session.targetTenantName,
          mode: response.session.mode === 'view_only' ? 'view_only' : 'full_access',
          startedAt: response.session.startedAt,
          expiresAt: response.session.expiresAt,
          isActive: response.session.isActive,
          remainingMinutes: response.session.remainingMinutes,
        },
        {
          ...response.impersonatedUser,
          displayName: `${response.impersonatedUser.firstName} ${response.impersonatedUser.lastName || ''}`.trim(),
        },
        response.accessToken,
        response.refreshToken
      );

      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to start impersonation');
    } finally {
      setIsImpersonating(false);
    }
  };

  useEffect(() => {
    if (!hasRole(ROLES.SUPER_ADMIN)) {
      navigate('/dashboard');
      return;
    }
    if (isAuthenticated) {
      loadData();
    }
  }, []);

  // Debounce searchTerm → debouncedSearchTerm (400ms)
  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 400);
    return () => { if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current); };
  }, [searchTerm]);

  // Reset page when debounced search changes
  useEffect(() => {
    setUserPagination((prev) => ({ ...prev, page: 1 }));
  }, [debouncedSearchTerm]);

  useEffect(() => {
    if (activeTab === 'users') {
      loadUsers();
    }
  }, [activeTab, userPagination.page, selectedTenantId, selectedRole, activeOnly, debouncedSearchTerm]);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [tenantsRes, analyticsRes] = await Promise.all([
        superAdminService.getAllTenants().catch(() => []),
        superAdminService.getGlobalAnalytics().catch(() => null),
      ]);

      setTenants(tenantsRes || []);
      setAnalytics(analyticsRes || {
        totalTenants: 0,
        activeTenants: 0,
        totalUsers: 0,
        activeUsers: 0,
        totalHostels: 0,
        totalRooms: 0,
        totalBookings: 0,
        activeBookings: 0,
        totalRevenue: 0,
        monthlyRevenue: 0,
        bookingsByStatus: {},
        usersByRole: {},
        bookingsByTenant: {},
        revenueByTenant: [],
        dailyTrend: [],
      });
    } catch (err) {
      console.error('SuperAdmin dashboard error:', err);
      // Set empty defaults so UI still renders
      setTenants([]);
      setAnalytics({
        totalTenants: 0,
        activeTenants: 0,
        totalUsers: 0,
        activeUsers: 0,
        totalHostels: 0,
        totalRooms: 0,
        totalBookings: 0,
        activeBookings: 0,
        totalRevenue: 0,
        monthlyRevenue: 0,
        bookingsByStatus: {},
        usersByRole: {},
        bookingsByTenant: {},
        revenueByTenant: [],
        dailyTrend: [],
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadUsers = async () => {
    setIsLoadingUsers(true);
    setError(null);

    try {
      const response: PagedResponse<UserSummaryDto> = await superAdminService.getAllUsers({
        searchTerm: (debouncedSearchTerm && debouncedSearchTerm.length >= 3) ? debouncedSearchTerm : undefined,
        tenantId: selectedTenantId || undefined,
        role: selectedRole || undefined,
        isActive: activeOnly ? true : undefined,
        page: userPagination.page,
        pageSize: userPagination.pageSize,
      });

      setUsers(response.items || []);
      setUserPagination((prev) => ({ ...prev, totalCount: response.totalCount || 0 }));
    } catch (err) {
      console.error('User browser error:', err);
      setUsers([]);
      setUserPagination((prev) => ({ ...prev, totalCount: 0 }));
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleUserSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setUserPagination((prev) => ({ ...prev, page: 1 }));
    loadUsers();
  };

  const handleImpersonate = async () => {
    if (!impersonateUser) return;

    setIsImpersonating(true);
    setError(null);

    try {
      const response = await superAdminService.startImpersonation({
        targetUserId: impersonateUser.id,
        mode: impersonationMode,
      });

      startImpersonation(
        {
          id: response.session.id,
          adminUserId: response.session.adminUserId,
          adminUserName: response.session.adminUserName,
          targetUserId: response.session.targetUserId,
          targetUserName: response.session.targetUserName,
          targetUserEmail: response.session.targetUserEmail,
          targetUserRoles: response.session.targetUserRoles,
          targetTenantId: response.session.targetTenantId,
          targetTenantName: response.session.targetTenantName,
          mode: response.session.mode === 'view_only' ? 'view_only' : 'full_access',
          startedAt: response.session.startedAt,
          expiresAt: response.session.expiresAt,
          isActive: response.session.isActive,
          remainingMinutes: response.session.remainingMinutes,
        },
        {
          ...response.impersonatedUser,
          displayName: `${response.impersonatedUser.firstName} ${response.impersonatedUser.lastName || ''}`.trim(),
        },
        response.accessToken,
        response.refreshToken
      );

      setImpersonateUser(null);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to start impersonation');
    } finally {
      setIsImpersonating(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const tabs = [
    { id: 'overview' as TabType, label: 'Overview', icon: BarChart3 },
    { id: 'tenants' as TabType, label: 'Tenants', icon: Building2 },
    { id: 'users' as TabType, label: 'Users', icon: Users },
  ];

  const roles = [
    'SUPER_ADMIN',
    'TENANT_ADMIN',
    'HOSTEL_ADMIN',
    'WARDEN',
    'CARETAKER',
    'FACULTY',
    'STUDENT',
    'GUEST',
  ];

  const totalUserPages = Math.ceil(userPagination.totalCount / userPagination.pageSize);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">SuperAdmin Console</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Manage tenants and users across the platform</p>
        </div>
        <button
          onClick={loadData}
          className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <RefreshCw className="h-5 w-5" />
        </button>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto">
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors
                  ${
                    activeTab === tab.id
                      ? 'border-purple-500 text-purple-600 dark:text-purple-400'
                      : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                  }
                `}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && analytics && (
        <OverviewTab analytics={analytics} formatCurrency={formatCurrency} />
      )}
      {activeTab === 'tenants' && <TenantsTab tenants={tenants} setActiveTab={setActiveTab} setSelectedTenantId={setSelectedTenantId} />}
      {activeTab === 'users' && (
        <UsersTab
          users={users}
          tenants={tenants}
          isLoading={isLoadingUsers}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          selectedTenantId={selectedTenantId}
          setSelectedTenantId={setSelectedTenantId}
          selectedRole={selectedRole}
          setSelectedRole={setSelectedRole}
          activeOnly={activeOnly}
          setActiveOnly={setActiveOnly}
          handleSearch={handleUserSearch}
          pagination={userPagination}
          setPagination={setUserPagination}
          totalPages={totalUserPages}
          roles={roles}
          onImpersonate={setImpersonateUser}
          onQuickImpersonate={handleQuickImpersonate}
          isImpersonatingGlobal={isImpersonating}
        />
      )}

      {/* Impersonation Dialog */}
      {impersonateUser && (
        <ImpersonationDialog
          user={impersonateUser}
          mode={impersonationMode}
          setMode={setImpersonationMode}
          isLoading={isImpersonating}
          onClose={() => setImpersonateUser(null)}
          onConfirm={handleImpersonate}
        />
      )}
    </div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ElementType;
  color: 'blue' | 'green' | 'purple' | 'amber';
}) {
  const colors = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
    amber: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-5">
      <div className="flex items-center gap-4">
        <div className={`p-3 rounded-lg ${colors[color]}`}>
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

function OverviewTab({
  analytics,
  formatCurrency,
}: {
  analytics: GlobalAnalyticsDto;
  formatCurrency: (amount: number) => string;
}) {
  // Safely access analytics properties with defaults
  const totalTenants = analytics?.totalTenants ?? 0;
  const activeTenants = analytics?.activeTenants ?? 0;
  const totalUsers = analytics?.totalUsers ?? 0;
  const activeUsers = analytics?.activeUsers ?? 0;
  const totalBookings = analytics?.totalBookings ?? 0;
  const activeBookings = analytics?.activeBookings ?? 0;
  const totalRevenue = analytics?.totalRevenue ?? 0;
  const monthlyRevenue = analytics?.monthlyRevenue ?? 0;
  const bookingsByStatus = analytics?.bookingsByStatus ?? {};
  void analytics?.usersByRole;
  const revenueByTenant = analytics?.revenueByTenant ?? [];

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Tenants"
          value={totalTenants.toString()}
          subtitle={`${activeTenants} active`}
          icon={Building2}
          color="blue"
        />
        <StatCard
          title="Total Users"
          value={totalUsers.toString()}
          subtitle={`${activeUsers} active`}
          icon={Users}
          color="green"
        />
        <StatCard
          title="Total Bookings"
          value={totalBookings.toString()}
          subtitle={`${activeBookings} active`}
          icon={Calendar}
          color="purple"
        />
        <StatCard
          title="Total Revenue"
          value={formatCurrency(totalRevenue)}
          subtitle={`${formatCurrency(monthlyRevenue)} this month`}
          icon={DollarSign}
          color="amber"
        />
      </div>

      {/* Bookings by Status */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Bookings by Status</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(bookingsByStatus).map(([status, count]) => (
            <div
              key={status}
              className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 text-center"
            >
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{count}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400 capitalize">{status}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Revenue by Tenant */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Revenue by Tenant</h3>
        <div className="space-y-3">
          {revenueByTenant.map((tenant) => (
            <div
              key={tenant.tenantId}
              className="flex items-center justify-between bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4"
            >
              <div>
                <div className="font-medium text-gray-900 dark:text-white">{tenant.tenantName}</div>
                <div className="text-sm text-gray-500 dark:text-gray-400">{tenant.bookingCount} bookings</div>
              </div>
              <div className="text-lg font-semibold text-green-600 dark:text-green-400">
                {formatCurrency(tenant.revenue)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TenantsTab({
  tenants,
  setActiveTab,
  setSelectedTenantId,
}: {
  tenants: TenantSummaryDto[];
  setActiveTab: (tab: TabType) => void;
  setSelectedTenantId: (id: string) => void;
}) {
  const handleViewUsers = (tenantId: string) => {
    setSelectedTenantId(tenantId);
    setActiveTab('users');
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header with Add button */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Tenant Management</h3>
        <button className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Add Tenant
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
          <thead className="bg-gray-50 dark:bg-gray-900/50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Tenant
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Users
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Hostels
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Bookings
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
            {tenants.map((tenant) => (
              <tr key={tenant.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{tenant.name}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{tenant.code}</div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                  {tenant.userCount}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                  {tenant.hostelCount}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                  {tenant.bookingCount}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span
                    className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      tenant.isActive
                        ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400'
                        : 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400'
                    }`}
                  >
                    {tenant.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                  <button
                    onClick={() => handleViewUsers(tenant.id)}
                    className="text-purple-600 dark:text-purple-400 hover:text-purple-900 dark:hover:text-purple-300 font-medium"
                  >
                    View Users
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tenants.length === 0 && (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">No tenants found</div>
        )}
      </div>
    </div>
  );
}

function UsersTab({
  users,
  tenants,
  isLoading,
  searchTerm,
  setSearchTerm,
  selectedTenantId,
  setSelectedTenantId,
  selectedRole,
  setSelectedRole,
  activeOnly,
  setActiveOnly,
  handleSearch,
  pagination,
  setPagination,
  totalPages,
  roles,
  onImpersonate: _onImpersonate,
  onQuickImpersonate,
  isImpersonatingGlobal,
}: {
  users: UserSummaryDto[];
  tenants: TenantSummaryDto[];
  isLoading: boolean;
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  selectedTenantId: string;
  setSelectedTenantId: (v: string) => void;
  selectedRole: string;
  setSelectedRole: (v: string) => void;
  activeOnly: boolean;
  setActiveOnly: (v: boolean) => void;
  handleSearch: (e: React.FormEvent) => void;
  pagination: { page: number; pageSize: number; totalCount: number };
  setPagination: React.Dispatch<React.SetStateAction<{ page: number; pageSize: number; totalCount: number }>>;
  totalPages: number;
  roles: string[];
  onImpersonate: (user: UserSummaryDto) => void;
  onQuickImpersonate: (user: UserSummaryDto, mode: ImpersonationMode) => void;
  isImpersonatingGlobal: boolean;
}) {
  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="flex flex-wrap gap-4">
            {/* Search Input */}
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, email, or department..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Tenant Filter */}
            <select
              value={selectedTenantId}
              onChange={(e) => { setSelectedTenantId(e.target.value); setPagination(prev => ({ ...prev, page: 1 })); }}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="">All Tenants</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>

            {/* Role Filter */}
            <select
              value={selectedRole}
              onChange={(e) => { setSelectedRole(e.target.value); setPagination(prev => ({ ...prev, page: 1 })); }}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="">All Roles</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>

            {/* Active Only Toggle */}
            <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(e) => { setActiveOnly(e.target.checked); setPagination(prev => ({ ...prev, page: 1 })); }}
                className="rounded text-purple-600 focus:ring-purple-500"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">Active only</span>
            </label>

            {/* Search Button */}
            <button
              type="submit"
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
            >
              <Filter className="h-4 w-4" />
              Apply Filters
            </button>
          </div>
        </form>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Icon Legend */}
        <div className="px-6 py-3 bg-gray-50 dark:bg-gray-900/30 border-b border-gray-200 dark:border-gray-700 flex items-center gap-6 text-xs text-gray-500 dark:text-gray-400">
          <span className="font-medium text-gray-700 dark:text-gray-300">Impersonation:</span>
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-amber-500" />
            View Only (read-only)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-orange-500" />
            Full Access (all permissions)
          </span>
        </div>
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Department
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Hostel
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Tenant
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Roles
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Last Login
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">{user.fullName}</div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">{user.email}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                        {user.department || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                        {user.assignedHostelName || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {user.tenantName || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-wrap gap-1">
                          {user.roles.slice(0, 2).map((role: any) => (
                            <span
                              key={typeof role === 'string' ? role : role?.code || role?.name}
                              className="inline-flex px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300"
                            >
                              {typeof role === 'string' ? role : role?.code || role?.name}
                            </span>
                          ))}
                          {user.roles.length > 2 && (
                            <span className="text-xs text-gray-400 dark:text-gray-500">
                              +{user.roles.length - 2} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full ${
                            user.isActive
                              ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-400'
                              : 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400'
                          }`}
                        >
                          {user.isActive ? (
                            <CheckCircle className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {user.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {user.lastLoginAt
                          ? new Date(user.lastLoginAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Never'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Eye icon — View Only (read-only) impersonation */}
                          <button
                            onClick={() => onQuickImpersonate(user, 'view_only')}
                            disabled={!user.canImpersonate || isImpersonatingGlobal}
                            className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors ${
                              user.canImpersonate && !isImpersonatingGlobal
                                ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 border border-amber-200 dark:border-amber-700'
                                : 'text-gray-300 dark:text-gray-600 cursor-not-allowed border border-gray-200 dark:border-gray-700'
                            }`}
                            title={
                              !user.canImpersonate
                                ? 'Cannot impersonate SuperAdmin'
                                : 'View Only — read-only access as this user'
                            }
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {/* Shield icon — Full Access impersonation */}
                          <button
                            onClick={() => onQuickImpersonate(user, 'full_access')}
                            disabled={!user.canImpersonate || isImpersonatingGlobal}
                            className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors ${
                              user.canImpersonate && !isImpersonatingGlobal
                                ? 'text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20 border border-orange-200 dark:border-orange-700'
                                : 'text-gray-300 dark:text-gray-600 cursor-not-allowed border border-gray-200 dark:border-gray-700'
                            }`}
                            title={
                              !user.canImpersonate
                                ? 'Cannot impersonate SuperAdmin'
                                : 'Full Access — full permissions as this user'
                            }
                          >
                            <Shield className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {users.length === 0 && (
              <div className="text-center py-12 text-gray-500 dark:text-gray-400">No users found</div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  Showing {(pagination.page - 1) * pagination.pageSize + 1} to{' '}
                  {Math.min(pagination.page * pagination.pageSize, pagination.totalCount)} of{' '}
                  {pagination.totalCount} users
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      setPagination((prev) => ({ ...prev, page: prev.page - 1 }))
                    }
                    disabled={pagination.page === 1}
                    className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    Page {pagination.page} of {totalPages}
                  </span>
                  <button
                    onClick={() =>
                      setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                    }
                    disabled={pagination.page >= totalPages}
                    className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ImpersonationDialog({
  user,
  mode,
  setMode,
  isLoading,
  onClose,
  onConfirm,
}: {
  user: UserSummaryDto;
  mode: ImpersonationMode;
  setMode: (m: ImpersonationMode) => void;
  isLoading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Start Impersonation</h3>

        <div className="space-y-4">
          <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
            <div className="text-sm text-gray-500 dark:text-gray-400">Impersonating:</div>
            <div className="font-medium text-gray-900 dark:text-white">{user.fullName}</div>
            <div className="text-sm text-gray-500 dark:text-gray-400">{user.email}</div>
            <div className="flex gap-1 mt-2">
              {user.roles.map((role: any) => (
                <span
                  key={typeof role === 'string' ? role : role?.code || role?.name}
                  className="inline-flex px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300"
                >
                  {typeof role === 'string' ? role : role?.code || role?.name}
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Impersonation Mode
            </label>
            <div className="space-y-2">
              <label className="flex items-start gap-3 p-3 border border-gray-200 dark:border-gray-600 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50">
                <input
                  type="radio"
                  name="mode"
                  value="view_only"
                  checked={mode === 'view_only'}
                  onChange={() => setMode('view_only')}
                  className="mt-1 text-purple-600 focus:ring-purple-500"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-amber-600" />
                    <span className="font-medium text-gray-900 dark:text-white">View Only</span>
                    <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 px-2 py-0.5 rounded-full">
                      Recommended
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Read-only access. Cannot create, update, or delete data.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 border border-gray-200 dark:border-gray-600 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50">
                <input
                  type="radio"
                  name="mode"
                  value="full_access"
                  checked={mode === 'full_access'}
                  onChange={() => setMode('full_access')}
                  className="mt-1 text-purple-600 focus:ring-purple-500"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-orange-600" />
                    <span className="font-medium text-gray-900 dark:text-white">Full Access</span>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Full permissions as the impersonated user. Use with caution.
                  </p>
                </div>
              </label>
            </div>
          </div>

          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="text-sm text-amber-800 dark:text-amber-300">
                <p className="font-medium">Important:</p>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  <li>Session expires in 1 hour</li>
                  <li>All actions are logged for audit</li>
                  <li>You can end the session at any time</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Starting...
              </>
            ) : (
              <>
                <UserCog className="h-4 w-4" />
                Start Impersonation
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SuperAdminDashboardPage;
