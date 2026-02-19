import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, PageHeader, Spinner, Icons
} from '../../components/ui';
import toast from 'react-hot-toast';
import { authFetch } from '../../utils/authFetch';

interface TenantInfo {
  id: string;
  code: string;
  name: string;
  subdomain: string;
  domain: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  isActive: boolean;
}

interface TenantStats {
  totalUsers: number;
  totalHostels: number;
  totalRooms: number;
  totalBookings: number;
  activeBookings: number;
  pendingApprovals: number;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const TenantInfoPage: React.FC = () => {
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [stats, setStats] = useState<TenantStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm, setEditForm] = useState<Partial<TenantInfo>>({});
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof TenantInfo, string>>>({});
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadTenantInfo();
    loadStats();
  }, []);

  const loadTenantInfo = async () => {
    setIsLoading(true);
    try {
      const response = await authFetch('/api/v1/config/tenant');
      const data = await response.json();
      if (data.success) {
        setTenant(data.data);
        setEditForm(data.data);
      }
    } catch (error) {
      console.error('Failed to load tenant info:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const [usersRes, hostelsRes, roomsRes, bookingsRes, approvalsRes, activeBookingsRes] = await Promise.all([
        authFetch('/api/v1/users?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/hostels?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/rooms?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/bookings?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/approvals/pending?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/bookings?status=Confirmed,Checked In&pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
      ]);

      setStats({
        totalUsers: usersRes.pagination?.totalItems || (Array.isArray(usersRes.data) ? usersRes.data.length : 0),
        totalHostels: hostelsRes.pagination?.totalItems || (Array.isArray(hostelsRes.data) ? hostelsRes.data.length : 0),
        totalRooms: roomsRes.pagination?.totalItems || (Array.isArray(roomsRes.data) ? roomsRes.data.length : 0),
        totalBookings: bookingsRes.pagination?.totalItems || (Array.isArray(bookingsRes.data) ? bookingsRes.data.length : 0),
        activeBookings: activeBookingsRes.pagination?.totalItems || (Array.isArray(activeBookingsRes.data) ? activeBookingsRes.data.length : 0),
        pendingApprovals: approvalsRes.pagination?.totalItems || (Array.isArray(approvalsRes.data) ? approvalsRes.data.length : 0),
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const handleSave = async () => {
    const errors: Partial<Record<keyof TenantInfo, string>> = {};
    const trimmedName = (editForm.name || '').trim();
    const trimmedCode = (editForm.code || '').trim();
    const trimmedSubdomain = (editForm.subdomain || '').trim();
    const trimmedDomain = (editForm.domain || '').trim();
    const trimmedEmail = (editForm.contactEmail || '').trim();
    const trimmedPhone = (editForm.contactPhone || '').trim();

    const codeRegex = /^[A-Za-z0-9_-]{2,30}$/;
    const subdomainRegex = /^(?!-)[a-z0-9-]{2,63}(?<!-)$/;
    const domainRegex = /^(?=.{1,253}$)(?!-)(?:[a-zA-Z0-9-]{1,63}\.)+[a-zA-Z]{2,63}$/;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const colorRegex = /^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/;

    if (!trimmedName) errors.name = 'Organization name is required';
    if (!trimmedCode) errors.code = 'Code is required';
    if (!trimmedSubdomain) errors.subdomain = 'Subdomain is required';

    if (trimmedCode && !codeRegex.test(trimmedCode)) {
      errors.code = 'Code must be 2-30 characters (letters, numbers, _ or -)';
    }
    if (trimmedSubdomain && !subdomainRegex.test(trimmedSubdomain)) {
      errors.subdomain = 'Subdomain must be 2-63 chars (lowercase letters, numbers, -)';
    }
    if (trimmedDomain && !domainRegex.test(trimmedDomain)) {
      errors.domain = 'Enter a valid domain (e.g. hostel.yourdomain.com)';
    }
    if (trimmedEmail && !emailRegex.test(trimmedEmail)) {
      errors.contactEmail = 'Enter a valid email address';
    }
    if (trimmedPhone && !/^\d{10}$/.test(trimmedPhone)) {
      errors.contactPhone = 'Phone number must be exactly 10 digits';
    }
    if (editForm.primaryColor && !colorRegex.test(editForm.primaryColor)) {
      errors.primaryColor = 'Enter a valid hex color (e.g. #0ea5e9)';
    }
    if (editForm.secondaryColor && !colorRegex.test(editForm.secondaryColor)) {
      errors.secondaryColor = 'Enter a valid hex color (e.g. #0284c7)';
    }
    if (editForm.address && editForm.address.length > 500) {
      errors.address = 'Address should be 500 characters or fewer';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      const firstError = Object.values(errors)[0];
      if (firstError) toast.error(firstError);
      return;
    }

    setFormErrors({});
    setIsSaving(true);
    try {
      const response = await authFetch('/api/v1/config/tenant', {
        method: 'PUT',
        body: JSON.stringify({
          ...editForm,
          name: trimmedName,
          code: trimmedCode,
          subdomain: trimmedSubdomain,
          domain: trimmedDomain || null,
          contactEmail: trimmedEmail || null,
          contactPhone: trimmedPhone || null,
        }),
      });

      if (response.ok) {
        toast.success('Tenant information updated successfully');
        setTenant(editForm as TenantInfo);
        setIsEditing(false);
        setLogoPreview(null);
      } else {
        toast.error('Failed to update tenant information');
      }
    } catch (error) {
      console.error('Failed to save:', error);
      toast.error('Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side validation
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/svg+xml', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid file type. Allowed: PNG, JPEG, GIF, SVG, WebP');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('File size must be less than 2MB');
      return;
    }

    // Show preview immediately
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    // Upload to server
    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('logo', file);

      const token = localStorage.getItem('accessToken');
      const response = await fetch('/api/v1/config/upload-logo', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        const logoUrl = data.data?.logoUrl;
        if (logoUrl) {
          setEditForm((prev) => ({ ...prev, logoUrl }));
          setTenant((prev) => prev ? { ...prev, logoUrl } : prev);
          setLogoError(false);
          toast.success('Logo uploaded successfully');
        }
      } else {
        const err = await response.json().catch(() => ({}));
        toast.error(err.message || 'Failed to upload logo');
        setLogoPreview(null);
      }
    } catch (error) {
      console.error('Logo upload failed:', error);
      toast.error('Failed to upload logo');
      setLogoPreview(null);
    } finally {
      setIsUploadingLogo(false);
      // Reset input so re-selecting same file triggers change
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setEditForm((prev) => ({ ...prev, logoUrl: '' }));
    setLogoPreview(null);
    setLogoError(false);
    // Save empty logoUrl to DB
    try {
      await authFetch('/api/v1/config/tenant', {
        method: 'PUT',
        body: JSON.stringify({ logoUrl: '' }),
      });
      setTenant((prev) => prev ? { ...prev, logoUrl: null } : prev);
      toast.success('Logo removed');
    } catch {
      toast.error('Failed to remove logo');
    }
  };

  if (isLoading) {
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
        title="Tenant Information"
        description="View and manage your organization's settings and onboarding details"
        actions={
          isEditing ? (
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? <Spinner size="sm" className="mr-2" /> : <Icons.Save className="w-4 h-4 mr-2" />}
                Save Changes
              </Button>
            </div>
          ) : (
            <Button onClick={() => setIsEditing(true)}>
              <Icons.Pencil className="w-4 h-4 mr-2" />
              Edit
            </Button>
          )
        }
      />

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <motion.div variants={itemVariants}>
            <Card>
              <CardContent className="p-4 text-center">
                <Icons.Users className="w-8 h-8 mx-auto text-blue-500 mb-2" />
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalUsers}</p>
                <p className="text-sm text-slate-500">Users</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card>
              <CardContent className="p-4 text-center">
                <Icons.Building2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalHostels}</p>
                <p className="text-sm text-slate-500">Hostels</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card>
              <CardContent className="p-4 text-center">
                <Icons.DoorOpen className="w-8 h-8 mx-auto text-purple-500 mb-2" />
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalRooms}</p>
                <p className="text-sm text-slate-500">Rooms</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card>
              <CardContent className="p-4 text-center">
                <Icons.CalendarDays className="w-8 h-8 mx-auto text-amber-500 mb-2" />
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalBookings}</p>
                <p className="text-sm text-slate-500">Bookings</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card>
              <CardContent className="p-4 text-center">
                <Icons.Clock className="w-8 h-8 mx-auto text-orange-500 mb-2" />
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.pendingApprovals}</p>
                <p className="text-sm text-slate-500">Pending</p>
              </CardContent>
            </Card>
          </motion.div>
          <motion.div variants={itemVariants}>
            <Card>
              <CardContent className="p-4 text-center">
                <Icons.CheckCircle className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
                <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.activeBookings}</p>
                <p className="text-sm text-slate-500">Active</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}

      {/* Tenant Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Icons.Building className="w-5 h-5 text-amber-500" />
                Organization Details
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Organization Name</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editForm.name || ''}
                      onChange={(e) => {
                        setEditForm({ ...editForm, name: e.target.value });
                        if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white font-medium">{tenant?.name}</p>
                  )}
                  {isEditing && formErrors.name && <p className="text-xs text-red-600 mt-1">{formErrors.name}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Code</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editForm.code || ''}
                      onChange={(e) => {
                        setEditForm({ ...editForm, code: e.target.value });
                        if (formErrors.code) setFormErrors((prev) => ({ ...prev, code: undefined }));
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white font-mono">{tenant?.code}</p>
                  )}
                  {isEditing && formErrors.code && <p className="text-xs text-red-600 mt-1">{formErrors.code}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Subdomain</label>
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editForm.subdomain || ''}
                        onChange={(e) => {
                          setEditForm({ ...editForm, subdomain: e.target.value.toLowerCase().replace(/\s+/g, '') });
                          if (formErrors.subdomain) setFormErrors((prev) => ({ ...prev, subdomain: undefined }));
                        }}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                      <span className="text-slate-500 text-sm">.hostelmgmt.in</span>
                    </div>
                  ) : (
                    <p className="text-slate-900 dark:text-white">{tenant?.subdomain}.hostelmgmt.in</p>
                  )}
                  {isEditing && formErrors.subdomain && <p className="text-xs text-red-600 mt-1">{formErrors.subdomain}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Custom Domain</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editForm.domain || ''}
                      onChange={(e) => {
                        setEditForm({ ...editForm, domain: e.target.value.trim() });
                        if (formErrors.domain) setFormErrors((prev) => ({ ...prev, domain: undefined }));
                      }}
                      placeholder="e.g. hostel.yourdomain.com"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white">{tenant?.domain || '-'}</p>
                  )}
                  {isEditing && formErrors.domain && <p className="text-xs text-red-600 mt-1">{formErrors.domain}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Icons.Mail className="w-5 h-5 text-amber-500" />
                Contact Information
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Contact Email</label>
                  {isEditing ? (
                    <input
                      type="email"
                      value={editForm.contactEmail || ''}
                      onChange={(e) => {
                        setEditForm({ ...editForm, contactEmail: e.target.value.trim() });
                        if (formErrors.contactEmail) setFormErrors((prev) => ({ ...prev, contactEmail: undefined }));
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white">{tenant?.contactEmail || '-'}</p>
                  )}
                  {isEditing && formErrors.contactEmail && <p className="text-xs text-red-600 mt-1">{formErrors.contactEmail}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Contact Phone</label>
                  {isEditing ? (
                    <input
                      type="tel"
                      value={editForm.contactPhone || ''}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setEditForm({ ...editForm, contactPhone: digitsOnly });
                        if (formErrors.contactPhone) setFormErrors((prev) => ({ ...prev, contactPhone: undefined }));
                      }}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={10}
                      placeholder="10-digit phone number"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white">{tenant?.contactPhone || '-'}</p>
                  )}
                  {isEditing && formErrors.contactPhone && <p className="text-xs text-red-600 mt-1">{formErrors.contactPhone}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Address</label>
                  {isEditing ? (
                    <textarea
                      value={editForm.address || ''}
                      onChange={(e) => {
                        setEditForm({ ...editForm, address: e.target.value });
                        if (formErrors.address) setFormErrors((prev) => ({ ...prev, address: undefined }));
                      }}
                      rows={3}
                      maxLength={500}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white whitespace-pre-wrap">{tenant?.address || '-'}</p>
                  )}
                  {isEditing && formErrors.address && <p className="text-xs text-red-600 mt-1">{formErrors.address}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Icons.Palette className="w-5 h-5 text-amber-500" />
                Branding
              </h3>
              <div className="space-y-4">
                {/* Logo section */}
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-2">Logo</label>
                  <div className="flex items-center gap-4">
                    {/* Logo preview */}
                    <div className="relative group">
                      {(logoPreview || (tenant?.logoUrl && !logoError)) ? (
                        <img
                          src={logoPreview || tenant?.logoUrl || ''}
                          alt="Logo"
                          className="w-24 h-24 object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          onError={() => { setLogoError(true); setLogoPreview(null); }}
                        />
                      ) : (
                        <div className="w-24 h-24 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-600">
                          <Icons.Image className="w-8 h-8 text-slate-400" />
                        </div>
                      )}
                      {isUploadingLogo && (
                        <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 rounded-lg flex items-center justify-center">
                          <Spinner size="sm" />
                        </div>
                      )}
                    </div>

                    {/* Upload/Remove actions */}
                    {isEditing && (
                      <div className="flex flex-col gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/gif,image/svg+xml,image/webp"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploadingLogo}
                        >
                          <Icons.Upload className="w-4 h-4 mr-1.5" />
                          {tenant?.logoUrl ? 'Change Logo' : 'Upload Logo'}
                        </Button>
                        {(tenant?.logoUrl || logoPreview) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRemoveLogo}
                            className="text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
                          >
                            <Icons.Trash2 className="w-4 h-4 mr-1.5" />
                            Remove
                          </Button>
                        )}
                        <p className="text-xs text-slate-400 mt-1">PNG, JPEG, SVG, WebP. Max 2MB.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Color section */}
                <div className="flex gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-500 mb-1">Primary Color</label>
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={editForm.primaryColor || '#0ea5e9'}
                          onChange={(e) => setEditForm({ ...editForm, primaryColor: e.target.value })}
                          className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer p-0.5"
                        />
                        <input
                          type="text"
                          value={editForm.primaryColor || '#0ea5e9'}
                          onChange={(e) => setEditForm({ ...editForm, primaryColor: e.target.value })}
                          className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono"
                          placeholder="#0ea5e9"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div
                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700"
                          style={{ backgroundColor: tenant?.primaryColor || '#0ea5e9' }}
                        />
                        <span className="text-sm font-mono text-slate-600 dark:text-slate-400">
                          {tenant?.primaryColor || '#0ea5e9'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-500 mb-1">Secondary Color</label>
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={editForm.secondaryColor || '#f59e0b'}
                          onChange={(e) => setEditForm({ ...editForm, secondaryColor: e.target.value })}
                          className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer p-0.5"
                        />
                        <input
                          type="text"
                          value={editForm.secondaryColor || '#f59e0b'}
                          onChange={(e) => setEditForm({ ...editForm, secondaryColor: e.target.value })}
                          className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono"
                          placeholder="#f59e0b"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div
                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700"
                          style={{ backgroundColor: tenant?.secondaryColor || '#f59e0b' }}
                        />
                        <span className="text-sm font-mono text-slate-600 dark:text-slate-400">
                          {tenant?.secondaryColor || '#f59e0b'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Icons.Key className="w-5 h-5 text-amber-500" />
                Onboarding Status
              </h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20">
                  <Icons.Check className="w-5 h-5 text-emerald-600" />
                  <span className="text-sm text-slate-700 dark:text-slate-300">Organization Created</span>
                </div>
                <div className={`flex items-center gap-3 p-3 rounded-lg ${stats?.totalUsers ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-slate-100 dark:bg-slate-800'}`}>
                  {stats?.totalUsers ? (
                    <Icons.Check className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Icons.Circle className="w-5 h-5 text-slate-400" />
                  )}
                  <span className="text-sm text-slate-700 dark:text-slate-300">Users Added ({stats?.totalUsers || 0})</span>
                </div>
                <div className={`flex items-center gap-3 p-3 rounded-lg ${stats?.totalHostels ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-slate-100 dark:bg-slate-800'}`}>
                  {stats?.totalHostels ? (
                    <Icons.Check className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Icons.Circle className="w-5 h-5 text-slate-400" />
                  )}
                  <span className="text-sm text-slate-700 dark:text-slate-300">Hostels Configured ({stats?.totalHostels || 0})</span>
                </div>
                <div className={`flex items-center gap-3 p-3 rounded-lg ${stats?.totalRooms ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-slate-100 dark:bg-slate-800'}`}>
                  {stats?.totalRooms ? (
                    <Icons.Check className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Icons.Circle className="w-5 h-5 text-slate-400" />
                  )}
                  <span className="text-sm text-slate-700 dark:text-slate-300">Rooms Setup ({stats?.totalRooms || 0})</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default TenantInfoPage;
