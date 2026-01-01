import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Card, CardContent, CardHeader, Button, Badge, Avatar, PageHeader, Spinner, cn, Icons
} from '../components/ui';
import toast from 'react-hot-toast';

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

interface PendingApproval {
  id: number;
  bookingNumber: string;
  guestName: string;
  guestEmail: string;
  hostelName: string;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  numberOfGuests: number;
  purpose: string;
  totalAmount: number;
  currentLevel: number;
  requiredLevel: string;
  invitedBy: string;
  invitedByDepartment: string;
  submittedAt: string;
  urgency: 'normal' | 'high' | 'urgent';
}

const mockPendingApprovals: PendingApproval[] = [
  {
    id: 5,
    bookingNumber: 'BK-20241205-0001',
    guestName: 'Mrs. Anjali Sharma',
    guestEmail: 'anjali.s@gmail.com',
    hostelName: 'Guest House',
    roomType: 'Standard Single',
    checkInDate: '2024-12-15',
    checkOutDate: '2024-12-17',
    numberOfGuests: 1,
    purpose: 'Family Visit',
    totalAmount: 2832,
    currentLevel: 2,
    requiredLevel: 'Department Approval',
    invitedBy: 'Prof. Sanjay Gupta',
    invitedByDepartment: 'CSE',
    submittedAt: '2024-12-03T10:30:00',
    urgency: 'normal',
  },
  {
    id: 6,
    bookingNumber: 'BK-20241206-0001',
    guestName: 'Dr. Michael Chen',
    guestEmail: 'michael.chen@stanford.edu',
    hostelName: 'Guest House',
    roomType: 'Deluxe Double',
    checkInDate: '2024-12-20',
    checkOutDate: '2024-12-22',
    numberOfGuests: 2,
    purpose: 'Research Collaboration - AI/ML Workshop',
    totalAmount: 5664,
    currentLevel: 1,
    requiredLevel: 'Staff Verification',
    invitedBy: 'Dr. Vijay Raman',
    invitedByDepartment: 'Computer Science',
    submittedAt: '2024-12-04T14:15:00',
    urgency: 'high',
  },
  {
    id: 7,
    bookingNumber: 'BK-20241206-0002',
    guestName: 'Mr. Suresh Reddy',
    guestEmail: 'suresh.r@tcs.com',
    hostelName: 'Guest House',
    roomType: 'Standard Double',
    checkInDate: '2024-12-18',
    checkOutDate: '2024-12-19',
    numberOfGuests: 1,
    purpose: 'Campus Recruitment Drive',
    totalAmount: 1416,
    currentLevel: 2,
    requiredLevel: 'Department Approval',
    invitedBy: 'Manoj K',
    invitedByDepartment: 'T&P',
    submittedAt: '2024-12-05T09:00:00',
    urgency: 'urgent',
  },
];

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatDateTime = (dateString: string) => {
  return new Date(dateString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

const calculateNights = (checkIn: string, checkOut: string) => {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
};

const ApprovalsPage: React.FC = () => {
  const navigate = useNavigate();
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedApproval, setSelectedApproval] = useState<PendingApproval | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [processingId, setProcessingId] = useState<number | null>(null);

  useEffect(() => {
    loadApprovals();
  }, []);

  const loadApprovals = async () => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setApprovals(mockPendingApprovals);
    } catch (error) {
      console.error('Failed to load approvals:', error);
      toast.error('Failed to load pending approvals');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprove = async (approval: PendingApproval) => {
    setProcessingId(approval.id);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      setApprovals(prev => prev.filter(a => a.id !== approval.id));
      toast.success(`Booking ${approval.bookingNumber} approved successfully`);
    } catch (error) {
      toast.error('Failed to approve booking');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async () => {
    if (!selectedApproval || !rejectReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }

    setProcessingId(selectedApproval.id);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      setApprovals(prev => prev.filter(a => a.id !== selectedApproval.id));
      toast.success(`Booking ${selectedApproval.bookingNumber} rejected`);
      setShowRejectModal(false);
      setRejectReason('');
      setSelectedApproval(null);
    } catch (error) {
      toast.error('Failed to reject booking');
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectModal = (approval: PendingApproval) => {
    setSelectedApproval(approval);
    setShowRejectModal(true);
  };

  const urgencyConfig = {
    normal: { label: 'Normal', variant: 'neutral' as const },
    high: { label: 'High Priority', variant: 'warning' as const },
    urgent: { label: 'Urgent', variant: 'error' as const },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="Pending Approvals"
        description="Review and approve guest booking requests"
        breadcrumbs={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Approvals' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" leftIcon={<Icons.RefreshCw className="w-4 h-4" />} onClick={loadApprovals}>
              Refresh
            </Button>
          </div>
        }
      />

      <motion.div variants={itemVariants}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800">
            <CardContent className="py-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/50 rounded-xl flex items-center justify-center">
                  <Icons.Clock className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{approvals.length}</p>
                  <p className="text-sm text-amber-600 dark:text-amber-500">Pending Approvals</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border-red-200 dark:border-red-800">
            <CardContent className="py-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/50 rounded-xl flex items-center justify-center">
                  <Icons.AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-700 dark:text-red-400">
                    {approvals.filter(a => a.urgency === 'urgent').length}
                  </p>
                  <p className="text-sm text-red-600 dark:text-red-500">Urgent Requests</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
            <CardContent className="py-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/50 rounded-xl flex items-center justify-center">
                  <Icons.Calendar className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">
                    {approvals.filter(a => {
                      const checkIn = new Date(a.checkInDate);
                      const today = new Date();
                      const diff = (checkIn.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
                      return diff <= 7;
                    }).length}
                  </p>
                  <p className="text-sm text-blue-600 dark:text-blue-500">Check-in within 7 days</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        {isLoading ? (
          <Card>
            <div className="p-8 flex items-center justify-center">
              <Spinner size="lg" />
            </div>
          </Card>
        ) : approvals.length === 0 ? (
          <Card>
            <div className="p-12 text-center">
              <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Icons.CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold text-neutral-900 dark:text-white mb-2">All caught up!</h3>
              <p className="text-neutral-500">No pending approvals at the moment.</p>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {approvals.map((approval) => {
              const nights = calculateNights(approval.checkInDate, approval.checkOutDate);
              const urgency = urgencyConfig[approval.urgency];
              const isProcessing = processingId === approval.id;

              return (
                <motion.div key={approval.id} variants={itemVariants}>
                  <Card className={cn(
                    'hover:shadow-lg transition-shadow',
                    approval.urgency === 'urgent' && 'border-l-4 border-l-red-500',
                    approval.urgency === 'high' && 'border-l-4 border-l-amber-500'
                  )}>
                    <CardContent className="p-6">
                      <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                        <div className="flex-1 space-y-4">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-3 mb-1">
                                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                                  {approval.bookingNumber}
                                </h3>
                                <Badge variant={urgency.variant}>{urgency.label}</Badge>
                                <Badge variant="info">{approval.requiredLevel}</Badge>
                              </div>
                              <p className="text-sm text-neutral-500">
                                Submitted {formatDateTime(approval.submittedAt)}
                              </p>
                            </div>
                          </div>

                          <div className="grid md:grid-cols-2 gap-4">
                            <div className="space-y-3">
                              <div className="flex items-center gap-3">
                                <Avatar name={approval.guestName} size="sm" />
                                <div>
                                  <p className="font-medium text-neutral-900 dark:text-white">{approval.guestName}</p>
                                  <p className="text-sm text-neutral-500">{approval.guestEmail}</p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 text-sm">
                                <Icons.Building2 className="w-4 h-4 text-neutral-400" />
                                <span className="text-neutral-600 dark:text-neutral-300">
                                  {approval.hostelName} - {approval.roomType}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 text-sm">
                                <Icons.Calendar className="w-4 h-4 text-neutral-400" />
                                <span className="text-neutral-600 dark:text-neutral-300">
                                  {formatDate(approval.checkInDate)} to {formatDate(approval.checkOutDate)} ({nights} night{nights > 1 ? 's' : ''})
                                </span>
                              </div>
                            </div>

                            <div className="space-y-3">
                              <div className="flex items-center gap-2 text-sm">
                                <Icons.User className="w-4 h-4 text-neutral-400" />
                                <span className="text-neutral-600 dark:text-neutral-300">
                                  Invited by: <span className="font-medium">{approval.invitedBy}</span> ({approval.invitedByDepartment})
                                </span>
                              </div>

                              <div className="flex items-center gap-2 text-sm">
                                <Icons.FileText className="w-4 h-4 text-neutral-400" />
                                <span className="text-neutral-600 dark:text-neutral-300">
                                  Purpose: {approval.purpose}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 text-sm">
                                <Icons.Users className="w-4 h-4 text-neutral-400" />
                                <span className="text-neutral-600 dark:text-neutral-300">
                                  {approval.numberOfGuests} guest{approval.numberOfGuests > 1 ? 's' : ''}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-4">
                          <div className="text-right">
                            <p className="text-2xl font-bold text-neutral-900 dark:text-white">
                              {formatCurrency(approval.totalAmount)}
                            </p>
                            <p className="text-sm text-neutral-500">Total Amount</p>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => navigate(`/bookings/${approval.id}`)}
                            >
                              View Details
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => openRejectModal(approval)}
                              disabled={isProcessing}
                            >
                              <Icons.XCircle className="w-4 h-4 mr-1" />
                              Reject
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleApprove(approval)}
                              isLoading={isProcessing}
                              disabled={isProcessing}
                            >
                              <Icons.CheckCircle className="w-4 h-4 mr-1" />
                              Approve
                            </Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

      {showRejectModal && selectedApproval && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowRejectModal(false)} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative bg-white dark:bg-neutral-900 rounded-2xl shadow-xl w-full max-w-md mx-4 p-6"
          >
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-2">
              Reject Booking
            </h3>
            <p className="text-sm text-neutral-500 mb-4">
              Are you sure you want to reject booking <span className="font-medium">{selectedApproval.bookingNumber}</span>?
            </p>

            <div className="mb-4">
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Reason for rejection <span className="text-red-500">*</span>
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="Please provide a reason for rejection..."
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
              />
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setShowRejectModal(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                className="bg-red-600 hover:bg-red-700"
                onClick={handleReject}
                isLoading={processingId === selectedApproval.id}
              >
                Reject Booking
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};

export default ApprovalsPage;
