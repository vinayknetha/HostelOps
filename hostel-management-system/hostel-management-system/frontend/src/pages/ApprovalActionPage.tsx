import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useTenantBranding } from '../hooks/useTenantBranding';

interface BookingDetails {
  bookingNumber: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  purpose: string;
  hostelName: string;
  currentLevel: number;
  approverName: string;
  bookingStatus: string;
}

type PageState = 'loading' | 'details' | 'processing' | 'success' | 'expired' | 'not-found' | 'already-used';

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const ApprovalActionPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const { logoUrl, institutionName, tagline } = useTenantBranding();

  const [pageState, setPageState] = useState<PageState>('loading');
  const [booking, setBooking] = useState<BookingDetails | null>(null);
  const [selectedAction, setSelectedAction] = useState<'approve' | 'reject' | null>(null);
  const [comments, setComments] = useState('');
  const [resultAction, setResultAction] = useState('');
  const [resultMessage, setResultMessage] = useState('');
  const [error, setError] = useState('');
  const [previousAction, setPreviousAction] = useState('');

  useEffect(() => {
    if (!token) {
      setPageState('not-found');
      return;
    }

    const actionParam = searchParams.get('action');
    if (actionParam === 'approve' || actionParam === 'reject') {
      setSelectedAction(actionParam);
    }

    const fetchDetails = async () => {
      try {
        const res = await fetch(`/api/approval-action/${token}`);
        if (res.status === 404) { setPageState('not-found'); return; }
        if (res.status === 410) {
          const data = await res.json();
          if (data.code === 'token_used') {
            setPreviousAction(data.action || '');
            setPageState('already-used');
          } else {
            setPageState('expired');
          }
          return;
        }
        if (!res.ok) { setError('Failed to load booking details'); setPageState('not-found'); return; }
        const data = await res.json();
        setBooking(data);
        setPageState('details');
      } catch {
        setError('Network error. Please try again.');
        setPageState('not-found');
      }
    };

    fetchDetails();
  }, [token, searchParams]);

  const handleSubmit = async () => {
    if (!token || !selectedAction) return;
    if (selectedAction === 'reject' && !comments.trim()) {
      setError('Please provide a reason for rejection.');
      return;
    }

    setPageState('processing');
    setError('');

    try {
      const res = await fetch(`/api/approval-action/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: selectedAction, comments: comments.trim() || undefined }),
      });

      if (res.status === 410) {
        const data = await res.json();
        if (data.code === 'token_used') {
          setPreviousAction(data.action || '');
          setPageState('already-used');
        } else {
          setPageState('expired');
        }
        return;
      }

      const data = await res.json();
      if (res.ok && data.success) {
        setResultAction(data.action);
        setResultMessage(data.message);
        setPageState('success');
      } else {
        setError(data.error || 'Failed to process action');
        setPageState('details');
      }
    } catch {
      setError('Network error. Please try again.');
      setPageState('details');
    }
  };

  const renderNav = () => (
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
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {renderNav()}

      <div className="max-w-2xl mx-auto px-6 py-12">

        {/* Loading */}
        {pageState === 'loading' && (
          <div className="text-center py-20">
            <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-white/60 mt-4">Loading booking details...</p>
          </div>
        )}

        {/* Not Found */}
        {pageState === 'not-found' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <svg className="w-16 h-16 mx-auto text-red-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="text-2xl font-bold text-white mb-2">Approval Link Not Found</h2>
            <p className="text-white/60">This approval link is invalid or the booking no longer exists.</p>
          </div>
        )}

        {/* Expired */}
        {pageState === 'expired' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <svg className="w-16 h-16 mx-auto text-amber-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="text-2xl font-bold text-white mb-2">Approval Link Expired</h2>
            <p className="text-white/60">This approval link has expired (48-hour limit). Please contact the hostel office.</p>
          </div>
        )}

        {/* Already Used */}
        {pageState === 'already-used' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <svg className="w-16 h-16 mx-auto text-blue-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="text-2xl font-bold text-white mb-2">Already Processed</h2>
            <p className="text-white/60">
              This booking has already been <span className="font-semibold text-white">{previousAction || 'processed'}</span> using this link.
            </p>
          </div>
        )}

        {/* Details / Action Selection */}
        {(pageState === 'details' || pageState === 'processing') && booking && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-white mb-2">Booking Approval</h1>
              <p className="text-white/60">Review the booking details and take action</p>
            </div>

            {/* Booking Summary Card */}
            <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Booking Reference</p>
                  <p className="text-white font-bold text-xl">{booking.bookingNumber}</p>
                </div>
                <span className="px-3 py-1.5 rounded-full text-sm font-medium bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Pending Approval
                </span>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Guest Name</p>
                  <p className="text-white font-medium">{booking.guestName}</p>
                </div>
                {booking.hostelName && (
                  <div>
                    <p className="text-white/50 text-xs uppercase tracking-wide">Hostel</p>
                    <p className="text-white font-medium">{booking.hostelName}</p>
                  </div>
                )}
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Check-in</p>
                  <p className="text-white font-medium">{formatDate(booking.checkInDate)}</p>
                </div>
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Check-out</p>
                  <p className="text-white font-medium">{formatDate(booking.checkOutDate)}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-white/50 text-xs uppercase tracking-wide">Purpose</p>
                  <p className="text-white font-medium">{booking.purpose || 'Not specified'}</p>
                </div>
              </div>

              {booking.approverName && (
                <div className="border-t border-white/10 pt-4">
                  <p className="text-white/40 text-sm">
                    Reviewing as: <span className="text-white font-medium">{booking.approverName}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Action Selection */}
            {!selectedAction && (
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setSelectedAction('approve')}
                  className="bg-green-600 hover:bg-green-700 text-white font-bold py-4 px-6 rounded-xl transition-colors text-lg"
                >
                  Approve
                </button>
                <button
                  onClick={() => setSelectedAction('reject')}
                  className="bg-red-600 hover:bg-red-700 text-white font-bold py-4 px-6 rounded-xl transition-colors text-lg"
                >
                  Reject
                </button>
              </div>
            )}

            {/* Approve Confirmation */}
            {selectedAction === 'approve' && (
              <div className="bg-green-500/5 border border-green-500/20 rounded-2xl p-6 space-y-4">
                <h3 className="text-green-400 font-semibold text-lg">Approve this booking?</h3>
                <div>
                  <label className="block text-white/60 text-sm mb-2">Comments (optional)</label>
                  <textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Add any comments..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-green-500/50 resize-none"
                    rows={3}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleSubmit}
                    disabled={pageState === 'processing'}
                    className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-xl transition-colors"
                  >
                    {pageState === 'processing' ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Processing...
                      </span>
                    ) : 'Confirm Approval'}
                  </button>
                  <button
                    onClick={() => { setSelectedAction(null); setComments(''); setError(''); }}
                    disabled={pageState === 'processing'}
                    className="bg-white/10 hover:bg-white/20 text-white font-medium py-3 px-6 rounded-xl transition-colors"
                  >
                    Back
                  </button>
                </div>
              </div>
            )}

            {/* Reject Confirmation */}
            {selectedAction === 'reject' && (
              <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-6 space-y-4">
                <h3 className="text-red-400 font-semibold text-lg">Reject this booking?</h3>
                <div>
                  <label className="block text-white/60 text-sm mb-2">
                    Reason for rejection <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    value={comments}
                    onChange={(e) => { setComments(e.target.value); setError(''); }}
                    placeholder="Please provide a reason for rejection..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-red-500/50 resize-none"
                    rows={3}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleSubmit}
                    disabled={pageState === 'processing'}
                    className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-xl transition-colors"
                  >
                    {pageState === 'processing' ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Processing...
                      </span>
                    ) : 'Confirm Rejection'}
                  </button>
                  <button
                    onClick={() => { setSelectedAction(null); setComments(''); setError(''); }}
                    disabled={pageState === 'processing'}
                    className="bg-white/10 hover:bg-white/20 text-white font-medium py-3 px-6 rounded-xl transition-colors"
                  >
                    Back
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}
          </div>
        )}

        {/* Success */}
        {pageState === 'success' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-6 ${
              resultAction === 'Approved' ? 'bg-green-500/20' : 'bg-red-500/20'
            }`}>
              {resultAction === 'Approved' ? (
                <svg className="w-10 h-10 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">
              Booking {resultAction}!
            </h2>
            <p className="text-white/60 mb-6">{resultMessage}</p>
            {booking && (
              <p className="text-white/50 text-sm">
                Booking: <span className="text-white font-medium">{booking.bookingNumber}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ApprovalActionPage;
