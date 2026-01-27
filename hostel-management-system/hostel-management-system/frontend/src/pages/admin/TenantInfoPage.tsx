import React, { useState, useEffect } from 'react';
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
      const [usersRes, hostelsRes, roomsRes, bookingsRes, approvalsRes] = await Promise.all([
        authFetch('/api/v1/users?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/hostels').then(r => r.json()).catch(() => ({ data: [] })),
        authFetch('/api/v1/rooms?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/bookings?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
        authFetch('/api/v1/approvals/pending?pageSize=1').then(r => r.json()).catch(() => ({ pagination: { totalItems: 0 } })),
      ]);

      setStats({
        totalUsers: usersRes.pagination?.totalItems || (Array.isArray(usersRes.data) ? usersRes.data.length : 0),
        totalHostels: Array.isArray(hostelsRes.data) ? hostelsRes.data.length : 0,
        totalRooms: roomsRes.pagination?.totalItems || (Array.isArray(roomsRes.data) ? roomsRes.data.length : 0),
        totalBookings: bookingsRes.pagination?.totalItems || (Array.isArray(bookingsRes.data) ? bookingsRes.data.length : 0),
        activeBookings: 0,
        pendingApprovals: approvalsRes.pagination?.totalItems || (Array.isArray(approvalsRes.data) ? approvalsRes.data.length : 0),
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await authFetch('/api/v1/config/tenant', {
        method: 'PUT',
        body: JSON.stringify(editForm),
      });

      if (response.ok) {
        toast.success('Tenant information updated successfully');
        setTenant(editForm as TenantInfo);
        setIsEditing(false);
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
                <div className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center mb-2 ${tenant?.isActive ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
                  {tenant?.isActive ? (
                    <Icons.Check className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Icons.X className="w-5 h-5 text-red-600" />
                  )}
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{tenant?.isActive ? 'Active' : 'Inactive'}</p>
                <p className="text-sm text-slate-500">Status</p>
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
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white font-medium">{tenant?.name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Code</label>
                  <p className="text-slate-900 dark:text-white font-mono">{tenant?.code}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Subdomain</label>
                  <p className="text-slate-900 dark:text-white">{tenant?.subdomain}.hostelmgmt.in</p>
                </div>
                {tenant?.domain && (
                  <div>
                    <label className="block text-sm font-medium text-slate-500 mb-1">Custom Domain</label>
                    <p className="text-slate-900 dark:text-white">{tenant.domain}</p>
                  </div>
                )}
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
                      onChange={(e) => setEditForm({ ...editForm, contactEmail: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white">{tenant?.contactEmail || '-'}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Contact Phone</label>
                  {isEditing ? (
                    <input
                      type="tel"
                      value={editForm.contactPhone || ''}
                      onChange={(e) => setEditForm({ ...editForm, contactPhone: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white">{tenant?.contactPhone || '-'}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Address</label>
                  {isEditing ? (
                    <textarea
                      value={editForm.address || ''}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  ) : (
                    <p className="text-slate-900 dark:text-white whitespace-pre-wrap">{tenant?.address || '-'}</p>
                  )}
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
                <div>
                  <label className="block text-sm font-medium text-slate-500 mb-1">Logo</label>
                  {tenant?.logoUrl ? (
                    <img src={tenant.logoUrl} alt="Logo" className="w-24 h-24 object-contain rounded-lg border border-slate-200 dark:border-slate-700" />
                  ) : (
                    <div className="w-24 h-24 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center">
                      <Icons.Image className="w-8 h-8 text-slate-400" />
                    </div>
                  )}
                </div>
                <div className="flex gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-500 mb-1">Primary Color</label>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700"
                        style={{ backgroundColor: tenant?.primaryColor || '#0ea5e9' }}
                      />
                      <span className="text-sm font-mono text-slate-600 dark:text-slate-400">
                        {tenant?.primaryColor || '#0ea5e9'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-500 mb-1">Secondary Color</label>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700"
                        style={{ backgroundColor: tenant?.secondaryColor || '#f59e0b' }}
                      />
                      <span className="text-sm font-mono text-slate-600 dark:text-slate-400">
                        {tenant?.secondaryColor || '#f59e0b'}
                      </span>
                    </div>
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
