import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, PageHeader, Spinner, Icons
} from '../components/ui';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

interface DashboardStats {
  totalBookings: number;
  activeBookings: number;
  pendingApprovals: number;
  checkInsToday: number;
  checkOutsToday: number;
  occupancyRate: number;
  totalRevenue: number;
  todayRevenue: number;
}

interface OccupancyTrend {
  date: string;
  occupancyRate: number;
  totalRooms: number;
  occupiedRooms: number;
}

interface RevenueData {
  month: string;
  revenue: number;
  bookings: number;
}

interface DepartmentBooking {
  department: string;
  bookings: number;
  percentage: number;
}

const mockStats: DashboardStats = {
  totalBookings: 156,
  activeBookings: 12,
  pendingApprovals: 5,
  checkInsToday: 3,
  checkOutsToday: 2,
  occupancyRate: 68,
  totalRevenue: 485000,
  todayRevenue: 12500,
};

const mockOccupancyTrend: OccupancyTrend[] = [
  { date: '2024-11-25', occupancyRate: 55, totalRooms: 35, occupiedRooms: 19 },
  { date: '2024-11-26', occupancyRate: 60, totalRooms: 35, occupiedRooms: 21 },
  { date: '2024-11-27', occupancyRate: 65, totalRooms: 35, occupiedRooms: 23 },
  { date: '2024-11-28', occupancyRate: 72, totalRooms: 35, occupiedRooms: 25 },
  { date: '2024-11-29', occupancyRate: 80, totalRooms: 35, occupiedRooms: 28 },
  { date: '2024-11-30', occupancyRate: 75, totalRooms: 35, occupiedRooms: 26 },
  { date: '2024-12-01', occupancyRate: 68, totalRooms: 35, occupiedRooms: 24 },
];

const mockRevenueData: RevenueData[] = [
  { month: 'Jul', revenue: 45000, bookings: 18 },
  { month: 'Aug', revenue: 52000, bookings: 22 },
  { month: 'Sep', revenue: 48000, bookings: 20 },
  { month: 'Oct', revenue: 62000, bookings: 28 },
  { month: 'Nov', revenue: 78000, bookings: 35 },
  { month: 'Dec', revenue: 85000, bookings: 33 },
];

const mockDepartmentBookings: DepartmentBooking[] = [
  { department: 'CSE', bookings: 45, percentage: 29 },
  { department: 'ECE', bookings: 32, percentage: 21 },
  { department: 'Mechanical', bookings: 28, percentage: 18 },
  { department: 'Civil', bookings: 22, percentage: 14 },
  { department: 'T&P', bookings: 18, percentage: 12 },
  { department: 'Others', bookings: 11, percentage: 7 },
];

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

const SimpleBarChart: React.FC<{ data: RevenueData[]; maxValue: number }> = ({ data, maxValue }) => {
  return (
    <div className="flex items-end justify-between gap-2 h-48">
      {data.map((item, index) => (
        <div key={index} className="flex-1 flex flex-col items-center gap-2">
          <div className="w-full flex flex-col items-center">
            <span className="text-xs text-neutral-500 mb-1">{formatCurrency(item.revenue)}</span>
            <div
              className="w-full bg-primary-500 rounded-t-lg transition-all hover:bg-primary-600"
              style={{ height: `${(item.revenue / maxValue) * 150}px` }}
            />
          </div>
          <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">{item.month}</span>
        </div>
      ))}
    </div>
  );
};

const SimpleLineChart: React.FC<{ data: OccupancyTrend[] }> = ({ data }) => {
  const maxRate = Math.max(...data.map(d => d.occupancyRate));
  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * 100;
    const y = 100 - (d.occupancyRate / maxRate) * 80;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="relative h-48">
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-primary-500"
          points={points}
        />
        {data.map((d, i) => {
          const x = (i / (data.length - 1)) * 100;
          const y = 100 - (d.occupancyRate / maxRate) * 80;
          return (
            <circle key={i} cx={x} cy={y} r="2" className="fill-primary-500" />
          );
        })}
      </svg>
      <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-neutral-500">
        {data.map((d, i) => (
          <span key={i}>{new Date(d.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
        ))}
      </div>
    </div>
  );
};

const ReportsPage: React.FC = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [dateRange, setDateRange] = useState('30days');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setStats(mockStats);
    } catch (error) {
      console.error('Failed to load reports:', error);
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

  const maxRevenue = Math.max(...mockRevenueData.map(d => d.revenue));

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="View booking statistics, revenue reports, and occupancy trends"
        actions={
          <div className="flex items-center gap-3">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
            >
              <option value="7days">Last 7 Days</option>
              <option value="30days">Last 30 Days</option>
              <option value="90days">Last 90 Days</option>
              <option value="year">This Year</option>
            </select>
            <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />}>
              Export Report
            </Button>
          </div>
        }
      />

      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/50 rounded-xl flex items-center justify-center">
                <Icons.Calendar className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{stats?.totalBookings}</p>
                <p className="text-sm text-blue-600 dark:text-blue-500">Total Bookings</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-green-100 dark:bg-green-900/50 rounded-xl flex items-center justify-center">
                <Icons.TrendingUp className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">{stats?.occupancyRate}%</p>
                <p className="text-sm text-green-600 dark:text-green-500">Occupancy Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border-purple-200 dark:border-purple-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/50 rounded-xl flex items-center justify-center">
                <Icons.CreditCard className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">{formatCurrency(stats?.totalRevenue || 0)}</p>
                <p className="text-sm text-purple-600 dark:text-purple-500">Total Revenue</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/50 rounded-xl flex items-center justify-center">
                <Icons.Clock className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{stats?.pendingApprovals}</p>
                <p className="text-sm text-amber-600 dark:text-amber-500">Pending Approvals</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">Revenue Trend</h3>
                <span className="text-sm text-neutral-500">Last 6 months</span>
              </div>
              <SimpleBarChart data={mockRevenueData} maxValue={maxRevenue} />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">Occupancy Trend</h3>
                <span className="text-sm text-neutral-500">Last 7 days</span>
              </div>
              <SimpleLineChart data={mockOccupancyTrend} />
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">Bookings by Department</h3>
              <div className="space-y-4">
                {mockDepartmentBookings.map((dept) => (
                  <div key={dept.department}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{dept.department}</span>
                      <span className="text-sm text-neutral-500">{dept.bookings} bookings ({dept.percentage}%)</span>
                    </div>
                    <div className="h-2 bg-neutral-100 dark:bg-neutral-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary-500 rounded-full transition-all"
                        style={{ width: `${dept.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">Quick Stats</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.LogIn className="w-4 h-4 text-green-600" />
                    <span className="text-sm text-neutral-500">Check-ins Today</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats?.checkInsToday}</p>
                </div>
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.LogOut className="w-4 h-4 text-red-600" />
                    <span className="text-sm text-neutral-500">Check-outs Today</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats?.checkOutsToday}</p>
                </div>
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.Activity className="w-4 h-4 text-blue-600" />
                    <span className="text-sm text-neutral-500">Active Bookings</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{stats?.activeBookings}</p>
                </div>
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.IndianRupee className="w-4 h-4 text-purple-600" />
                    <span className="text-sm text-neutral-500">Today's Revenue</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{formatCurrency(stats?.todayRevenue || 0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default ReportsPage;
