import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn, Button, Badge, Icons } from '../components/ui';
import { useAuthStore } from '../store';
import { authFetch } from '../utils/authFetch';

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

interface PaginatedResponse {
  data: NotificationItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

type FilterMode = 'all' | 'unread';

const PAGE_SIZE = 20;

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
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'CheckIn': return Icons.LogIn;
    case 'CheckOut': return Icons.LogOut;
    case 'PaymentCompleted': return Icons.CreditCard;
    case 'booking': return Icons.CalendarCheck;
    case 'BookingRejected': return Icons.XCircle;
    case 'BookingCancelled': return Icons.XCircle;
    default: return Icons.Bell;
  }
};

const getNotificationColor = (type: string) => {
  switch (type) {
    case 'CheckIn': return 'text-green-600 bg-green-100 dark:bg-green-900/30';
    case 'CheckOut': return 'text-blue-600 bg-blue-100 dark:bg-blue-900/30';
    case 'PaymentCompleted': return 'text-amber-600 bg-amber-100 dark:bg-amber-900/30';
    case 'booking': return 'text-primary-600 bg-primary-100 dark:bg-primary-900/30';
    case 'BookingRejected': return 'text-red-600 bg-red-100 dark:bg-red-900/30';
    case 'BookingCancelled': return 'text-orange-600 bg-orange-100 dark:bg-orange-900/30';
    default: return 'text-neutral-600 bg-neutral-100 dark:bg-neutral-700';
  }
};

const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        userId: String(user.id),
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (filter === 'unread') params.set('filter', 'unread');

      const res = await authFetch(`/api/v1/notifications?${params}`);
      if (res.ok) {
        const data: PaginatedResponse = await res.json();
        setNotifications(data.data);
        setTotalPages(data.totalPages);
        setTotal(data.total);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id, page, filter]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setPage(1);
  }, [filter]);

  const markAsRead = async (id: string) => {
    try {
      await authFetch(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, readat: new Date().toISOString() } : n))
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    const unread = notifications.filter(n => !n.readat);
    if (unread.length === 0) return;
    setMarkingAll(true);
    try {
      await Promise.all(unread.map(n => authFetch(`/api/v1/notifications/${n.id}/read`, { method: 'PATCH' })));
      setNotifications(prev => prev.map(n => ({ ...n, readat: n.readat || new Date().toISOString() })));
    } catch (error) {
      console.error('Error marking all as read:', error);
    } finally {
      setMarkingAll(false);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      const res = await authFetch(`/api/v1/notifications/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setNotifications(prev => prev.filter(n => n.id !== id));
        setTotal(prev => prev - 1);
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const handleNotificationClick = (notification: NotificationItem) => {
    if (!notification.readat) markAsRead(notification.id);
    if (notification.bookingid) {
      navigate(`/bookings/${notification.bookingid}`);
    }
  };

  const unreadOnPage = notifications.filter(n => !n.readat).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Notifications</h1>
          <p className="text-neutral-500 mt-1">
            {total} notification{total !== 1 ? 's' : ''} total
          </p>
        </div>
        {unreadOnPage > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={markAllAsRead}
            disabled={markingAll}
          >
            <Icons.CheckCheck className="w-4 h-4 mr-2" />
            {markingAll ? 'Marking...' : 'Mark page as read'}
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilter('all')}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
            filter === 'all'
              ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          )}
        >
          All
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
            filter === 'unread'
              ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          )}
        >
          Unread
        </button>
      </div>

      {/* Notifications List */}
      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <Icons.Loader2 className="w-8 h-8 animate-spin mx-auto text-primary-500 mb-3" />
            <p className="text-neutral-500 text-sm">Loading notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-12 text-center">
            <Icons.Bell className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-3" />
            <h3 className="font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </h3>
            <p className="text-neutral-500 text-sm">
              {filter === 'unread'
                ? 'All caught up! Switch to "All" to see past notifications.'
                : 'Notifications about bookings, check-ins, and payments will appear here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {notifications.map(notification => {
              const Icon = getNotificationIcon(notification.type);
              const colorClass = getNotificationColor(notification.type);

              return (
                <div
                  key={notification.id}
                  className={cn(
                    'flex items-start gap-4 p-4 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors group',
                    !notification.readat && 'bg-primary-50/40 dark:bg-primary-900/10'
                  )}
                >
                  {/* Icon */}
                  <div
                    className={cn('w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0', colorClass)}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  {/* Content — clickable */}
                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          'text-sm',
                          !notification.readat
                            ? 'font-semibold text-neutral-900 dark:text-white'
                            : 'font-medium text-neutral-700 dark:text-neutral-300'
                        )}
                      >
                        {notification.title}
                      </p>
                      {!notification.readat && (
                        <span className="w-2 h-2 bg-primary-500 rounded-full flex-shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-sm text-neutral-500 mt-0.5 line-clamp-2">{notification.message}</p>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="text-xs text-neutral-400">{formatTimeAgo(notification.createdat)}</span>
                      {notification.bookingnumber && (
                        <Badge variant="neutral" size="sm">
                          {notification.bookingnumber}
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    {!notification.readat && (
                      <button
                        onClick={(e) => { e.stopPropagation(); markAsRead(notification.id); }}
                        className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
                        title="Mark as read"
                      >
                        <Icons.Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteNotification(notification.id); }}
                      className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-neutral-500 hover:text-red-600"
                      title="Delete"
                    >
                      <Icons.Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-neutral-500">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
            >
              <Icons.ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              Next
              <Icons.ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
