import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, SearchInput, Avatar,
  PageHeader, Spinner, EmptyState, Pagination, Icons
} from '../components/ui';
import { useAuthStore } from '../store';
import { authFetch } from '../utils/authFetch';
import toast from 'react-hot-toast';

interface Guest {
  guestid: string;
  firstname: string;
  lastname: string;
  email: string;
  phone: string;
  gender: string;
  idprooftype: string;
  idproofnumber: string;
  organization: string;
  designation: string;
  address: string;
  city: string;
  state: string;
  country: string;
  total_bookings: number;
  createdat: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const formatDate = (dateString?: string) => {
  if (!dateString) return 'Never';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const GuestCard: React.FC<{ guest: Guest; onClick: () => void }> = ({ guest, onClick }) => {
  const fullName = `${guest.firstname || ''} ${guest.lastname || ''}`.trim() || 'Guest';
  
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -2 }}
      className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 cursor-pointer hover:shadow-lg transition-all"
      onClick={onClick}
    >
      <div className="flex items-start gap-4">
        <Avatar name={fullName} size="lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-neutral-900 dark:text-white truncate">
              {fullName}
            </h3>
          </div>
          <p className="text-sm text-neutral-500 truncate">{guest.email}</p>
          <p className="text-sm text-neutral-500">{guest.phone}</p>
        </div>
      </div>
      
      <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-700 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-neutral-500">Organization</p>
          <p className="font-medium text-neutral-900 dark:text-white truncate">{guest.organization || 'N/A'}</p>
        </div>
        <div>
          <p className="text-neutral-500">Designation</p>
          <p className="font-medium text-neutral-900 dark:text-white">{guest.designation || 'N/A'}</p>
        </div>
        <div>
          <p className="text-neutral-500">Total Bookings</p>
          <p className="font-medium text-neutral-900 dark:text-white">{guest.total_bookings || 0}</p>
        </div>
        <div>
          <p className="text-neutral-500">Registered</p>
          <p className="font-medium text-neutral-900 dark:text-white">{formatDate(guest.createdat)}</p>
        </div>
      </div>
    </motion.div>
  );
};

interface GuestBooking {
  bookingid: string;
  bookingnumber: string;
  status: string;
  checkindate: string;
  checkoutdate: string;
  purpose: string;
  totalamount: number;
  paymentstatus: string;
  hostelname: string;
  createdat: string;
}

