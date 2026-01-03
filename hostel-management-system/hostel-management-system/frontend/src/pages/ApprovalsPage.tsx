import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Card, CardContent, Button, Badge, Avatar, PageHeader, Spinner, EmptyState, Icons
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
  bookingid: string;
  bookingnumber: string;
  guest_firstname: string;
  guest_lastname: string;
  guest_email: string;
  hostelname: string;
  checkindate: string;
  checkoutdate: string;
  numberofguests: number;
  purpose: string;
  totalamount: number;
  specialrequests: string;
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

const ApprovalCard: React.FC<{
  approval: PendingApproval;
  onApprove: () => void;
  onReject: () => void;
}> = ({ approval, onApprove, onReject }) => {
  const guestName = `${approval.guest_firstname || ''} ${approval.guest_lastname || ''}`.trim() || 'Guest';
  const nights = calculateNights(approval.checkindate, approval.checkoutdate);

  return (
    <motion.div variants={itemVariants}>
      <Card className="hover:border-amber-500/30 transition-colors">
        <CardContent className="p-5">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <Avatar name={guestName} size="md" />
              <div>
                <h3 className="font-semibold text-white">{guestName}</h3>
                <p className="text-sm text-slate-400">{approval.guest_email}</p>
              </div>
            </div>
            <Badge variant="warning" className="gap-1">
              <Icons.Clock className="w-3 h-3" />
              Pending
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
            <div>
              <p className="text-slate-500">Booking Number</p>
              <p className="font-medium text-white">{approval.bookingnumber}</p>
            </div>
            <div>
              <p className="text-slate-500">Hostel</p>
              <p className="font-medium text-white">{approval.hostelname || 'Guest House'}</p>
            </div>
            <div>
              <p className="text-slate-500">Check-in</p>
              <p className="font-medium text-white">{formatDate(approval.checkindate)}</p>
            </div>
            <div>
              <p className="text-slate-500">Check-out</p>
              <p className="font-medium text-white">{formatDate(approval.checkoutdate)}</p>
            </div>
            <div>
              <p className="text-slate-500">Duration</p>
              <p className="font-medium text-white">{nights} night{nights !== 1 ? 's' : ''}</p>
            </div>
            <div>
              <p className="text-slate-500">Amount</p>
              <p className="font-medium text-white">{formatCurrency(approval.totalamount)}</p>
            </div>
          </div>

          <div className="mb-4">
            <p className="text-slate-500 text-sm">Purpose</p>
            <p className="text-white">{approval.purpose}</p>
          </div>

          {approval.specialrequests && (
            <div className="mb-4 p-3 bg-slate-800/50 rounded-lg">
              <p className="text-slate-500 text-xs mb-1">Special Requests / Invited By</p>
              <p className="text-slate-300 text-sm">{approval.specialrequests}</p>
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-slate-700/50">
            <Button
              variant="outline"
              className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10"
              onClick={onReject}
            >
              <Icons.XCircle className="w-4 h-4 mr-2" />
              Reject
            </Button>
            <Button
              className="flex-1 bg-emerald-600 hover:bg-emerald-700"
              onClick={onApprove}
            >
              <Icons.CheckCircle className="w-4 h-4 mr-2" />
              Approve
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

const ApprovalsPage: React.FC = () => {
  const navigate = useNavigate();
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadApprovals();
  }, []);

  const loadApprovals = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/approvals');
      const data = await response.json();
      setApprovals(data);
    } catch (error) {
      console.error('Failed to load approvals:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprove = async (bookingId: string) => {
    try {
      const response = await fetch(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Confirmed' }),
      });
      
      if (response.ok) {
        toast.success('Booking approved successfully');
        loadApprovals();
      } else {
        toast.error('Failed to approve booking');
      }
    } catch (error) {
      toast.error('Failed to approve booking');
    }
  };

  const handleReject = async (bookingId: string) => {
    try {
      const response = await fetch(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Rejected' }),
      });
      
      if (response.ok) {
        toast.success('Booking rejected');
        loadApprovals();
      } else {
        toast.error('Failed to reject booking');
      }
    } catch (error) {
      toast.error('Failed to reject booking');
    }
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
        description="Review and approve booking requests"
        actions={
          <div className="flex items-center gap-3">
            <Badge variant="warning" size="lg">
              {approvals.length} Pending
            </Badge>
          </div>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : approvals.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <EmptyState
              icon={<Icons.CheckCircle className="w-12 h-12 text-emerald-500" />}
              title="All caught up!"
              description="There are no pending approvals at the moment"
              action={
                <Button onClick={() => navigate('/bookings')} variant="outline">
                  View All Bookings
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <motion.div
          variants={containerVariants}
          className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {approvals.map((approval) => (
            <ApprovalCard
              key={approval.bookingid}
              approval={approval}
              onApprove={() => handleApprove(approval.bookingid)}
              onReject={() => handleReject(approval.bookingid)}
            />
          ))}
        </motion.div>
      )}
    </motion.div>
  );
};

export default ApprovalsPage;
