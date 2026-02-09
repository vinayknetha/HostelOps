import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card, CardContent, Button, Badge, Avatar, PageHeader, Spinner, EmptyState, Icons
} from '../components/ui';
import { useAuthStore } from '../store';
import toast from 'react-hot-toast';
import { authFetch } from '../utils/authFetch';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

const APPROVAL_LEVELS = [
  { level: 1, name: 'Inviting Staff', shortName: 'Staff', canApprove: false, requiredRole: 'Staff', description: 'Staff initiating the booking' },
  { level: 2, name: 'Reporting Authority', shortName: 'Authority', canApprove: false, requiredRole: 'Department Authority', description: 'Department approval' },
  { level: 3, name: 'Hostel Administration', shortName: 'Admin', canApprove: true, requiredRole: 'Hostel Admin / Warden', description: 'Hostel Admin or Warden approval' }
];

interface PendingApproval {
  // Support both camelCase API response and lowercase fields
  bookingid?: string;
  id?: string;
  Id?: string;
  bookingnumber?: string;
  BookingNumber?: string;
  guest_firstname?: string;
  guest_lastname?: string;
  guest_email?: string;
  guest_phone?: string;
  guest_organization?: string;
  hostelname?: string;
  checkindate?: string;
  CheckInDate?: string;
  checkoutdate?: string;
  CheckOutDate?: string;
  numberofguests?: number;
  NumberOfGuests?: number;
  purpose?: string;
  Purpose?: string;
  totalamount?: number;
  TotalAmount?: number;
  specialrequests?: string;
  createdat?: string;
  CreatedAt?: string;
  currentapprovallevel?: number;
  CurrentApprovalLevel?: number;
  invitedby_name?: string;
  invitedby_email?: string;
  invitedbydepartment?: string;
  Department?: string;
  // Nested objects from API
  PrimaryGuest?: {
    Id: string;
    FullName: string;
    Email: string;
    Phone: string;
  };
  RequestedBy?: {
    Id: string;
    FullName: string;
    Email: string;
  };
}

interface ApprovalHistoryItem {
  approvalid: string;
  approvallevel: number;
  approverlevelname: string;
  approvername: string;
  action: string;
  comments: string;
  createdat: string;
}

