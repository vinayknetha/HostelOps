import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Card, CardContent, Button, PageHeader, Spinner, Icons
} from '../components/ui';
import { authFetch } from '../utils/authFetch';
import toast from 'react-hot-toast';

interface GuestRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  idType: string;
  idNumber: string;
}

interface Hostel {
  id: string;
  name: string;
}

interface CreatedBooking {
  guestName: string;
  email: string;
  bookingNumber: string;
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^\d{10}$/;

const emptyGuest = (id: number): GuestRow => ({
  id, name: '', email: '', phone: '', idType: '', idNumber: '',
});

const BulkBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [hostelsLoading, setHostelsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<CreatedBooking[] | null>(null);

  // Form fields
  const [hostelId, setHostelId] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [purpose, setPurpose] = useState('');
  const [invitedBy, setInvitedBy] = useState('');
  const [guests, setGuests] = useState<GuestRow[]>([emptyGuest(1), emptyGuest(2), emptyGuest(3)]);
  const [csvMode, setCsvMode] = useState(false);
  const [csvText, setCsvText] = useState('');

  useEffect(() => {
    loadHostels();
  }, []);

  const loadHostels = async () => {
    try {
      const response = await authFetch('/api/v1/hostels');
      if (response.ok) {
        const data = await response.json();
        const list = (data?.data || data || []).map((h: any) => ({
          id: h.id || h.hostelid || h.hostelId,
          name: h.name || h.hostelname || h.hostelName,
        }));
        setHostels(list);
      }
    } catch (error) {
      console.error('Failed to load hostels:', error);
    } finally {
      setHostelsLoading(false);
    }
  };

  const addGuestRow = () => {
    setGuests(prev => [...prev, emptyGuest(prev.length + 1)]);
  };

  const removeGuestRow = (id: number) => {
    if (guests.length <= 1) return;
    setGuests(prev => prev.filter(g => g.id !== id));
  };

  const updateGuest = (id: number, field: keyof GuestRow, value: string) => {
    setGuests(prev => prev.map(g => g.id === id ? { ...g, [field]: value } : g));
  };

  const parseCsv = () => {
    const lines = csvText.trim().split('\n').filter(l => l.trim());
    if (lines.length === 0) {
      toast.error('CSV is empty');
      return;
    }

    // Skip header if it looks like one
    const startIdx = lines[0].toLowerCase().includes('name') ? 1 : 0;
    const parsed: GuestRow[] = [];

    for (let i = startIdx; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 2) continue;
      parsed.push({
        id: i,
        name: cols[0] || '',
        email: cols[1] || '',
        phone: cols[2] || '',
        idType: cols[3] || '',
        idNumber: cols[4] || '',
      });
    }

    if (parsed.length === 0) {
      toast.error('No valid guest rows found in CSV');
      return;
    }

    setGuests(parsed);
    setCsvMode(false);
    toast.success(`Parsed ${parsed.length} guest(s) from CSV`);
  };

  const validate = (): string | null => {
    if (!hostelId) return 'Please select a guest house';
    if (!checkIn) return 'Check-in date is required';
    if (!checkOut) return 'Check-out date is required';
    if (new Date(checkOut) <= new Date(checkIn)) return 'Check-out must be after check-in';
    if (!purpose.trim()) return 'Purpose is required';
    if (!invitedBy.trim()) return 'Invited By is required';

    const validGuests = guests.filter(g => g.name.trim() && g.email.trim());
    if (validGuests.length === 0) return 'At least one guest with name and email is required';

    for (const g of validGuests) {
      if (!emailRegex.test(g.email.trim())) return `Invalid email for ${g.name}: ${g.email}`;
      if (g.phone.trim() && !phoneRegex.test(g.phone.trim())) return `Phone must be 10 digits for ${g.name}`;
    }
    return null;
  };

  const handleSubmit = async () => {
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }

    const validGuests = guests.filter(g => g.name.trim() && g.email.trim());

