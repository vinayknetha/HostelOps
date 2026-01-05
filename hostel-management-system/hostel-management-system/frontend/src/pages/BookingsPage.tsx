import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card, CardContent, Button, Badge, Avatar,
  SearchInput, Pagination, PageHeader, EmptyState, Spinner, cn, Icons
} from '../components/ui';
import { useAuthStore } from '../store';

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
  'Confirmed': { variant: 'info', label: 'Confirmed', icon: <Icons.CheckCircle className="w-3 h-3" /> },
  'Pending': { variant: 'warning', label: 'Pending', icon: <Icons.Clock className="w-3 h-3" /> },
  'Completed': { variant: 'neutral', label: 'Completed', icon: <Icons.LogOut className="w-3 h-3" /> },
  'Cancelled': { variant: 'error', label: 'Cancelled', icon: <Icons.XCircle className="w-3 h-3" /> },
  'Rejected': { variant: 'error', label: 'Rejected', icon: <Icons.XCircle className="w-3 h-3" /> },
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

  const isWarden = hasAnyRole(['WARDEN', 'CARETAKER']);
  const hostelId = isWarden ? user?.hostelId : null;

  const [activeFilter, setActiveFilter] = useState(searchParams.get('status') || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBookings, setSelectedBookings] = useState<string[]>([]);
  const [filterCounts, setFilterCounts] = useState({
    all: 0, active: 0, pending: 0, completed: 0, cancelled: 0
  });

  useEffect(() => {
    if (hostelId) {
      fetch(`/api/hostels/${hostelId}`)
        .then(res => res.json())
        .then(data => setHostelName(data.hostelname))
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
      const response = await fetch(`/api/bookings${queryParam}`);
      const data: Booking[] = await response.json();
      
      const counts = {
        all: data.length,
        active: data.filter(b => b.status === 'Confirmed' || b.status === 'Checked In').length,
        pending: data.filter(b => b.status === 'Pending').length,
        completed: data.filter(b => b.status === 'Completed').length,
        cancelled: data.filter(b => b.status === 'Cancelled' || b.status === 'Rejected').length,
      };
      setFilterCounts(counts);
      
      let filteredBookings = [...data];
      
      if (activeFilter === 'active') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Confirmed' || b.status === 'Checked In');
      } else if (activeFilter === 'pending') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Pending');
      } else if (activeFilter === 'completed') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Completed');
      } else if (activeFilter === 'cancelled') {
        filteredBookings = filteredBookings.filter(b => b.status === 'Cancelled' || b.status === 'Rejected');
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

  const handleSelectAll = () => {
    if (selectedBookings.length === bookings.length) {
      setSelectedBookings([]);
    } else {
      setSelectedBookings(bookings.map(b => b.bookingid));
    }
  };

  const handleSelectBooking = (id: string) => {
    if (selectedBookings.includes(id)) {
      setSelectedBookings(selectedBookings.filter(i => i !== id));
    } else {
      setSelectedBookings([...selectedBookings, id]);
    }
  };

  const filterTabs = [
    { key: 'all', label: 'All Bookings', count: filterCounts.all },
    { key: 'active', label: 'Active', count: filterCounts.active },
    { key: 'pending', label: 'Pending', count: filterCounts.pending },
    { key: 'completed', label: 'Completed', count: filterCounts.completed },
    { key: 'cancelled', label: 'Cancelled', count: filterCounts.cancelled },
  ];

  const totalPages = Math.ceil(bookings.length / pageSize);
  const paginatedBookings = bookings.slice((currentPage - 1) * pageSize, currentPage * pageSize);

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
            <Button variant="outline" className="gap-2">
              <Icons.Download className="w-4 h-4" />
              Export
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-b border-slate-700/50">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => handleFilterChange(tab.key)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                    activeFilter === tab.key
                      ? 'bg-amber-500/20 text-amber-500'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                  )}
                >
                  {tab.label}
                  <span className={cn(
                    'ml-2 px-1.5 py-0.5 rounded text-xs',
                    activeFilter === tab.key ? 'bg-amber-500/30' : 'bg-slate-700'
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
              <Button variant="outline" size="sm" className="gap-2">
                <Icons.Filter className="w-4 h-4" />
                Filters
              </Button>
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
                    <tr className="border-b border-slate-700/50">
                      <th className="text-left p-4 text-sm font-medium text-slate-400">
                        <input
                          type="checkbox"
                          checked={selectedBookings.length === bookings.length && bookings.length > 0}
                          onChange={handleSelectAll}
                          className="rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/50"
                        />
                      </th>
                      <th className="text-left p-4 text-sm font-medium text-slate-400">BOOKING</th>
                      <th className="text-left p-4 text-sm font-medium text-slate-400">GUEST</th>
                      <th className="text-left p-4 text-sm font-medium text-slate-400">DATES</th>
                      <th className="text-left p-4 text-sm font-medium text-slate-400">STATUS</th>
                      <th className="text-left p-4 text-sm font-medium text-slate-400">AMOUNT</th>
                      <th className="text-left p-4 text-sm font-medium text-slate-400">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedBookings.map((booking) => {
                      const guestName = `${booking.guest_firstname || ''} ${booking.guest_lastname || ''}`.trim() || 'Guest';
                      const nights = calculateNights(booking.checkindate, booking.checkoutdate);
                      const status = statusConfig[booking.status] || { variant: 'neutral' as const, label: booking.status, icon: null };
                      const payment = paymentStatusConfig[booking.paymentstatus] || { variant: 'neutral' as const, label: booking.paymentstatus };
                      
                      return (
                        <motion.tr
                          key={booking.bookingid}
                          variants={itemVariants}
                          className="border-b border-slate-700/30 hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="p-4">
                            <input
                              type="checkbox"
                              checked={selectedBookings.includes(booking.bookingid)}
                              onChange={() => handleSelectBooking(booking.bookingid)}
                              className="rounded border-slate-600 bg-slate-800 text-amber-500 focus:ring-amber-500/50"
                            />
                          </td>
                          <td 
                            className="p-4 cursor-pointer hover:bg-slate-700/30 transition-colors"
                            onClick={() => navigate(`/bookings/${booking.bookingid}`)}
                          >
                            <div>
                              <p className="font-medium text-white hover:text-amber-400 transition-colors">{booking.bookingnumber}</p>
                              <p className="text-sm text-slate-400">{booking.hostelname || 'Guest House'}</p>
                              <p className="text-xs text-slate-500">{booking.purpose}</p>
                            </div>
                          </td>
                          <td 
                            className="p-4 cursor-pointer hover:bg-slate-700/30 transition-colors"
                            onClick={() => navigate(`/bookings/${booking.bookingid}`)}
                          >
                            <div className="flex items-center gap-3">
                              <Avatar name={guestName} size="sm" />
                              <div>
                                <p className="font-medium text-white hover:text-amber-400 transition-colors">{guestName}</p>
                                <p className="text-sm text-slate-400">{booking.numberofguests || 1} guest{(booking.numberofguests || 1) > 1 ? 's' : ''}</p>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <div>
                              <p className="text-white">{formatDate(booking.checkindate)}</p>
                              <p className="text-sm text-slate-400">to {formatDate(booking.checkoutdate)}</p>
                              <p className="text-xs text-slate-500">{nights} night{nights !== 1 ? 's' : ''}</p>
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
                              <p className="font-medium text-white">{formatCurrency(booking.totalamount)}</p>
                              <p className="text-xs text-slate-500">incl. tax</p>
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
                <div className="p-4 border-t border-slate-700/50">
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
