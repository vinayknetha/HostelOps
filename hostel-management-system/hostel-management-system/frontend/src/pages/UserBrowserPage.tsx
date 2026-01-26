import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  UserCog,
  Eye,
  Shield,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  XCircle,
  Filter,
} from 'lucide-react';
import {
  superAdminService,
  UserSummaryDto,
  TenantSummaryDto,
  PagedResponse,
  ImpersonationMode,
} from '../services/api';
import { useAuthStore, ROLES } from '../store';

export function UserBrowserPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { hasRole, startImpersonation } = useAuthStore();

  const [users, setUsers] = useState<UserSummaryDto[]>([]);
  const [tenants, setTenants] = useState<TenantSummaryDto[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, totalCount: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [selectedTenantId, setSelectedTenantId] = useState(searchParams.get('tenantId') || '');
  const [selectedRole, setSelectedRole] = useState(searchParams.get('role') || '');
  const [activeOnly, setActiveOnly] = useState(true);

  // Impersonation dialog
  const [impersonateUser, setImpersonateUser] = useState<UserSummaryDto | null>(null);
  const [impersonationMode, setImpersonationMode] = useState<ImpersonationMode>('view_only');
  const [isImpersonating, setIsImpersonating] = useState(false);

  useEffect(() => {
    if (!hasRole(ROLES.SUPER_ADMIN)) {
      navigate('/dashboard');
      return;
    }
    loadTenants();
    loadUsers();
  }, [hasRole, navigate]);

  const loadTenants = async () => {
    try {
      const data = await superAdminService.getAllTenants();
      setTenants(data);
    } catch (err) {
      console.error('Failed to load tenants:', err);
    }
  };

  const loadUsers = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response: PagedResponse<UserSummaryDto> = await superAdminService.getAllUsers({
        searchTerm: searchTerm || undefined,
        tenantId: selectedTenantId || undefined,
        role: selectedRole || undefined,
        isActive: activeOnly ? true : undefined,
        page: pagination.page,
        pageSize: pagination.pageSize,
      });

      setUsers(response.items);
      setPagination((prev) => ({ ...prev, totalCount: response.totalCount }));
    } catch (err) {
      setError('Failed to load users. Please try again.');
      console.error('User browser error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPagination((prev) => ({ ...prev, page: 1 }));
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

      // Update auth store with impersonation data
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

      // Close dialog and navigate to dashboard
      setImpersonateUser(null);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to start impersonation');
    } finally {
      setIsImpersonating(false);
    }
  };

  const totalPages = Math.ceil(pagination.totalCount / pagination.pageSize);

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Browser</h1>
          <p className="text-gray-500 mt-1">Search and impersonate users across all tenants</p>
        </div>
        <button
          onClick={() => navigate('/superadmin')}
          className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Dashboard
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto">
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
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
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Tenant Filter */}
            <select
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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
              onChange={(e) => setSelectedRole(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="">All Roles</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>

            {/* Active Only Toggle */}
            <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(e) => setActiveOnly(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm text-gray-700">Active only</span>
            </label>

            {/* Search Button */}
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-2"
            >
              <Filter className="h-4 w-4" />
              Apply Filters
            </button>
          </div>
        </form>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Tenant
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Roles
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Last Login
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{user.fullName}</div>
                          <div className="text-sm text-gray-500">{user.email}</div>
                          {user.department && (
                            <div className="text-xs text-gray-400">{user.department}</div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {user.tenantName || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-wrap gap-1">
                          {user.roles.slice(0, 2).map((role) => (
                            <span
                              key={role}
                              className="inline-flex px-2 py-0.5 text-xs font-medium rounded-full bg-indigo-100 text-indigo-800"
                            >
                              {role}
                            </span>
                          ))}
                          {user.roles.length > 2 && (
                            <span className="text-xs text-gray-400">
                              +{user.roles.length - 2} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full ${
                            user.isActive
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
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
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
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
                        <button
                          onClick={() => setImpersonateUser(user)}
                          disabled={!user.canImpersonate}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg ${
                            user.canImpersonate
                              ? 'text-indigo-600 hover:bg-indigo-50 border border-indigo-200'
                              : 'text-gray-400 cursor-not-allowed border border-gray-200'
                          }`}
                          title={
                            user.canImpersonate
                              ? 'Impersonate this user'
                              : 'Cannot impersonate SuperAdmin'
                          }
                        >
                          <UserCog className="h-4 w-4" />
                          Impersonate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {users.length === 0 && (
              <div className="text-center py-12 text-gray-500">No users found</div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-500">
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
                    className="p-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm text-gray-700">
                    Page {pagination.page} of {totalPages}
                  </span>
                  <button
                    onClick={() =>
                      setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                    }
                    disabled={pagination.page >= totalPages}
                    className="p-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Impersonation Dialog */}
      {impersonateUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Start Impersonation</h3>

            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-sm text-gray-500">Impersonating:</div>
                <div className="font-medium text-gray-900">{impersonateUser.fullName}</div>
                <div className="text-sm text-gray-500">{impersonateUser.email}</div>
                <div className="flex gap-1 mt-2">
                  {impersonateUser.roles.map((role) => (
                    <span
                      key={role}
                      className="inline-flex px-2 py-0.5 text-xs font-medium rounded-full bg-indigo-100 text-indigo-800"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Impersonation Mode
                </label>
                <div className="space-y-2">
                  <label className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="mode"
                      value="view_only"
                      checked={impersonationMode === 'view_only'}
                      onChange={() => setImpersonationMode('view_only')}
                      className="mt-1 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <Eye className="h-4 w-4 text-amber-600" />
                        <span className="font-medium text-gray-900">View Only</span>
                        <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                          Recommended
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Read-only access. Cannot create, update, or delete data.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="mode"
                      value="full_access"
                      checked={impersonationMode === 'full_access'}
                      onChange={() => setImpersonationMode('full_access')}
                      className="mt-1 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-orange-600" />
                        <span className="font-medium text-gray-900">Full Access</span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Full permissions as the impersonated user. Use with caution.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div className="text-sm text-amber-800">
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
                onClick={() => setImpersonateUser(null)}
                disabled={isImpersonating}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleImpersonate}
                disabled={isImpersonating}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {isImpersonating ? (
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
      )}
    </div>
  );
}

export default UserBrowserPage;
