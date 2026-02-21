import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, Button, PageHeader, Input, cn, Icons } from '../components/ui';
import { useUIStore } from '../store';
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

const UserSettingsPage: React.FC = () => {
  const { theme, setTheme } = useUIStore();
  const [activeTab, setActiveTab] = useState('appearance');
  const [isSaving, setIsSaving] = useState(false);
  
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [passwordVisibility, setPasswordVisibility] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  const [passwordErrors, setPasswordErrors] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [notificationPrefs, setNotificationPrefs] = useState({
    emailBookingUpdates: true,
    emailApprovalRequests: true,
    emailSystemAlerts: false,
    browserNotifications: true,
  });

  // Load notification preferences from API on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch('/api/v1/notification-preferences');
        if (res.ok) {
          const { data } = await res.json();
          const prefs = { emailBookingUpdates: true, emailApprovalRequests: true, emailSystemAlerts: false, browserNotifications: true };
          for (const row of data || []) {
            if (row.notificationtype === 'BOOKING_UPDATE' && row.channel === 'Email') prefs.emailBookingUpdates = row.enabled;
            if (row.notificationtype === 'APPROVAL_REQUIRED' && row.channel === 'Email') prefs.emailApprovalRequests = row.enabled;
            if (row.notificationtype === 'SYSTEM' && row.channel === 'Email') prefs.emailSystemAlerts = row.enabled;
            if (row.notificationtype === 'SYSTEM' && row.channel === 'InApp') prefs.browserNotifications = row.enabled;
          }
          setNotificationPrefs(prefs);
        }
      } catch { /* fail silently, use defaults */ }
    })();
  }, []);

  const validatePasswordForm = () => {
    const errors = { currentPassword: '', newPassword: '', confirmPassword: '' };
    let isValid = true;

    if (!passwordForm.currentPassword) {
      errors.currentPassword = 'Current password is required';
      isValid = false;
    }

    if (!passwordForm.newPassword) {
      errors.newPassword = 'New password is required';
      isValid = false;
    } else if (passwordForm.newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
      isValid = false;
    }

    if (!passwordForm.confirmPassword) {
      errors.confirmPassword = 'Confirmation is required';
      isValid = false;
    } else if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
      isValid = false;
    }

    setPasswordErrors(errors);
    return isValid;
  };

  // Real-time validation for new password field
  const validateNewPassword = (password: string) => {
    if (!password) {
      return '';
    }
    if (password.length < 8) {
      return 'Password must be at least 8 characters';
    }
    return '';
  };

  // Real-time validation for confirm password field
  const validateConfirmPassword = (confirm: string) => {
    if (!confirm) {
      return '';
    }
    if (passwordForm.newPassword && confirm !== passwordForm.newPassword) {
      return 'Passwords do not match';
    }
    return '';
  };

  const handlePasswordChange = async () => {
    // Validate form first
    if (!validatePasswordForm()) {
      return;
    }
    
    setIsSaving(true);
    
    try {
      // Make API call
      const response = await authFetch('/api/v1/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      // Parse response
      let responseData;
      try {
        responseData = await response.json();
      } catch {
        responseData = null;
      }

      // If API returned error status code
      if (!response.ok) {
        let errorMsg = 'Current password is incorrect';
        
        // Try to extract error message from response
        if (responseData) {
          if (typeof responseData === 'string') {
            errorMsg = responseData;
          } else if (responseData.message) {
            errorMsg = String(responseData.message);
          } else if (responseData.error) {
            errorMsg = String(responseData.error);
          } else if (responseData.detail) {
            errorMsg = String(responseData.detail);
          }
        }
        
        // Display error under current password field
        setPasswordErrors({
          currentPassword: errorMsg,
          newPassword: '',
          confirmPassword: ''
        });
        
        return;
      }

      // If response is OK but indicates failure
      if (responseData && responseData.success === false) {
        const errorMsg = responseData.message || 'Current password is incorrect';
        setPasswordErrors({
          currentPassword: String(errorMsg),
          newPassword: '',
          confirmPassword: ''
        });
        return;
      }

      // Password changed successfully
      toast.success('Password changed successfully');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordErrors({ currentPassword: '', newPassword: '', confirmPassword: '' });

    } catch (error) {
      // Network or parsing error
      const errorMsg = error instanceof Error ? error.message : 'Failed to change password';
      setPasswordErrors({
        currentPassword: errorMsg,
        newPassword: '',
        confirmPassword: ''
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleNotificationSave = async () => {
    setIsSaving(true);
    try {
      const preferences = [
        { notificationType: 'BOOKING_UPDATE', channel: 'Email', enabled: notificationPrefs.emailBookingUpdates },
        { notificationType: 'APPROVAL_REQUIRED', channel: 'Email', enabled: notificationPrefs.emailApprovalRequests },
        { notificationType: 'SYSTEM', channel: 'Email', enabled: notificationPrefs.emailSystemAlerts },
        { notificationType: 'SYSTEM', channel: 'InApp', enabled: notificationPrefs.browserNotifications },
      ];
      const res = await authFetch('/api/v1/notification-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences }),
      });
      if (res.ok) {
        toast.success('Notification preferences saved');
      } else {
        toast.error('Failed to save preferences');
      }
    } catch {
      toast.error('Failed to save preferences');
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 'appearance', label: 'Appearance', icon: Icons.Palette },
    { id: 'password', label: 'Password', icon: Icons.Lock },
    { id: 'notifications', label: 'Notifications', icon: Icons.Bell },
  ];

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="User Settings"
        description="Manage your personal preferences and account settings"
      />

      <motion.div variants={itemVariants} className="flex flex-col lg:flex-row gap-6">
        <div className="w-full lg:w-64 shrink-0">
          <Card>
            <CardContent className="p-2">
              <nav className="space-y-1">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      activeTab === tab.id
                        ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                        : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    )}
                  >
                    <tab.icon className="w-5 h-5" />
                    {tab.label}
                  </button>
                ))}
              </nav>
            </CardContent>
          </Card>
        </div>

        <div className="flex-1">
          {activeTab === 'appearance' && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">
                  Appearance Settings
                </h3>
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-3">
                      Theme
                    </label>
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { id: 'light', label: 'Light', icon: Icons.Sun },
                        { id: 'dark', label: 'Dark', icon: Icons.Moon },
                        { id: 'system', label: 'System', icon: Icons.Monitor },
                      ].map((option) => (
                        <button
                          key={option.id}
                          onClick={() => setTheme(option.id as 'light' | 'dark' | 'system')}
                          className={cn(
                            'flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all',
                            theme === option.id
                              ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                              : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600'
                          )}
                        >
                          <option.icon className={cn(
                            'w-6 h-6',
                            theme === option.id ? 'text-primary-600' : 'text-neutral-500'
                          )} />
                          <span className={cn(
                            'text-sm font-medium',
                            theme === option.id ? 'text-primary-700 dark:text-primary-300' : 'text-neutral-600 dark:text-neutral-400'
                          )}>
                            {option.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'password' && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">
                  Change Password
                </h3>
                <div className="space-y-4 max-w-md">
                  <Input
                    label="Current Password"
                    type={passwordVisibility.currentPassword ? 'text' : 'password'}
                    value={passwordForm.currentPassword}
                    onChange={(e) => {
                      setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }));
                      if (passwordErrors.currentPassword) {
                        setPasswordErrors(prev => ({ ...prev, currentPassword: '' }));
                      }
                    }}
                    placeholder="Enter current password"
                    error={passwordErrors.currentPassword}
                    rightIcon={
                      <button
                        type="button"
                        onClick={() => setPasswordVisibility(prev => ({ ...prev, currentPassword: !prev.currentPassword }))}
                        className="text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
                      >
                        {passwordVisibility.currentPassword ? (
                          <Icons.EyeOff className="w-4 h-4" />
                        ) : (
                          <Icons.Eye className="w-4 h-4" />
                        )}
                      </button>
                    }
                  />
                  <Input
                    label="New Password"
                    type={passwordVisibility.newPassword ? 'text' : 'password'}
                    value={passwordForm.newPassword}
                    onChange={(e) => {
                      const newValue = e.target.value;
                      setPasswordForm(prev => ({ ...prev, newPassword: newValue }));
                      // Real-time validation
                      const newPasswordError = validateNewPassword(newValue);
                      setPasswordErrors(prev => ({ 
                        ...prev, 
                        newPassword: newPasswordError,
                        // Clear confirm error if passwords now match
                        confirmPassword: newValue && prev.confirmPassword && newValue === passwordForm.confirmPassword ? '' : prev.confirmPassword
                      }));
                    }}
                    placeholder="Enter new password"
                    error={passwordErrors.newPassword}
                    hint={
                      passwordErrors.newPassword 
                        ? undefined
                        : passwordForm.newPassword
                        ? `${passwordForm.newPassword.length} character${passwordForm.newPassword.length !== 1 ? 's' : ''} • Minimum 8 required`
                        : '8 characters minimum'
                    }
                    rightIcon={
                      <button
                        type="button"
                        onClick={() => setPasswordVisibility(prev => ({ ...prev, newPassword: !prev.newPassword }))}
                        className="text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
                      >
                        {passwordVisibility.newPassword ? (
                          <Icons.EyeOff className="w-4 h-4" />
                        ) : (
                          <Icons.Eye className="w-4 h-4" />
                        )}
                      </button>
                    }
                  />
                  <Input
                    label="Confirm New Password"
                    type={passwordVisibility.confirmPassword ? 'text' : 'password'}
                    value={passwordForm.confirmPassword}
                    onChange={(e) => {
                      const newValue = e.target.value;
                      setPasswordForm(prev => ({ ...prev, confirmPassword: newValue }));
                      // Real-time validation
                      const confirmPasswordError = validateConfirmPassword(newValue);
                      setPasswordErrors(prev => ({ 
                        ...prev, 
                        confirmPassword: confirmPasswordError
                      }));
                    }}
                    placeholder="Confirm new password"
                    error={passwordErrors.confirmPassword}
                    hint={
                      passwordForm.newPassword && passwordForm.confirmPassword && !passwordErrors.confirmPassword
                        ? '✓ Passwords match'
                        : undefined
                    }
                    rightIcon={
                      <button
                        type="button"
                        onClick={() => setPasswordVisibility(prev => ({ ...prev, confirmPassword: !prev.confirmPassword }))}
                        className="text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
                      >
                        {passwordVisibility.confirmPassword ? (
                          <Icons.EyeOff className="w-4 h-4" />
                        ) : (
                          <Icons.Eye className="w-4 h-4" />
                        )}
                      </button>
                    }
                  />
                  <div className="pt-4">
                    <Button
                      variant="primary"
                      onClick={handlePasswordChange}
                      isLoading={isSaving}
                      disabled={!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword}
                    >
                      <Icons.Lock className="w-4 h-4 mr-2" />
                      Update Password
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">
                  Notification Preferences
                </h3>
                <div className="space-y-4">
                  {[
                    { key: 'emailBookingUpdates', label: 'Booking Updates', description: 'Receive email notifications when bookings are created, modified, or cancelled' },
                    { key: 'emailApprovalRequests', label: 'Approval Requests', description: 'Get notified when you have new bookings to approve' },
                    { key: 'emailSystemAlerts', label: 'System Alerts', description: 'Receive alerts about system maintenance and updates' },
                    { key: 'browserNotifications', label: 'Browser Notifications', description: 'Show desktop notifications for important updates' },
                  ].map((pref) => (
                    <div key={pref.key} className="flex items-center justify-between py-3 border-b border-neutral-100 dark:border-neutral-800 last:border-0">
                      <div>
                        <p className="font-medium text-neutral-900 dark:text-white">{pref.label}</p>
                        <p className="text-sm text-neutral-500">{pref.description}</p>
                      </div>
                      <button
                        onClick={() => setNotificationPrefs(prev => ({ ...prev, [pref.key]: !prev[pref.key as keyof typeof prev] }))}
                        className={cn(
                          'relative w-11 h-6 rounded-full transition-colors',
                          notificationPrefs[pref.key as keyof typeof notificationPrefs]
                            ? 'bg-primary-600'
                            : 'bg-neutral-300 dark:bg-neutral-600'
                        )}
                      >
                        <span
                          className={cn(
                            'absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform shadow',
                            notificationPrefs[pref.key as keyof typeof notificationPrefs] && 'translate-x-5'
                          )}
                        />
                      </button>
                    </div>
                  ))}
                  <div className="pt-4">
                    <Button variant="primary" onClick={handleNotificationSave} isLoading={isSaving}>
                      <Icons.Save className="w-4 h-4 mr-2" />
                      Save Preferences
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default UserSettingsPage;
