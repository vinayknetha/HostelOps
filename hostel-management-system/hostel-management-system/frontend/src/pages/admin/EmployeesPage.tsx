import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, Badge, PageHeader, Spinner, Icons, cn
} from '../../components/ui';
import toast from 'react-hot-toast';
import { authFetch } from '../../utils/authFetch';

interface Employee {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string | null;
  department: string | null;
  designation: string | null;
  employeeId: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  roles: Array<{ id: string; code: string; name: string }>;
  assignedHostel?: { id: string; name: string } | null;
  assignedHostelName?: string | null;
}

interface PaginationInfo {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

interface Hostel {
  hostelid: string;
  hostelname: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.03 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

const EmployeesPage: React.FC = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [stats, setStats] = useState<{ total: number; active: number; admins: number; hostelStaff: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Debounce searchQuery → debouncedSearch (400ms)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchQuery]);

  // Reset page to 1 whenever the resolved search term changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  // Main data-fetch effect — fires on page, filters, or resolved search term
  useEffect(() => {
    loadEmployees();
  }, [currentPage, roleFilter, statusFilter, debouncedSearch]);

  const loadEmployees = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        pageSize: pageSize.toString(),
      });
      
      if (debouncedSearch && debouncedSearch.length >= 3) params.append('search', debouncedSearch);
      if (roleFilter) params.append('role', roleFilter);
      if (statusFilter) params.append('isActive', statusFilter);

      const response = await authFetch(`/api/v1/users?${params}`);
      const data = await response.json();
      
      if (data.success) {
        setEmployees(data.data || []);
        setPagination(data.pagination || null);
        if (data.stats) setStats(data.stats);
      }
    } catch (error) {
      console.error('Failed to load employees:', error);
      toast.error('Failed to load employees');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = () => {
    setCurrentPage(1);
    loadEmployees();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const getRoleBadgeVariant = (roleCode: string): 'primary' | 'success' | 'warning' | 'error' | 'info' => {
    switch (roleCode) {
      case 'SUPER_ADMIN': return 'error';
      case 'TENANT_ADMIN': return 'warning';
      case 'HOSTEL_ADMIN': return 'primary';
      case 'WARDEN': return 'success';
      case 'CARETAKER': return 'info';
      default: return 'primary';
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading && employees.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner size="lg" />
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
      <PageHeader
        title="Employees"
        description="Manage employees and their roles within your organization"
        actions={
          <Button onClick={() => setShowAddModal(true)}>
            <Icons.UserPlus className="w-4 h-4 mr-2" />
            Add Employee
          </Button>
        }
      />

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Search by name, email, or employee ID..."
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>
            </div>
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setCurrentPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="">All Roles</option>
              <option value="TENANT_ADMIN">Tenant Admin</option>
              <option value="HOSTEL_ADMIN">Hostel Admin</option>
              <option value="WARDEN">Warden</option>
              <option value="CARETAKER">Caretaker</option>
              <option value="STAFF">Staff</option>
              <option value="DEPT_HEAD">Department Head</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="">All Status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
            <Button variant="outline" onClick={handleSearch}>
              <Icons.Search className="w-4 h-4 mr-2" />
              Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Icons.Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats?.total ?? pagination?.totalItems ?? employees.length}</p>
              <p className="text-sm text-slate-500">Total Employees</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <Icons.UserCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats?.active ?? employees.filter(e => e.isActive).length}</p>
              <p className="text-sm text-slate-500">Active</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <Icons.Shield className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
                {stats?.admins ?? employees.filter(e => e.roles.some(r => ['TENANT_ADMIN', 'HOSTEL_ADMIN'].includes(r.code))).length}
              </p>
              <p className="text-sm text-slate-500">Admins</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <Icons.UserCog className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white">
                {stats?.hostelStaff ?? employees.filter(e => e.roles.some(r => ['WARDEN', 'CARETAKER'].includes(r.code))).length}
              </p>
              <p className="text-sm text-slate-500">Hostel Staff</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Employees Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Employee</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Department</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Roles</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Hostel</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Last Login</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {employees.map((employee) => (
                  <motion.tr
                    key={employee.id}
                    variants={itemVariants}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white font-medium">
                          {employee.firstName?.[0]}{employee.lastName?.[0]}
                        </div>
                        <div>
                          <button
                            onClick={() => navigate(`/admin/employees/${employee.id}`)}
                            className="font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 hover:underline text-left cursor-pointer"
                          >
                            {employee.fullName}
                          </button>
                          <p className="text-sm text-slate-500">{employee.email}</p>
                          {employee.employeeId && (
                            <p className="text-xs text-slate-400 font-mono">{employee.employeeId}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-900 dark:text-white">{employee.department || '-'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {employee.roles.map((role) => (
                          <Badge key={role.id} variant={getRoleBadgeVariant(role.code)} size="sm">
                            {role.name || role.code}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {(employee.assignedHostelName || employee.assignedHostel) ? (
                        <span className="text-slate-900 dark:text-white">{employee.assignedHostelName || employee.assignedHostel?.name}</span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-slate-500">{formatDate(employee.lastLoginAt)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={employee.isActive ? 'success' : 'error'} size="sm">
                        {employee.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {employees.length === 0 && !isLoading && (
            <div className="text-center py-12">
              <Icons.Users className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-4" />
              <p className="text-slate-500">No employees found</p>
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, pagination.totalItems)} of {pagination.totalItems}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  <Icons.ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Page {currentPage} of {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.min(pagination.totalPages, p + 1))}
                  disabled={currentPage === pagination.totalPages}
                >
                  <Icons.ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Employee Modal */}
      {showAddModal && (
        <AddEmployeeModal
          onClose={() => setShowAddModal(false)}
          onSave={() => loadEmployees()}
        />
      )}
    </motion.div>
  );
};

/* ─── Add Employee Modal ─── */
const AddEmployeeModal: React.FC<{ onClose: () => void; onSave: () => void }> = ({ onClose, onSave }) => {
  const [formData, setFormData] = useState({
    email: '',
    firstname: '',
    lastname: '',
    phone: '',
    department: '',
    designation: '',
    hostelid: '',
    password: 'User@123',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [hostelSearch, setHostelSearch] = useState('');
  const [showHostelDropdown, setShowHostelDropdown] = useState(false);

  useEffect(() => {
    authFetch('/api/v1/hostels')
      .then(res => res.json())
      .then(jsonData => {
        const rawData = Array.isArray(jsonData) ? jsonData : (jsonData?.data?.items || jsonData?.data || []);
        setHostels(rawData.map((h: any) => ({
          hostelid: h.hostelid || h.id || '',
          hostelname: h.hostelname || h.name || h.hostelName || '',
        })));
      })
      .catch(err => console.error('Failed to fetch hostels:', err));
  }, []);

  const filteredHostels = hostels.filter(h =>
    (h.hostelname || '').toLowerCase().includes(hostelSearch.toLowerCase())
  );

  const handleSelectHostel = (hostel: Hostel) => {
    setFormData({ ...formData, hostelid: hostel.hostelid });
    setHostelSearch(hostel.hostelname);
    setShowHostelDropdown(false);
  };

  const handleSave = async () => {
    if (!formData.email || !formData.firstname) {
      toast.error('Email and First Name are required');
      return;
    }
    setIsSaving(true);
    try {
      const response = await authFetch('/api/v1/users', {
        method: 'POST',
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
          firstName: formData.firstname,
          lastName: formData.lastname,
          phone: formData.phone || null,
          department: formData.department || null,
          designation: formData.designation || null,
          assignedHostelId: formData.hostelid || null,
          roleCodes: [],
        }),
      });
      if (response.ok) {
        toast.success('Employee created successfully');
        onSave();
        onClose();
      } else {
        const err = await response.json();
        toast.error(err.error || 'Failed to create employee');
      }
    } catch {
      toast.error('Failed to create employee');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">Add New Employee</h2>
            <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg">
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email <span className="text-red-500">*</span></label>
            <input type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })}
              placeholder="user@nitc.ac.in"
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">First Name <span className="text-red-500">*</span></label>
              <input type="text" value={formData.firstname} onChange={e => setFormData({ ...formData, firstname: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Last Name</label>
              <input type="text" value={formData.lastname} onChange={e => setFormData({ ...formData, lastname: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input type="text" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Department</label>
              <input type="text" value={formData.department} onChange={e => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Designation</label>
              <input type="text" value={formData.designation} onChange={e => setFormData({ ...formData, designation: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
            </div>
          </div>
          <div className="relative">
            <label className="block text-sm font-medium mb-1">Assigned Hostel</label>
            <div className="relative">
              <input type="text" value={hostelSearch}
                onChange={e => { setHostelSearch(e.target.value); setShowHostelDropdown(true); if (!e.target.value) setFormData({ ...formData, hostelid: '' }); }}
                onFocus={() => setShowHostelDropdown(true)}
                placeholder="Search hostel..."
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
              <Icons.ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            </div>
            {showHostelDropdown && filteredHostels.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-neutral-700 border border-neutral-300 dark:border-neutral-600 rounded-lg shadow-lg max-h-48 overflow-auto">
                {filteredHostels.map(hostel => (
                  <button key={hostel.hostelid} type="button" onClick={() => handleSelectHostel(hostel)}
                    className={cn('w-full px-3 py-2 text-left hover:bg-neutral-100 dark:hover:bg-neutral-600 text-sm',
                      formData.hostelid === hostel.hostelid && 'bg-primary-50 dark:bg-primary-900/20')}>
                    {hostel.hostelname}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
            <p className="text-sm text-amber-700 dark:text-amber-400">
              <strong>Default Password:</strong> User@123 (user should change on first login)
            </p>
          </div>
        </div>

        <div className="p-6 border-t border-neutral-200 dark:border-neutral-700 flex gap-3 justify-end">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Creating...' : 'Create Employee'}
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

export default EmployeesPage;
