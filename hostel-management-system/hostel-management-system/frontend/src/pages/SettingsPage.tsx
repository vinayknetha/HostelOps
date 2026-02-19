import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, PageHeader, cn, Icons
} from '../components/ui';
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

interface SystemConfig {
  key: string;
  value: string;
  label: string;
  description: string;
  type: 'text' | 'number' | 'boolean' | 'select';
  options?: string[];
  category: string;
}

interface NotificationTemplate {
  id: string;
  code: string;
  name: string;
  channel: string;
  subject: string;
  body: string;
  active: boolean;
}

const mockConfigs: SystemConfig[] = [
  { key: 'max_booking_days_advance', value: '90', label: 'Max Booking Days in Advance', description: 'Maximum number of days a booking can be made in advance', type: 'number', category: 'Booking' },
  { key: 'min_booking_days_advance', value: '1', label: 'Min Booking Days in Advance', description: 'Minimum number of days before check-in for booking', type: 'number', category: 'Booking' },
  { key: 'max_stay_duration', value: '30', label: 'Max Stay Duration (Days)', description: 'Maximum number of days for a single booking', type: 'number', category: 'Booking' },
  { key: 'check_in_time', value: '14:00', label: 'Default Check-in Time', description: 'Standard check-in time for all hostels', type: 'text', category: 'Booking' },
  { key: 'check_out_time', value: '11:00', label: 'Default Check-out Time', description: 'Standard check-out time for all hostels', type: 'text', category: 'Booking' },
  { key: 'gst_rate', value: '18', label: 'GST Rate (%)', description: 'Goods and Services Tax rate applied to bookings', type: 'number', category: 'Payment' },
  { key: 'payment_gateway', value: 'razorpay', label: 'Payment Gateway', description: 'Active payment gateway for online payments', type: 'select', options: ['razorpay', 'paytm', 'stripe'], category: 'Payment' },
  { key: 'currency', value: 'INR', label: 'Currency', description: 'Default currency for transactions', type: 'select', options: ['INR', 'USD', 'EUR'], category: 'Payment' },
  { key: 'email_notifications', value: 'true', label: 'Email Notifications', description: 'Send email notifications for booking updates', type: 'boolean', category: 'Notifications' },
  { key: 'sms_notifications', value: 'false', label: 'SMS Notifications', description: 'Send SMS notifications for booking updates', type: 'boolean', category: 'Notifications' },
  { key: 'approval_required', value: 'true', label: 'Approval Required', description: 'Require approval workflow for bookings', type: 'boolean', category: 'Workflow' },
  { key: 'auto_cancel_pending', value: '48', label: 'Auto-cancel Pending Bookings (Hours)', description: 'Automatically cancel bookings pending approval after this duration', type: 'number', category: 'Workflow' },
  { key: 'sms_sender_id', value: 'NITCGH', label: 'SMS Sender ID', description: 'Sender ID for SMS messages (max 6 characters)', type: 'text', category: 'Message Templates' },
  { key: 'sms_booking_confirmed', value: 'true', label: 'Send Booking Confirmation SMS', description: 'Send SMS when booking is confirmed', type: 'boolean', category: 'Message Templates' },
  { key: 'sms_checkin_reminder', value: 'true', label: 'Send Check-in Reminder SMS', description: 'Send SMS reminder before check-in date', type: 'boolean', category: 'Message Templates' },
  { key: 'sms_payment_receipt', value: 'false', label: 'Send Payment Receipt SMS', description: 'Send SMS when payment is received', type: 'boolean', category: 'Message Templates' },
];

const categories = ['Booking', 'Payment', 'Notifications', 'Workflow', 'Email Templates', 'Message Templates'];

