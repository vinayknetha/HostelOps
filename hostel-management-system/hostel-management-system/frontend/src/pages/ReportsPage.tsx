import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, PageHeader, Spinner, Icons
} from '../components/ui';
import { authFetch } from '../utils/authFetch';
import toast from 'react-hot-toast';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

interface DashboardData {
  totalBookings: number;
  confirmed: number;
  pending: number;
  cancelled: number;
  checkedIn: number;
  checkedOut: number;
  totalRevenue: number;
}

interface OccupancyItem {
  hostelName: string;
  totalRooms: number;
  totalBeds: number;
  occupied: number;
  occupancyRate: number;
}

interface RevenueMonthly {
  month: string;
  revenue: number;
  bookings: number;
}

interface RevenueData {
  totalRevenue: number;
  todayRevenue: number;
  byMethod: { method: string; total: number; count: number }[];
  monthlyTrend: RevenueMonthly[];
}

interface DepartmentItem {
  department: string;
  bookingCount: number;
  totalAmount: number;
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

const SimpleBarChart: React.FC<{ data: RevenueMonthly[]; maxValue: number }> = ({ data, maxValue }) => {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-neutral-400 dark:text-slate-500 text-sm">
        No revenue data yet
      </div>
    );
  }
  return (
    <div className="flex items-end justify-between gap-2 h-48">
      {data.map((item, index) => (
        <div key={index} className="flex-1 flex flex-col items-center gap-2">
          <div className="w-full flex flex-col items-center">
            <span className="text-xs text-neutral-500 mb-1">{formatCurrency(item.revenue)}</span>
            <div
              className="w-full bg-primary-500 rounded-t-lg transition-all hover:bg-primary-600"
              style={{ height: `${maxValue > 0 ? (item.revenue / maxValue) * 150 : 0}px`, minHeight: item.revenue > 0 ? '4px' : '0px' }}
            />
          </div>
          <div className="text-center">
            <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">{item.month}</span>
            <span className="block text-[10px] text-neutral-400 dark:text-neutral-500">{item.bookings} bookings</span>
          </div>
        </div>
      ))}
    </div>
  );
};

