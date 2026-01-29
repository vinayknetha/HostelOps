import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import {
  Card, CardContent, CardHeader, StatsCard, Badge, Avatar, Button, Spinner, PageHeader, Icons
} from '../components/ui';
import { useAuthStore } from '../store';
import { authFetch } from '../utils/authFetch';

interface DashboardStats {
  bookings: {
    total: string;
    pending: string;
    confirmed: string;
    checked_in: string;
    completed: string;
  };
  rooms: {
    total: string;
    available: string;
    occupied: string;
  };
  guests: {
    total: string;
  };
  revenue: {
    total: string;
  };
}

interface RecentBooking {
  bookingid: string;
  bookingnumber: string;
  status: string;
  checkindate: string;
  checkoutdate: string;
  totalamount: number;
  createdat: string;
  guest_firstname: string;
  guest_lastname: string;
  hostelname: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const roomTypeDistribution = [
  { name: 'Standard', value: 40, color: '#3b82f6' },
  { name: 'Deluxe', value: 30, color: '#60a5fa' },
  { name: 'Suite', value: 20, color: '#f59e0b' },
  { name: 'VIP', value: 10, color: '#fbbf24' },
];

const getStatusBadge = (status: string) => {
  const statusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'info' | 'neutral'; label: string }> = {
    'Checked In': { variant: 'success', label: 'Checked In' },
    'Confirmed': { variant: 'info', label: 'Confirmed' },
    'Pending': { variant: 'warning', label: 'Pending' },
    'Completed': { variant: 'neutral', label: 'Completed' },
    'Cancelled': { variant: 'error', label: 'Cancelled' },
  };
  const config = statusConfig[status] || { variant: 'neutral' as const, label: status };
  return <Badge variant={config.variant} dot>{config.label}</Badge>;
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
  });
};

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, hasAnyRole } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentBookings, setRecentBookings] = useState<RecentBooking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hostelName, setHostelName] = useState<string | null>(null);

  const isWarden = hasAnyRole(['WARDEN', 'CARETAKER']);
  const hostelId = isWarden ? user?.hostelId : null;

  useEffect(() => {
    loadDashboardData();
  }, [hostelId]);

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

  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      const queryParam = hostelId ? `?hostelId=${hostelId}` : '';
      const [statsResponse, bookingsResponse] = await Promise.all([
        authFetch(`/api/v1/dashboard/stats${queryParam}`),
        authFetch(`/api/v1/dashboard/recent-bookings${queryParam}`),
      ]);

      const statsData = await statsResponse.json();
      const bookingsData = await bookingsResponse.json();

      // Handle wrapped responses { success: true, data: ... }
      setStats(statsData?.data || statsData);
      const bookings = Array.isArray(bookingsData) ? bookingsData : (bookingsData?.data || []);
      setRecentBookings(bookings);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  const totalBookings = parseInt(stats?.bookings?.total || '0');
  const pendingApprovals = parseInt(stats?.bookings?.pending || '0');
  const totalRooms = parseInt(stats?.rooms?.total || '0');
  const availableRooms = parseInt(stats?.rooms?.available || '0');
  const occupancyRate = totalRooms > 0 ? ((totalRooms - availableRooms) / totalRooms) * 100 : 0;
  const totalRevenue = parseFloat(stats?.revenue?.total || '0');
  const totalGuests = parseInt(stats?.guests?.total || '0');

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title={hostelName ? `${hostelName} Dashboard` : "Dashboard"}
        description={hostelName 
          ? `Overview of ${hostelName} operations.`
          : "Welcome back! Here's an overview of your hostel operations."
        }
      />

      <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Total Bookings"
          value={totalBookings.toString()}
          icon={<Icons.Calendar className="w-5 h-5" />}
          change={pendingApprovals}
          changeLabel="pending"
          className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20"
        />
        <StatsCard
          title="Pending Approvals"
          value={pendingApprovals.toString()}
          icon={<Icons.Clock className="w-5 h-5" />}
          className="bg-gradient-to-br from-amber-500/10 to-amber-600/5 border-amber-500/20"
        />
        <StatsCard
          title="Occupancy Rate"
          value={`${occupancyRate.toFixed(1)}%`}
          icon={<Icons.Home className="w-5 h-5" />}
          changeLabel={`${totalRooms - availableRooms} of ${totalRooms} rooms occupied`}
          className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20"
        />
        <StatsCard
          title="Total Revenue"
          value={formatCurrency(totalRevenue)}
          icon={<Icons.DollarSign className="w-5 h-5" />}
          className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20"
        />
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-3">
        <motion.div variants={itemVariants} className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Recent Bookings</h3>
                <Button variant="ghost" size="sm" onClick={() => navigate('/bookings')}>
                  View All
                  <Icons.ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {recentBookings.length === 0 ? (
                <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                  <Icons.Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No bookings yet</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => navigate('/newbooking')}>
                    Create First Booking
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-700/50">
                  {recentBookings.slice(0, 5).map((booking, index) => {
                    const guestName = `${booking.guest_firstname || ''} ${booking.guest_lastname || ''}`.trim() || 'Guest';
                    return (
                      <div key={booking.bookingid || `booking-${index}`} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Avatar name={guestName} size="sm" />
                            <div>
                              <p className="font-medium text-slate-900 dark:text-white">{guestName}</p>
                              <p className="text-sm text-slate-500 dark:text-slate-400">
                                {booking.bookingnumber} • {booking.hostelname || 'Guest House'}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            {getStatusBadge(booking.status)}
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                              {formatDate(booking.checkindate)} - {formatDate(booking.checkoutdate)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Room Distribution</h3>
            </CardHeader>
            <CardContent>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={roomTypeDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={70}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {roomTypeDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#ffffff',
                      }}
                      itemStyle={{
                        color: '#ffffff',
                      }}
                      labelStyle={{
                        color: '#ffffff',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {roomTypeDistribution.map((item) => (
                  <div key={item.name} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-slate-600 dark:text-slate-400">{item.name}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <motion.div variants={itemVariants} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Quick Stats</h3>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-slate-100 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-transparent">
                <p className="text-slate-600 dark:text-slate-400 text-sm">Total Guests</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{totalGuests}</p>
              </div>
              <div className="p-4 bg-slate-100 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-transparent">
                <p className="text-slate-600 dark:text-slate-400 text-sm">Available Rooms</p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{availableRooms}</p>
              </div>
              <div className="p-4 bg-slate-100 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-transparent">
                <p className="text-slate-600 dark:text-slate-400 text-sm">Confirmed</p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats?.bookings?.confirmed || 0}</p>
              </div>
              <div className="p-4 bg-slate-100 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-transparent">
                <p className="text-slate-600 dark:text-slate-400 text-sm">Checked In</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">{stats?.bookings?.checked_in || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Quick Actions</h3>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-auto py-4 flex-col gap-2"
                onClick={() => navigate('/newbooking')}
              >
                <Icons.Plus className="w-5 h-5" />
                <span>New Booking</span>
              </Button>
              <Button
                variant="outline"
                className="h-auto py-4 flex-col gap-2"
                onClick={() => navigate('/approvals')}
              >
                <Icons.CheckCircle className="w-5 h-5" />
                <span>Approvals</span>
              </Button>
              <Button
                variant="outline"
                className="h-auto py-4 flex-col gap-2"
                onClick={() => navigate('/guests')}
              >
                <Icons.Users className="w-5 h-5" />
                <span>Guests</span>
              </Button>
              <Button
                variant="outline"
                className="h-auto py-4 flex-col gap-2"
                onClick={() => navigate('/rooms')}
              >
                <Icons.Home className="w-5 h-5" />
                <span>Rooms</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
};

export default DashboardPage;
