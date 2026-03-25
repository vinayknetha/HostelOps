import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User, Mail, Phone, Building2, Shield, Calendar, MapPin, Briefcase,
  ArrowLeft, Loader2, AlertCircle, Edit3, Save, X, Key, UserX, UserCheck,
  ChevronDown, Trash2, Camera,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { authFetch } from '../../utils/authFetch';
import { cn } from '../../components/ui';

interface RoleDto {
  id: string;
  code: string;
  name: string;
  description?: string;
}

interface HostelAssignment {
  id: string;
  name: string;
  campus?: string;
  isPrimary: boolean;
  role: string;
}

interface EmployeeDto {
  id: string;
  tenantId: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone?: string;
  employeeId?: string;
  department?: string;
  designation?: string;
  profileImageUrl?: string;
  isActive: boolean;
  lastLoginAt?: string;
  assignedHostelName?: string;
  campus?: string;
  roles: RoleDto[];
  hostelAssignments?: HostelAssignment[];
}

interface Hostel {
  hostelid: string;
  hostelname: string;
  campus?: string;
}

const isValidPhone = (value: string) => /^\d{10}$/.test(value);

const EmployeeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState<EmployeeDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit mode
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    department: '',
    designation: '',
    hostelId: '',
    campus: '',
  });

  // Hostel picker
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [hostelSearch, setHostelSearch] = useState('');
  const [showHostelDropdown, setShowHostelDropdown] = useState(false);

  // Profile image upload
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB'); return; }
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
    setCropImage(dataUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCropComplete = async (croppedDataUrl: string) => {
    setCropImage(null);
    if (!id) return;
    setIsUploadingPhoto(true);
    try {
      const response = await authFetch(`/api/v1/users/${id}/profile-image`, {
        method: 'PUT',
        body: JSON.stringify({ imageData: croppedDataUrl }),
      });
      if (response.ok) {
        toast.success('Profile photo updated');
        loadEmployee();
      } else {
        toast.error('Failed to update photo');
      }
    } catch {
      toast.error('Failed to upload photo');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Action states
  const [isToggling, setIsToggling] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const loadEmployee = () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    authFetch(`/api/v1/users/${id}`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(json => {
        const data = json?.data ?? json;
        setEmployee(data);
        setFormData({
          firstName: data.firstName || '',
          lastName: data.lastName || '',
          phone: data.phone || '',
          department: data.department || '',
          designation: data.designation || '',
          hostelId: '',
          campus: data.campus || '',
        });
        setHostelSearch(data.assignedHostelName || '');
      })
      .catch(err => setError(err.message || 'Failed to load employee'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadEmployee(); }, [id]);

  // Load hostels when entering edit mode
  useEffect(() => {
    if (!isEditing) return;
    authFetch('/api/v1/hostels')
      .then(res => res.json())
      .then(jsonData => {
        const rawData = Array.isArray(jsonData) ? jsonData : (jsonData?.data?.items || jsonData?.data || []);
        setHostels(rawData.map((h: any) => ({
          hostelid: h.hostelid || h.id || '',
          hostelname: h.hostelname || h.name || h.hostelName || '',
          campus: h.campus || undefined,
        })));
      })
      .catch(err => console.error('Failed to fetch hostels:', err));
  }, [isEditing]);

  const filteredHostels = hostels.filter(h =>
    (h.hostelname || '').toLowerCase().includes(hostelSearch.toLowerCase())
  );

  const handleSelectHostel = (hostel: Hostel) => {
    setFormData({ ...formData, hostelId: hostel.hostelid, campus: hostel.campus || formData.campus });
    setHostelSearch(hostel.hostelname);
    setShowHostelDropdown(false);
  };

  const handleSave = async () => {
    const firstName = formData.firstName.trim();
    const phone = formData.phone.trim();

    if (!firstName) {
      toast.error('First name is required');
      return;
    }
    if (phone && !isValidPhone(phone)) {
      toast.error('Phone number must be exactly 10 digits');
      return;
    }

    setIsSaving(true);
    try {
      // Send empty GUID to clear hostel assignment, or the actual ID, or null to leave unchanged
      const hostelIdToSend = formData.hostelId 
        ? formData.hostelId 
        : (hostelSearch === '' ? '00000000-0000-0000-0000-000000000000' : null);
      
      const response = await authFetch(`/api/v1/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          firstName,
          lastName: formData.lastName.trim(),
          phone: phone || null,
          department: formData.department.trim() || null,
          designation: formData.designation.trim() || null,
          assignedHostelId: hostelIdToSend,
          campus: formData.campus || null,
        }),
      });
      if (response.ok) {
        toast.success('Employee updated successfully');
        setIsEditing(false);
        loadEmployee();
      } else {
        toast.error('Failed to update employee');
      }
    } catch {
      toast.error('Failed to update employee');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    if (employee) {
      setFormData({
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        phone: employee.phone || '',
        department: employee.department || '',
        designation: employee.designation || '',
        hostelId: '',
        campus: employee.campus || '',
      });
      setHostelSearch(employee.assignedHostelName || '');
    }
    setIsEditing(false);
  };

  const handleToggleStatus = async () => {
    if (!employee) return;
    setIsToggling(true);
    try {
      const action = employee.isActive ? 'deactivate' : 'activate';
      const response = await authFetch(`/api/v1/users/${id}/${action}`, { method: 'POST' });
      if (response.ok) {
        toast.success(employee.isActive ? 'Employee deactivated' : 'Employee activated');
        loadEmployee();
      } else {
        toast.error('Failed to update status');
      }
    } catch {
      toast.error('Failed to update status');
    } finally {
      setIsToggling(false);
    }
  };

  const handleResetPassword = async () => {
    toast.success('Password reset link sent (feature coming soon)');
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await authFetch(`/api/v1/users/${id}`, { method: 'DELETE' });
      if (response.ok) {
        toast.success('Employee deleted');
        navigate('/admin/employees');
      } else {
        toast.error('Failed to delete employee');
      }
    } catch {
      toast.error('Failed to delete employee');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (error || !employee) {
    return (
      <div className="max-w-4xl mx-auto mt-12">
        <button onClick={() => navigate('/admin/employees')} className="flex items-center gap-2 text-primary-600 hover:text-primary-700 mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to Employees
        </button>
        <div className="flex items-center gap-3 text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg p-4">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p>{error || 'Employee not found'}</p>
        </div>
      </div>
    );
  }

  const displayName = employee.fullName || `${employee.firstName || ''} ${employee.lastName || ''}`.trim() || 'User';
  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const roleDisplay = employee.roles?.map(r => r.name || r.code).join(', ')?.replace(/_/g, ' ') || 'No Role';
  const profileImgSrc = employee.profileImageUrl || null;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back button */}
      <button
        onClick={() => navigate('/admin/employees')}
        className="flex items-center gap-2 text-primary-600 hover:text-primary-700 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Employees
      </button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 overflow-hidden"
      >
        {/* Header gradient */}
        <div className="bg-gradient-to-r from-primary-600 to-primary-700 h-32 relative">
          <div className="absolute -bottom-12 left-8 group">
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
            {profileImgSrc ? (
              <img
                src={profileImgSrc}
                alt={displayName}
                className="w-24 h-24 rounded-full border-4 border-white dark:border-neutral-700 shadow-lg object-cover bg-white"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-white dark:bg-neutral-700 border-4 border-white dark:border-neutral-700 shadow-lg flex items-center justify-center">
                <span className="text-3xl font-bold text-primary-600 dark:text-primary-400">{initials}</span>
              </div>
            )}
            <button
              onClick={() => setShowPhotoModal(true)}
              disabled={isUploadingPhoto}
              className="absolute bottom-0 right-0 w-8 h-8 bg-primary-600 hover:bg-primary-700 text-white rounded-full flex items-center justify-center shadow-lg border-2 border-white dark:border-neutral-700 transition-colors"
              title="View / change profile photo"
            >
              {isUploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="pt-16 pb-6 px-8">
          {/* Name, role badge, status */}
          <div className="flex flex-col md:flex-row md:items-start md:justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">{displayName}</h2>
              <p className="text-neutral-500 dark:text-neutral-400">{employee.email}</p>
            </div>
            <div className="mt-4 md:mt-0 flex items-center gap-3 flex-wrap">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                employee.isActive
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
              }`}>
                {employee.isActive ? 'Active' : 'Inactive'}
              </span>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400 text-sm font-medium">
                <Shield className="w-4 h-4" />
                {roleDisplay}
              </span>
            </div>
          </div>

          {/* ── Action Buttons Bar ── */}
          <div className="flex flex-wrap gap-3 mb-8 pb-6 border-b border-neutral-200 dark:border-neutral-700">
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-primary-300 text-primary-700 hover:bg-primary-50 dark:border-primary-700 dark:text-primary-400 dark:hover:bg-primary-900/20 transition-colors"
              >
                <Edit3 className="w-4 h-4" /> Edit Employee
              </button>
            ) : (
              <>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-colors"
                >
                  <Save className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-50 dark:border-neutral-600 dark:text-neutral-400 dark:hover:bg-neutral-700 transition-colors"
                >
                  <X className="w-4 h-4" /> Cancel
                </button>
              </>
            )}
            <button
              onClick={handleResetPassword}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400 dark:hover:bg-amber-900/20 transition-colors"
            >
              <Key className="w-4 h-4" /> Reset Password
            </button>
            <button
              onClick={handleToggleStatus}
              disabled={isToggling}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors',
                employee.isActive
                  ? 'border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/20'
                  : 'border-green-300 text-green-700 hover:bg-green-50 dark:border-green-700 dark:text-green-400 dark:hover:bg-green-900/20'
              )}
            >
              {employee.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
              {isToggling ? 'Processing...' : employee.isActive ? 'Deactivate' : 'Activate'}
            </button>
            {!employee.isActive && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400 dark:hover:bg-red-900/20 transition-colors"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            )}
          </div>

          {/* Info grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left column — Personal Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white border-b border-neutral-200 dark:border-neutral-700 pb-2">
                Personal Information
              </h3>

              {isEditing ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">First Name</label>
                      <input type="text" value={formData.firstName} onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                        className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Last Name</label>
                      <input type="text" value={formData.lastName} onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                        className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Phone</label>
                    <input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                      inputMode="numeric" maxLength={10}
                      className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Department</label>
                    <input type="text" value={formData.department} onChange={e => setFormData({ ...formData, department: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
                  </div>
                </div>
              ) : (
                <>
                  <InfoRow icon={<User className="w-5 h-5" />} label="Full Name" value={displayName} />
                  <InfoRow icon={<Mail className="w-5 h-5" />} label="Email Address" value={employee.email} />
                  {employee.phone && <InfoRow icon={<Phone className="w-5 h-5" />} label="Phone Number" value={employee.phone} />}
                  {employee.department && <InfoRow icon={<Briefcase className="w-5 h-5" />} label="Department" value={employee.department} />}
                  {employee.employeeId && <InfoRow icon={<User className="w-5 h-5" />} label="Employee ID" value={employee.employeeId} />}
                </>
              )}
            </div>

            {/* Right column — Account / Assignment */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white border-b border-neutral-200 dark:border-neutral-700 pb-2">
                Account &amp; Assignment
              </h3>

              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Designation</label>
                    <input type="text" value={formData.designation} onChange={e => setFormData({ ...formData, designation: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Campus</label>
                    <select
                      value={formData.campus}
                      onChange={e => setFormData({ ...formData, campus: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white"
                    >
                      <option value="">-- Select Campus --</option>
                      <option value="Central">Central Campus</option>
                      <option value="West">West Campus (Boys)</option>
                      <option value="WestLadies">West Campus (Ladies)</option>
                    </select>
                  </div>
                  <div className="relative">
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Assigned Hostel</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={hostelSearch}
                        onChange={e => { setHostelSearch(e.target.value); setShowHostelDropdown(true); if (!e.target.value) setFormData({ ...formData, hostelId: '' }); }}
                        onFocus={() => setShowHostelDropdown(true)}
                        placeholder="Search hostel... (leave empty for none)"
                        className="w-full px-3 py-2 pr-16 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white"
                      />
                      {hostelSearch && (
                        <button
                          type="button"
                          onClick={() => { setHostelSearch(''); setFormData({ ...formData, hostelId: '' }); setShowHostelDropdown(false); }}
                          className="absolute right-8 top-1/2 -translate-y-1/2 p-1 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded"
                          title="Clear hostel assignment"
                        >
                          <X className="w-4 h-4 text-neutral-500" />
                        </button>
                      )}
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                    </div>
                    <p className="text-xs text-neutral-500 mt-1">Clear field to remove hostel assignment</p>
                    {showHostelDropdown && filteredHostels.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white dark:bg-neutral-700 border border-neutral-300 dark:border-neutral-600 rounded-lg shadow-lg max-h-48 overflow-auto">
                        {filteredHostels.map(hostel => (
                          <button key={hostel.hostelid} type="button" onClick={() => handleSelectHostel(hostel)}
                            className={cn('w-full px-3 py-2 text-left hover:bg-neutral-100 dark:hover:bg-neutral-600 text-sm',
                              formData.hostelId === hostel.hostelid && 'bg-primary-50 dark:bg-primary-900/20')}>
                            {hostel.hostelname}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <InfoRow icon={<Shield className="w-5 h-5" />} label="Role" value={roleDisplay} />
                </div>
              ) : (
                <>
                  <InfoRow icon={<Shield className="w-5 h-5" />} label="Role" value={roleDisplay} />
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-400">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-neutral-400">Assigned Hostels</p>
                      {employee.hostelAssignments && employee.hostelAssignments.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {employee.hostelAssignments.map(ha => (
                            <span key={ha.id} className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium',
                              ha.isPrimary
                                ? 'bg-primary-100 text-primary-800 dark:bg-primary-900/30 dark:text-primary-400'
                                : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-300'
                            )}>
                              {ha.name}
                              {ha.isPrimary && <span className="text-[10px] opacity-70">(Primary)</span>}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="font-medium text-neutral-900 dark:text-white">Not Assigned</p>
                      )}
                    </div>
                  </div>
                  {employee.designation && <InfoRow icon={<MapPin className="w-5 h-5" />} label="Designation" value={employee.designation} />}
                  {(() => {
                    const CAMPUS_DISPLAY: Record<string, string> = { Central: 'Central Campus', West: 'West Campus (Boys)', WestLadies: 'West Campus (Ladies)' };
                    const campusRaw = employee.campus || employee.hostelAssignments?.find(h => h.isPrimary)?.campus || employee.hostelAssignments?.[0]?.campus;
                    const campusDisplay = campusRaw ? (CAMPUS_DISPLAY[campusRaw] || campusRaw) : null;
                    return campusDisplay ? <InfoRow icon={<Building2 className="w-5 h-5" />} label="Campus" value={campusDisplay} /> : null;
                  })()}
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                      <Calendar className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-neutral-400">Account Status</p>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        employee.isActive
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                          : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                      }`}>
                        {employee.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  {employee.lastLoginAt && (
                    <InfoRow icon={<Calendar className="w-5 h-5" />} label="Last Login" value={new Date(employee.lastLoginAt).toLocaleString()} />
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Delete confirmation modal */}
      {showPhotoModal && !cropImage && (
        <PhotoPreviewModal
          imageUrl={profileImgSrc}
          name={displayName}
          initials={initials}
          onChangePhoto={() => fileInputRef.current?.click()}
          onClose={() => setShowPhotoModal(false)}
        />
      )}

      {cropImage && (
        <ImageCropModal
          imageUrl={cropImage}
          onConfirm={(url) => { setShowPhotoModal(false); handleCropComplete(url); }}
          onCancel={() => setCropImage(null)}
        />
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowDeleteConfirm(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-neutral-800 rounded-xl shadow-xl max-w-md w-full p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white">Delete Employee</h3>
            </div>
            <p className="text-neutral-600 dark:text-neutral-400 mb-6">
              Are you sure you want to permanently delete <strong>{displayName}</strong>? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-50 dark:border-neutral-600 dark:text-neutral-400 dark:hover:bg-neutral-700">
                Cancel
              </button>
              <button onClick={handleDelete} disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

/* ─── tiny reusable row ─── */
const InfoRow: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="flex items-center gap-3">
    <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-400">
      {icon}
    </div>
    <div>
      <p className="text-sm text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className="font-medium text-neutral-900 dark:text-white">{value}</p>
    </div>
  </div>
);

// ─── Photo Preview Modal ───
const PhotoPreviewModal: React.FC<{
  imageUrl: string | null;
  name: string;
  initials: string;
  onChangePhoto: () => void;
  onClose: () => void;
}> = ({ imageUrl, name, initials, onChangePhoto, onClose }) => (
  <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden" onClick={e => e.stopPropagation()}>
      {/* Large image preview */}
      <div className="bg-gradient-to-br from-primary-500 to-primary-700 p-8 flex justify-center">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            className="w-64 h-64 rounded-full object-cover border-4 border-white/20 shadow-xl"
          />
        ) : (
          <div className="w-64 h-64 rounded-full bg-white/10 border-4 border-white/20 flex items-center justify-center">
            <span className="text-7xl font-bold text-white/80">{initials}</span>
          </div>
        )}
      </div>
      <div className="p-5">
        <p className="text-center text-lg font-semibold text-neutral-900 dark:text-white mb-4">{name}</p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors font-medium"
          >
            Close
          </button>
          <button
            onClick={onChangePhoto}
            className="flex-1 px-4 py-2.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium inline-flex items-center justify-center gap-2"
          >
            <Edit3 className="w-4 h-4" />
            {imageUrl ? 'Change Photo' : 'Upload Photo'}
          </button>
        </div>
      </div>
    </div>
  </div>
);

// ─── Image Crop Modal (WhatsApp-style) ───
const ImageCropModal: React.FC<{
  imageUrl: string;
  onConfirm: (croppedDataUrl: string) => void;
  onCancel: () => void;
}> = ({ imageUrl, onConfirm, onCancel }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const FRAME = 300;
  const OUTPUT = 400;

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setImgSize({ w: img.width, h: img.height });
      // Scale to cover the frame
      const s = Math.max(FRAME / img.width, FRAME / img.height);
      setScale(s);
      // Center
      setOffset({ x: (FRAME - img.width * s) / 2, y: (FRAME - img.height * s) / 2 });
    };
    img.src = imageUrl;
  }, [imageUrl]);

  const clampOffset = (ox: number, oy: number, s: number) => {
    const sw = imgSize.w * s;
    const sh = imgSize.h * s;
    return {
      x: Math.min(0, Math.max(FRAME - sw, ox)),
      y: Math.min(0, Math.max(FRAME - sh, oy)),
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setOffset(clampOffset(dragStart.current.ox + dx, dragStart.current.oy + dy, scale));
  };

  const onPointerUp = () => setDragging(false);

  const handleZoom = (newScale: number) => {
    const minScale = Math.max(FRAME / imgSize.w, FRAME / imgSize.h);
    const s = Math.max(minScale, Math.min(3, newScale));
    // Keep centered while zooming
    const cx = FRAME / 2;
    const cy = FRAME / 2;
    const nx = cx - ((cx - offset.x) / scale) * s;
    const ny = cy - ((cy - offset.y) / scale) * s;
    setScale(s);
    setOffset(clampOffset(nx, ny, s));
  };

  const handleSave = () => {
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const ctx = canvas.getContext('2d')!;

    // Clip to circle
    ctx.beginPath();
    ctx.arc(OUTPUT / 2, OUTPUT / 2, OUTPUT / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    // Draw the image at the correct position/scale mapped to output size
    const ratio = OUTPUT / FRAME;
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, offset.x * ratio, offset.y * ratio, imgSize.w * scale * ratio, imgSize.h * scale * ratio);
      onConfirm(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.src = imageUrl;
  };

  const minScale = imgSize.w > 0 ? Math.max(FRAME / imgSize.w, FRAME / imgSize.h) : 1;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl p-6 max-w-sm w-full" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-4 text-center">Adjust Photo</h3>

        {/* Crop frame */}
        <div className="flex justify-center mb-4">
          <div
            ref={containerRef}
            className="relative overflow-hidden cursor-grab active:cursor-grabbing"
            style={{ width: FRAME, height: FRAME, borderRadius: '50%', border: '3px solid rgba(99,102,241,0.5)' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
          >
            {imgSize.w > 0 && (
              <img
                src={imageUrl}
                alt="Crop preview"
                draggable={false}
                className="select-none"
                style={{
                  position: 'absolute',
                  left: offset.x,
                  top: offset.y,
                  width: imgSize.w * scale,
                  height: imgSize.h * scale,
                  maxWidth: 'none',
                }}
              />
            )}
          </div>
        </div>

        {/* Zoom slider */}
        <div className="flex items-center gap-3 mb-6 px-2">
          <svg className="w-4 h-4 text-neutral-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>
          <input
            type="range"
            min={minScale}
            max={3}
            step={0.01}
            value={scale}
            onChange={e => handleZoom(parseFloat(e.target.value))}
            className="flex-1 accent-primary-600"
          />
          <svg className="w-5 h-5 text-neutral-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 px-4 py-2.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium"
          >
            Save Photo
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmployeeDetailPage;
