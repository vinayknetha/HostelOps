import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import {
  Card, CardContent, CardHeader, StatsCard, Badge, Avatar, Button, Spinner, PageHeader, cn, Icons
} from '../components/ui';
import { reportsService, bookingsService, DashboardStatsDto, OccupancyTrendDto, BookingDto } from '../services/api';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

// Mock data for development
const mockStats: DashboardStatsDto = {
  totalBookings: 156,
  activeBookings: 24,
  pendingApprovals: 8,
  checkInsToday: 5,
  checkOutsToday: 3,
  occupancyRate: 78.5,
  totalRevenue: 456780,
  todayRevenue: 12500,
};

const mockOccupancyTrend: OccupancyTrendDto[] = Array.from({ length: 14 }, (_, i) => ({
  date: new Date(Date.now() - (13 - i) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  occupancyRate: 65 + Math.random() * 25,
  totalRooms: 35,
  occupiedRooms: Math.floor(23 + Math.random() * 10),
}));

const mockRecentBookings: BookingDto[] = [
  { id: 1, bookingNumber: 'BK-20241201-0001', bookingType: 'Individual', status: 'CheckedIn', guestName: 'Dr. Amit Patel', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-01', checkOutDate: '2024-12-05', numberOfGuests: 1, totalAmount: 6000, taxAmount: 1080, discountAmount: 0, finalAmount: 7080, paymentStatus: 'Paid', createdAt: '2024-11-25' },
  { id: 2, bookingNumber: 'BK-20241201-0002', bookingType: 'Individual', status: 'Confirmed', guestName: 'Dr. Sarah Johnson', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-05', checkOutDate: '2024-12-10', numberOfGuests: 1, totalAmount: 9000, taxAmount: 1620, discountAmount: 0, finalAmount: 10620, paymentStatus: 'Paid', createdAt: '2024-11-20' },
  { id: 3, bookingNumber: 'BK-20241205-0001', bookingType: 'Individual', status: 'PendingApproval', guestName: 'Mr. Rahul Verma', hostelId: 3, hostelName: 'Guest House', checkInDate: '2024-12-10', checkOutDate: '2024-12-12', numberOfGuests: 1, totalAmount: 2400, taxAmount: 432, discountAmount: 0, finalAmount: 2832, paymentStatus: 'Pending', createdAt: '2024-12-01' },
];

const roomTypeDistribution = [
  { name: 'Standard Single', value: 10, color: '#3b82f6' },
  { name: 'Standard Double', value: 8, color: '#60a5fa' },
  { name: 'Deluxe Single', value: 5, color: '#93c5fd' },
  { name: 'Deluxe Double', value: 5, color: '#f59e0b' },
  { name: 'Suite', value: 2, color: '#fbbf24' },
];

const revenueData = Array.from({ length: 7 }, (_, i) => ({
  day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
  revenue: 10000 + Math.random() * 15000,
  bookings: 3 + Math.floor(Math.random() * 5),
}));

// Status badge helper
const getStatusBadge = (status: string) => {
  const statusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'info' | 'neutral'; label: string }> = {
    CheckedIn: { variant: 'success', label: 'Checked In' },
    Confirmed: { variant: 'info', label: 'Confirmed' },
    PendingApproval: { variant: 'warning', label: 'Pending' },
    CheckedOut: { variant: 'neutral', label: 'Checked Out' },
    Cancelled: { variant: 'error', label: 'Cancelled' },
  };
  const config = statusConfig[status] || { variant: 'neutral', label: status };
  return <Badge variant={config.variant} dot>{config.label}</Badge>;
};

// Format currency
const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

// Dashboard Page Component
const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStatsDto | null>(null);
  const [occupancyTrend, setOccupancyTrend] = useState<OccupancyTrendDto[]>([]);
  const [recentBookings, setRecentBookings] = useState<BookingDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<'7d' | '14d' | '30d'>('14d');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      // In production, these would be real API calls
      // const [statsData, trendData, bookingsData] = await Promise.all([
      //   reportsService.getDashboardStats(),
      //   reportsService.getOccupancyTrend(14),
      //   bookingsService.getAll({ page: 1, pageSize: 5 }),
      // ]);
      
      // Using mock data for demo
      await new Promise(resolve => setTimeout(resolve, 800));
      setStats(mockStats);
      setOccupancyTrend(mockOccupancyTrend);
      setRecentBookings(mockRecentBookings);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Spinner size="lg" />
          <p className="mt-4 text-neutral-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Page Header */}
      <PageHeader
        title="Dashboard"
        description="Welcome back! Here's what's happening with your hostels today."
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />}>
              Export Report
            </Button>
            <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
              New Booking
            </Button>
          </div>
        }
      />

      {/* Stats Grid */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Bookings"
          value={stats?.totalBookings || 0}
          change={12}
          changeLabel="vs last month"
          trend="up"
          icon={<Icons.CalendarDays className="w-6 h-6" />}
        />
        <StatsCard
          title="Active Bookings"
          value={stats?.activeBookings || 0}
          icon={<Icons.Users className="w-6 h-6" />}
        />
        <StatsCard
          title="Occupancy Rate"
          value={`${stats?.occupancyRate?.toFixed(1) || 0}%`}
          change={5.2}
          changeLabel="vs last week"
          trend="up"
          icon={<Icons.Building2 className="w-6 h-6" />}
        />
        <StatsCard
          title="Today's Revenue"
          value={formatCurrency(stats?.todayRevenue || 0)}
          change={-3}
          changeLabel="vs yesterday"
          trend="down"
          icon={<Icons.IndianRupee className="w-6 h-6" />}
        />
      </motion.div>

      {/* Quick Actions */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3 px-4 py-2 bg-warning-50 dark:bg-warning-900/20 rounded-lg">
                <div className="p-2 bg-warning-100 dark:bg-warning-900/30 rounded-lg">
                  <Icons.Clock className="w-5 h-5 text-warning-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-warning-800 dark:text-warning-200">
                    {stats?.pendingApprovals || 0} Pending Approvals
                  </p>
                  <p className="text-xs text-warning-600 dark:text-warning-400">Requires your attention</p>
                </div>
                <Button size="sm" variant="ghost" className="ml-2">
                  Review <Icons.ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </div>

              <div className="flex items-center gap-3 px-4 py-2 bg-success-50 dark:bg-success-900/20 rounded-lg">
                <div className="p-2 bg-success-100 dark:bg-success-900/30 rounded-lg">
                  <Icons.LogIn className="w-5 h-5 text-success-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-success-800 dark:text-success-200">
                    {stats?.checkInsToday || 0} Check-ins Today
                  </p>
                  <p className="text-xs text-success-600 dark:text-success-400">Expected arrivals</p>
                </div>
              </div>

              <div className="flex items-center gap-3 px-4 py-2 bg-info-50 dark:bg-info-900/20 rounded-lg">
                <div className="p-2 bg-info-100 dark:bg-info-900/30 rounded-lg">
                  <Icons.LogOut className="w-5 h-5 text-info-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-info-800 dark:text-info-200">
                    {stats?.checkOutsToday || 0} Check-outs Today
                  </p>
                  <p className="text-xs text-info-600 dark:text-info-400">Scheduled departures</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Occupancy Trend Chart */}
        <motion.div variants={itemVariants} className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Occupancy Trend</h3>
                  <p className="text-sm text-neutral-500">Room occupancy over time</p>
                </div>
                <div className="flex gap-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg p-1">
                  {(['7d', '14d', '30d'] as const).map((period) => (
                    <button
                      key={period}
                      onClick={() => setSelectedPeriod(period)}
                      className={cn(
                        'px-3 py-1 text-sm font-medium rounded-md transition-colors',
                        selectedPeriod === period
                          ? 'bg-white dark:bg-neutral-700 shadow-sm'
                          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
                      )}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={occupancyTrend}>
                    <defs>
                      <linearGradient id="occupancyGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 12 }}
                      tickFormatter={(value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      tickFormatter={(value) => `${value}%`}
                      domain={[0, 100]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'white',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      }}
                      formatter={(value: number) => [`${value.toFixed(1)}%`, 'Occupancy']}
                      labelFormatter={(label) => new Date(label).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                    />
                    <Area
                      type="monotone"
                      dataKey="occupancyRate"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill="url(#occupancyGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Room Distribution */}
        <motion.div variants={itemVariants}>
          <Card className="h-full">
            <CardHeader>
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Room Distribution</h3>
              <p className="text-sm text-neutral-500">By room type</p>
            </CardHeader>
            <CardContent>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={roomTypeDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {roomTypeDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'white',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 space-y-2">
                {roomTypeDistribution.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-neutral-600 dark:text-neutral-400">{item.name}</span>
                    </div>
                    <span className="font-medium">{item.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Revenue & Recent Bookings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Revenue */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Weekly Revenue</h3>
                  <p className="text-sm text-neutral-500">Last 7 days performance</p>
                </div>
                <Badge variant="success" dot>
                  {formatCurrency(stats?.totalRevenue || 0)} Total
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'white',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                      }}
                      formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                    />
                    <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Recent Bookings */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">Recent Bookings</h3>
                  <p className="text-sm text-neutral-500">Latest booking activity</p>
                </div>
                <Button variant="ghost" size="sm">
                  View All <Icons.ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-neutral-200 dark:divide-neutral-700">
                {recentBookings.map((booking) => (
                  <div key={booking.id} className="px-6 py-4 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <Avatar name={booking.guestName} size="sm" />
                        <div>
                          <p className="font-medium text-neutral-900 dark:text-neutral-100">
                            {booking.guestName}
                          </p>
                          <p className="text-sm text-neutral-500">
                            {booking.bookingNumber} • {booking.hostelName}
                          </p>
                          <p className="text-xs text-neutral-400 mt-1">
                            {new Date(booking.checkInDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} - {new Date(booking.checkOutDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        {getStatusBadge(booking.status)}
                        <p className="text-sm font-semibold mt-1">{formatCurrency(booking.finalAmount)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default DashboardPage;
