import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTenantBranding } from '../hooks/useTenantBranding';

interface DemoBooking {
  bookingnumber: string;
  guestemail: string;
  guestname: string;
  status: string;
  hostelname: string;
}

interface ApprovalStep {
  level: number;
  name: string;
  status: 'pending' | 'approved' | 'rejected' | 'waiting';
  approvedBy?: string;
  approvedAt?: string;
  remarks?: string;
}

interface RoomInfo {
  roomnumber: string;
  floor: number;
  roomtype: string;
  dailyrate: number;
  totalamount: number;
}

interface PaymentInfo {
  paymentnumber: string;
  amount: number;
  method: string;
  gateway: string;
  transactionid: string;
  status: string;
  receiptnumber: string;
  receipturl: string;
  completedat: string;
}

interface BookingDetails {
  bookingid: string;
  bookingnumber: string;
  guestname: string;
  guestemail: string;
  guestphone: string;
  hostelname: string;
  roomnumbers: string;
  checkindate: string;
  checkoutdate: string;
  numberofguests: number;
  totalamount: number;
  status: string;
  paymentstatus: string;
  purpose: string;
  department: string;
  invitedby: string;
  specialrequests: string;
  createdat: string;
  approvalSteps: ApprovalStep[];
  rooms: RoomInfo[];
  payment: PaymentInfo | null;
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const bookingIdRegex = /^[A-Za-z0-9-]{4,50}$/;

const BookingStatusPage: React.FC = () => {
  const { logoUrl, institutionName, tagline } = useTenantBranding();
  const [email, setEmail] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [booking, setBooking] = useState<BookingDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [demoBookings, setDemoBookings] = useState<DemoBooking[]>([]);

  useEffect(() => {
    const fetchDemoBookings = async () => {
      try {
        const response = await fetch('/api/v1/public/demo-bookings');
        if (response.ok) {
          const data = await response.json();
          setDemoBookings(data);
        }
      } catch (err) {
        console.error('Failed to fetch demo bookings');
      }
    };
    fetchDemoBookings();
  }, []);

  const handleDemoSelect = (demo: DemoBooking) => {
    setEmail(demo.guestemail);
    setBookingId(demo.bookingnumber);
    setBooking(null);
    setSearched(false);
    setError(null);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedBookingId = bookingId.trim();

    if (!trimmedEmail || !trimmedBookingId) {
      setError('Email and booking ID are required');
      setBooking(null);
      return;
    }
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address');
      setBooking(null);
      return;
    }
    if (!bookingIdRegex.test(trimmedBookingId)) {
      setError('Booking ID format is invalid');
      setBooking(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    setSearched(true);

    try {
      const response = await fetch(`/api/v1/public/booking-status?email=${encodeURIComponent(trimmedEmail)}&bookingId=${encodeURIComponent(trimmedBookingId)}`);
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Booking not found');
        setBooking(null);
      } else {
        setBooking(data);
      }
    } catch (err) {
      setError('Failed to retrieve booking. Please try again.');
      setBooking(null);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed': return 'bg-green-100 text-green-800 border-green-200';
      case 'pending': return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'paymentpending': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-200';
      case 'rejected': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStepIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        );
      case 'rejected':
        return (
          <div className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        );
      case 'pending':
        return (
          <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center animate-pulse">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        );
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatDateTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <nav className="bg-slate-900/95 backdrop-blur-lg shadow-2xl py-4">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            {logoUrl ? (
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-lg p-1">
                <img src={logoUrl} alt={institutionName} className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-slate-900 font-black text-lg">{institutionName.charAt(0)}</span>
              </div>
            )}
            <div>
              <h1 className="text-white font-bold text-lg tracking-tight">{institutionName}</h1>
              <p className="text-amber-400/80 text-xs font-medium">{tagline}</p>
            </div>
          </Link>
          <Link to="/" className="text-white/80 hover:text-amber-400 transition-colors font-medium text-sm">
            Back to Home
          </Link>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white mb-2">Track Your Booking</h1>
          <p className="text-white/60">Enter your booking details to view the current status</p>
        </div>

        <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-8 mb-8">
          <form onSubmit={handleSearch} className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-white/80 text-sm font-medium mb-2">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value.trim())}
                  placeholder="Enter your email"
                  required
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-white/80 text-sm font-medium mb-2">Booking ID / Reference Number</label>
                <input
                  type="text"
                  value={bookingId}
                  onChange={(e) => setBookingId(e.target.value.trim())}
                  placeholder="e.g., BK-2024-001"
                  maxLength={50}
                  required
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 font-bold py-3 px-6 rounded-xl hover:shadow-lg hover:shadow-amber-500/30 transition-all disabled:opacity-50"
            >
              {isLoading ? 'Searching...' : 'Track Booking'}
            </button>
          </form>
        </div>

        {demoBookings.length > 0 && !booking && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-6 mb-8">
            <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Quick Select (Demo Bookings)
            </h3>
            <div className="space-y-2">
              {demoBookings.map((demo, index) => (
                <button
                  key={index}
                  onClick={() => handleDemoSelect(demo)}
                  className={`w-full p-4 rounded-xl text-left transition-all flex items-center justify-between ${
                    email === demo.guestemail && bookingId === demo.bookingnumber
                      ? 'bg-amber-500/20 border-2 border-amber-500'
                      : 'bg-white/5 border border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-900 font-bold">
                        {demo.guestname?.charAt(0) || 'G'}
                      </div>
                      <div>
                        <p className="text-white font-medium">{demo.guestname}</p>
                        <p className="text-white/50 text-sm">{demo.guestemail}</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-amber-400 font-mono text-sm">{demo.bookingnumber}</p>
                    <p className="text-white/50 text-xs">{demo.hostelname || 'Hostel'}</p>
                    <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs font-medium ${
                      demo.status === 'Confirmed' ? 'bg-green-500/20 text-green-400' :
                      demo.status === 'Pending' ? 'bg-amber-500/20 text-amber-400' :
                      demo.status === 'PaymentPending' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {demo.status}
                    </span>
                  </div>
                </button>
              ))}
            </div>
            <p className="text-white/40 text-xs mt-4 text-center">Click a booking to auto-fill the form, then click "Track Booking"</p>
          </div>
        )}

        {error && searched && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 mb-8 text-center">
            <svg className="w-12 h-12 mx-auto text-red-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {booking && (
          <div className="space-y-6">
            <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-white/60 text-sm">Booking Reference</p>
                  <h2 className="text-2xl font-bold text-white">{booking.bookingnumber}</h2>
                </div>
                <span className={`px-4 py-2 rounded-full text-sm font-semibold border ${getStatusColor(booking.status)}`}>
                  {booking.status === 'PaymentPending' ? 'Payment Pending' : booking.status}
                </span>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Guest Name</p>
                    <p className="text-white font-medium">{booking.guestname}</p>
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Hostel</p>
                    <p className="text-white font-medium">{booking.hostelname}</p>
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Room(s)</p>
                    <p className="text-white font-medium">{booking.roomnumbers || 'To be assigned'}</p>
                  </div>
                  {booking.invitedby && (
                    <div>
                      <p className="text-white/50 text-xs uppercase tracking-wide">Invited By</p>
                      <p className="text-white font-medium">{booking.invitedby}</p>
                    </div>
                  )}
                  {booking.department && (
                    <div>
                      <p className="text-white/50 text-xs uppercase tracking-wide">Department</p>
                      <p className="text-white font-medium">{booking.department}</p>
                    </div>
                  )}
                </div>
                <div className="space-y-4">
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Check-in</p>
                    <p className="text-white font-medium">{formatDate(booking.checkindate)}</p>
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Check-out</p>
                    <p className="text-white font-medium">{formatDate(booking.checkoutdate)}</p>
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Number of Guests</p>
                    <p className="text-white font-medium">{booking.numberofguests}</p>
                  </div>
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Total Amount</p>
                    <p className="text-white font-medium text-lg">Rs. {booking.totalamount?.toLocaleString() || '0'}</p>
                  </div>
                </div>
              </div>

              {booking.purpose && (
                <div className="mt-6 pt-6 border-t border-white/10">
                  <p className="text-white/50 text-xs uppercase tracking-wide mb-2">Purpose of Visit</p>
                  <p className="text-white">{booking.purpose}</p>
                </div>
              )}

              {booking.specialrequests && booking.specialrequests !== 'None' && (
                <div className="mt-4 pt-4 border-t border-white/10">
                  <p className="text-white/50 text-xs uppercase tracking-wide mb-2">Preferences / Special Requests</p>
                  <p className="text-white">{booking.specialrequests}</p>
                </div>
              )}
            </div>

            <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-8">
              <h3 className="text-xl font-bold text-white mb-6">Approval Progress</h3>
              
              <div className="space-y-1">
                {booking.approvalSteps.map((step, index) => (
                  <div key={step.level} className="relative">
                    <div className="flex items-start gap-4">
                      {getStepIcon(step.status)}
                      <div className="flex-1 pb-8">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-white font-medium">{step.name}</p>
                            {step.level > 0 && <p className="text-white/50 text-sm">Level {step.level}</p>}
                          </div>
                          {step.status === 'approved' && (
                            <span className="text-green-400 text-sm font-medium">Approved</span>
                          )}
                          {step.status === 'rejected' && (
                            <span className="text-red-400 text-sm font-medium">Rejected</span>
                          )}
                          {step.status === 'pending' && (
                            <span className="text-amber-400 text-sm font-medium">Awaiting Approval</span>
                          )}
                          {step.status === 'waiting' && (
                            <span className="text-gray-400 text-sm font-medium">Waiting</span>
                          )}
                        </div>
                        {step.approvedAt && (
                          <p className="text-white/60 text-sm mt-1">
                            {step.approvedBy ? `By: ${step.approvedBy} on ` : ''}{formatDateTime(step.approvedAt)}
                          </p>
                        )}
                        {step.remarks && (
                          <p className="text-white/50 text-sm mt-1 italic">"{step.remarks}"</p>
                        )}
                      </div>
                    </div>
                    {index < booking.approvalSteps.length - 1 && (
                      <div className={`absolute left-5 top-10 w-0.5 h-full -translate-x-1/2 ${
                        step.status === 'approved' ? 'bg-green-500' : 'bg-gray-600'
                      }`} />
                    )}
                  </div>
                ))}
              </div>

              {booking.status === 'PaymentPending' && (
                <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                  <div className="flex items-center gap-3">
                    <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <div>
                      <p className="text-blue-400 font-medium">Payment Required</p>
                      <p className="text-white/60 text-sm">Your booking is approved. Please complete the payment to confirm.</p>
                    </div>
                  </div>
                </div>
              )}

              {booking.status === 'Confirmed' && (
                <div className="mt-6 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                  <div className="flex items-center gap-3">
                    <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                      <p className="text-green-400 font-medium">Booking Confirmed</p>
                      <p className="text-white/60 text-sm">Your booking has been confirmed. We look forward to hosting you!</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {booking.rooms && booking.rooms.length > 0 && (
              <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-8">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                  <svg className="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  Room Assignment
                </h3>
                <div className="space-y-4">
                  {booking.rooms.map((room, idx) => (
                    <div key={idx} className="bg-white/5 rounded-xl p-4 border border-white/10">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-white font-semibold text-lg">Room {room.roomnumber}</p>
                          <p className="text-white/60 text-sm">Floor {room.floor} | {room.roomtype}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-white/50 text-sm">Daily Rate</p>
                          <p className="text-white font-medium">Rs. {room.dailyrate?.toLocaleString() || '-'}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {booking.payment && (
              <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-8">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                  <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  Payment Details
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-4 border-b border-white/10">
                    <span className="text-white/60">Payment Number</span>
                    <span className="text-white font-medium">{booking.payment.paymentnumber}</span>
                  </div>
                  <div className="flex items-center justify-between pb-4 border-b border-white/10">
                    <span className="text-white/60">Amount Paid</span>
                    <span className="text-green-400 font-bold text-lg">Rs. {booking.payment.amount?.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between pb-4 border-b border-white/10">
                    <span className="text-white/60">Payment Method</span>
                    <span className="text-white">{booking.payment.method} {booking.payment.gateway && `(${booking.payment.gateway})`}</span>
                  </div>
                  {booking.payment.transactionid && (
                    <div className="flex items-center justify-between pb-4 border-b border-white/10">
                      <span className="text-white/60">Transaction ID</span>
                      <span className="text-white font-mono text-sm">{booking.payment.transactionid}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pb-4 border-b border-white/10">
                    <span className="text-white/60">Status</span>
                    <span className={`font-medium ${booking.payment.status === 'Completed' ? 'text-green-400' : 'text-amber-400'}`}>
                      {booking.payment.status}
                    </span>
                  </div>
                  {booking.payment.completedat && (
                    <div className="flex items-center justify-between">
                      <span className="text-white/60">Completed On</span>
                      <span className="text-white">{formatDateTime(booking.payment.completedat)}</span>
                    </div>
                  )}
                </div>
                
                {booking.payment.receiptnumber && (
                  <div className="mt-6 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <div>
                          <p className="text-green-400 font-medium">Receipt #{booking.payment.receiptnumber}</p>
                          <p className="text-white/60 text-sm">Payment receipt is available for download</p>
                        </div>
                      </div>
                      {booking.payment.receipturl && (
                        <a
                          href={booking.payment.receipturl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 bg-green-500 text-white font-medium py-2 px-4 rounded-lg hover:bg-green-600 transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          Download
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <p className="text-center text-white/40 text-sm">
              Booking submitted on {formatDateTime(booking.createdat)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default BookingStatusPage;
