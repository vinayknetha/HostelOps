import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Badge, PageHeader, Spinner, Icons, Pagination, cn
} from '../../components/ui';
import { authFetch } from '../../utils/authFetch';

interface AuditLogEntry {
  id: string;
  userId: string | null;
  username: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

interface PaginationInfo {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

const ACTION_BADGE_STYLES: Record<string, { variant: string; className: string }> = {
  CREATE: { variant: 'success', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  UPDATE: { variant: 'primary', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  DELETE: { variant: 'error', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
  ACTIVATE: { variant: 'success', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  DEACTIVATE: { variant: 'warning', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  APPROVE: { variant: 'success', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  REJECT: { variant: 'error', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
  CHECK_IN: { variant: 'primary', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  CHECK_OUT: { variant: 'primary', className: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
  NO_SHOW: { variant: 'warning', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  CANCEL: { variant: 'error', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
  PAYMENT_COMPLETED: { variant: 'success', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
};

const ENTITY_TYPES = ['All', 'User', 'Booking', 'Payment', 'Hostel'];

const AuditLogPage: React.FC = () => {
  const navigate = useNavigate();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [entityTypeFilter, setEntityTypeFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ page: String(currentPage), pageSize: '20' });
      if (entityTypeFilter !== 'All') params.set('entityType', entityTypeFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', `${endDate}T23:59:59`);

      const res = await authFetch(`/api/audit-logs?${params}`);
      if (res.ok) {
        const json = await res.json();
        setLogs(json.data || []);
        setPagination(json.pagination || null);
      }
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [currentPage, entityTypeFilter, startDate, endDate]);

  const handleEntityClick = (entityType: string, entityId: string | null) => {
    if (!entityId) return;
    switch (entityType) {
      case 'Booking':
        navigate(`/bookings/${entityId}`);
        break;
      case 'User':
        navigate(`/admin/employees/${entityId}`);
        break;
      case 'Hostel':
        navigate(`/hostels/${entityId}`);
        break;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const getActionBadge = (action: string) => {
    const style = ACTION_BADGE_STYLES[action] || { className: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' };
    return (
      <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium', style.className)}>
        {action.replace(/_/g, ' ')}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="Track all sensitive operations performed in the system"
      />

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Entity Type</label>
              <select
                value={entityTypeFilter}
                onChange={(e) => { setEntityTypeFilter(e.target.value); setCurrentPage(1); }}
                className="px-3 py-1.5 text-sm border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
              >
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-neutral-600 dark:text-neutral-400">From</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                className="px-3 py-1.5 text-sm border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-neutral-600 dark:text-neutral-400">To</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                className="px-3 py-1.5 text-sm border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
              />
            </div>
            {(entityTypeFilter !== 'All' || startDate || endDate) && (
              <button
                onClick={() => { setEntityTypeFilter('All'); setStartDate(''); setEndDate(''); setCurrentPage(1); }}
                className="text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400"
              >
                Clear filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center items-center py-16">
              <Spinner size="lg" />
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-neutral-500">
              <Icons.FileText className="w-12 h-12 mb-3 opacity-30" />
              <p className="text-lg font-medium">No audit logs found</p>
              <p className="text-sm mt-1">Sensitive operations will appear here when performed</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50">
                    <th className="text-left px-4 py-3 font-medium text-neutral-600 dark:text-neutral-400">Timestamp</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-600 dark:text-neutral-400">User</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-600 dark:text-neutral-400">Action</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-600 dark:text-neutral-400">Entity</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-600 dark:text-neutral-400">Entity ID</th>
                    <th className="text-left px-4 py-3 font-medium text-neutral-600 dark:text-neutral-400">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, index) => (
                    <motion.tr
                      key={log.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.02 }}
                      className="border-b border-neutral-100 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/30"
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-neutral-500 dark:text-neutral-400">
                        {formatDate(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">{log.username}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {getActionBadge(log.action)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge variant="neutral" size="sm">{log.entityType}</Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {log.entityId ? (
                          <button
                            onClick={() => handleEntityClick(log.entityType, log.entityId)}
                            className="text-primary-600 dark:text-primary-400 hover:underline font-mono text-xs"
                            title="Click to navigate"
                          >
                            {log.entityId.substring(0, 8)}...
                          </button>
                        ) : (
                          <span className="text-neutral-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 dark:text-neutral-400 max-w-xs truncate" title={log.details || ''}>
                        {log.details || '-'}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          onPageChange={setCurrentPage}
        />
      )}
    </div>
  );
};

export default AuditLogPage;
