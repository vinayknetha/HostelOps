import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, SearchInput, Avatar,
  PageHeader, Spinner, EmptyState, Pagination, cn, Icons
} from '../components/ui';
import { UserDto } from '../services/api';
import toast from 'react-hot-toast';
import { authFetch } from '../utils/authFetch';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

interface ExtendedUserDto extends UserDto {
  userid?: string;
  isActive: boolean;
  isactive?: boolean;
  createdAt: string;
  createdat?: string;
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const roleColors: Record<string, string> = {
  SuperAdmin: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  HostelAdmin: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  Manager: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  Staff: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  Faculty: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  Approver: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  AccountsOfficer: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
};

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isValidPhone = (value: string) => /^\d{10}$/.test(value);

const UserDetailsModal: React.FC<{ 
  user: ExtendedUserDto | null; 
  onClose: () => void;
  onEdit: (user: ExtendedUserDto) => void;
  onRefresh: () => void;
}> = ({ user, onClose, onEdit, onRefresh }) => {
  if (!user) return null;
  const isActive = user.isActive ?? user.isactive ?? true;
  const createdAt = user.createdAt || user.createdat || '';

  const handleToggleStatus = async () => {
    try {
      const userId = user.userid || user.id;
      const action = isActive ? 'deactivate' : 'activate';
      const response = await authFetch(`/api/v1/users/${userId}/${action}`, {
        method: 'POST',
      });
      if (response.ok) {
        toast.success(isActive ? 'User deactivated' : 'User activated');
        onRefresh();
        onClose();
      } else {
        toast.error('Failed to update user status');
      }
    } catch (error) {
      toast.error('Failed to update user status');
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
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={user.displayName} size="lg" />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-neutral-900 dark:text-white">{user.displayName}</h2>
                  {isActive ? (
                    <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-600 text-xs rounded-full">Active</span>
                  ) : (
                    <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-600 text-xs rounded-full">Inactive</span>
                  )}
                </div>
                <p className="text-neutral-500">{user.designation}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors">
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Email</p>
              <p className="font-medium text-sm">{user.email}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Phone</p>
              <p className="font-medium text-sm">{user.phone || 'N/A'}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Department</p>
              <p className="font-medium text-sm">{user.department || 'N/A'}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Joined</p>
              <p className="font-medium text-sm">{createdAt ? formatDate(createdAt) : 'N/A'}</p>
            </div>
          </div>

          <div>
            <h4 className="font-medium mb-2">Assigned Roles</h4>
            <div className="flex flex-wrap gap-2">
              {user.roles?.map((role) => (
                <span key={role} className={cn('px-3 py-1 text-sm rounded-full font-medium', roleColors[role] || 'bg-neutral-100 text-neutral-700')}>
                  {role}
                </span>
              ))}
            </div>
          </div>
          
          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1" onClick={() => onEdit(user)}>
              <Icons.Edit className="w-4 h-4 mr-2" />
              Edit User
            </Button>
            <Button variant="outline">
              <Icons.Key className="w-4 h-4 mr-2" />
              Reset Password
            </Button>
            {isActive ? (
              <Button variant="ghost" className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20" onClick={handleToggleStatus}>
                <Icons.UserX className="w-4 h-4" />
              </Button>
            ) : (
              <Button variant="ghost" className="text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20" onClick={handleToggleStatus}>
                <Icons.UserCheck className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

interface Hostel {
  hostelid: string;
  hostelname: string;
}

const EditUserModal: React.FC<{
  user: ExtendedUserDto | null;
  onClose: () => void;
  onSave: () => void;
}> = ({ user, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    firstname: user?.firstName || '',
    lastname: user?.lastName || '',
    phone: user?.phone || '',
    department: user?.department || '',
    designation: user?.designation || '',
    hostelid: (user as any)?.hostelid || '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [hostelSearch, setHostelSearch] = useState('');
  const [showHostelDropdown, setShowHostelDropdown] = useState(false);

  useEffect(() => {
    const fetchHostels = async () => {
      try {
        const response = await authFetch('/api/v1/hostels');
        const jsonData = await response.json();
        // Handle wrapped responses
        const rawData = Array.isArray(jsonData) ? jsonData : (jsonData?.data?.items || jsonData?.data || []);
        const mapped = rawData.map((h: any) => ({
          hostelid: h.hostelid || h.id || '',
          hostelname: h.hostelname || h.name || h.hostelName || '',
        }));
        setHostels(mapped);
        if ((user as any)?.hostelid) {
          const currentHostel = mapped.find((h: Hostel) => h.hostelid === (user as any).hostelid);
          if (currentHostel) {
            setHostelSearch(currentHostel.hostelname);
          }
        }
      } catch (error) {
        console.error('Failed to fetch hostels:', error);
      }
    };
    fetchHostels();
  }, [user]);

  const filteredHostels = hostels.filter(h => 
    (h.hostelname || '').toLowerCase().includes(hostelSearch.toLowerCase())
  );

  if (!user) return null;

  const handleSelectHostel = (hostel: Hostel) => {
    setFormData({ ...formData, hostelid: hostel.hostelid });
    setHostelSearch(hostel.hostelname);
    setShowHostelDropdown(false);
  };

  const handleSave = async () => {
    const firstName = formData.firstname.trim();
    const phone = formData.phone.trim();

    if (!firstName) {
      toast.error('First Name is required');
      return;
    }
    if (phone && !isValidPhone(phone)) {
      toast.error('Phone number must be exactly 10 digits');
      return;
    }

    setIsSaving(true);
    try {
      const userId = user.userid || user.id;
      const payload = {
        firstName,
        lastName: formData.lastname.trim(),
        phone: phone || null,
        department: formData.department.trim() || null,
        designation: formData.designation.trim() || null,
        assignedHostelId: formData.hostelid || null,
      };
      const response = await authFetch(`/api/v1/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        toast.success('User updated successfully');
        onSave();
        onClose();
      } else {
        toast.error('Failed to update user');
      }
    } catch (error) {
      toast.error('Failed to update user');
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
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">Edit User</h2>
            <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg">
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">First Name</label>
              <input
                type="text"
                value={formData.firstname}
                onChange={(e) => setFormData({ ...formData, firstname: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Last Name</label>
              <input
                type="text"
                value={formData.lastname}
                onChange={(e) => setFormData({ ...formData, lastname: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              inputMode="numeric"
              maxLength={10}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Department</label>
            <input
              type="text"
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Designation</label>
            <input
              type="text"
              value={formData.designation}
              onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
            />
          </div>
          <div className="relative">
            <label className="block text-sm font-medium mb-1">Assigned Hostel</label>
            <div className="relative">
              <input
                type="text"
                value={hostelSearch}
                onChange={(e) => {
                  setHostelSearch(e.target.value);
                  setShowHostelDropdown(true);
                  if (!e.target.value) {
                    setFormData({ ...formData, hostelid: '' });
                  }
                }}
                onFocus={() => setShowHostelDropdown(true)}
                placeholder="Search hostel..."
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
              <Icons.ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            </div>
            {showHostelDropdown && filteredHostels.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-neutral-700 border border-neutral-300 dark:border-neutral-600 rounded-lg shadow-lg max-h-48 overflow-auto">
                {filteredHostels.map((hostel) => (
                  <button
                    key={hostel.hostelid}
                    type="button"
                    onClick={() => handleSelectHostel(hostel)}
                    className={cn(
                      "w-full px-3 py-2 text-left hover:bg-neutral-100 dark:hover:bg-neutral-600 text-sm",
                      formData.hostelid === hostel.hostelid && "bg-primary-50 dark:bg-primary-900/20"
                    )}
                  >
                    {hostel.hostelname}
                  </button>
                ))}
              </div>
            )}
            {showHostelDropdown && filteredHostels.length === 0 && hostelSearch && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-neutral-700 border border-neutral-300 dark:border-neutral-600 rounded-lg shadow-lg p-3 text-sm text-neutral-500">
                No hostels found
              </div>
            )}
          </div>
        </div>
        
        <div className="p-6 border-t border-neutral-200 dark:border-neutral-700 flex gap-3 justify-end">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const AddUserModal: React.FC<{
  onClose: () => void;
  onSave: () => void;
}> = ({ onClose, onSave }) => {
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
    const fetchHostels = async () => {
      try {
        const response = await authFetch('/api/v1/hostels');
        const jsonData = await response.json();
        // Handle wrapped responses
        const rawData = Array.isArray(jsonData) ? jsonData : (jsonData?.data?.items || jsonData?.data || []);
        const mapped = rawData.map((h: any) => ({
          hostelid: h.hostelid || h.id || '',
          hostelname: h.hostelname || h.name || h.hostelName || '',
        }));
        setHostels(mapped);
      } catch (error) {
        console.error('Failed to fetch hostels:', error);
      }
    };
    fetchHostels();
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
    const email = formData.email.trim();
    const firstName = formData.firstname.trim();
    const phone = formData.phone.trim();

    if (!email || !firstName) {
      toast.error('Email and First Name are required');
      return;
    }
    if (!isValidEmail(email)) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (phone && !isValidPhone(phone)) {
      toast.error('Phone number must be exactly 10 digits');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        email,
        password: formData.password,
        firstName,
        lastName: formData.lastname.trim(),
        phone: phone || null,
        department: formData.department.trim() || null,
        designation: formData.designation.trim() || null,
        assignedHostelId: formData.hostelid || null,
        roleCodes: [],
      };
      const response = await authFetch('/api/v1/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        toast.success('User created successfully');
        onSave();
        onClose();
      } else {
        const err = await response.json();
        toast.error(err.error || 'Failed to create user');
      }
    } catch (error) {
      toast.error('Failed to create user');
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
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">Add New User</h2>
            <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg">
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email <span className="text-red-500">*</span></label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="user@nitc.ac.in"
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">First Name <span className="text-red-500">*</span></label>
              <input
                type="text"
                value={formData.firstname}
                onChange={(e) => setFormData({ ...formData, firstname: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Last Name</label>
              <input
                type="text"
                value={formData.lastname}
                onChange={(e) => setFormData({ ...formData, lastname: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              inputMode="numeric"
              maxLength={10}
              className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Department</label>
              <input
                type="text"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Designation</label>
              <input
                type="text"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
            </div>
          </div>
          <div className="relative">
            <label className="block text-sm font-medium mb-1">Assigned Hostel</label>
            <div className="relative">
              <input
                type="text"
                value={hostelSearch}
                onChange={(e) => {
                  setHostelSearch(e.target.value);
                  setShowHostelDropdown(true);
                  if (!e.target.value) {
                    setFormData({ ...formData, hostelid: '' });
                  }
                }}
                onFocus={() => setShowHostelDropdown(true)}
                placeholder="Search hostel..."
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700"
              />
              <Icons.ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
            </div>
            {showHostelDropdown && filteredHostels.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-neutral-700 border border-neutral-300 dark:border-neutral-600 rounded-lg shadow-lg max-h-48 overflow-auto">
                {filteredHostels.map((hostel) => (
                  <button
                    key={hostel.hostelid}
                    type="button"
                    onClick={() => handleSelectHostel(hostel)}
                    className={cn(
                      "w-full px-3 py-2 text-left hover:bg-neutral-100 dark:hover:bg-neutral-600 text-sm",
                      formData.hostelid === hostel.hostelid && "bg-primary-50 dark:bg-primary-900/20"
                    )}
                  >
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
            {isSaving ? 'Creating...' : 'Create User'}
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<ExtendedUserDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<ExtendedUserDto | null>(null);
  const [editingUser, setEditingUser] = useState<ExtendedUserDto | null>(null);
  const [showAddUser, setShowAddUser] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [hostelFilter, setHostelFilter] = useState<string>('all');
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    loadUsers();
    loadHostels();
  }, []);

  const loadHostels = async () => {
    try {
      const response = await authFetch('/api/v1/hostels');
      const result = await response.json();
      // API returns { success, data: { items: [...] } }
      const hostelsData = result.data?.items || result.data || [];
      const mappedHostels = hostelsData.map((h: any) => ({
        hostelid: h.id,
        hostelname: h.hostelName,
        hostelcode: h.hostelCode,
        hosteltype: h.hostelType,
      }));
      setHostels(mappedHostels);
    } catch (error) {
      console.error('Failed to load hostels:', error);
      setHostels([]); // Set empty array on error
    }
  };

  const loadUsers = async () => {
    setIsLoading(true);
    try {
      const response = await authFetch('/api/v1/users');
      const result = await response.json();
      // API returns { success, data: { items: [...] } }
      const usersData = result.data?.items || result.data || [];
      const mappedUsers = usersData.map((u: any) => ({
        ...u,
        id: u.id || u.userid,
        firstName: u.firstName || u.firstname,
        lastName: u.lastName || u.lastname,
        displayName: `${u.firstName || u.firstname || ''} ${u.lastName || u.lastname || ''}`.trim() || u.email,
        isActive: u.isActive ?? u.isactive ?? true,
        createdAt: u.createdAt || u.createdat,
        roles: (u.roles || []).map((r: any) => typeof r === 'string' ? r : (r?.code || r?.name || '')).filter(Boolean),
        department: u.department,
        designation: u.designation,
        phone: u.phone,
        email: u.email,
      }));
      setUsers(mappedUsers);
    } catch (error) {
      console.error('Failed to load users:', error);
      toast.error('Failed to load users');
      setUsers([]); // Set empty array on error
    } finally {
      setIsLoading(false);
    }
  };

  const allRoles = useMemo(() => {
    const roles = new Set<string>();
    users.forEach(u => u.roles.forEach(r => roles.add(r)));
    return Array.from(roles);
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = user.displayName.toLowerCase().includes(query) || 
                           user.email.toLowerCase().includes(query) ||
                           user.department?.toLowerCase().includes(query);
      const matchesRole = roleFilter === 'all' || user.roles.includes(roleFilter);
      const matchesStatus = statusFilter === 'all' || 
                           (statusFilter === 'active' && user.isActive) ||
                           (statusFilter === 'inactive' && !user.isActive);
      const matchesHostel = hostelFilter === 'all' || (user as any).hostelid === hostelFilter;
      return matchesSearch && matchesRole && matchesStatus && matchesHostel;
    });
  }, [users, searchQuery, roleFilter, statusFilter, hostelFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter, statusFilter, hostelFilter]);

  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredUsers.length / pageSize);

  const stats = useMemo(() => ({
    total: users.length,
    active: users.filter(u => u.isActive).length,
    inactive: users.filter(u => !u.isActive).length,
    admins: users.filter(u => u.roles.some(r => r.includes('Admin'))).length,
  }), [users]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="User Management"
        description="Manage system users and their roles"
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />}>
              Export
            </Button>
            <Button variant="primary" leftIcon={<Icons.UserPlus className="w-4 h-4" />} onClick={() => setShowAddUser(true)}>
              Add User
            </Button>
          </div>
        }
      />

      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/50 rounded-xl flex items-center justify-center">
                <Icons.Users className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{stats.total}</p>
                <p className="text-sm text-blue-600 dark:text-blue-500">Total Users</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-green-100 dark:bg-green-900/50 rounded-xl flex items-center justify-center">
                <Icons.UserCheck className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">{stats.active}</p>
                <p className="text-sm text-green-600 dark:text-green-500">Active Users</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border-red-200 dark:border-red-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-100 dark:bg-red-900/50 rounded-xl flex items-center justify-center">
                <Icons.UserX className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-red-700 dark:text-red-400">{stats.inactive}</p>
                <p className="text-sm text-red-600 dark:text-red-500">Inactive Users</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border-purple-200 dark:border-purple-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/50 rounded-xl flex items-center justify-center">
                <Icons.Shield className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">{stats.admins}</p>
                <p className="text-sm text-purple-600 dark:text-purple-500">Administrators</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <SearchInput
                  placeholder="Search by name, email or department..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              <div className="flex gap-3 flex-wrap">
                <select
                  value={hostelFilter}
                  onChange={(e) => setHostelFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                >
                  <option value="all">All Hostels</option>
                  {hostels.map(hostel => (
                    <option key={hostel.hostelid} value={hostel.hostelid}>{hostel.hostelname}</option>
                  ))}
                </select>

                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                >
                  <option value="all">All Roles</option>
                  {allRoles.map(role => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
                
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {filteredUsers.length === 0 ? (
        <EmptyState
          icon={<Icons.Users className="w-full h-full" />}
          title="No users found"
          description="Try adjusting your filters or add a new user"
          action={
            <Button variant="primary" leftIcon={<Icons.UserPlus className="w-4 h-4" />} onClick={() => setShowAddUser(true)}>
              Add User
            </Button>
          }
        />
      ) : (
        <motion.div variants={itemVariants}>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-neutral-50 dark:bg-neutral-800">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">User</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Department</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Roles</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Status</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Joined</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {paginatedUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer" onClick={() => setSelectedUser(user)}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={user.displayName} size="sm" />
                          <div>
                            <p className="font-medium text-neutral-900 dark:text-white">{user.displayName}</p>
                            <p className="text-xs text-neutral-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">{user.department || 'N/A'}</p>
                        <p className="text-xs text-neutral-500">{user.designation}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {user.roles.slice(0, 2).map((role) => (
                            <span key={role} className={cn('px-2 py-0.5 text-xs rounded-full font-medium', roleColors[role] || 'bg-neutral-100 text-neutral-700')}>
                              {role}
                            </span>
                          ))}
                          {user.roles.length > 2 && (
                            <span className="px-2 py-0.5 text-xs bg-neutral-100 dark:bg-neutral-700 text-neutral-500 rounded-full">
                              +{user.roles.length - 2}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {user.isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/30 text-green-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 dark:bg-red-900/30 text-red-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">{formatDate(user.createdAt)}</td>
                      <td className="px-4 py-3">
                        <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setSelectedUser(user); }}>
                          <Icons.Eye className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </motion.div>
      )}

      {totalPages > 1 && (
        <motion.div variants={itemVariants} className="flex justify-center">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </motion.div>
      )}

      {selectedUser && (
        <UserDetailsModal 
          user={selectedUser} 
          onClose={() => setSelectedUser(null)}
          onEdit={(user) => {
            setSelectedUser(null);
            setEditingUser(user);
          }}
          onRefresh={loadUsers}
        />
      )}

      {editingUser && (
        <EditUserModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSave={loadUsers}
        />
      )}

      {showAddUser && (
        <AddUserModal
          onClose={() => setShowAddUser(false)}
          onSave={loadUsers}
        />
      )}
    </motion.div>
  );
};

export default UsersPage;
