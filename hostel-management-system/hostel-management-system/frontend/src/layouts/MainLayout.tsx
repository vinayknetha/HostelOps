import React, { useState, useEffect } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn, Button, Avatar, Badge, IconButton, Icons } from '../components/ui';
import { useAuthStore, useUIStore } from '../store';
import { ImpersonationBanner } from '../components/ImpersonationBanner';
import { authFetch } from '../utils/authFetch';

// Navigation items configuration
const navigationItems = [
  {
    label: 'Dashboard',
    icon: Icons.LayoutDashboard,
    path: '/dashboard',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN', 'WARDEN', 'CARETAKER', 'STAFF', 'DEPT_HEAD'],
  },
  {
    label: 'Bookings',
    icon: Icons.CalendarDays,
    path: '/bookings',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN', 'WARDEN', 'CARETAKER', 'STAFF', 'DEPT_HEAD'],
  },
  {
    label: 'Approvals',
    icon: Icons.ClipboardCheck,
    path: '/approvals',
    roles: ['HOSTEL_ADMIN', 'DEPT_HEAD'],
  },
  {
    label: 'Rooms',
    icon: Icons.DoorOpen,
    path: '/rooms',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN', 'WARDEN', 'CARETAKER'],
  },
  {
    label: 'Guests',
    icon: Icons.Users,
    path: '/guests',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN', 'WARDEN', 'CARETAKER'],
  },
  {
    label: 'Hostels',
    icon: Icons.Building2,
    path: '/hostels',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN'],
  },
  {
    label: 'Reports',
    icon: Icons.BarChart3,
    path: '/reports',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN'],
  },
  {
    label: 'Amenities',
    icon: Icons.Sparkles,
    path: '/amenities',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN'],
  },
  {
    label: 'Users',
    icon: Icons.UserCog,
    path: '/users',
    roles: ['SUPER_ADMIN'],
  },
  {
    label: 'Settings',
    icon: Icons.Settings,
    path: '/settings',
    roles: ['SUPER_ADMIN', 'HOSTEL_ADMIN'],
  },
];

// Admin navigation items (for Tenant Admin)
const adminNavItems = [
  {
    label: 'Tenant Info',
    icon: Icons.Building,
    path: '/admin/tenant',
    roles: ['TENANT_ADMIN'],
  },
  {
    label: 'Employees',
    icon: Icons.UsersRound,
    path: '/admin/employees',
    roles: ['TENANT_ADMIN'],
  },
  {
    label: 'Hierarchy',
    icon: Icons.GitBranch,
    path: '/admin/hierarchy',
    roles: ['TENANT_ADMIN'],
  },
];

// SuperAdmin-only navigation items
const superAdminNavItems = [
  {
    label: 'SuperAdmin',
    icon: Icons.Shield,
    path: '/superadmin',
    roles: ['SUPER_ADMIN'],
  },
  {
    label: 'User Browser',
    icon: Icons.Search,
    path: '/superadmin/users',
    roles: ['SUPER_ADMIN'],
  },
];

