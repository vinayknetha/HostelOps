import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, Badge, Avatar, PageHeader, Spinner, Icons
} from '../components/ui';
import { useAuthStore } from '../store';
import toast from 'react-hot-toast';
import { authFetch } from '../utils/authFetch';

interface BookingDetail {
  bookingid: string;
  bookingnumber: string;
  bookingtype: string;
  status: string;
  guest_firstname: string;
  guest_lastname: string;
  guest_email: string;
  guest_phone: string;
  guest_organization: string;
  guest_address: string;
  guest_idtype: string;
  guest_idnumber: string;
  guest_idproofdocurl: string;
  hostelid: string;
  hostelname: string;
  checkindate: string;
  checkoutdate: string;
  numberofguests: number;
  purpose: string;
  specialrequests: string;
  totalamount: number;
  paymentstatus: string;
  currentapprovallevel: number;
  createdat: string;
  updatedat: string;
  invitedby_name: string;
  invitedby_email: string;
  invitedbydepartment: string;
  roomnumbers: string;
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

const DEFAULT_APPROVAL_LEVELS = [
  { level: 1, name: 'Inviting Staff', shortName: 'Staff', roles: ['STAFF', 'WARDEN', 'CARETAKER'] },
  { level: 2, name: 'Reporting Authority', shortName: 'Authority', roles: ['DEPT_HEAD', 'CONVENER'] },
  { level: 3, name: 'Hostel Administration', shortName: 'Admin', roles: ['HOSTEL_ADMIN'] }
];

const statusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'info' | 'neutral'; label: string }> = {
  'Checked In': { variant: 'success', label: 'Checked In' },
  'CheckedIn': { variant: 'success', label: 'Checked In' },
  'CheckedOut': { variant: 'neutral', label: 'Checked Out' },
  'Confirmed': { variant: 'info', label: 'Confirmed' },
  'Pending': { variant: 'warning', label: 'Pending' },
  'PendingApproval': { variant: 'warning', label: 'Pending Approval' },
  'PaymentPending': { variant: 'info', label: 'Payment Pending' },
  'Completed': { variant: 'neutral', label: 'Completed' },
  'Cancelled': { variant: 'error', label: 'Cancelled' },
  'Rejected': { variant: 'error', label: 'Rejected' },
  'NoShow': { variant: 'warning', label: 'No Show' },
};

const paymentStatusConfig: Record<string, { variant: 'success' | 'warning' | 'error' | 'neutral'; label: string }> = {
  Paid: { variant: 'success', label: 'Paid' },
  Pending: { variant: 'warning', label: 'Payment Pending' },
  Refunded: { variant: 'neutral', label: 'Refunded' },
  Failed: { variant: 'error', label: 'Failed' },
};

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

