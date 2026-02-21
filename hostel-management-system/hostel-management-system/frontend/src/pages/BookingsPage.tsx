import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card, CardContent, Button, Badge, Avatar,
  SearchInput, Pagination, PageHeader, EmptyState, Spinner, cn, Icons
} from '../components/ui';
import { useAuthStore } from '../store';
import { authFetch } from '../utils/authFetch';

interface Booking {
  bookingid: string;
  bookingnumber: string;
  bookingtype: string;
  status: string;
  guest_firstname: string;
  guest_lastname: string;
  guest_email: string;
  guest_phone: string;
  hostelname: string;
  checkindate: string;
  checkoutdate: string;
  numberofguests: number;
  purpose: string;
  totalamount: number;
  paymentstatus: string;
  createdat: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

const statusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'info' | 'neutral'; label: string; icon: React.ReactNode }> = {
  'Checked In': { variant: 'success', label: 'Checked In', icon: <Icons.LogIn className="w-3 h-3" /> },
  'CheckedIn': { variant: 'success', label: 'Checked In', icon: <Icons.LogIn className="w-3 h-3" /> },
  'CheckedOut': { variant: 'neutral', label: 'Checked Out', icon: <Icons.LogOut className="w-3 h-3" /> },
  'Confirmed': { variant: 'info', label: 'Confirmed', icon: <Icons.CheckCircle className="w-3 h-3" /> },
  'Pending': { variant: 'warning', label: 'Pending', icon: <Icons.Clock className="w-3 h-3" /> },
  'PendingApproval': { variant: 'warning', label: 'Pending Approval', icon: <Icons.Clock className="w-3 h-3" /> },
  'Completed': { variant: 'neutral', label: 'Completed', icon: <Icons.LogOut className="w-3 h-3" /> },
  'Cancelled': { variant: 'error', label: 'Cancelled', icon: <Icons.XCircle className="w-3 h-3" /> },
  'Rejected': { variant: 'error', label: 'Rejected', icon: <Icons.XCircle className="w-3 h-3" /> },
  'NoShow': { variant: 'warning', label: 'No Show', icon: <Icons.UserX className="w-3 h-3" /> },
};

const paymentStatusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'neutral'; label: string }> = {
  Paid: { variant: 'success', label: 'Paid' },
  Pending: { variant: 'warning', label: 'Payment Pending' },
  Refunded: { variant: 'neutral', label: 'Refunded' },
  Failed: { variant: 'error', label: 'Failed' },
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
};