const formatBookingDate = (dateString: string) => {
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

const GuestDetailsModal: React.FC<{ guest: Guest | null; onClose: () => void }> = ({ guest, onClose }) => {
  const [showBookings, setShowBookings] = useState(false);
  const [bookings, setBookings] = useState<GuestBooking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  useEffect(() => {
    setShowBookings(false);
    setBookings([]);
  }, [guest?.guestid]);

  const loadBookings = async () => {
    if (!guest) return;
    setLoadingBookings(true);
    try {
      const response = await authFetch(`/api/v1/guests/${guest.guestid}/bookings`);
      const jsonData = await response.json();
      // Handle wrapped responses { success: true, data: [...] }
      const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
      setBookings(data);
      setShowBookings(true);
    } catch (error) {
      console.error('Failed to load bookings:', error);
    } finally {
      setLoadingBookings(false);
    }
  };

  if (!guest) return null;
  const fullName = `${guest.firstname || ''} ${guest.lastname || ''}`.trim() || 'Guest';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={fullName} size="lg" />
              <div>
                <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                  {fullName}
                </h2>
                <p className="text-neutral-500">{guest.designation} at {guest.organization}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
            >
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 space-y-6">
          <div>
            <h3 className="text-sm font-medium text-neutral-500 mb-3">Contact Information</h3>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Icons.Mail className="w-4 h-4 text-neutral-400" />
                <span className="text-neutral-900 dark:text-white">{guest.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <Icons.Phone className="w-4 h-4 text-neutral-400" />
                <span className="text-neutral-900 dark:text-white">{guest.phone}</span>
              </div>
              {guest.address && (
                <div className="flex items-center gap-3">
                  <Icons.MapPin className="w-4 h-4 text-neutral-400" />
                  <span className="text-neutral-900 dark:text-white">
                    {[guest.address, guest.city, guest.state, guest.country].filter(Boolean).join(', ')}
                  </span>
                </div>
              )}
            </div>
          </div>
          
          <div>
            <h3 className="text-sm font-medium text-neutral-500 mb-3">Identification</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-neutral-500">ID Type</p>
                <p className="font-medium text-neutral-900 dark:text-white">{guest.idprooftype || 'N/A'}</p>
              </div>
              <div>
                <p className="text-xs text-neutral-500">ID Number</p>
                <p className="font-medium text-neutral-900 dark:text-white">{guest.idproofnumber || 'N/A'}</p>
              </div>
            </div>
          </div>
          
          <div>
            <h3 className="text-sm font-medium text-neutral-500 mb-3">Booking History</h3>
            {!showBookings ? (
              <button
                onClick={loadBookings}
                disabled={loadingBookings || (guest.total_bookings || 0) === 0}
                className={`w-full bg-neutral-100 dark:bg-neutral-700/50 rounded-lg p-4 text-center transition-colors ${
                  (guest.total_bookings || 0) > 0 ? 'hover:bg-neutral-200 dark:hover:bg-neutral-600/50 cursor-pointer' : 'cursor-default'
                }`}
              >
                {loadingBookings ? (
                  <Spinner size="sm" />
                ) : (
                  <>
                    <p className="text-2xl font-bold text-neutral-900 dark:text-white">{guest.total_bookings || 0}</p>
                    <p className="text-sm text-neutral-500">Total Bookings</p>
                    {(guest.total_bookings || 0) > 0 && (
                      <p className="text-xs text-amber-500 mt-2">Click to view details</p>
                    )}
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-3">
                <button
                  onClick={() => setShowBookings(false)}
                  className="text-sm text-amber-500 hover:text-amber-400 flex items-center gap-1"
                >
                  <Icons.ChevronLeft className="w-4 h-4" />
                  Back to summary
                </button>
                
                {bookings.length === 0 ? (
                  <p className="text-center text-neutral-500 py-4">No bookings found</p>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {bookings.map((booking) => (
                      <div
                        key={booking.bookingid}
                        className="bg-neutral-100 dark:bg-neutral-700/50 rounded-lg p-4"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="font-medium text-neutral-900 dark:text-white">
                              {booking.bookingnumber}
                            </p>
                            <p className="text-sm text-neutral-500">
                              {booking.hostelname || 'Guest House'}
                            </p>
                          </div>
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            booking.status === 'Confirmed' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                            booking.status === 'Pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                            booking.status === 'Completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                            'bg-neutral-100 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-300'
                          }`}>
                            {booking.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div>
                            <p className="text-neutral-500">Check-in</p>
                            <p className="text-neutral-900 dark:text-white">{formatBookingDate(booking.checkindate)}</p>
                          </div>
                          <div>
                            <p className="text-neutral-500">Check-out</p>
                            <p className="text-neutral-900 dark:text-white">{formatBookingDate(booking.checkoutdate)}</p>
                          </div>
                          <div>
                            <p className="text-neutral-500">Purpose</p>
                            <p className="text-neutral-900 dark:text-white">{booking.purpose}</p>
                          </div>
                          <div>
                            <p className="text-neutral-500">Amount</p>
                            <p className="text-neutral-900 dark:text-white">{formatCurrency(booking.totalamount)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const AddGuestModal: React.FC<{ onClose: () => void; onCreated: () => void }> = ({ onClose, onCreated }) => {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    gender: '',
    organization: '',
    designation: '',
    idProofType: '',
    idProofNumber: '',
    address: '',
    city: '',
    state: '',
    country: 'India',
    pinCode: '',
  });

  const set = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  const handleSubmit = async () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const firstName = form.firstName.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const pinCode = form.pinCode.trim();

    if (!firstName || !email || !phone) {
      toast.error('First name, email and phone are required');
      return;
    }
    if (!emailRegex.test(email)) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      toast.error('Phone number must be exactly 10 digits');
      return;
    }
    if (pinCode && !/^\d{6}$/.test(pinCode)) {
      toast.error('PIN code must be exactly 6 digits');
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch('/api/v1/guests', {
        method: 'POST',
        body: JSON.stringify({
          firstName,
          lastName: form.lastName.trim() || null,
          email,
          phone,
          gender: form.gender || null,
          organization: form.organization.trim() || null,
          designation: form.designation.trim() || null,
          idProofType: form.idProofType || null,
          idProofNumber: form.idProofNumber.trim() || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          state: form.state.trim() || null,
          country: form.country.trim() || null,
          pinCode: pinCode || null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Guest ${form.firstName} created`);
        onCreated();
        onClose();
      } else {
        toast.error(data.message || 'Failed to create guest');
      }
    } catch {
      toast.error('Failed to create guest');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = "w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 text-sm";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
          <h2 className="text-lg font-bold text-neutral-900 dark:text-white">Add Guest</h2>
          <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg">
            <Icons.X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">First Name *</label>
              <input type="text" value={form.firstName} onChange={e => set('firstName', e.target.value)} className={inputCls} autoFocus />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Last Name</label>
              <input type="text" value={form.lastName} onChange={e => set('lastName', e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Email *</label>
              <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Phone *</label>
              <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} className={inputCls} inputMode="numeric" maxLength={10} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Gender</label>
              <select value={form.gender} onChange={e => set('gender', e.target.value)} className={inputCls}>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <input type="text" value={form.pinCode} onChange={e => set('pinCode', e.target.value.replace(/\D/g, '').slice(0, 6))} className={inputCls} inputMode="numeric" maxLength={6} />
              <input type="text" value={form.organization} onChange={e => set('organization', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Designation</label>
              <input type="text" value={form.designation} onChange={e => set('designation', e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">ID Proof Type</label>
              <select value={form.idProofType} onChange={e => set('idProofType', e.target.value)} className={inputCls}>
                <option value="">Select</option>
                <option value="Aadhaar">Aadhaar</option>
                <option value="PAN">PAN</option>
                <option value="Passport">Passport</option>
                <option value="DrivingLicense">Driving License</option>
                <option value="VoterId">Voter ID</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">ID Number</label>
              <input type="text" value={form.idProofNumber} onChange={e => set('idProofNumber', e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Address</label>
            <input type="text" value={form.address} onChange={e => set('address', e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">City</label>
              <input type="text" value={form.city} onChange={e => set('city', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">State</label>
              <input type="text" value={form.state} onChange={e => set('state', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Country</label>
              <input type="text" value={form.country} onChange={e => set('country', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">PIN Code</label>
              <input type="text" value={form.pinCode} onChange={e => set('pinCode', e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button variant="primary" className="flex-1" onClick={handleSubmit} disabled={saving}>
              {saving ? <><Icons.Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</> : <><Icons.Plus className="w-4 h-4 mr-2" /> Add Guest</>}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const GuestsPage: React.FC = () => {
  const { user, hasAnyRole } = useAuthStore();
  const [guests, setGuests] = useState<Guest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGuest, setSelectedGuest] = useState<Guest | null>(null);
  const [showAddGuest, setShowAddGuest] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hostelName, setHostelName] = useState<string | null>(null);
  const pageSize = 12;

  const isWarden = hasAnyRole(['WARDEN', 'CARETAKER']);
  const hostelId = isWarden ? user?.hostelId : null;

  useEffect(() => {
    if (hostelId) {
      authFetch(`/api/v1/hostels/${hostelId}`)
        .then(res => res.json())
        .then(jsonData => {
          const data = jsonData?.data || jsonData;
          setHostelName(data.hostelname);
        })
        .catch(() => {});
    }
  }, [hostelId]);

  useEffect(() => {
    loadGuests();
  }, [hostelId]);

  const loadGuests = async () => {
    setIsLoading(true);
    try {
      const queryParam = hostelId ? `?hostelId=${hostelId}` : '';
      const response = await authFetch(`/api/v1/guests${queryParam}`);
      const jsonData = await response.json();
      // Handle paginated responses { success: true, data: { items: [...], page, pageSize, totalCount } }
      const data = Array.isArray(jsonData)
        ? jsonData
        : (jsonData?.data?.items || jsonData?.data || []);
      setGuests(data);
    } catch (error) {
      console.error('Failed to load guests:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredGuests = useMemo(() => {
    if (!searchQuery) return guests;
    const query = searchQuery.toLowerCase();
    return guests.filter(g =>
      `${g.firstname} ${g.lastname}`.toLowerCase().includes(query) ||
      g.email?.toLowerCase().includes(query) ||
      g.phone?.includes(query) ||
      g.organization?.toLowerCase().includes(query)
    );
  }, [guests, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const paginatedGuests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGuests.slice(start, start + pageSize);
  }, [filteredGuests, currentPage]);

  const totalPages = Math.ceil(filteredGuests.length / pageSize);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title={hostelName ? `${hostelName} Guests` : "Guests"}
        description={hostelName ? `Manage guest profiles for ${hostelName}` : "Manage guest profiles and history"}
        actions={
          <Button className="gap-2" onClick={() => setShowAddGuest(true)}>
            <Icons.Plus className="w-4 h-4" />
            Add Guest
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-4 mb-6">
            <SearchInput
              placeholder="Search guests by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="max-w-md"
            />
            <div className="text-sm text-slate-400">
              {filteredGuests.length} guest{filteredGuests.length !== 1 ? 's' : ''}
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner size="lg" />
            </div>
          ) : filteredGuests.length === 0 ? (
            <EmptyState
              icon={<Icons.Users className="w-12 h-12" />}
              title="No guests found"
              description={searchQuery ? "Try adjusting your search" : "Guest records will appear here"}
            />
          ) : (
            <>
              <motion.div
                variants={containerVariants}
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {paginatedGuests.map((guest, index) => (
                  <GuestCard
                    key={guest.guestid || `guest-${index}`}
                    guest={guest}
                    onClick={() => setSelectedGuest(guest)}
                  />
                ))}
              </motion.div>

              {totalPages > 1 && (
                <div className="mt-6">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <GuestDetailsModal
        guest={selectedGuest}
        onClose={() => setSelectedGuest(null)}
      />

      {showAddGuest && (
        <AddGuestModal
          onClose={() => setShowAddGuest(false)}
          onCreated={() => loadGuests()}
        />
      )}
    </motion.div>
  );
};

export default GuestsPage;