// Sidebar Component
const Sidebar: React.FC = () => {
  const location = useLocation();
  const { user, hasAnyRole } = useAuthStore();
  const { sidebarCollapsed, toggleSidebarCollapsed } = useUIStore();
  const [counts, setCounts] = useState<{
    bookings: number;
    pendingApprovals: number;
    rooms: number;
    guests: number;
    hostels: number;
  }>({ bookings: 0, pendingApprovals: 0, rooms: 0, guests: 0, hostels: 0 });

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const isWarden = hasAnyRole(['WARDEN', 'CARETAKER']);
        const hostelId = isWarden && user?.hostelId ? user.hostelId : null;
        const hostelParam = hostelId ? `?hostelId=${hostelId}` : '';

        // Helper to extract count from response (handles wrapped and paginated responses)
        const extractCount = (res: unknown): number => {
          if (Array.isArray(res)) return res.length;
          if (res && typeof res === 'object') {
            const obj = res as Record<string, unknown>;
            // Check pagination.totalItems first (most accurate for paginated APIs)
            if (obj.pagination && typeof obj.pagination === 'object') {
              const pagination = obj.pagination as { totalItems?: number };
              if (typeof pagination.totalItems === 'number') return pagination.totalItems;
            }
            if ('data' in obj) {
              const data = obj.data;
              if (Array.isArray(data)) return data.length;
              if (data && typeof data === 'object') {
                const paged = data as { totalCount?: number; items?: unknown[] };
                if (typeof paged.totalCount === 'number') return paged.totalCount;
                if (Array.isArray(paged.items)) return paged.items.length;
              }
            }
          }
          return 0;
        };

        const [bookingsRes, approvalsRes, roomsRes, guestsRes, hostelsRes] = await Promise.all([
          authFetch(`/api/v1/bookings${hostelParam}`).then(r => r.json()).catch(() => []),
          authFetch('/api/v1/approvals').then(r => r.json()).catch(() => []),
          authFetch(`/api/v1/rooms${hostelParam}`).then(r => r.json()).catch(() => []),
          authFetch(`/api/v1/guests${hostelParam}`).then(r => r.json()).catch(() => []),
          authFetch('/api/v1/hostels').then(r => r.json()).catch(() => []),
        ]);
        setCounts({
          bookings: extractCount(bookingsRes),
          pendingApprovals: extractCount(approvalsRes),
          rooms: extractCount(roomsRes),
          guests: extractCount(guestsRes),
          hostels: extractCount(hostelsRes),
        });
      } catch (error) {
        console.error('Error fetching counts:', error);
      }
    };
    fetchCounts();
    const interval = setInterval(fetchCounts, 30000);
    return () => clearInterval(interval);
  }, [user?.hostelId]);

  const getNavItemsWithCounts = () => navigationItems.map(item => {
    if (item.label === 'Bookings') return { ...item, badge: counts.bookings || undefined };
    if (item.label === 'Approvals') return { ...item, badge: counts.pendingApprovals || undefined, badgeVariant: 'warning' as const };
    if (item.label === 'Rooms') return { ...item, badge: counts.rooms || undefined };
    if (item.label === 'Guests') return { ...item, badge: counts.guests || undefined };
    if (item.label === 'Hostels') return { ...item, badge: counts.hostels || undefined };
    return item;
  });

  const filteredNavItems = getNavItemsWithCounts().filter(item => hasAnyRole(item.roles));
  const filteredAdminItems = adminNavItems.filter(item => hasAnyRole(item.roles));
  const filteredSuperAdminItems = superAdminNavItems.filter(item => hasAnyRole(item.roles));
  const { isImpersonating } = useAuthStore();

  return (
    <aside
      className={cn(
        'fixed left-0 z-40 h-screen bg-white dark:bg-neutral-900 border-r border-neutral-200 dark:border-neutral-800 transition-all duration-300',
        sidebarCollapsed ? 'w-20' : 'w-64',
        isImpersonating ? 'top-[88px]' : 'top-0'
      )}
    >
      {/* Logo */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-neutral-200 dark:border-neutral-800">
        <Link to="/dashboard" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-primary-600 to-primary-800 rounded-xl flex items-center justify-center flex-shrink-0">
            <Icons.Building2 className="w-6 h-6 text-white" />
          </div>
          {!sidebarCollapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col"
            >
              <span className="font-bold text-neutral-900 dark:text-white">NITC</span>
              <span className="text-xs text-neutral-500">Hostel Management</span>
            </motion.div>
          )}
        </Link>
        <button
          onClick={toggleSidebarCollapsed}
          className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500"
        >
          {sidebarCollapsed ? (
            <Icons.ChevronRight className="w-4 h-4" />
          ) : (
            <Icons.ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {filteredNavItems.map((item) => {
          const isActive = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative',
                isActive
                  ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
              )}
            >
              <Icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-primary-600 dark:text-primary-400')} />
              {!sidebarCollapsed && (
                <>
                  <span className="font-medium flex-1">{item.label}</span>
                  {'badge' in item && item.badge && (
                    <Badge variant={'badgeVariant' in item && item.badgeVariant ? item.badgeVariant : 'primary'} size="sm">
                      {item.badge}
                    </Badge>
                  )}
                </>
              )}
              {sidebarCollapsed && 'badge' in item && item.badge && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-primary-500 rounded-full" />
              )}
              {/* Tooltip for collapsed state */}
              {sidebarCollapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-neutral-900 text-white text-sm rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50">
                  {item.label}
                </div>
              )}
            </Link>
          );
        })}

        {/* Admin Section */}
        {filteredAdminItems.length > 0 && (
          <>
            <div className="my-3 border-t border-neutral-200 dark:border-neutral-800" />
            {!sidebarCollapsed && (
              <div className="px-3 py-1 text-xs font-semibold text-neutral-400 uppercase tracking-wider">
                Administration
              </div>
            )}
            {filteredAdminItems.map((item) => {
              const isActive = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
              const Icon = item.icon;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative',
                    isActive
                      ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
                  )}
                >
                  <Icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-amber-600 dark:text-amber-400')} />
                  {!sidebarCollapsed && (
                    <span className="font-medium flex-1">{item.label}</span>
                  )}
                  {/* Tooltip for collapsed state */}
                  {sidebarCollapsed && (
                    <div className="absolute left-full ml-2 px-2 py-1 bg-neutral-900 text-white text-sm rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50">
                      {item.label}
                    </div>
                  )}
                </Link>
              );
            })}
          </>
        )}

        {/* SuperAdmin Section */}
        {filteredSuperAdminItems.length > 0 && (
          <>
            <div className="my-3 border-t border-neutral-200 dark:border-neutral-800" />
            {!sidebarCollapsed && (
              <div className="px-3 py-1 text-xs font-semibold text-neutral-400 uppercase tracking-wider">
                SuperAdmin
              </div>
            )}
            {filteredSuperAdminItems.map((item) => {
              const isActive = location.pathname === item.path || (item.path !== '/superadmin' && location.pathname.startsWith(`${item.path}`));
              const Icon = item.icon;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative',
                    isActive
                      ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
                  )}
                >
                  <Icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-purple-600 dark:text-purple-400')} />
                  {!sidebarCollapsed && (
                    <span className="font-medium flex-1">{item.label}</span>
                  )}
                  {/* Tooltip for collapsed state */}
                  {sidebarCollapsed && (
                    <div className="absolute left-full ml-2 px-2 py-1 bg-neutral-900 text-white text-sm rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all whitespace-nowrap z-50">
                      {item.label}
                    </div>
                  )}
                </Link>
              );
            })}
          </>
        )}
      </nav>

      {/* User section */}
      <div className="p-4 border-t border-neutral-200 dark:border-neutral-800">
        <div className={cn('flex items-center gap-3', sidebarCollapsed && 'justify-center')}>
          <Avatar name={user?.displayName} size="sm" status="online" />
          {!sidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-neutral-900 dark:text-white truncate">
                {user?.displayName}
              </p>
              <p className="text-xs text-neutral-500 truncate">{typeof user?.roles?.[0] === 'object' ? (user?.roles?.[0] as any)?.name || (user?.roles?.[0] as any)?.code : user?.roles?.[0]}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  bookingid: string;
  readat: string | null;
  createdat: string;
  bookingnumber: string;
}