const formatDate = (dateString: string) => {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const calculateNights = (checkIn: string, checkOut: string) => {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
};

const BookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, hasAnyRole } = useAuthStore();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [hostelName, setHostelName] = useState<string | null>(null);
  const pageSize = 10;

  const isHostelScoped = hasAnyRole(['HOSTEL_ADMIN', 'WARDEN', 'CARETAKER']);
  const hostelId = isHostelScoped ? user?.hostelId : null;

  const [activeFilter, setActiveFilter] = useState(searchParams.get('status') || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<string>('createdat');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [filterCounts, setFilterCounts] = useState({
    all: 0, active: 0, pending: 0, completed: 0, cancelled: 0, noshow: 0
  });

  useEffect(() => {
    if (hostelId) {
      authFetch(`/api/v1/hostels/${hostelId}`)
        .then(res => res.json())
        .then(jsonData => {
          const data = jsonData?.data || jsonData;
          setHostelName(data.hostelname);
        })
        .catch(() => {});
    }
  }, [hostelId]);

  useEffect(() => {
    loadBookings();
  }, [activeFilter, currentPage, searchQuery, hostelId]);

  const loadBookings = async () => {
    setIsLoading(true);
    try {
      const queryParam = hostelId ? `?hostelId=${hostelId}` : '';
      const response = await authFetch(`/api/v1/bookings${queryParam}`);
      const jsonData = await response.json();
      const data: Booking[] = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);

      const counts = {
        all: data.length,
        active: data.filter(b => b.status === 'Confirmed' || b.status === 'Checked In' || b.status === 'PaymentPending').length,
        pending: data.filter(b => b.status === 'Pending' || b.status === 'PendingApproval').length,
        completed: data.filter(b => b.status === 'Completed').length,
        cancelled: data.filter(b => b.status === 'Cancelled' || b.status === 'Rejected').length,
        noshow: data.filter(b => b.status === 'NoShow').length,
      };
      setFilterCounts(counts);

      let filteredBookings = [...data];

      if (activeFilter === 'active') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Confirmed' || b.status === 'Checked In');
      } else if (activeFilter === 'pending') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Pending' || b.status === 'PendingApproval');
      } else if (activeFilter === 'completed') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Completed');
      } else if (activeFilter === 'cancelled') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Cancelled' || b.status === 'Rejected');
      } else if (activeFilter === 'noshow') {
        filteredBookings = filteredBookings.filter(b => b.status === 'NoShow');
      }

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        filteredBookings = filteredBookings.filter(b =>
          b.bookingnumber?.toLowerCase().includes(query) ||
          `${b.guest_firstname} ${b.guest_lastname}`.toLowerCase().includes(query) ||
          b.hostelname?.toLowerCase().includes(query)
        );
      }

      setBookings(filteredBookings);
    } catch (error) {
      console.error('Failed to load bookings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFilterChange = (filter: string) => {
    setActiveFilter(filter);
    setCurrentPage(1);
    setSearchParams(filter !== 'all' ? { status: filter } : {});
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const getSortIcon = (column: string) => {
    if (sortColumn !== column) {
      return <Icons.ChevronsUpDown className="w-4 h-4 text-neutral-400 dark:text-neutral-500" />;
    }
    return sortDirection === 'asc'
      ? <Icons.ChevronUp className="w-4 h-4 text-primary-600 dark:text-primary-400" />
      : <Icons.ChevronDown className="w-4 h-4 text-primary-600 dark:text-primary-400" />;
  };

  const sortedBookings = [...bookings].sort((a, b) => {
    let aVal: any, bVal: any;

    switch (sortColumn) {
      case 'bookingnumber':
        aVal = a.bookingnumber || '';
        bVal = b.bookingnumber || '';
        break;
      case 'guest':
        aVal = `${a.guest_firstname || ''} ${a.guest_lastname || ''}`.toLowerCase();
        bVal = `${b.guest_firstname || ''} ${b.guest_lastname || ''}`.toLowerCase();
        break;
      case 'checkindate':
        aVal = new Date(a.checkindate || 0).getTime();
        bVal = new Date(b.checkindate || 0).getTime();
        break;
      case 'status':
        aVal = a.status || '';
        bVal = b.status || '';
        break;
      case 'totalamount':
        aVal = a.totalamount || 0;
        bVal = b.totalamount || 0;
        break;
      case 'createdat':
      default:
        aVal = new Date(a.createdat || 0).getTime();
        bVal = new Date(b.createdat || 0).getTime();
        break;
    }

    if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  const filterTabs = [
    { key: 'all', label: 'All Bookings', count: filterCounts.all },
    { key: 'active', label: 'Active', count: filterCounts.active },
    { key: 'pending', label: 'Pending', count: filterCounts.pending },
    { key: 'completed', label: 'Completed', count: filterCounts.completed },
    { key: 'cancelled', label: 'Cancelled', count: filterCounts.cancelled },
    { key: 'noshow', label: 'No Show', count: filterCounts.noshow },
  ];

  const totalPages = Math.ceil(sortedBookings.length / pageSize);
  const paginatedBookings = sortedBookings.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title={hostelName ? `${hostelName} Bookings` : "Bookings"}
        description={hostelName ? `Manage bookings for ${hostelName}` : "Manage all guest bookings and reservations"}
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" className="gap-2" onClick={() => navigate('/bookings/bulk')}>
              <Icons.Users className="w-4 h-4" />
              Bulk Booking
            </Button>
            <Button className="gap-2" onClick={() => navigate('/newbooking')}>
              <Icons.Plus className="w-4 h-4" />
              New Booking
            </Button>
          </div>
        }
      />

      <Card>
        <CardContent className="p-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-b border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => handleFilterChange(tab.key)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                    activeFilter === tab.key
                      ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                      : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-700/50'
                  )}
                >
                  {tab.label}
                  <span className={cn(
                    'ml-2 px-1.5 py-0.5 rounded text-xs',
                    activeFilter === tab.key
                      ? 'bg-primary-200/60 dark:bg-primary-800/40'
                      : 'bg-neutral-200 dark:bg-neutral-700'
                  )}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <SearchInput
                placeholder="Search bookings..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-64"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" />
            </div>
          ) : bookings.length === 0 ? (
            <EmptyState
              icon={<Icons.Calendar className="w-12 h-12" />}
              title="No bookings found"
              description={searchQuery ? "Try adjusting your search or filters" : "Create your first booking to get started"}
              action={
                <Button onClick={() => navigate('/newbooking')} className="gap-2">
                  <Icons.Plus className="w-4 h-4" />
                  New Booking
                </Button>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-700">
                      <th
                        className="text-left p-4 text-sm font-medium text-neutral-500 dark:text-neutral-400 cursor-pointer hover:text-neutral-900 dark:hover:text-white transition-colors select-none"
                        onClick={() => handleSort('bookingnumber')}
                      >
                        <div className="flex items-center gap-1">
                          BOOKING
                          {getSortIcon('bookingnumber')}
                        </div>
                      </th>
                      <th
                        className="text-left p-4 text-sm font-medium text-neutral-500 dark:text-neutral-400 cursor-pointer hover:text-neutral-900 dark:hover:text-white transition-colors select-none"
                        onClick={() => handleSort('guest')}
                      >
                        <div className="flex items-center gap-1">
                          GUEST
                          {getSortIcon('guest')}
                        </div>
                      </th>
                      <th
                        className="text-left p-4 text-sm font-medium text-neutral-500 dark:text-neutral-400 cursor-pointer hover:text-neutral-900 dark:hover:text-white transition-colors select-none"
                        onClick={() => handleSort('checkindate')}
                      >
                        <div className="flex items-center gap-1">
                          DATES
                          {getSortIcon('checkindate')}
                        </div>
                      </th>
                      <th
                        className="text-left p-4 text-sm font-medium text-neutral-500 dark:text-neutral-400 cursor-pointer hover:text-neutral-900 dark:hover:text-white transition-colors select-none"
                        onClick={() => handleSort('status')}
                      >
                        <div className="flex items-center gap-1">
                          STATUS
                          {getSortIcon('status')}
                        </div>
                      </th>
                      <th
                        className="text-left p-4 text-sm font-medium text-neutral-500 dark:text-neutral-400 cursor-pointer hover:text-neutral-900 dark:hover:text-white transition-colors select-none"
                        onClick={() => handleSort('totalamount')}
                      >
                        <div className="flex items-center gap-1">
                          AMOUNT
                          {getSortIcon('totalamount')}
                        </div>
                      </th>
                      <th className="text-left p-4 text-sm font-medium text-neutral-500 dark:text-neutral-400">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedBookings.map((booking, index) => {
                      const guestName = `${booking.guest_firstname || ''} ${booking.guest_lastname || ''}`.trim() || 'Guest';
                      const nights = calculateNights(booking.checkindate, booking.checkoutdate);
                      const status = statusConfig[booking.status] || { variant: 'neutral' as const, label: booking.status, icon: null };
                      const payment = paymentStatusConfig[booking.paymentstatus] || { variant: 'neutral' as const, label: booking.paymentstatus };

                      return (
                        <motion.tr
                          key={booking.bookingid || `booking-${index}`}
                          variants={itemVariants}
                          className="border-b border-neutral-100 dark:border-neutral-700/30 hover:bg-neutral-50 dark:hover:bg-neutral-800/30 transition-colors"
                        >
                          <td
                            className="p-4 cursor-pointer"
                            onClick={() => navigate(`/bookings/${booking.bookingid}`)}
                          >
                            <div>
                              <p className="font-medium text-neutral-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400 transition-colors">{booking.bookingnumber}</p>
                              <p className="text-sm text-neutral-500 dark:text-neutral-400">{booking.hostelname || 'Guest House'}</p>
                              <p className="text-xs text-neutral-400 dark:text-neutral-500">{booking.purpose}</p>
                            </div>
                          </td>
                          <td
                            className="p-4 cursor-pointer"
                            onClick={() => navigate(`/bookings/${booking.bookingid}`)}
                          >
                            <div className="flex items-center gap-3">
                              <Avatar name={guestName} size="sm" />
                              <div>
                                <p className="font-medium text-neutral-900 dark:text-white">{guestName}</p>
                                <p className="text-sm text-neutral-500 dark:text-neutral-400">{booking.numberofguests || 1} guest{(booking.numberofguests || 1) > 1 ? 's' : ''}</p>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <div>
                              <p className="text-neutral-900 dark:text-white">{formatDate(booking.checkindate)}</p>
                              <p className="text-sm text-neutral-500 dark:text-neutral-400">to {formatDate(booking.checkoutdate)}</p>
                              <p className="text-xs text-neutral-400 dark:text-neutral-500">{nights} night{nights !== 1 ? 's' : ''}</p>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="space-y-1">
                              <Badge variant={status.variant} className="gap-1">
                                {status.icon}
                                {status.label}
                              </Badge>
                              <Badge variant={payment.variant} size="sm">
                                {payment.label}
                              </Badge>
                            </div>
                          </td>
                          <td className="p-4">
                            <div>
                              <p className="font-medium text-neutral-900 dark:text-white">{formatCurrency(booking.totalamount)}</p>
                              <p className="text-xs text-neutral-400 dark:text-neutral-500">incl. tax</p>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                title="View details"
                                onClick={() => navigate(`/bookings/${booking.bookingid}`)}
                              >
                                <Icons.Eye className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="p-4 border-t border-neutral-200 dark:border-neutral-700">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default BookingsPage;