const OccupancyBars: React.FC<{ data: OccupancyItem[] }> = ({ data }) => {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-neutral-400 dark:text-slate-500 text-sm">
        No occupancy data
      </div>
    );
  }
  return (
    <div className="space-y-3 max-h-52 overflow-y-auto">
      {data.map((item) => (
        <div key={item.hostelName}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300 truncate mr-2">{item.hostelName}</span>
            <span className="text-sm text-neutral-500 whitespace-nowrap">{item.occupancyRate}% ({item.occupied}/{item.totalBeds})</span>
          </div>
          <div className="h-2 bg-neutral-100 dark:bg-neutral-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                item.occupancyRate >= 80 ? 'bg-red-500' : item.occupancyRate >= 50 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${item.occupancyRate}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

const ReportsPage: React.FC = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [occupancy, setOccupancy] = useState<OccupancyItem[]>([]);
  const [revenue, setRevenue] = useState<RevenueData | null>(null);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [dateRange, setDateRange] = useState('30days');
  const [exportType, setExportType] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dashRes, occRes, revRes, deptRes] = await Promise.all([
        authFetch('/api/v1/reports/dashboard'),
        authFetch('/api/v1/reports/occupancy/trend'),
        authFetch('/api/v1/reports/revenue'),
        authFetch('/api/v1/reports/bookings/by-department'),
      ]);

      if (dashRes.ok) {
        const d = await dashRes.json();
        setDashboard(d?.data || d);
      }
      if (occRes.ok) {
        const d = await occRes.json();
        setOccupancy(d?.data || []);
      }
      if (revRes.ok) {
        const d = await revRes.json();
        setRevenue(d?.data || d);
      }
      if (deptRes.ok) {
        const d = await deptRes.json();
        setDepartments(d?.data || []);
      }
    } catch (error) {
      console.error('Failed to load reports:', error);
      toast.error('Failed to load report data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExport = async (reportType: string) => {
    setExportType(reportType);
    try {
      const response = await authFetch(`/api/v1/reports/export/${reportType}`);
      if (!response.ok) {
        toast.error('Export failed');
        return;
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}-report-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`${reportType} report exported`);
    } catch (error) {
      toast.error('Export failed');
    } finally {
      setExportType(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  // Compute derived stats
  const totalOccupiedBeds = occupancy.reduce((s, o) => s + o.occupied, 0);
  const totalBeds = occupancy.reduce((s, o) => s + o.totalBeds, 0);
  const overallOccupancy = totalBeds > 0 ? Math.round((totalOccupiedBeds / totalBeds) * 100) : 0;
  const monthlyTrend = revenue?.monthlyTrend || [];
  const maxRevenue = monthlyTrend.length > 0 ? Math.max(...monthlyTrend.map(d => d.revenue)) : 0;
  const totalDeptBookings = departments.reduce((s, d) => s + d.bookingCount, 0);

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
            <div className="relative">
              <Button
                variant="outline"
                leftIcon={<Icons.Download className="w-4 h-4" />}
                onClick={() => {
                  const el = document.getElementById('export-dropdown');
                  if (el) el.classList.toggle('hidden');
                }}
              >
                Export
              </Button>
              <div id="export-dropdown" className="hidden absolute right-0 top-full mt-1 w-48 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg z-10 overflow-hidden">
                {[
                  { type: 'bookings', label: 'All Bookings' },
                  { type: 'revenue', label: 'Revenue Report' },
                  { type: 'occupancy', label: 'Occupancy Report' },
                  { type: 'departments', label: 'Department Report' },
                ].map(({ type, label }) => (
                  <button
                    key={type}
                    onClick={() => {
                      document.getElementById('export-dropdown')?.classList.add('hidden');
                      handleExport(type);
                    }}
                    disabled={exportType === type}
                    className="w-full text-left px-4 py-2.5 text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-50 flex items-center gap-2"
                  >
                    <Icons.FileText className="w-3.5 h-3.5" />
                    {exportType === type ? 'Exporting...' : label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        }
      />

      {/* Stats Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/50 rounded-xl flex items-center justify-center">
                <Icons.Calendar className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{dashboard?.totalBookings ?? 0}</p>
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
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">{overallOccupancy}%</p>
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
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">{formatCurrency(dashboard?.totalRevenue || revenue?.totalRevenue || 0)}</p>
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
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{dashboard?.pending ?? 0}</p>
                <p className="text-sm text-amber-600 dark:text-amber-500">Pending Approvals</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">Revenue Trend</h3>
                <span className="text-sm text-neutral-500">Last 6 months</span>
              </div>
              <SimpleBarChart data={monthlyTrend} maxValue={maxRevenue} />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">Occupancy by Guest House</h3>
                <span className="text-sm text-neutral-500">{occupancy.length} guest house{occupancy.length !== 1 ? 's' : ''}</span>
              </div>
              <OccupancyBars data={occupancy} />
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Department + Quick Stats */}
      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">Bookings by Department</h3>
              {departments.length === 0 ? (
                <div className="text-center py-8 text-neutral-400 dark:text-slate-500 text-sm">
                  No department data
                </div>
              ) : (
                <div className="space-y-4">
                  {departments.slice(0, 8).map((dept) => {
                    const pct = totalDeptBookings > 0 ? Math.round((dept.bookingCount / totalDeptBookings) * 100) : 0;
                    return (
                      <div key={dept.department}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{dept.department}</span>
                          <span className="text-sm text-neutral-500">{dept.bookingCount} bookings ({pct}%)</span>
                        </div>
                        <div className="h-2 bg-neutral-100 dark:bg-neutral-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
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
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">Quick Stats</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.LogIn className="w-4 h-4 text-green-600" />
                    <span className="text-sm text-neutral-500">Checked In</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{dashboard?.checkedIn ?? 0}</p>
                </div>
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.LogOut className="w-4 h-4 text-red-600" />
                    <span className="text-sm text-neutral-500">Checked Out</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{dashboard?.checkedOut ?? 0}</p>
                </div>
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.CheckCircle className="w-4 h-4 text-blue-600" />
                    <span className="text-sm text-neutral-500">Confirmed</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{dashboard?.confirmed ?? 0}</p>
                </div>
                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.IndianRupee className="w-4 h-4 text-purple-600" />
                    <span className="text-sm text-neutral-500">Today's Revenue</span>
                  </div>
                  <p className="text-2xl font-bold text-neutral-900 dark:text-white">{formatCurrency(revenue?.todayRevenue || 0)}</p>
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