    setSubmitting(true);
    try {
      const response = await authFetch('/api/v1/bookings/bulk', {
        method: 'POST',
        body: JSON.stringify({
          hostelId,
          checkIn,
          checkOut,
          purpose: purpose.trim(),
          invitedBy: invitedBy.trim(),
          guests: validGuests.map(g => ({
            name: g.name.trim(),
            email: g.email.trim(),
            phone: g.phone.trim() || null,
            idType: g.idType.trim(),
            idNumber: g.idNumber.trim(),
          })),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setResults(data.bookings || []);
        toast.success(data.message || `Created ${validGuests.length} booking(s)`);
      } else {
        const err = await response.json().catch(() => null);
        toast.error(err?.error || err?.message || 'Failed to create bulk bookings');
      }
    } catch (error) {
      toast.error('Failed to create bulk bookings');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = 'w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent';

  // Results view
  if (results) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <PageHeader
          title="Bulk Bookings Created"
          description={`${results.length} booking(s) created successfully`}
          actions={
            <div className="flex items-center gap-3">
              <Button variant="outline" onClick={() => { setResults(null); setGuests([emptyGuest(1), emptyGuest(2), emptyGuest(3)]); }}>
                <Icons.Plus className="w-4 h-4 mr-1" />
                Create More
              </Button>
              <Button onClick={() => navigate('/bookings')}>
                <Icons.List className="w-4 h-4 mr-1" />
                View Bookings
              </Button>
            </div>
          }
        />

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-6 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
              <Icons.CheckCircle className="w-6 h-6 text-emerald-600 flex-shrink-0" />
              <p className="text-emerald-800 dark:text-emerald-300">
                All {results.length} booking(s) have been submitted and are pending approval.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-slate-700">
                    <th className="text-left py-3 px-4 text-neutral-500 dark:text-slate-400 font-medium">#</th>
                    <th className="text-left py-3 px-4 text-neutral-500 dark:text-slate-400 font-medium">Guest</th>
                    <th className="text-left py-3 px-4 text-neutral-500 dark:text-slate-400 font-medium">Email</th>
                    <th className="text-left py-3 px-4 text-neutral-500 dark:text-slate-400 font-medium">Booking #</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => (
                    <tr key={i} className="border-b border-neutral-100 dark:border-slate-800">
                      <td className="py-3 px-4 text-neutral-400">{i + 1}</td>
                      <td className="py-3 px-4 text-neutral-900 dark:text-white font-medium">{r.guestName}</td>
                      <td className="py-3 px-4 text-neutral-500 dark:text-slate-400">{r.email}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded text-xs font-mono">
                          {r.bookingNumber}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <PageHeader
        title={
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/bookings')}>
              <Icons.ArrowLeft className="w-4 h-4" />
            </Button>
            <span>Bulk Bookings</span>
          </div>
        }
        description="Create multiple bookings at once for a group of guests"
      />

      {/* Booking Details */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
            <Icons.Calendar className="w-5 h-5 text-amber-500" />
            Booking Details
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Guest House *</label>
              {hostelsLoading ? (
                <div className="flex items-center gap-2 py-2">
                  <Spinner size="sm" />
                  <span className="text-sm text-neutral-400">Loading...</span>
                </div>
              ) : (
                <select value={hostelId} onChange={(e) => setHostelId(e.target.value)} className={inputClass}>
                  <option value="">Select guest house</option>
                  {hostels.map(h => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Check-in *</label>
              <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Check-out *</label>
              <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} min={checkIn || undefined} className={inputClass} />
            </div>
            <div className="md:col-span-2 lg:col-span-1">
              <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Purpose *</label>
              <input type="text" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Conference, Workshop, Official Visit" className={inputClass} />
            </div>
            <div className="md:col-span-2 lg:col-span-2">
              <label className="block text-sm font-medium text-neutral-500 dark:text-slate-400 mb-1">Invited By *</label>
              <input type="text" value={invitedBy} onChange={(e) => setInvitedBy(e.target.value)} placeholder="Name and designation of the inviting person" className={inputClass} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Guest List */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Icons.Users className="w-5 h-5 text-amber-500" />
              Guest List ({guests.filter(g => g.name.trim()).length} guest{guests.filter(g => g.name.trim()).length !== 1 ? 's' : ''})
            </h3>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setCsvMode(!csvMode)}>
                <Icons.FileText className="w-4 h-4 mr-1" />
                {csvMode ? 'Manual Entry' : 'Paste CSV'}
              </Button>
              {!csvMode && (
                <Button variant="ghost" size="sm" onClick={addGuestRow}>
                  <Icons.Plus className="w-4 h-4 mr-1" />
                  Add Guest
                </Button>
              )}
            </div>
          </div>

          {csvMode ? (
            <div className="space-y-3">
              <p className="text-sm text-neutral-500 dark:text-slate-400">
                Paste CSV data with columns: <span className="font-mono text-xs">Name, Email, Phone, ID Type, ID Number</span>
              </p>
              <textarea
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={"Name, Email, Phone, ID Type, ID Number\nJohn Doe, john@example.com, 9876543210, Aadhaar, 1234-5678-9012\nJane Smith, jane@example.com, 9876543211, PAN, ABCDE1234F"}
                rows={8}
                className={`${inputClass} font-mono text-xs resize-y`}
              />
              <Button size="sm" onClick={parseCsv} className="bg-amber-600 hover:bg-amber-700 text-white">
                <Icons.Check className="w-4 h-4 mr-1" />
                Parse CSV
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Header */}
              <div className="hidden md:grid md:grid-cols-[1fr_1fr_120px_100px_120px_40px] gap-2 text-xs font-medium text-neutral-500 dark:text-slate-400 px-1">
                <span>Name *</span>
                <span>Email *</span>
                <span>Phone</span>
                <span>ID Type</span>
                <span>ID Number</span>
                <span></span>
              </div>

              {guests.map((guest, idx) => (
                <div key={guest.id} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_120px_100px_120px_40px] gap-2 items-center p-2 md:p-0 bg-neutral-50 dark:bg-slate-800/30 md:bg-transparent rounded-lg md:rounded-none">
                  <div className="flex items-center gap-2 md:block">
                    <span className="md:hidden text-xs text-neutral-400 w-6">{idx + 1}.</span>
                    <input
                      type="text"
                      value={guest.name}
                      onChange={(e) => updateGuest(guest.id, 'name', e.target.value)}
                      placeholder="Full Name"
                      className={inputClass}
                    />
                  </div>
                  <input
                    type="email"
                    value={guest.email}
                    onChange={(e) => updateGuest(guest.id, 'email', e.target.value)}
                    placeholder="email@example.com"
                    className={inputClass}
                  />
                  <input
                    type="tel"
                    value={guest.phone}
                    onChange={(e) => updateGuest(guest.id, 'phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="Phone"
                    inputMode="numeric"
                    maxLength={10}
                    className={inputClass}
                  />
                  <select
                    value={guest.idType}
                    onChange={(e) => updateGuest(guest.id, 'idType', e.target.value)}
                    className={inputClass}
                  >
                    <option value="">ID Type</option>
                    <option value="Aadhaar">Aadhaar</option>
                    <option value="PAN">PAN</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">DL</option>
                    <option value="Voter ID">Voter ID</option>
                  </select>
                  <input
                    type="text"
                    value={guest.idNumber}
                    onChange={(e) => updateGuest(guest.id, 'idNumber', e.target.value)}
                    placeholder="ID #"
                    className={inputClass}
                  />
                  <button
                    onClick={() => removeGuestRow(guest.id)}
                    disabled={guests.length <= 1}
                    className="p-2 text-neutral-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 disabled:opacity-30 transition-colors self-center"
                    title="Remove"
                  >
                    <Icons.Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}

              <button
                onClick={addGuestRow}
                className="w-full py-2 border-2 border-dashed border-neutral-300 dark:border-slate-700 rounded-lg text-neutral-400 dark:text-slate-500 hover:border-amber-500 hover:text-amber-600 dark:hover:border-amber-500 dark:hover:text-amber-400 transition-colors text-sm flex items-center justify-center gap-1"
              >
                <Icons.Plus className="w-4 h-4" />
                Add another guest
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-500 dark:text-slate-400">
          {guests.filter(g => g.name.trim() && g.email.trim()).length} valid guest(s) ready to book
        </p>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => navigate('/bookings')}>Cancel</Button>
          <Button
            className="bg-amber-600 hover:bg-amber-700 text-white"
            onClick={handleSubmit}
            isLoading={submitting}
            disabled={submitting}
          >
            <Icons.Send className="w-4 h-4 mr-2" />
            Create {guests.filter(g => g.name.trim() && g.email.trim()).length} Booking(s)
          </Button>
        </div>
      </div>
    </motion.div>
  );
};

export default BulkBookingsPage;
