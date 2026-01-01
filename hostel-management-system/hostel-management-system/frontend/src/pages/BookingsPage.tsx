import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card, CardContent, CardHeader, Button, Badge, Avatar, Input,
  SearchInput, Pagination, PageHeader, EmptyState, Spinner, cn, Icons
} from '../components/ui';
import { bookingsService, BookingDto, PagedResponse } from '../services/api';

// Animation variants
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

// Mock data for development
const mockBookings: BookingDto[] = [
  { id: 1, bookingNumber: 'BK-20241201-0001', bookingType: 'Individual', status: 'CheckedIn', guestName: 'Dr. Amit Patel', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-01', checkOutDate: '2024-12-05', numberOfGuests: 1, purpose: 'Tech Symposium', totalAmount: 6000, taxAmount: 1080, discountAmount: 0, finalAmount: 7080, paymentStatus: 'Paid', createdAt: '2024-11-25' },
  { id: 2, bookingNumber: 'BK-20241201-0002', bookingType: 'Individual', status: 'CheckedIn', guestName: 'Dr. Sarah Johnson', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-01', checkOutDate: '2024-12-06', numberOfGuests: 1, purpose: 'Research Collaboration', totalAmount: 9000, taxAmount: 1620, discountAmount: 0, finalAmount: 10620, paymentStatus: 'Paid', createdAt: '2024-11-20' },
  { id: 3, bookingNumber: 'BK-20241201-0003', bookingType: 'Individual', status: 'Confirmed', guestName: 'Mr. Rahul Verma', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-05', checkOutDate: '2024-12-07', numberOfGuests: 1, purpose: 'Recruitment', totalAmount: 2400, taxAmount: 432, discountAmount: 0, finalAmount: 2832, paymentStatus: 'Paid', createdAt: '2024-11-28' },
  { id: 4, bookingNumber: 'BK-20241201-0004', bookingType: 'Individual', status: 'Confirmed', guestName: 'Prof. Kenji Tanaka', hostelId: 4, hostelName: 'VIP Suite', checkInDate: '2024-12-10', checkOutDate: '2024-12-14', numberOfGuests: 1, purpose: 'Lecture Series', totalAmount: 20000, taxAmount: 3600, discountAmount: 0, finalAmount: 23600, paymentStatus: 'Paid', createdAt: '2024-11-15' },
  { id: 5, bookingNumber: 'BK-20241205-0001', bookingType: 'Individual', status: 'PendingApproval', guestName: 'Ms. Priyanka Reddy', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-15', checkOutDate: '2024-12-17', numberOfGuests: 1, purpose: 'Family Visit', totalAmount: 2400, taxAmount: 432, discountAmount: 0, finalAmount: 2832, paymentStatus: 'Pending', currentApprovalLevel: 2, createdAt: '2024-12-03' },
  { id: 6, bookingNumber: 'BK-20241205-0002', bookingType: 'Individual', status: 'PendingApproval', guestName: 'Dr. Michael Chen', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-20', checkOutDate: '2024-12-22', numberOfGuests: 2, purpose: 'Conference', totalAmount: 4800, taxAmount: 864, discountAmount: 0, finalAmount: 5664, paymentStatus: 'Pending', currentApprovalLevel: 1, createdAt: '2024-12-04' },
  { id: 7, bookingNumber: 'BK-20241120-0001', bookingType: 'Individual', status: 'CheckedOut', guestName: 'Dr. Anita Sharma', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-11-20', checkOutDate: '2024-11-23', numberOfGuests: 1, purpose: 'Workshop', totalAmount: 3600, taxAmount: 648, discountAmount: 0, finalAmount: 4248, paymentStatus: 'Paid', createdAt: '2024-11-10' },
  { id: 8, bookingNumber: 'BK-20241115-0001', bookingType: 'Individual', status: 'Cancelled', guestName: 'Mr. John Smith', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-11-25', checkOutDate: '2024-11-27', numberOfGuests: 1, purpose: 'Interview', totalAmount: 2400, taxAmount: 432, discountAmount: 0, finalAmount: 2832, paymentStatus: 'Refunded', createdAt: '2024-11-05' },
];

// Status configuration
const statusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'info' | 'neutral'; label: string; icon: React.ReactNode }> = {
  CheckedIn: { variant: 'success', label: 'Checked In', icon: <Icons.LogIn className="w-3 h-3" /> },
  Confirmed: { variant: 'info', label: 'Confirmed', icon: <Icons.CheckCircle className="w-3 h-3" /> },
  PendingApproval: { variant: 'warning', label: 'Pending Approval', icon: <Icons.Clock className="w-3 h-3" /> },
  CheckedOut: { variant: 'neutral', label: 'Checked Out', icon: <Icons.LogOut className="w-3 h-3" /> },
  Cancelled: { variant: 'error', label: 'Cancelled', icon: <Icons.XCircle className="w-3 h-3" /> },
  Rejected: { variant: 'error', label: 'Rejected', icon: <Icons.XCircle className="w-3 h-3" /> },
};

const paymentStatusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'neutral'; label: string }> = {
  Paid: { variant: 'success', label: 'Paid' },
  Pending: { variant: 'warning', label: 'Pending' },
  Refunded: { variant: 'neutral', label: 'Refunded' },
  Failed: { variant: 'error', label: 'Failed' },
};

// Format currency helper
const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

// Format date helper
const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

// Calculate nights helper
const calculateNights = (checkIn: string, checkOut: string) => {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
};

// Filter tabs
const filterTabs = [
  { key: 'all', label: 'All Bookings', count: 156 },
  { key: 'active', label: 'Active', count: 24, status: ['CheckedIn', 'Confirmed'] },
  { key: 'pending', label: 'Pending Approval', count: 8, status: ['PendingApproval'] },
  { key: 'completed', label: 'Completed', count: 112, status: ['CheckedOut'] },
  { key: 'cancelled', label: 'Cancelled', count: 12, status: ['Cancelled', 'Rejected'] },
];

// Bookings Page Component
const BookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const [activeFilter, setActiveFilter] = useState(searchParams.get('status') || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBookings, setSelectedBookings] = useState<number[]>([]);

  useEffect(() => {
    loadBookings();
  }, [activeFilter, currentPage, searchQuery]);

  const loadBookings = async () => {
    setIsLoading(true);
    try {
      // In production: const response = await bookingsService.getAll({ page: currentPage, pageSize, status: activeFilter !== 'all' ? activeFilter : undefined });
      await new Promise(resolve => setTimeout(resolve, 500));
      
      let filteredBookings = [...mockBookings];
      
      // Apply status filter
      const tab = filterTabs.find(t => t.key === activeFilter);
      if (tab?.status) {
        filteredBookings = filteredBookings.filter(b => tab.status?.includes(b.status));
      }
      
      // Apply search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        filteredBookings = filteredBookings.filter(b => 
          b.bookingNumber.toLowerCase().includes(query) ||
          b.guestName?.toLowerCase().includes(query) ||
          b.hostelName?.toLowerCase().includes(query)
        );
      }
      
      setBookings(filteredBookings);
      setTotalCount(filteredBookings.length);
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
      setSelectedBookings(bookings.map(b => b.id));
    }
  };

  const handleSelectBooking = (id: number) => {
    if (selectedBookings.includes(id)) {
      setSelectedBookings(selectedBookings.filter(i => i !== id));
    } else {
      setSelectedBookings([...selectedBookings, id]);
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Page Header */}
      <PageHeader
        title="Bookings"
        description="Manage all guest bookings and reservations"
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Bookings' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />}>
              Export
            </Button>
            <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />} onClick={() => navigate('/bookings/new')}>
              New Booking
            </Button>
          </div>
        }
      />

      {/* Filters and Search */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              {/* Filter tabs */}
              <div className="flex items-center gap-1 overflow-x-auto pb-2 lg:pb-0">
                {filterTabs.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => handleFilterChange(tab.key)}
                    className={cn(
                      'px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors',
                      activeFilter === tab.key
                        ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    )}
                  >
                    {tab.label}
                    <span className={cn(
                      'ml-2 px-1.5 py-0.5 text-xs rounded-full',
                      activeFilter === tab.key
                        ? 'bg-primary-200 dark:bg-primary-800 text-primary-800 dark:text-primary-200'
                        : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
                    )}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Search and filters */}
              <div className="flex items-center gap-3 ml-auto">
                <SearchInput
                  placeholder="Search bookings..."
                  className="w-64"
                  onSearch={handleSearch}
                />
                <Button variant="ghost" size="sm" leftIcon={<Icons.SlidersHorizontal className="w-4 h-4" />}>
                  Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Bookings List */}
      <motion.div variants={itemVariants}>
        {isLoading ? (
          <Card>
            <div className="p-8 flex items-center justify-center">
              <Spinner size="lg" />
            </div>
          </Card>
        ) : bookings.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Icons.CalendarX className="w-full h-full" />}
              title="No bookings found"
              description="Try adjusting your filters or create a new booking."
              action={
                <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
                  Create Booking
                </Button>
              }
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            {/* Bulk actions bar */}
            {selectedBookings.length > 0 && (
              <div className="px-6 py-3 bg-primary-50 dark:bg-primary-900/20 border-b border-primary-100 dark:border-primary-800 flex items-center gap-4">
                <span className="text-sm font-medium text-primary-700 dark:text-primary-300">
                  {selectedBookings.length} selected
                </span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost">Approve All</Button>
                  <Button size="sm" variant="ghost">Export Selected</Button>
                  <Button size="sm" variant="ghost" className="text-error-600">Cancel Selected</Button>
                </div>
              </div>
            )}

            {/* Table header */}
            <div className="px-6 py-3 bg-neutral-50 dark:bg-neutral-800/50 border-b border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-4">
                <input
                  type="checkbox"
                  checked={selectedBookings.length === bookings.length}
                  onChange={handleSelectAll}
                  className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                />
                <div className="flex-1 grid grid-cols-12 gap-4 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  <div className="col-span-3">Booking</div>
                  <div className="col-span-2">Guest</div>
                  <div className="col-span-2">Dates</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-2">Amount</div>
                  <div className="col-span-1">Actions</div>
                </div>
              </div>
            </div>

            {/* Table body */}
            <div className="divide-y divide-neutral-200 dark:divide-neutral-700">
              {bookings.map((booking) => {
                const status = statusConfig[booking.status] || statusConfig.Confirmed;
                const paymentStatus = paymentStatusConfig[booking.paymentStatus] || paymentStatusConfig.Pending;
                const nights = calculateNights(booking.checkInDate, booking.checkOutDate);
                const isSelected = selectedBookings.includes(booking.id);

                return (
                  <motion.div
                    key={booking.id}
                    variants={itemVariants}
                    className={cn(
                      'px-6 py-4 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors cursor-pointer',
                      isSelected && 'bg-primary-50/50 dark:bg-primary-900/10'
                    )}
                    onClick={() => navigate(`/bookings/${booking.id}`)}
                  >
                    <div className="flex items-center gap-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleSelectBooking(booking.id);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                      />
                      <div className="flex-1 grid grid-cols-12 gap-4 items-center">
                        {/* Booking info */}
                        <div className="col-span-3">
                          <p className="font-semibold text-neutral-900 dark:text-white">
                            {booking.bookingNumber}
                          </p>
                          <p className="text-sm text-neutral-500">{booking.hostelName}</p>
                          <p className="text-xs text-neutral-400 mt-1">{booking.purpose}</p>
                        </div>

                        {/* Guest */}
                        <div className="col-span-2 flex items-center gap-2">
                          <Avatar name={booking.guestName} size="sm" />
                          <div>
                            <p className="text-sm font-medium text-neutral-900 dark:text-white">
                              {booking.guestName}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {booking.numberOfGuests} guest{booking.numberOfGuests > 1 ? 's' : ''}
                            </p>
                          </div>
                        </div>

                        {/* Dates */}
                        <div className="col-span-2">
                          <p className="text-sm text-neutral-900 dark:text-white">
                            {formatDate(booking.checkInDate)}
                          </p>
                          <p className="text-xs text-neutral-500">
                            to {formatDate(booking.checkOutDate)}
                          </p>
                          <p className="text-xs text-neutral-400 mt-1">
                            {nights} night{nights > 1 ? 's' : ''}
                          </p>
                        </div>

                        {/* Status */}
                        <div className="col-span-2 space-y-1">
                          <Badge variant={status.variant} dot>
                            {status.label}
                          </Badge>
                          <div>
                            <Badge variant={paymentStatus.variant} size="sm">
                              {paymentStatus.label}
                            </Badge>
                          </div>
                        </div>

                        {/* Amount */}
                        <div className="col-span-2">
                          <p className="font-semibold text-neutral-900 dark:text-white">
                            {formatCurrency(booking.finalAmount)}
                          </p>
                          <p className="text-xs text-neutral-500">
                            incl. {formatCurrency(booking.taxAmount)} tax
                          </p>
                        </div>

                        {/* Actions */}
                        <div className="col-span-1 flex items-center justify-end gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/bookings/${booking.id}`);
                            }}
                            className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-500"
                          >
                            <Icons.Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              // Open actions menu
                            }}
                            className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-500"
                          >
                            <Icons.MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-neutral-500">
                    Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalCount)} of {totalCount} bookings
                  </p>
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                </div>
              </div>
            )}
          </Card>
        )}
      </motion.div>
    </motion.div>
  );
};

export default BookingsPage;