const ApprovalLevelIndicator: React.FC<{ currentLevel: number; status: string; levels: typeof DEFAULT_APPROVAL_LEVELS }> = ({ currentLevel, status, levels }) => {
  const isRejected = status === 'Rejected';
  const isConfirmed = status === 'Confirmed' || status === 'PaymentPending' || status === 'Checked In' || status === 'Completed';

  // Remap currentLevel to sequential index for correct indicator display
  const levelNumbers = levels.map(l => l.level);
  const currentIdx = levelNumbers.indexOf(currentLevel);

  return (
    <div className="flex items-center gap-1">
      {levels.map((level, index) => (
        <React.Fragment key={level.level}>
          <div className="flex flex-col items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                isRejected
                  ? index <= currentIdx
                    ? 'bg-red-500 text-white'
                    : 'bg-neutral-200 text-neutral-400 dark:bg-slate-700 dark:text-slate-400'
                  : isConfirmed || index < currentIdx
                  ? 'bg-emerald-500 text-white'
                  : index === currentIdx
                  ? 'bg-amber-500 text-white animate-pulse'
                  : 'bg-neutral-200 text-neutral-400 dark:bg-slate-700 dark:text-slate-400'
              }`}
            >
              {isRejected && index === currentIdx ? (
                <Icons.X className="w-5 h-5" />
              ) : isConfirmed || index < currentIdx ? (
                <Icons.Check className="w-5 h-5" />
              ) : (
                index + 1
              )}
            </div>
            <span className="text-xs text-neutral-500 dark:text-slate-400 mt-1 whitespace-nowrap">
              {level.shortName}
            </span>
          </div>
          {index < levels.length - 1 && (
            <div
              className={`w-12 h-0.5 mb-6 ${
                isRejected
                  ? index < currentIdx
                    ? 'bg-red-500'
                    : 'bg-neutral-200 dark:bg-slate-700'
                  : isConfirmed || index < currentIdx
                  ? 'bg-emerald-500'
                  : 'bg-neutral-200 dark:bg-slate-700'
              }`}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

const BookingDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, hasAnyRole } = useAuthStore();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [approvalHistory, setApprovalHistory] = useState<ApprovalHistoryItem[]>([]);
  const [approvalLevels, setApprovalLevels] = useState(DEFAULT_APPROVAL_LEVELS);
  const [isLoading, setIsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    checkInDate: '',
    checkOutDate: '',
    purpose: '',
    numberOfGuests: 1,
    department: '',
    specialRequests: '',
  });

  // Room assignment state
  const [assignedRooms, setAssignedRooms] = useState<any[]>([]);
  const [showRoomPicker, setShowRoomPicker] = useState(false);
  const [availableRooms, setAvailableRooms] = useState<any[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [assigningRoom, setAssigningRoom] = useState<string | null>(null);
  const [removingRoom, setRemovingRoom] = useState<string | null>(null);

  // NITC Role-based permissions (per NITC role matrix)
  const isAdmin = hasAnyRole(['HOSTEL_ADMIN', 'TENANT_ADMIN', 'SUPER_ADMIN']);
  // Super admins can always approve; other roles can approve at their designated level
  const isSuperApprover = hasAnyRole(['SUPER_ADMIN', 'TENANT_ADMIN']);

  useEffect(() => {
    if (id) {
      loadBookingDetail();
      loadApprovalHistory();
    }
    // Fetch configured approval levels
    (async () => {
      try {
        const res = await authFetch('/api/v1/config/approval-levels');
        if (res.ok) {
          const json = await res.json();
          const data = json.data || [];
          if (data.length > 0) {
            setApprovalLevels(data.map((l: any) => ({
              level: l.level,
              name: l.name,
              shortName: l.name?.replace(/^(Inviting |Hostel )/, '').split(' ')[0] || `L${l.level}`,
              roles: [l.roleCode],
            })));
          }
        }
      } catch { /* use defaults */ }
    })();
  }, [id]);

  const loadBookingDetail = async () => {
    setIsLoading(true);
    try {
      const response = await authFetch(`/api/v1/bookings/${id}`);
      if (response.ok) {
        const jsonData = await response.json();
        // Handle wrapped responses { success: true, data: {...} }
        const data = jsonData?.data || jsonData;
        setBooking(data);
      } else {
        toast.error('Booking not found');
        navigate('/bookings');
      }
    } catch (error) {
      console.error('Failed to load booking:', error);
      toast.error('Failed to load booking details');
    } finally {
      setIsLoading(false);
    }
  };

  const loadApprovalHistory = async () => {
    setHistoryLoading(true);
    try {
      const response = await authFetch(`/api/v1/bookings/${id}/approval-history`);
      if (response.ok) {
        const jsonData = await response.json();
        // Handle wrapped responses { success: true, data: [...] }
        const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
        setApprovalHistory(data);
      }
    } catch (error) {
      console.error('Failed to load approval history:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleApprove = async () => {
    const approverName = user?.displayName || user?.email || 'Admin';
    const comments = prompt('Add approval comments (optional):') || 'Approved';

    try {
      const response = await authFetch(`/api/v1/bookings/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          approverId: user?.id,
          approverName,
          comments
        }),
      });

      if (response.ok) {
        const result = await response.json();
        toast.success(result.message);
        loadBookingDetail();
        loadApprovalHistory();
      } else {
        toast.error('Failed to approve booking');
      }
    } catch (error) {
      toast.error('Failed to approve booking');
    }
  };

  const handleReject = async () => {
    const approverName = user?.displayName || user?.email || 'Admin';
    const reason = prompt('Please provide a reason for rejection:');
    if (reason === null) return;

    try {
      const response = await authFetch(`/api/v1/bookings/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({
          approverId: user?.id,
          approverName,
          comments: reason || 'Rejected'
        }),
      });

      if (response.ok) {
        toast.success('Booking rejected');
        loadBookingDetail();
        loadApprovalHistory();
      } else {
        toast.error('Failed to reject booking');
      }
    } catch (error) {
      toast.error('Failed to reject booking');
    }
  };

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel this booking?')) return;

    try {
      const response = await authFetch(`/api/v1/bookings/${id}/cancel`, {
        method: 'POST',
      });

      if (response.ok) {
        toast.success('Booking cancelled');
        loadBookingDetail();
      } else {
        toast.error('Failed to cancel booking');
      }
    } catch (error) {
      toast.error('Failed to cancel booking');
    }
  };

  const handleCheckIn = async () => {
    if (!confirm('Confirm guest check-in?')) return;
    try {
      const response = await authFetch(`/api/v1/bookings/${id}/check-in`, {
        method: 'POST',
      });
      if (response.ok) {
        toast.success('Guest checked in successfully');
        loadBookingDetail();
      } else {
        const err = await response.json().catch(() => null);
        toast.error(err?.message || 'Failed to check in');
      }
    } catch (error) {
      toast.error('Failed to check in');
    }
  };

  const handleCheckOut = async () => {
    if (!confirm('Confirm guest check-out?')) return;
    try {
      const response = await authFetch(`/api/v1/bookings/${id}/check-out`, {
        method: 'POST',
      });
      if (response.ok) {
        toast.success('Guest checked out successfully');
        loadBookingDetail();
      } else {
        const err = await response.json().catch(() => null);
        toast.error(err?.message || 'Failed to check out');
      }
    } catch (error) {
      toast.error('Failed to check out');
    }
  };

  const handleNoShow = async () => {
    if (!confirm('Mark this booking as no-show? This will release any assigned rooms.')) return;
    try {
      const response = await authFetch(`/api/v1/bookings/${id}/no-show`, {
        method: 'POST',
      });
      if (response.ok) {
        toast.success('Booking marked as no-show');
        loadBookingDetail();
      } else {
        const err = await response.json().catch(() => null);
        toast.error(err?.message || 'Failed to mark as no-show');
      }
    } catch (error) {
      toast.error('Failed to mark as no-show');
    }
  };

  const startEditing = () => {
    if (!booking) return;
    setEditForm({
      checkInDate: booking.checkindate ? new Date(booking.checkindate).toISOString().split('T')[0] : '',
      checkOutDate: booking.checkoutdate ? new Date(booking.checkoutdate).toISOString().split('T')[0] : '',
      purpose: booking.purpose || '',
      numberOfGuests: booking.numberofguests || 1,
      department: booking.invitedbydepartment || '',
      specialRequests: booking.specialrequests || '',
    });
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    if (!editForm.checkInDate || !editForm.checkOutDate) {
      toast.error('Check-in and check-out dates are required');
      return;
    }
    if (new Date(editForm.checkOutDate) <= new Date(editForm.checkInDate)) {
      toast.error('Check-out must be after check-in');
      return;
    }

    setIsSaving(true);
    try {
      const response = await authFetch(`/api/v1/bookings/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          checkInDate: editForm.checkInDate,
          checkOutDate: editForm.checkOutDate,
          purpose: editForm.purpose,
          numberOfGuests: editForm.numberOfGuests,
          department: editForm.department,
        }),
      });

      if (response.ok) {
        toast.success('Booking updated successfully');
        setIsEditing(false);
        loadBookingDetail();
      } else {
        const err = await response.json().catch(() => null);
        toast.error(err?.message || 'Failed to update booking');
      }
    } catch (error) {
      toast.error('Failed to update booking');
    } finally {
      setIsSaving(false);
    }
  };

  // Room assignment functions
  const loadAssignedRooms = async () => {
    try {
      const response = await authFetch(`/api/v1/bookings/${id}/rooms`);
      if (response.ok) {
        const jsonData = await response.json();
        setAssignedRooms(jsonData?.data || []);
      }
    } catch (error) {
      console.error('Failed to load assigned rooms:', error);
    }
  };

  const loadAvailableRooms = async () => {
    if (!booking) return;
    setRoomsLoading(true);
    try {
      // Get hostelId from assigned rooms or from the booking's hostel context
      const hostelId = assignedRooms[0]?.hostelId || booking.hostelid;
      const response = await authFetch('/api/v1/rooms/availability/check', {
        method: 'POST',
        body: JSON.stringify({
          hostelId: hostelId || undefined,
          checkInDate: booking.checkindate,
          checkOutDate: booking.checkoutdate,
        }),
      });
      if (response.ok) {
        const jsonData = await response.json();
        // Filter out rooms already assigned to this booking
        const assignedRoomIds = new Set(assignedRooms.map(r => r.roomId));
        setAvailableRooms((jsonData?.data || []).filter((r: any) => !assignedRoomIds.has(r.id)));
      }
    } catch (error) {
      console.error('Failed to load available rooms:', error);
    } finally {
      setRoomsLoading(false);
    }
  };

  const handleAssignRoom = async (roomId: string) => {
    setAssigningRoom(roomId);
    try {
      const response = await authFetch(`/api/v1/bookings/${id}/assign-room`, {
        method: 'POST',
        body: JSON.stringify({ roomId }),
      });
      if (response.ok) {
        const result = await response.json();
        toast.success(result.message || 'Room assigned successfully');
        loadAssignedRooms();
        loadBookingDetail();
        // Refresh available rooms list
        setAvailableRooms(prev => prev.filter(r => r.id !== roomId));
      } else {
        const err = await response.json().catch(() => null);
        toast.error(err?.message || 'Failed to assign room');
      }
    } catch (error) {
      toast.error('Failed to assign room');
    } finally {
      setAssigningRoom(null);
    }
  };

  const handleRemoveRoom = async (roomId: string) => {
    if (!confirm('Remove this room from the booking?')) return;
    setRemovingRoom(roomId);
    try {
      const response = await authFetch(`/api/v1/bookings/${id}/rooms/${roomId}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        toast.success('Room removed from booking');
        loadAssignedRooms();
        loadBookingDetail();
      } else {
        const err = await response.json().catch(() => null);
        toast.error(err?.message || 'Failed to remove room');
      }
    } catch (error) {
      toast.error('Failed to remove room');
    } finally {
      setRemovingRoom(null);
    }
  };

  const openRoomPicker = () => {
    setShowRoomPicker(true);
    loadAvailableRooms();
  };

  // Load assigned rooms on mount
  useEffect(() => {
    if (id) loadAssignedRooms();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!booking) {
    return null;
  }

  const guestName = `${booking.guest_firstname || ''} ${booking.guest_lastname || ''}`.trim() || 'Guest';
  const nights = calculateNights(booking.checkindate, booking.checkoutdate);
  const status = statusConfig[booking.status] || { variant: 'neutral' as const, label: booking.status };
  const payment = paymentStatusConfig[booking.paymentstatus] || { variant: 'neutral' as const, label: booking.paymentstatus };
  const isPending = booking.status === 'Pending' || booking.status === 'PendingApproval';
  const isEditable = isAdmin && !['Cancelled', 'Rejected', 'CheckedOut', 'Completed'].includes(booking.status);
  // Level-aware approval: check if current user's role matches the required role for the current approval level
  const currentLevel = booking.currentapprovallevel || 1;
  const levelConfig = approvalLevels.find(l => l.level === currentLevel);
  const canApproveAtLevel = isSuperApprover || (levelConfig ? hasAnyRole(levelConfig.roles) : false);
  const canTakeAction = isPending && canApproveAtLevel;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <PageHeader
        title={
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/bookings')}>
              <Icons.ArrowLeft className="w-4 h-4" />
            </Button>
            <span>Booking Details</span>
          </div>
        }
        description={booking.bookingnumber}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={status.variant} size="lg">
              {status.label}
            </Badge>
            <Badge variant={payment.variant} size="lg">
              {payment.label}
            </Badge>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Guest Information */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
                <Icons.User className="w-5 h-5 text-amber-500" />
                Guest Information
              </h3>
              <div className="flex items-start gap-4 mb-6">
                <Avatar name={guestName} size="lg" />
                <div>
                  <h4 className="text-xl font-bold text-neutral-900 dark:text-white">{guestName}</h4>
                  {booking.guest_organization && (
                    <p className="text-neutral-500 dark:text-slate-400">{booking.guest_organization}</p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-neutral-500 dark:text-slate-500">Email</p>
                  <p className="text-neutral-900 dark:text-white">{booking.guest_email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-neutral-500 dark:text-slate-500">Phone</p>
                  <p className="text-neutral-900 dark:text-white">{booking.guest_phone || '-'}</p>
                </div>
                {booking.guest_address && (
                  <div className="col-span-2">
                    <p className="text-sm text-neutral-500 dark:text-slate-500">Address</p>
                    <p className="text-neutral-900 dark:text-white">{booking.guest_address}</p>
                  </div>
                )}
                {booking.guest_idtype && (
                  <div>
                    <p className="text-sm text-neutral-500 dark:text-slate-500">ID Type</p>
                    <p className="text-neutral-900 dark:text-white">{booking.guest_idtype}</p>
                  </div>
                )}
                {booking.guest_idnumber && (
                  <div>
                    <p className="text-sm text-neutral-500 dark:text-slate-500">ID Number</p>
                    <p className="text-neutral-900 dark:text-white">{booking.guest_idnumber}</p>
                  </div>
                )}
                {booking.guest_idproofdocurl && (
                  <div>
                    <p className="text-sm text-neutral-500 dark:text-slate-500">ID Document</p>
                    <a
                      href={booking.guest_idproofdocurl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300 font-medium"
                    >
                      <Icons.FileText className="w-4 h-4" />
                      View Document
                      <Icons.ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Stay Details */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Icons.Calendar className="w-5 h-5 text-amber-500" />
                  Stay Details
                </h3>
                {isEditable && !isEditing && (
                  <Button variant="ghost" size="sm" onClick={startEditing}>
                    <Icons.Pencil className="w-4 h-4 mr-1" />
                    Edit
                  </Button>
                )}
              </div>

              {isEditing ? (
                /* Edit Mode */
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Check-in Date</label>
                      <input
                        type="date"
                        value={editForm.checkInDate}
                        onChange={(e) => setEditForm({ ...editForm, checkInDate: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Check-out Date</label>
                      <input
                        type="date"
                        value={editForm.checkOutDate}
                        onChange={(e) => setEditForm({ ...editForm, checkOutDate: e.target.value })}
                        min={editForm.checkInDate || undefined}
                        className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {editForm.checkInDate && editForm.checkOutDate && (
                    <div className="text-sm text-neutral-500 dark:text-slate-400">
                      Duration: {calculateNights(editForm.checkInDate, editForm.checkOutDate)} night(s)
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Number of Guests</label>
                      <input
                        type="number"
                        min="1"
                        value={editForm.numberOfGuests}
                        onChange={(e) => setEditForm({ ...editForm, numberOfGuests: parseInt(e.target.value) || 1 })}
                        className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Department</label>
                      <input
                        type="text"
                        value={editForm.department}
                        onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Purpose of Visit</label>
                    <textarea
                      value={editForm.purpose}
                      onChange={(e) => setEditForm({ ...editForm, purpose: e.target.value })}
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      size="sm"
                      onClick={handleSaveEdit}
                      isLoading={isSaving}
                    >
                      <Icons.Save className="w-4 h-4 mr-1" />
                      Save Changes
                    </Button>
                    <Button variant="ghost" size="sm" onClick={cancelEditing} disabled={isSaving}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                /* View Mode */
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Hostel</p>
                      <p className="text-neutral-900 dark:text-white font-medium">{booking.hostelname || 'Guest House'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Room(s)</p>
                      <p className="text-neutral-900 dark:text-white font-medium">{booking.roomnumbers || 'To be assigned'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Check-in</p>
                      <p className="text-neutral-900 dark:text-white font-medium">{formatDate(booking.checkindate)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Check-out</p>
                      <p className="text-neutral-900 dark:text-white font-medium">{formatDate(booking.checkoutdate)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Duration</p>
                      <p className="text-neutral-900 dark:text-white font-medium">{nights} night{nights !== 1 ? 's' : ''}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Guests</p>
                      <p className="text-neutral-900 dark:text-white font-medium">{booking.numberofguests || 1}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Booking Type</p>
                      <p className="text-neutral-900 dark:text-white font-medium">{booking.bookingtype || 'Regular'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-neutral-500 dark:text-slate-500">Total Amount</p>
                      <p className="text-neutral-900 dark:text-white font-bold text-lg">{formatCurrency(booking.totalamount)}</p>
                    </div>
                  </div>

                  {booking.purpose && (
                    <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-slate-700">
                      <p className="text-sm text-neutral-500 dark:text-slate-500 mb-1">Purpose of Visit</p>
                      <p className="text-neutral-900 dark:text-white">{booking.purpose}</p>
                    </div>
                  )}

                  {booking.specialrequests && (
                    <div className="mt-4 p-3 bg-neutral-100 dark:bg-slate-800/50 rounded-lg">
                      <p className="text-sm text-neutral-500 dark:text-slate-500 mb-1">Special Requests</p>
                      <p className="text-neutral-700 dark:text-slate-300">{booking.specialrequests}</p>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Invited By */}
          {booking.invitedby_name && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
                  <Icons.UserCheck className="w-5 h-5 text-amber-500" />
                  Invited By
                </h3>
                <div className="flex items-center gap-4">
                  <Avatar name={booking.invitedby_name} size="md" />
                  <div>
                    <p className="text-neutral-900 dark:text-white font-medium">{booking.invitedby_name}</p>
                    {booking.invitedby_email && (
                      <p className="text-neutral-500 dark:text-slate-400 text-sm">{booking.invitedby_email}</p>
                    )}
                    {booking.invitedbydepartment && (
                      <p className="text-neutral-400 dark:text-slate-500 text-sm">{booking.invitedbydepartment}</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Room Assignment */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Icons.DoorOpen className="w-5 h-5 text-amber-500" />
                  Room Assignment
                </h3>
                {isEditable && (
                  <Button variant="ghost" size="sm" onClick={openRoomPicker}>
                    <Icons.Plus className="w-4 h-4 mr-1" />
                    Assign Room
                  </Button>
                )}
              </div>

              {assignedRooms.length === 0 ? (
                <div className="text-center py-6 text-neutral-400 dark:text-slate-500">
                  <Icons.DoorClosed className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">No rooms assigned yet</p>
                  {isEditable && (
                    <Button variant="ghost" size="sm" className="mt-2 text-amber-600 dark:text-amber-400" onClick={openRoomPicker}>
                      Assign a room
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {assignedRooms.map((room) => (
                    <div
                      key={room.roomId}
                      className="flex items-center justify-between gap-3 p-3 bg-neutral-50 dark:bg-slate-800/50 rounded-lg border border-neutral-200 dark:border-slate-700"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="h-12 min-w-[9.5rem] px-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
                          <span className="text-amber-600 dark:text-amber-400 font-bold text-base whitespace-nowrap">{room.roomNumber}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-neutral-900 dark:text-white font-medium text-sm break-words">
                            {room.roomTypeName || 'Room'} {room.roomNumber}
                          </p>
                          <p className="text-neutral-500 dark:text-slate-400 text-xs truncate">
                            {room.hostelName}{room.floor ? ` · Floor ${room.floor}` : ''}{room.block ? ` · ${room.block}` : ''} · {room.bedCount} bed{room.bedCount !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-neutral-900 dark:text-white font-medium text-sm">
                          {formatCurrency(room.dailyRate)}/night
                        </span>
                        {isEditable && (
                          <button
                            onClick={() => handleRemoveRoom(room.roomId)}
                            disabled={removingRoom === room.roomId}
                            className="p-1 text-neutral-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 transition-colors"
                            title="Remove room"
                          >
                            {removingRoom === room.roomId ? (
                              <Spinner size="sm" />
                            ) : (
                              <Icons.X className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm pt-2 border-t border-neutral-200 dark:border-slate-700">
                    <span className="text-neutral-500 dark:text-slate-400">
                      {assignedRooms.length} room{assignedRooms.length !== 1 ? 's' : ''} · {nights} night{nights !== 1 ? 's' : ''}
                    </span>
                    <span className="text-neutral-900 dark:text-white font-bold">
                      Total: {formatCurrency(assignedRooms.reduce((sum, r) => sum + (r.totalAmount || 0), 0))}
                    </span>
                  </div>
                </div>
              )}

              {/* Room Picker Modal */}
              {showRoomPicker && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowRoomPicker(false)}>
                  <div
                    className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-neutral-200 dark:border-slate-700 w-full max-w-lg mx-4 max-h-[80vh] flex flex-col"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-slate-700">
                      <h4 className="text-lg font-semibold text-neutral-900 dark:text-white">Select Room to Assign</h4>
                      <button onClick={() => setShowRoomPicker(false)} className="p-1 text-neutral-400 hover:text-neutral-600 dark:text-slate-500 dark:hover:text-slate-300">
                        <Icons.X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="p-4 border-b border-neutral-200 dark:border-slate-700">
                      <p className="text-sm text-neutral-500 dark:text-slate-400">
                        Available rooms for {formatDate(booking.checkindate)} — {formatDate(booking.checkoutdate)} ({nights} night{nights !== 1 ? 's' : ''})
                      </p>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4">
                      {roomsLoading ? (
                        <div className="flex justify-center py-8">
                          <Spinner size="md" />
                        </div>
                      ) : availableRooms.length === 0 ? (
                        <div className="text-center py-8 text-neutral-400 dark:text-slate-500">
                          <Icons.SearchX className="w-10 h-10 mx-auto mb-2 opacity-40" />
                          <p className="text-sm">No available rooms found</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {availableRooms.map((room) => (
                            <button
                              key={room.id}
                              onClick={() => handleAssignRoom(room.id)}
                              disabled={assigningRoom === room.id}
                              className="w-full flex items-center justify-between p-3 rounded-lg border border-neutral-200 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/5 transition-colors text-left disabled:opacity-50"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold text-sm">{room.roomNumber}</span>
                                </div>
                                <div>
                                  <p className="text-neutral-900 dark:text-white font-medium text-sm">
                                    Room {room.roomNumber}
                                  </p>
                                  <p className="text-neutral-500 dark:text-slate-400 text-xs">
                                    Floor {room.floor || '-'} · {room.bedCount} bed{room.bedCount !== 1 ? 's' : ''} · {room.availableBeds} available
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-neutral-900 dark:text-white font-medium text-sm">
                                  {formatCurrency(room.dailyRate)}/night
                                </span>
                                {assigningRoom === room.id ? (
                                  <Spinner size="sm" />
                                ) : (
                                  <Icons.Plus className="w-4 h-4 text-amber-500" />
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Actions */}
          {canTakeAction && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">Actions</h3>
                <div className="space-y-3">
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={handleApprove}
                  >
                    <Icons.CheckCircle className="w-4 h-4 mr-2" />
                    Approve Booking
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full border-red-500/50 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                    onClick={handleReject}
                  >
                    <Icons.XCircle className="w-4 h-4 mr-2" />
                    Reject Booking
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Check-in / Check-out Actions */}
          {isAdmin && (booking.status === 'Confirmed' || booking.status === 'PaymentPending') && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">Guest Arrival</h3>
                <Button
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={handleCheckIn}
                >
                  <Icons.LogIn className="w-4 h-4 mr-2" />
                  Check In Guest
                </Button>
                <p className="text-xs text-neutral-400 dark:text-slate-500 mt-2 text-center">
                  All approvals are complete. Mark guest as checked in.
                </p>
              </CardContent>
            </Card>
          )}

          {isAdmin && (booking.status === 'Confirmed' || booking.status === 'PaymentPending') && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">No Show</h3>
                <Button
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white"
                  onClick={handleNoShow}
                >
                  <Icons.UserX className="w-4 h-4 mr-2" />
                  Mark No-Show
                </Button>
                <p className="text-xs text-neutral-400 dark:text-slate-500 mt-2 text-center">
                  Guest did not arrive. Rooms will be released.
                </p>
              </CardContent>
            </Card>
          )}

          {isAdmin && (booking.status === 'CheckedIn' || booking.status === 'Checked In') && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">Guest Departure</h3>
                <Button
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white"
                  onClick={handleCheckOut}
                >
                  <Icons.LogOut className="w-4 h-4 mr-2" />
                  Check Out Guest
                </Button>
                <p className="text-xs text-neutral-400 dark:text-slate-500 mt-2 text-center">
                  Mark guest as checked out and complete the stay.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Cancel Action for non-completed bookings */}
          {booking.status !== 'Cancelled' && booking.status !== 'Completed' && booking.status !== 'Rejected' && booking.status !== 'NoShow' && isAdmin && (
            <Card>
              <CardContent className="p-6">
                <Button
                  variant="outline"
                  className="w-full border-neutral-300 dark:border-slate-600 text-neutral-500 dark:text-slate-400 hover:bg-neutral-100 dark:hover:bg-slate-700"
                  onClick={handleCancel}
                >
                  <Icons.Ban className="w-4 h-4 mr-2" />
                  Cancel Booking
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Approval Progress */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">Approval Progress</h3>
              <div className="flex justify-center mb-4">
                <ApprovalLevelIndicator
                  currentLevel={booking.currentapprovallevel || 1}
                  status={booking.status}
                  levels={approvalLevels}
                />
              </div>
              {(booking.status === 'Pending' || booking.status === 'PendingApproval') && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-center">
                  <p className="text-amber-600 dark:text-amber-400 text-sm font-medium">
                    Awaiting {approvalLevels.find(l => l.level === (booking.currentapprovallevel || 1))?.name || `Level ${booking.currentapprovallevel || 1}`} Approval
                  </p>
                </div>
              )}
              {(booking.status === 'Confirmed' || booking.status === 'PaymentPending') && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-center">
                  <p className="text-emerald-600 dark:text-emerald-400 text-sm">All approvals completed</p>
                </div>
              )}
              {booking.status === 'Rejected' && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-center">
                  <p className="text-red-600 dark:text-red-400 text-sm">Booking was rejected</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Approval History */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">Approval History</h3>
              {historyLoading ? (
                <div className="flex justify-center py-4">
                  <Spinner size="sm" />
                </div>
              ) : approvalHistory.length === 0 ? (
                <div className="text-center py-4 text-neutral-400 dark:text-slate-400">
                  <Icons.Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No approval actions yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {approvalHistory.map((item) => (
                    <div
                      key={item.approvalid}
                      className={`p-3 rounded-lg border ${
                        item.action === 'Approved'
                          ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-700/50'
                          : 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-700/50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-neutral-900 dark:text-white">
                          {item.approverlevelname}
                        </span>
                        <Badge
                          variant={item.action === 'Approved' ? 'success' : 'error'}
                          size="sm"
                        >
                          {item.action}
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-500 dark:text-slate-400">By: {item.approvername}</p>
                      {item.comments && (
                        <p className="text-xs text-neutral-400 dark:text-slate-500 mt-1 italic">"{item.comments}"</p>
                      )}
                      <p className="text-xs text-neutral-400 dark:text-slate-600 mt-1">
                        {formatDateTime(item.createdat)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Meta Info */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">Booking Info</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-slate-500">Booking ID</span>
                  <span className="text-neutral-900 dark:text-white font-mono text-xs">{booking.bookingid}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-slate-500">Created</span>
                  <span className="text-neutral-900 dark:text-white">{formatDateTime(booking.createdat)}</span>
                </div>
                {booking.updatedat && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500 dark:text-slate-500">Last Updated</span>
                    <span className="text-neutral-900 dark:text-white">{formatDateTime(booking.updatedat)}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </motion.div>
  );
};

export default BookingDetailPage;