const SettingsPage: React.FC = () => {
  const [configs, setConfigs] = useState<SystemConfig[]>(mockConfigs);
  const [activeTab, setActiveTab] = useState('Booking');
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null);

  useEffect(() => {
    if (activeTab === 'Email Templates') {
      fetchTemplates();
    }
  }, [activeTab]);

  const fetchTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const response = await authFetch('/api/v1/notification-templates');
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
      toast.error('Failed to load templates');
    } finally {
      setLoadingTemplates(false);
    }
  };

  const handleChange = (key: string, value: string) => {
    setConfigs(prev => prev.map(c => c.key === key ? { ...c, value } : c));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      toast.success('Settings saved successfully');
      setHasChanges(false);
    } catch (error) {
      toast.error('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setConfigs(mockConfigs);
    setHasChanges(false);
    toast.success('Settings reset to defaults');
  };

  const handleSaveTemplate = async () => {
    if (!editingTemplate) return;

    const name = editingTemplate.name?.trim() || '';
    const subject = editingTemplate.subject?.trim() || '';
    const body = editingTemplate.body?.trim() || '';

    if (!name || !subject || !body) {
      toast.error('Template name, subject, and body are required');
      return;
    }
    
    setIsSaving(true);
    try {
      const response = await authFetch(`/api/v1/notification-templates/${editingTemplate.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          subject,
          body,
          active: editingTemplate.active,
        }),
      });
      
      if (response.ok) {
        const updated = await response.json();
        setTemplates(prev => prev.map(t => t.id === updated.id ? updated : t));
        setEditingTemplate(null);
        toast.success('Template saved successfully');
      } else {
        throw new Error('Failed to save template');
      }
    } catch (error) {
      toast.error('Failed to save template');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredConfigs = configs.filter(c => c.category === activeTab);

  const renderEmailTemplatesContent = () => {
    if (loadingTemplates) {
      return (
        <div className="flex items-center justify-center py-12">
          <Icons.Loader className="w-8 h-8 animate-spin text-primary-500" />
        </div>
      );
    }

    if (editingTemplate) {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setEditingTemplate(null)}
              className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            >
              <Icons.ArrowLeft className="w-4 h-4" />
              Back to Templates
            </button>
            <Button variant="primary" onClick={handleSaveTemplate} isLoading={isSaving}>
              <Icons.Save className="w-4 h-4 mr-2" />
              Save Template
            </Button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Template Name
              </label>
              <input
                type="text"
                value={editingTemplate.name}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Subject Line
              </label>
              <input
                type="text"
                value={editingTemplate.subject}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Email Body
              </label>
              <textarea
                value={editingTemplate.body}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                rows={12}
                className="w-full px-4 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 font-mono text-sm"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setEditingTemplate({ ...editingTemplate, active: !editingTemplate.active })}
                className={cn(
                  'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                  editingTemplate.active ? 'bg-primary-600' : 'bg-neutral-300 dark:bg-neutral-600'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                    editingTemplate.active ? 'translate-x-6' : 'translate-x-1'
                  )}
                />
              </button>
              <span className="text-sm text-neutral-700 dark:text-neutral-300">
                {editingTemplate.active ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div className="mt-4 p-4 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl">
              <h4 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Available Variables</h4>
              <div className="flex flex-wrap gap-2">
                {['{{BookingNumber}}', '{{GuestName}}', '{{ApproverName}}', '{{Organization}}', '{{Purpose}}', '{{CheckInDate}}', '{{CheckOutDate}}', '{{BookingStatusUrl}}', '{{InstitutionName}}', '{{InstitutionAddress}}', '{{ContactNumber}}', '{{ContactEmail}}', '{{CheckInTime}}', '{{CheckOutTime}}', '{{RoomNumber}}', '{{TotalAmount}}', '{{Amount}}', '{{PaymentDate}}', '{{TransactionId}}'].map((variable) => (
                  <code key={variable} className="px-2 py-1 bg-neutral-200 dark:bg-neutral-700 rounded text-xs text-neutral-700 dark:text-neutral-300">
                    {variable}
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {templates.map((template) => (
          <div
            key={template.id}
            className="p-4 border border-neutral-200 dark:border-neutral-700 rounded-xl hover:border-primary-300 dark:hover:border-primary-700 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-medium text-neutral-900 dark:text-white">{template.name}</h4>
                  <span className={cn(
                    'px-2 py-0.5 rounded-full text-xs font-medium',
                    template.active
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'
                  )}>
                    {template.active ? 'Active' : 'Inactive'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                    {template.channel}
                  </span>
                </div>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                  {template.code}
                </p>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-2">
                  <span className="font-medium">Subject:</span> {template.subject}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingTemplate(template)}
              >
                <Icons.Edit className="w-4 h-4 mr-1" />
                Edit
              </Button>
            </div>
          </div>
        ))}

        {templates.length === 0 && (
          <div className="text-center py-8 text-neutral-500">
            No notification templates found
          </div>
        )}
      </div>
    );
  };

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="System Settings"
        description="Configure system-wide settings and preferences"
        actions={
          activeTab !== 'Email Templates' && (
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={handleReset} disabled={!hasChanges}>
                Reset to Defaults
              </Button>
              <Button variant="primary" onClick={handleSave} isLoading={isSaving} disabled={!hasChanges}>
                <Icons.Save className="w-4 h-4 mr-2" />
                Save Changes
              </Button>
            </div>
          )
        }
      />

      <motion.div variants={itemVariants} className="flex flex-col lg:flex-row gap-6">
        <div className="w-full lg:w-64 shrink-0">
          <Card>
            <CardContent className="p-2">
              <nav className="space-y-1">
                {categories.map((category) => {
                  const Icon = category === 'Booking' ? Icons.Calendar :
                              category === 'Payment' ? Icons.CreditCard :
                              category === 'Notifications' ? Icons.Bell :
                              category === 'Workflow' ? Icons.Settings :
                              category === 'Email Templates' ? Icons.Mail :
                              category === 'Message Templates' ? Icons.MessageSquare :
                              Icons.Settings;
                  return (
                    <button
                      key={category}
                      onClick={() => setActiveTab(category)}
                      className={cn(
                        'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-colors',
                        activeTab === category
                          ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                      )}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="font-medium">{category}</span>
                    </button>
                  );
                })}
              </nav>
            </CardContent>
          </Card>
        </div>

        <div className="flex-1">
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-6">
                {activeTab === 'Email Templates' && !editingTemplate ? 'Notification Templates' : `${activeTab} Settings`}
              </h3>
              
              {activeTab === 'Email Templates' ? (
                renderEmailTemplatesContent()
              ) : (
                <div className="space-y-6">
                  {filteredConfigs.map((config) => (
                    <div key={config.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-700 last:border-0 last:pb-0">
                      <div className="flex-1">
                        <label className="block font-medium text-neutral-900 dark:text-white mb-1">
                          {config.label}
                        </label>
                        <p className="text-sm text-neutral-500">{config.description}</p>
                      </div>
                      
                      <div className="sm:w-48">
                        {config.type === 'boolean' ? (
                          <button
                            onClick={() => handleChange(config.key, config.value === 'true' ? 'false' : 'true')}
                            className={cn(
                              'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                              config.value === 'true' ? 'bg-primary-600' : 'bg-neutral-300 dark:bg-neutral-600'
                            )}
                          >
                            <span
                              className={cn(
                                'inline-block h-4 w-4 transform rounded-full bg-white transition-transform',
                                config.value === 'true' ? 'translate-x-6' : 'translate-x-1'
                              )}
                            />
                          </button>
                        ) : config.type === 'select' ? (
                          <select
                            value={config.value}
                            onChange={(e) => handleChange(config.key, e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                          >
                            {config.options?.map(opt => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={config.type}
                            value={config.value}
                            onChange={(e) => handleChange(config.key, e.target.value)}
                            className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {activeTab !== 'Email Templates' && (
            <motion.div variants={itemVariants} className="mt-6">
              <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Icons.AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
                    <div>
                      <h4 className="font-medium text-amber-800 dark:text-amber-300">Important Note</h4>
                      <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                        Changes to these settings will affect all new bookings. Existing bookings will not be modified.
                        Some changes may require a system restart to take effect.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default SettingsPage;