const formatDate = (dateString: string) => {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatDateTime = (dateString: string) => {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
};

const calculateNights = (checkIn: string, checkOut: string) => {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
};

const ApprovalLevelIndicator: React.FC<{ currentLevel: number }> = ({ currentLevel }) => {
  return (
    <div className="flex items-center gap-1">
      {APPROVAL_LEVELS.map((level, index) => (
        <React.Fragment key={level.level}>
          <div className="flex flex-col items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                level.level < currentLevel
                  ? 'bg-emerald-500 text-white'
                  : level.level === currentLevel
                  ? 'bg-amber-500 text-white animate-pulse'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
              }`}
            >
              {level.level < currentLevel ? (
                <Icons.Check className="w-4 h-4" />
              ) : (
                level.level
              )}
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
              {level.shortName}
            </span>
          </div>
          {index < APPROVAL_LEVELS.length - 1 && (
            <div
              className={`w-8 h-0.5 mb-4 ${
                level.level < currentLevel ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

const ApprovalHistoryModal: React.FC<{
  booking: PendingApproval | null;
  history: ApprovalHistoryItem[];
  isLoading: boolean;
  onClose: () => void;
}> = ({ booking, history, isLoading, onClose }) => {
  if (!booking) return null;
  
  // Normalize booking number for display
  const bookingNumber = booking.bookingnumber || booking.BookingNumber || '---';
  const currentLevel = booking.currentapprovallevel || booking.CurrentApprovalLevel || 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-lg w-full max-h-[80vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Approval History</h2>
              <p className="text-slate-500 dark:text-slate-400">{bookingNumber}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Icons.X className="w-5 h-5 text-slate-500 dark:text-slate-400" />
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-6">
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">Current Progress</p>
            <ApprovalLevelIndicator currentLevel={currentLevel} />
          </div>

          {isLoading ? (
            <div className="flex justify-center py-8">
              <Spinner size="md" />
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-8 text-slate-500 dark:text-slate-400">
              <Icons.Clock className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>No approval actions yet</p>
              <p className="text-sm">Awaiting first level approval</p>
            </div>
          ) : (
            <div className="space-y-4">
              {history.map((item) => (
                <div
                  key={item.approvalid}
                  className={`p-4 rounded-lg border ${
                    item.action === 'Approved'
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700/50'
                      : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700/50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          item.action === 'Approved' ? 'bg-emerald-500' : 'bg-red-500'
                        }`}
                      >
                        {item.action === 'Approved' ? (
                          <Icons.Check className="w-3 h-3 text-white" />
                        ) : (
                          <Icons.X className="w-3 h-3 text-white" />
                        )}
                      </div>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {item.approverlevelname}
                      </span>
                    </div>
                    <Badge
                      variant={item.action === 'Approved' ? 'success' : 'error'}
                      size="sm"
                    >
                      {item.action}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">By: {item.approvername}</p>
                  {item.comments && (
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 italic">"{item.comments}"</p>
                  )}
                  <p className="text-xs text-slate-500 mt-2">
                    {formatDateTime(item.createdat)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

const ApprovalCard: React.FC<{
  approval: PendingApproval;
  onApprove: () => void;
  onReject: () => void;
  onViewHistory: () => void;
}> = ({ approval, onApprove, onReject, onViewHistory }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Normalize data from both API formats
  const bookingNumber = approval.bookingnumber || approval.BookingNumber || '---';
  const guestName = approval.PrimaryGuest?.FullName || 
    `${approval.guest_firstname || ''} ${approval.guest_lastname || ''}`.trim() || 'Guest';
  const guestEmail = approval.PrimaryGuest?.Email || approval.guest_email || '';
  const checkInDate = approval.checkindate || approval.CheckInDate || '';
  const checkOutDate = approval.checkoutdate || approval.CheckOutDate || '';
  const hostelName = approval.hostelname || 'Guest House';
  const purpose = approval.purpose || approval.Purpose || '';
  const totalAmount = approval.totalamount ?? approval.TotalAmount ?? 0;
  const department = approval.invitedbydepartment || approval.Department || '';
  const invitedByName = approval.invitedby_name || approval.RequestedBy?.FullName || '';
  const specialRequests = approval.specialrequests || '';
  const currentLevel = approval.currentapprovallevel || approval.CurrentApprovalLevel || 1;
  
  const nights = calculateNights(checkInDate, checkOutDate);
  const currentLevelInfo = APPROVAL_LEVELS.find(l => l.level === currentLevel) || APPROVAL_LEVELS[0];

  return (
    <motion.div variants={itemVariants}>
      <Card className="hover:border-amber-500/30 transition-colors">
        <CardContent className="p-5">
          <div 
            className="flex items-start justify-between cursor-pointer"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <div className="flex items-center gap-3">
              <Avatar name={guestName} size="md" />
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white">{guestName}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">{bookingNumber} | {formatDate(checkInDate)} - {formatDate(checkOutDate)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="warning" className="gap-1">
                Level {currentLevel}
              </Badge>
              <motion.div
                animate={{ rotate: isExpanded ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <Icons.ChevronDown className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              </motion.div>
            </div>
          </div>

          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="pt-4">
                  <div className="mb-4">
                    <ApprovalLevelIndicator currentLevel={currentLevel} />
                  </div>

                  <div className="p-3 bg-slate-100 dark:bg-slate-800/50 rounded-lg mb-4">
                    <p className="text-xs text-slate-500 mb-1">Pending: {currentLevelInfo.name}</p>
                    <p className="text-sm text-amber-600 dark:text-amber-400 font-medium">
                      Awaiting {currentLevelInfo.name} approval
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                      Required Role: <span className="font-medium text-slate-700 dark:text-slate-300">{currentLevelInfo.requiredRole}</span>
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                    <div>
                      <p className="text-slate-500">Hostel</p>
                      <p className="font-medium text-slate-900 dark:text-white">{hostelName}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Email</p>
                      <p className="font-medium text-slate-900 dark:text-white">{guestEmail || '---'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Duration</p>
                      <p className="font-medium text-slate-900 dark:text-white">{nights} night{nights !== 1 ? 's' : ''}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Amount</p>
                      <p className="font-medium text-slate-900 dark:text-white">{formatCurrency(totalAmount)}</p>
                    </div>
                  </div>

                  <div className="mb-4">
                    <p className="text-slate-500 text-sm">Purpose</p>
                    <p className="text-slate-900 dark:text-white">{purpose || '---'}</p>
                  </div>

                  {invitedByName && (
                    <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700/30 rounded-lg">
                      <p className="text-blue-600 dark:text-blue-400 text-xs mb-1">Invited By</p>
                      <p className="text-slate-900 dark:text-white text-sm font-medium">{invitedByName}</p>
                      {department && (
                        <p className="text-slate-500 dark:text-slate-400 text-xs">{department}</p>
                      )}
                    </div>
                  )}

                  {specialRequests && (
                    <div className="mb-4 p-3 bg-slate-100 dark:bg-slate-800/50 rounded-lg">
                      <p className="text-slate-500 text-xs mb-1">Special Requests</p>
                      <p className="text-slate-700 dark:text-slate-300 text-sm">{specialRequests}</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex gap-2 pt-4 border-t border-slate-200 dark:border-slate-700/50 mt-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => { e.stopPropagation(); onViewHistory(); }}
              className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <Icons.History className="w-4 h-4 mr-1" />
              History
            </Button>
            <div className="flex-1" />
            {currentLevel === 3 ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-red-400 dark:border-red-500/50 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                  onClick={(e) => { e.stopPropagation(); onReject(); }}
                >
                  <Icons.XCircle className="w-4 h-4 mr-1" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={(e) => { e.stopPropagation(); onApprove(); }}
                >
                  <Icons.CheckCircle className="w-4 h-4 mr-1" />
                  Approve
                </Button>
              </>
            ) : (
              <div className="p-2 bg-slate-100 dark:bg-slate-800/50 rounded-lg text-xs text-slate-500 dark:text-slate-400">
                <Icons.Lock className="w-3 h-3 inline mr-1" />
                Approval unavailable at this level
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

const ApprovalsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuthStore();
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState<PendingApproval | null>(null);
  const [approvalHistory, setApprovalHistory] = useState<ApprovalHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [isApprovedBooking, setIsApprovedBooking] = useState<string | null>(null);
  const [isRejectedBooking, setIsRejectedBooking] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  
  const bookingFilter = searchParams.get('booking');

  useEffect(() => {
    loadApprovals();
  }, []);
  
  useEffect(() => {
    if (bookingFilter && approvals.length > 0) {
      const matchingApproval = approvals.find(a => 
        (a.bookingnumber || a.BookingNumber) === bookingFilter
      );
      if (matchingApproval) {
        setSelectedBooking(matchingApproval);
        const bookingId = matchingApproval.bookingid || matchingApproval.id || matchingApproval.Id || '';
        loadApprovalHistory(bookingId);
      }
    }
  }, [bookingFilter, approvals]);

  const loadApprovals = async () => {
    setIsLoading(true);
    try {
      const response = await authFetch('/api/v1/approvals');
      const jsonData = await response.json();
      // Handle wrapped responses { success: true, data: [...] }
      const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
      setApprovals(data);
    } catch (error) {
      console.error('Failed to load approvals:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadApprovalHistory = async (bookingId: string) => {
    if (!bookingId) return;
    setHistoryLoading(true);
    try {
      const response = await authFetch(`/api/v1/approvals/history/${bookingId}`);
      const jsonData = await response.json();
      // Handle wrapped responses { success: true, data: [...] }
      const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
      setApprovalHistory(data);
    } catch (error) {
      console.error('Failed to load approval history:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleViewHistory = (approval: PendingApproval) => {
    setSelectedBooking(approval);
    const bookingId = approval.bookingid || approval.id || approval.Id || '';
    loadApprovalHistory(bookingId);
  };

  const handleApprove = async (bookingId: string) => {
    const comments = prompt('Add approval comments (optional):') || '';
    
    try {
      const response = await authFetch(`/api/v1/approvals/${bookingId}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          comments
        }),
      });
      
      if (response.ok) {
        const result = await response.json();
        toast.success('Booking approved successfully');
        loadApprovals();
      } else if (response.status === 403) {
        toast.error('You are not authorized to approve this booking. Only Hostel Admin and Warden can approve.');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to approve booking');
      }
    } catch (error) {
      toast.error('Failed to approve booking');
    }
  };

  const handleReject = async (bookingId: string) => {
    const reason = prompt('Please provide a reason for rejection:');
    if (reason === null) return;
    
    try {
      const response = await authFetch(`/api/v1/approvals/${bookingId}/reject`, {
        method: 'POST',
        body: JSON.stringify({
          reason: reason || 'Rejected'
        }),
      });
      
      if (response.ok) {
        toast.success('Booking rejected successfully');
        loadApprovals();
      } else if (response.status === 403) {
        toast.error('You are not authorized to reject this booking. Only Hostel Admin and Warden can reject.');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to reject booking');
      }
    } catch (error) {
      toast.error('Failed to reject booking');
    }
  };

  const filteredApprovals = selectedLevel 
    ? approvals.filter(a => (a.currentapprovallevel || a.CurrentApprovalLevel || 1) === selectedLevel)
    : approvals;

  const groupedApprovals = APPROVAL_LEVELS.map(level => ({
    ...level,
    approvals: filteredApprovals.filter(a => (a.currentapprovallevel || a.CurrentApprovalLevel || 1) === level.level)
  }));

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="Approval Workflow"
        description="Multi-level approval system with role-based authorization (Admin & Warden can approve at Level 3)"
        actions={
          <div className="flex items-center gap-3">
            <Badge variant="warning" size="lg">
              {approvals.length} Pending
            </Badge>
          </div>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-8">
              {APPROVAL_LEVELS.map((level) => {
                const count = approvals.filter(a => (a.currentapprovallevel || a.CurrentApprovalLevel || 1) === level.level).length;
                const isSelected = selectedLevel === level.level;
                return (
                  <button
                    key={level.level}
                    onClick={() => setSelectedLevel(isSelected ? null : level.level)}
                    className={`flex items-center gap-2 p-2 rounded-lg transition-all ${
                      isSelected 
                        ? 'bg-amber-500/20 ring-2 ring-amber-500' 
                        : 'hover:bg-slate-100 dark:hover:bg-slate-700/50'
                    }`}
                    title={`${level.name} - Required: ${level.requiredRole}`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-colors ${
                      isSelected 
                        ? 'bg-amber-500 text-white scale-110' 
                        : count > 0 
                          ? 'bg-amber-500 text-white' 
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                    }`}>
                      {count}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{level.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {level.canApprove ? 'Can Approve' : 'View Only'} • {level.requiredRole}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            {selectedLevel && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedLevel(null)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <Icons.X className="w-4 h-4 mr-1" />
                Clear Filter
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-l-4 border-l-blue-500 bg-blue-50 dark:bg-blue-900/20">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Icons.Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 text-sm text-slate-700 dark:text-slate-300">
              <p className="font-medium text-blue-600 dark:text-blue-400 mb-1">Authorization Notice</p>
              <p>Only users with <span className="font-semibold">Hostel Admin or Warden</span> roles can approve or reject bookings at Level 3. 
              Access to approve/reject actions is controlled by the <span className="font-mono text-xs bg-blue-100 dark:bg-blue-900/50 px-1 py-0.5 rounded">CanApproveBookings</span> policy.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : filteredApprovals.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <EmptyState
              icon={<Icons.CheckCircle className="w-12 h-12 text-emerald-500" />}
              title={selectedLevel ? "No approvals at this level" : "All caught up!"}
              description={selectedLevel 
                ? `There are no pending approvals at Level ${selectedLevel}` 
                : "There are no pending approvals at the moment"}
              action={
                selectedLevel ? (
                  <Button onClick={() => setSelectedLevel(null)} variant="outline">
                    Show All Levels
                  </Button>
                ) : (
                  <Button onClick={() => navigate('/admin/bookings')} variant="outline">
                    View All Bookings
                  </Button>
                )
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {groupedApprovals.filter(g => g.approvals.length > 0).map((group) => (
            <div key={group.level}>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <span className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center text-sm text-white">
                  {group.level}
                </span>
                {group.name}
                {group.canApprove && (
                  <Badge variant="success" size="sm" className="ml-auto">
                    Can Approve • {group.requiredRole}
                  </Badge>
                )}
                {!group.canApprove && (
                  <Badge variant="neutral" size="sm" className="ml-auto">
                    View Only
                  </Badge>
                )}
                <Badge variant="neutral" size="sm">{group.approvals.length}</Badge>
              </h3>
              <motion.div
                variants={containerVariants}
                className="flex flex-col gap-6"
              >
                {group.approvals.map((approval) => {
                  const bookingId = approval.bookingid || approval.id || approval.Id || '';
                  return (
                    <ApprovalCard
                      key={bookingId}
                      approval={approval}
                      onApprove={() => handleApprove(bookingId)}
                      onReject={() => handleReject(bookingId)}
                      onViewHistory={() => handleViewHistory(approval)}
                    />
                  );
                })}
              </motion.div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {selectedBooking && (
          <ApprovalHistoryModal
            booking={selectedBooking}
            history={approvalHistory}
            isLoading={historyLoading}
            onClose={() => setSelectedBooking(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default ApprovalsPage;
