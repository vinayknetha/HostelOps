import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTenantBranding } from '../hooks/useTenantBranding';

interface BookingPaymentDetails {
  bookingNumber: string;
  guestName: string;
  email: string;
  checkInDate: string;
  checkOutDate: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  expiresAt: string;
}

interface RazorpayOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  bookingNumber: string;
  guestName: string;
  email: string;
  phone: string;
}

type PageState = 'loading' | 'details' | 'processing' | 'success' | 'failed' | 'expired' | 'not-found';

declare global {
  interface Window {
    Razorpay: any;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

const PaymentCheckoutPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { logoUrl, institutionName, tagline } = useTenantBranding();

  const [pageState, setPageState] = useState<PageState>('loading');
  const [booking, setBooking] = useState<BookingPaymentDetails | null>(null);
  const [error, setError] = useState('');
  const [paymentNumber, setPaymentNumber] = useState('');

  useEffect(() => {
    if (!token) {
      setPageState('not-found');
      return;
    }

    const fetchDetails = async () => {
      try {
        const res = await fetch(`/api/v1/payment/${token}`);
        if (res.status === 404) { setPageState('not-found'); return; }
        if (res.status === 410) { setPageState('expired'); return; }
        if (!res.ok) { setError('Failed to load payment details'); setPageState('failed'); return; }
        const data = await res.json();
        setBooking(data);
        setPageState('details');
      } catch {
        setError('Network error. Please try again.');
        setPageState('failed');
      }
    };

    fetchDetails();
  }, [token]);

  const handlePay = useCallback(async () => {
    if (!token || !booking) return;

    setPageState('processing');
    setError('');

    try {
      // 1. Create Razorpay order
      const orderRes = await fetch(`/api/v1/payment/${token}/create-order`, { method: 'POST' });

      if (orderRes.status === 503) {
        setError('Payment gateway is not configured. Please contact the administrator.');
        setPageState('failed');
        return;
      }
      if (!orderRes.ok) {
        const errData = await orderRes.json().catch(() => ({}));
        setError(errData.error || 'Failed to initiate payment');
        setPageState('failed');
        return;
      }

      const order: RazorpayOrder = await orderRes.json();

      // 2. Load Razorpay script
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError('Failed to load payment gateway. Please check your internet connection.');
        setPageState('details');
        return;
      }

      // 3. Open Razorpay popup
      const options = {
        key: order.keyId,
        amount: Math.round(order.amount * 100),
        currency: order.currency,
        name: institutionName,
        description: `Booking ${order.bookingNumber}`,
        order_id: order.orderId,
        prefill: {
          name: order.guestName,
          email: order.email,
          contact: order.phone,
        },
        theme: { color: '#f59e0b' },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          // 4. Verify payment on server
          try {
            const verifyRes = await fetch(`/api/v1/payment/${token}/process`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });

            const result = await verifyRes.json();

            if (verifyRes.ok && result.success) {
              setPaymentNumber(result.paymentNumber || '');
              setPageState('success');
            } else {
              setError(result.error || 'Payment verification failed');
              setPageState('failed');
            }
          } catch {
            setError('Payment was received but verification failed. Please contact support.');
            setPageState('failed');
          }
        },
        modal: {
          ondismiss: () => {
            // User closed the popup without completing
            setPageState('details');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (response: any) => {
        setError(response.error?.description || 'Payment failed. Please try again.');
        setPageState('details');
      });
      rzp.open();
    } catch {
      setError('Something went wrong. Please try again.');
      setPageState('details');
    }
  }, [token, booking, institutionName]);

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
            <p className="text-white/60 mt-4">Loading payment details...</p>
          </div>
        )}

        {/* Not Found */}
        {pageState === 'not-found' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <svg className="w-16 h-16 mx-auto text-red-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="text-2xl font-bold text-white mb-2">Payment Link Not Found</h2>
            <p className="text-white/60">This payment link is invalid or has already been used.</p>
          </div>
        )}

        {/* Expired */}
        {pageState === 'expired' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <svg className="w-16 h-16 mx-auto text-amber-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="text-2xl font-bold text-white mb-2">Payment Link Expired</h2>
            <p className="text-white/60">This payment link has expired. Please contact the hostel office for a new link.</p>
          </div>
        )}

        {/* Details / Pay Now */}
        {(pageState === 'details' || pageState === 'processing') && booking && (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-white mb-2">Complete Your Payment</h1>
              <p className="text-white/60">Review your booking details and proceed to pay</p>
            </div>

            <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Booking Reference</p>
                  <p className="text-white font-bold text-xl">{booking.bookingNumber}</p>
                </div>
                <span className="px-3 py-1.5 rounded-full text-sm font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  Payment Pending
                </span>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Guest Name</p>
                  <p className="text-white font-medium">{booking.guestName}</p>
                </div>
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Email</p>
                  <p className="text-white font-medium">{booking.email}</p>
                </div>
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Check-in</p>
                  <p className="text-white font-medium">{formatDate(booking.checkInDate)}</p>
                </div>
                <div>
                  <p className="text-white/50 text-xs uppercase tracking-wide">Check-out</p>
                  <p className="text-white font-medium">{formatDate(booking.checkOutDate)}</p>
                </div>
              </div>

              <div className="border-t border-white/10 pt-6 space-y-3">
                <div className="flex justify-between">
                  <span className="text-white/60">Total Amount</span>
                  <span className="text-white font-medium">{formatCurrency(booking.totalAmount)}</span>
                </div>
                {booking.paidAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-white/60">Already Paid</span>
                    <span className="text-green-400 font-medium">- {formatCurrency(booking.paidAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-white/10">
                  <span className="text-white font-semibold text-lg">Amount Due</span>
                  <span className="text-amber-400 font-bold text-2xl">{formatCurrency(booking.dueAmount)}</span>
                </div>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              onClick={handlePay}
              disabled={pageState === 'processing'}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 font-bold py-4 px-6 rounded-xl hover:shadow-lg hover:shadow-amber-500/30 transition-all disabled:opacity-50 text-lg"
            >
              {pageState === 'processing' ? (
                <span className="flex items-center justify-center gap-3">
                  <div className="w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
                  Processing...
                </span>
              ) : (
                `Pay ${formatCurrency(booking.dueAmount)}`
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-white/40 text-xs">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Secured by Razorpay | UPI, Cards, Net Banking accepted
            </div>

            {booking.expiresAt && (
              <p className="text-center text-white/30 text-xs">
                Link expires: {new Date(booking.expiresAt).toLocaleString('en-IN')}
              </p>
            )}
          </div>
        )}

        {/* Success */}
        {pageState === 'success' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <div className="w-20 h-20 mx-auto bg-green-500/20 rounded-full flex items-center justify-center mb-6">
              <svg className="w-10 h-10 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Payment Successful!</h2>
            <p className="text-white/60 mb-6">
              Your booking has been confirmed. A confirmation will be sent to your email.
            </p>
            {paymentNumber && (
              <p className="text-white/50 text-sm mb-4">
                Payment Reference: <span className="text-amber-400 font-mono">{paymentNumber}</span>
              </p>
            )}
            {booking && (
              <p className="text-white/50 text-sm">
                Booking: <span className="text-white font-medium">{booking.bookingNumber}</span>
              </p>
            )}
            <div className="mt-8">
              <Link
                to="/booking-status"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-medium py-3 px-6 rounded-xl transition-colors"
              >
                Track Your Booking
              </Link>
            </div>
          </div>
        )}

        {/* Failed */}
        {pageState === 'failed' && (
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl border border-white/10 p-10 text-center">
            <div className="w-20 h-20 mx-auto bg-red-500/20 rounded-full flex items-center justify-center mb-6">
              <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Payment Failed</h2>
            <p className="text-white/60 mb-6">{error || 'Something went wrong with your payment.'}</p>
            <button
              onClick={() => { setError(''); setPageState('details'); }}
              className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold py-3 px-6 rounded-xl transition-colors"
            >
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentCheckoutPage;