const Header: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout, isImpersonating } = useAuthStore();
  const { sidebarCollapsed, setTheme, theme } = useUIStore();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  const fetchNotifications = async () => {
    if (!user?.id) return;
    setLoadingNotifications(true);
    try {
      const res = await authFetch(`/api/v1/notifications?userId=${user.id}`);
      if (res.ok) {
        const response = await res.json();
        // Handle both wrapped response { data: [...] } and raw array
        const data = Array.isArray(response) ? response : (response.data || []);
        setNotifications(data);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoadingNotifications(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [user?.id]);

  const unreadCount = notifications.filter(n => !n.readat).length;

  const markAsRead = async (id: string) => {
    try {
      await authFetch(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, readat: new Date().toISOString() } : n));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header
      className={cn(
        'fixed right-0 z-30 h-16 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-xl border-b border-neutral-200 dark:border-neutral-800 transition-all duration-300',
        sidebarCollapsed ? 'left-20' : 'left-64',
        isImpersonating ? 'top-[88px]' : 'top-0'
      )}
    >
      <div className="flex items-center justify-end h-full px-6">

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Theme Toggle */}
          <IconButton
            icon={theme === 'dark' ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          />

          {/* Notifications */}
          <div className="relative">
            <IconButton
              icon={
                <div className="relative">
                  <Icons.Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-error-500 rounded-full flex items-center justify-center text-[10px] text-white font-bold">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </div>
              }
              aria-label="Notifications"
              onClick={() => setShowNotifications(!showNotifications)}
            />
            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute right-0 mt-2 w-80 bg-white dark:bg-neutral-800 rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden"
                >
                  <div className="p-4 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
                    <h3 className="font-semibold">Notifications</h3>
                    {unreadCount > 0 && (
                      <span className="text-xs text-primary-600">{unreadCount} unread</span>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {loadingNotifications ? (
                      <div className="p-8 text-center text-neutral-500">Loading...</div>
                    ) : notifications.length === 0 ? (
                      <div className="p-8 text-center text-neutral-500">
                        <Icons.Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">No notifications yet</p>
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <div 
                          key={notification.id} 
                          onClick={() => {
                            if (!notification.readat) markAsRead(notification.id);
                            if (notification.type === 'booking') navigate('/approvals');
                            setShowNotifications(false);
                          }}
                          className={cn(
                            "p-4 hover:bg-neutral-50 dark:hover:bg-neutral-700/50 cursor-pointer border-b border-neutral-100 dark:border-neutral-700/50 last:border-0",
                            !notification.readat && "bg-primary-50/50 dark:bg-primary-900/10"
                          )}
                        >
                          <div className="flex gap-3">
                            <div className={cn(
                              "w-8 h-8 rounded-full flex items-center justify-center",
                              !notification.readat 
                                ? "bg-primary-100 dark:bg-primary-900/30" 
                                : "bg-neutral-100 dark:bg-neutral-700"
                            )}>
                              <Icons.CalendarCheck className={cn(
                                "w-4 h-4",
                                !notification.readat ? "text-primary-600" : "text-neutral-500"
                              )} />
                            </div>
                            <div className="flex-1">
                              <p className={cn(
                                "text-sm",
                                !notification.readat ? "font-semibold" : "font-medium"
                              )}>{notification.title}</p>
                              <p className="text-xs text-neutral-500 mt-0.5">{notification.message}</p>
                              <p className="text-xs text-neutral-400 mt-1">{formatTimeAgo(notification.createdat)}</p>
                            </div>
                            {!notification.readat && (
                              <div className="w-2 h-2 bg-primary-500 rounded-full mt-2" />
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  {notifications.length > 0 && (
                    <div className="p-3 border-t border-neutral-200 dark:border-neutral-700">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="w-full"
                        onClick={() => {
                          navigate('/approvals');
                          setShowNotifications(false);
                        }}
                      >
                        View all notifications
                      </Button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* User Menu */}
          <div className="relative ml-2">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <Avatar name={user?.displayName} size="sm" />
              <Icons.ChevronDown className="w-4 h-4 text-neutral-500" />
            </button>
            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute right-0 mt-2 w-56 bg-white dark:bg-neutral-800 rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden"
                >
                  <div className="p-4 border-b border-neutral-200 dark:border-neutral-700">
                    <p className="font-semibold">{user?.displayName}</p>
                    <p className="text-sm text-neutral-500">{user?.email}</p>
                  </div>
                  <div className="p-2">
                    <Link
                      to="/profile"
                      className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700"
                    >
                      <Icons.User className="w-4 h-4" />
                      User Profile
                    </Link>
                    <Link
                      to="/user-settings"
                      className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700"
                    >
                      <Icons.Settings className="w-4 h-4" />
                      User Settings
                    </Link>
                    <hr className="my-2 border-neutral-200 dark:border-neutral-700" />
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-error-50 dark:hover:bg-error-900/20 text-error-600 w-full"
                    >
                      <Icons.LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};

// SuperAdmin Header Component (simplified, no sidebar dependency)
const SuperAdminHeader: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { setTheme, theme } = useUIStore();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="fixed left-0 right-0 top-0 z-30 h-16 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-xl border-b border-neutral-200 dark:border-neutral-800">
      <div className="flex items-center justify-between h-full px-6">
        {/* Logo */}
        <Link to="/superadmin" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl flex items-center justify-center flex-shrink-0">
            <Icons.Shield className="w-6 h-6 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-neutral-900 dark:text-white">NITC HMS</span>
            <span className="text-xs text-neutral-500">SuperAdmin Console</span>
          </div>
        </Link>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Theme Toggle */}
          <IconButton
            icon={theme === 'dark' ? <Icons.Sun className="w-5 h-5" /> : <Icons.Moon className="w-5 h-5" />}
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          />

          {/* User Menu */}
          <div className="relative ml-2">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              <Avatar name={user?.displayName} size="sm" />
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300 hidden sm:block">
                {user?.displayName}
              </span>
              <Icons.ChevronDown className="w-4 h-4 text-neutral-500" />
            </button>
            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute right-0 mt-2 w-56 bg-white dark:bg-neutral-800 rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-700 overflow-hidden"
                >
                  <div className="p-4 border-b border-neutral-200 dark:border-neutral-700">
                    <p className="font-semibold">{user?.displayName}</p>
                    <p className="text-sm text-neutral-500">{user?.email}</p>
                    <span className="mt-2 inline-flex px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300">
                      SuperAdmin
                    </span>
                  </div>
                  <div className="p-2">
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg hover:bg-error-50 dark:hover:bg-error-900/20 text-error-600 w-full"
                    >
                      <Icons.LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};

// Main Layout Component
const MainLayout: React.FC = () => {
  const { sidebarCollapsed } = useUIStore();
  const { isImpersonating, hasAnyRole } = useAuthStore();
  useLocation(); // keep router context

  // Check if current user is SuperAdmin - they get simplified layout without sidebar
  const isSuperAdmin = hasAnyRole(['SUPER_ADMIN']);

  // SuperAdmin gets a simplified full-width layout without sidebar on ALL routes
  if (isSuperAdmin) {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950">
        <SuperAdminHeader />
        <main className="min-h-screen pt-16">
          <div className="p-6">
            <Outlet />
          </div>
        </main>
      </div>
    );
  }

  // Regular layout with sidebar for all other users/routes
  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950">
      {/* Impersonation Banner - fixed at top */}
      <ImpersonationBanner />

      <Sidebar />
      <Header />
      <main
        className={cn(
          'min-h-screen transition-all duration-300',
          sidebarCollapsed ? 'pl-20' : 'pl-64',
          isImpersonating ? 'pt-[104px]' : 'pt-16'
        )}
      >
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default MainLayout;
