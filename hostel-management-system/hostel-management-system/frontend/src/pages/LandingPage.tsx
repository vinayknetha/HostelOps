import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { HostelBasic } from '../types/hostel';
import { authFetch } from '../utils/authFetch';

// =====================================================
// NITC Hostel Management System - Landing Page
// A stunning, professional single-page website
// =====================================================

// Type definitions
interface Banner {
  id: number;
  image: string;
  title: string;
  subtitle: string;
}

interface Facility {
  icon: string;
  title: string;
  description: string;
}

interface GalleryImage {
  id: number;
  src: string;
  category: string;
  title: string;
}

interface ContactPoint {
  type: string;
  name: string;
  designation?: string;
  email?: string;
  phone?: string;
  location?: string;
}

// Landing page config types
interface LandingPageConfig {
  branding?: {
    institutionName?: string;
    tagline?: string;
  };
  hero?: {
    banners?: Array<{ title: string; subtitle: string }>;
    ctaButtons?: { primary?: string; secondary?: string };
    badgeText?: string;
  };
  about?: {
    heading?: string;
    description?: string;
    stats?: Array<{ value: string; label: string }>;
  };
  facilities?: {
    heading?: string;
    description?: string;
    items?: Array<{ icon: string; title: string; description: string }>;
  };
  dineIn?: {
    heading?: string;
    subtitle?: string;
    aboutText?: string;
    timings?: Array<{ meal: string; open: string; close: string }>;
    messesByCampus?: Array<{ campus: string; messes: string[] }>;
    menuSlides?: Array<{ src: string; alt: string }>;
    messPricing?: Array<{ category: string; meal: string; cardHolder: string; perDay: string; guest: string }>;
  };
  gallery?: {
    heading?: string;
    categories?: string[];
    items?: Array<{ title: string; category: string }>;
  };
  contact?: {
    heading?: string;
    contacts?: Array<{ type: string; name: string; designation?: string; email?: string; phone?: string; location?: string }>;
    mapEmbedUrl?: string;
    address?: string;
    mapsLink?: string;
  };
  footer?: {
    description?: string;
    quickLinks?: Array<{ label: string; url: string }>;
    legalLinks?: Array<{ label: string; url: string }>;
    copyrightText?: string;
  };
  bulkBooking?: {
    departments?: string[];
    eventTypes?: string[];
  };
  welcomeMessage?: {
    enabled?: boolean;
    title?: string;
    content?: string;
  };
  visibility?: {
    hero?: boolean;
    about?: boolean;
    facilities?: boolean;
    dineIn?: boolean;
    hostels?: boolean;
    gallery?: boolean;
    contact?: boolean;
  };
}

// Default data (current hardcoded values)
const defaultBanners: Banner[] = [
  {
    id: 1,
    image: '',
    title: 'Welcome to NITC Hostels',
    subtitle: 'Your home away from home - Experience comfort and community'
  },
  {
    id: 2,
    image: '',
    title: 'Modern Amenities',
    subtitle: 'State-of-the-art facilities for a comfortable stay'
  },
  {
    id: 3,
    image: '',
    title: 'Guest Accommodation',
    subtitle: 'Premium rooms for visitors and faculty guests'
  }
];

const defaultFacilities: Facility[] = [
  { icon: '🛜', title: 'High-Speed WiFi', description: '24/7 internet connectivity throughout the campus' },
  { icon: '🍽️', title: 'Mess & Dining', description: 'Hygienic and nutritious meals served daily' },
  { icon: '🏃', title: 'Sports Complex', description: 'Indoor and outdoor sports facilities' },
  { icon: '📚', title: 'Reading Room', description: 'Quiet study spaces with extensive resources' },
  { icon: '🧺', title: 'Laundry Service', description: 'Convenient laundry facilities available' },
  { icon: '🏥', title: 'Medical Center', description: '24/7 medical assistance and first aid' },
  { icon: '🔒', title: 'Security', description: 'Round-the-clock security and CCTV surveillance' },
  { icon: '🚿', title: 'Hot Water', description: 'Solar-powered hot water supply' }
];



const mockHostelsFromDB: HostelBasic[] = [
  { hostelid: '1', hostelcode: 'A-HOSTEL', hostelname: 'A Hostel', hosteltype: 'Boys', description: 'Constructed in 1960s with additional wing added in 2004. Triple sharing accommodation with 15 CCTV cameras and WiFi.', address: 'NIT Campus, Kozhikode', totalrooms: 155, totalbeds: 465, contactphone: '0495-2286200', contactemail: 'warden_ahostel@nitc.ac.in', isactive: true },
  { hostelid: '2', hostelcode: 'B-HOSTEL', hostelname: 'B Hostel', hosteltype: 'Boys', description: 'Undergraduate boys hostel with single/double occupancy rooms.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 400, contactphone: '0495-2286201', contactemail: 'warden_bhostel@nitc.ac.in', isactive: true },
  { hostelid: '3', hostelcode: 'C-HOSTEL', hostelname: 'C Hostel', hosteltype: 'Boys', description: 'Undergraduate boys hostel with essential facilities.', address: 'NIT Campus, Kozhikode', totalrooms: 180, totalbeds: 360, contactphone: '0495-2286202', contactemail: 'warden_chostel@nitc.ac.in', isactive: true },
  { hostelid: '4', hostelcode: 'D-HOSTEL', hostelname: 'D Hostel', hosteltype: 'Boys', description: 'Triple/quadruple occupancy rooms for undergraduate students.', address: 'NIT Campus, Kozhikode', totalrooms: 150, totalbeds: 600, contactphone: '0495-2286203', contactemail: 'warden_dhostel@nitc.ac.in', isactive: true },
  { hostelid: '5', hostelcode: 'E-HOSTEL', hostelname: 'E Hostel', hosteltype: 'Boys', description: 'Triple/quadruple occupancy with recreational facilities.', address: 'NIT Campus, Kozhikode', totalrooms: 160, totalbeds: 640, contactphone: '0495-2286204', contactemail: 'warden_ehostel@nitc.ac.in', isactive: true },
  { hostelid: '6', hostelcode: 'PG-I', hostelname: 'PG Hostel I', hosteltype: 'Boys', description: 'Postgraduate hostel with single/double rooms and research environment.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 300, contactphone: '0495-2286205', contactemail: 'warden_pghostel1@nitc.ac.in', isactive: true },
  { hostelid: '7', hostelcode: 'PG-II', hostelname: 'PG Hostel II', hosteltype: 'Boys', description: 'Modern PG hostel for postgraduate and research scholars.', address: 'NIT Campus, Kozhikode', totalrooms: 180, totalbeds: 270, contactphone: '0495-2286206', contactemail: 'warden_pghostel2@nitc.ac.in', isactive: true },
  { hostelid: '8', hostelcode: 'MBH-1', hostelname: 'Mega Boys Hostel 1 (MBH 1)', hosteltype: 'Boys', description: 'Constructed in 2013 with 6 clusters and 3 elevators. Single occupancy with 481 rooms.', address: 'NIT Campus, Kozhikode', totalrooms: 481, totalbeds: 481, contactphone: '0495-2286207', contactemail: 'warden_mbh1@nitc.ac.in', isactive: true },
  { hostelid: '9', hostelcode: 'MBH-2', hostelname: 'Mega Boys Hostel 2 (MBH 2)', hosteltype: 'Boys', description: 'Part of Mega Hostel complex with outdoor gym, synthetic courts, and sports complex.', address: 'NIT Campus, Kozhikode', totalrooms: 480, totalbeds: 480, contactphone: '0495-2286208', contactemail: 'warden_mbh2@nitc.ac.in', isactive: true },
  { hostelid: '10', hostelcode: 'GHL', hostelname: 'Guest Hostel (GHL)', hosteltype: 'Boys', description: 'Temporary accommodation for male guests and visitors.', address: 'NIT Campus, Kozhikode', totalrooms: 50, totalbeds: 100, contactphone: '0495-2286209', contactemail: 'warden_ghl@nitc.ac.in', isactive: true },
  { hostelid: '11', hostelcode: 'RSH', hostelname: 'Research Scholars Hostel', hosteltype: 'Boys', description: 'Single occupancy for PhD scholars with 24/7 facilities.', address: 'NIT Campus, Kozhikode', totalrooms: 100, totalbeds: 100, contactphone: '0495-2286210', contactemail: 'warden_rsh@nitc.ac.in', isactive: true },
  { hostelid: '12', hostelcode: 'LH', hostelname: 'Ladies Hostel', hosteltype: 'Girls', description: 'Founded June 10, 1983 with 4 blocks. Features fitness centre, counseling, library, and 7 guest rooms.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 500, contactphone: '0495-2286220', contactemail: 'wardenlh@nitc.ac.in', isactive: true },
  { hostelid: '13', hostelcode: 'GH', hostelname: 'Girls Hostel', hosteltype: 'Girls', description: 'Modern accommodation with gym, library, indoor sports, and night canteen.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 600, contactphone: '0495-2286221', contactemail: 'warden_gh@nitc.ac.in', isactive: true },
  { hostelid: '14', hostelcode: 'MHL', hostelname: 'Mega Hostel Ladies (MHL)', hosteltype: 'Girls', description: 'State-of-the-art girls hostel with single/double rooms and elevators.', address: 'NIT Campus, Kozhikode', totalrooms: 450, totalbeds: 900, contactphone: '0495-2286222', contactemail: 'warden_mhl@nitc.ac.in', isactive: true },
  { hostelid: '15', hostelcode: 'ATITHI', hostelname: 'Guest House Atithi', hosteltype: 'Guest', description: '18 guest rooms in West Campus. Features AC, WiFi, conference hall (50), dining hall (64). For Institute guests, alumni, parents.', address: 'West Campus, NIT Calicut, Kozhikode', totalrooms: 18, totalbeds: 36, contactphone: '0495-2286177', contactemail: 'guesthouse@nitc.ac.in', isactive: true },
];

const defaultGalleryImages: GalleryImage[] = [
  { id: 1, src: '', category: 'Building', title: 'Main Building' },
  { id: 2, src: '', category: 'Rooms', title: 'Single Room' },
  { id: 3, src: '', category: 'Dining', title: 'Mess Hall' },
  { id: 4, src: '', category: 'Building', title: 'Garden View' },
  { id: 5, src: '', category: 'Rooms', title: 'Study Area' },
  { id: 6, src: '', category: 'Events', title: 'Cultural Event' }
];

const defaultContacts: ContactPoint[] = [
  { type: 'Hostel Office', name: 'Administrative Office', designation: 'Chief Warden Office', email: 'hostels@nitc.ac.in', phone: '+91-495-2286100', location: 'Main Building, Ground Floor' },
  { type: 'Warden', name: 'Dr. Rajesh Kumar', designation: 'Chief Warden', email: 'chiefwarden@nitc.ac.in', phone: '+91-495-2286101' },
  { type: 'Caretaker', name: 'Mr. Suresh Nair', designation: 'Senior Caretaker', phone: '+91-495-2286102', location: 'Mega Hostel' }
];

// Bulk Booking Modal Component
interface BulkGuest {
  id: number;
  name: string;
  email: string;
  phone: string;
  idType: string;
  idNumber: string;
}

interface BulkBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^\d{10}$/;

const BulkBookingModal: React.FC<BulkBookingModalProps> = ({ isOpen, onClose }) => {
  const [hostelId, setHostelId] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [purpose, setPurpose] = useState('');
  const [invitedBy, setInvitedBy] = useState('');
  const [department, setDepartment] = useState('');
  const [eventType, setEventType] = useState('');
  const [eventName, setEventName] = useState('');
  const [guests, setGuests] = useState<BulkGuest[]>([
    { id: 1, name: '', email: '', phone: '', idType: 'Aadhaar', idNumber: '' }
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [hostels, setHostels] = useState<HostelBasic[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const departments = [
    'Computer Science & Engineering',
    'Electronics & Communication',
    'Electrical Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Chemical Engineering',
    'Biotechnology',
    'Physics',
    'Chemistry',
    'Mathematics',
    'Architecture',
    'Management Studies',
    'Humanities',
    'Training & Placement',
    'Administration',
    'Other'
  ];

  const eventTypes = [
    'Conference',
    'Seminar',
    'Workshop',
    'Faculty Development Program',
    'Industry Visit',
    'Research Collaboration',
    'Academic Meeting',
    'Cultural Event',
    'Sports Event',
    'Alumni Meet',
    'Other'
  ];

  useEffect(() => {
    const fetchHostels = async () => {
      try {
        const response = await fetch('/api/v1/hostels');
        if (response.ok) {
          const data = await response.json();
          // API returns {success, data: [...], pagination: {...}}
          if (data.success && Array.isArray(data.data)) {
            // Map PascalCase API response to lowercase frontend types
            const mappedHostels = data.data.map((h: Record<string, unknown>) => ({
              hostelid: h.Id || h.id,
              hostelcode: h.Code || h.code,
              hostelname: h.Name || h.name,
              hosteltype: h.Type || h.type,
              description: h.Description || h.description || '',
              address: h.Address || h.address || '',
              imageurl: h.ImageUrl || h.imageUrl || '',
              totalrooms: Number(h.TotalRooms || h.totalRooms) || 0,
              totalbeds: Number(h.TotalBeds || h.totalBeds) || 0,
              contactphone: h.ContactPhone || h.contactPhone || '',
              contactemail: h.ContactEmail || h.contactEmail || '',
              isactive: h.IsActive ?? h.isActive ?? true,
              isfeatured: h.IsFeatured ?? h.isFeatured ?? false,
            }));
            console.log('Fetched hostels from API:', mappedHostels);
            setHostels(mappedHostels);
          } else if (Array.isArray(data)) {
            setHostels(data);
          }
        }
      } catch (err) {
        console.error('Failed to fetch hostels:', err);
      }
    };
    if (isOpen) {
      fetchHostels();
    }
  }, [isOpen]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsParsingFile(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/v1/parse-excel', {
        method: 'POST',
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        if (data.guests && data.guests.length > 0) {
          setGuests(data.guests.map((g: any, idx: number) => ({
            id: Date.now() + idx,
            name: g.name || '',
            email: g.email || '',
            phone: g.phone || '',
            idType: g.idType || 'Aadhaar',
            idNumber: g.idNumber || ''
          })));
        } else {
          setUploadError('No valid guest data found in the file');
        }
      } else {
        const errorData = await response.json();
        setUploadError(errorData.error || 'Failed to parse Excel file');
      }
    } catch (err) {
      setUploadError('Failed to upload and parse file');
    } finally {
      setIsParsingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const downloadTemplate = () => {
    const link = document.createElement('a');
    link.href = '/api/v1/excel-template';
    link.download = 'guest_list_template.xlsx';
    link.click();
  };

  const addGuest = () => {
    setGuests([...guests, { 
      id: Date.now(), 
      name: '', 
      email: '', 
      phone: '', 
      idType: 'Aadhaar', 
      idNumber: '' 
    }]);
  };

  const removeGuest = (id: number) => {
    if (guests.length > 1) {
      setGuests(guests.filter(g => g.id !== id));
    }
  };

  const updateGuest = (id: number, field: keyof BulkGuest, value: string) => {
    setGuests(guests.map(g => g.id === id ? { ...g, [field]: value } : g));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!hostelId) {
      setUploadError('Please select a guest house');
      return;
    }
    if (!checkIn || !checkOut) {
      setUploadError('Check-in and check-out dates are required');
      return;
    }
    if (new Date(checkOut) <= new Date(checkIn)) {
      setUploadError('Check-out date must be after check-in date');
      return;
    }
    if (!eventType.trim() || !eventName.trim() || !invitedBy.trim() || !department.trim()) {
      setUploadError('Event Type, Event Name, Invited By, and Department are required');
      return;
    }

    const validGuests = guests.filter(g => g.name.trim() && g.email.trim());
    if (validGuests.length === 0) {
      setUploadError('At least one guest with name and email is required');
      return;
    }
    for (const guest of validGuests) {
      if (!emailRegex.test(guest.email.trim())) {
        setUploadError(`Invalid email for ${guest.name || 'guest'}`);
        return;
      }
      if (guest.phone.trim() && !phoneRegex.test(guest.phone.trim())) {
        setUploadError(`Phone must be 10 digits for ${guest.name || 'guest'}`);
        return;
      }
    }

    setUploadError(null);
    setIsSubmitting(true);

    try {
      const response = await authFetch('/api/v1/bookings/bulk', {
        method: 'POST',
        body: JSON.stringify({
          hostelId,
          checkIn,
          checkOut,
          purpose: `${eventType}: ${eventName}${purpose ? ' - ' + purpose : ''}`,
          invitedBy,
          department,
          eventType,
          eventName,
          guests: validGuests.map(g => ({
            ...g,
            name: g.name.trim(),
            email: g.email.trim(),
            phone: g.phone.trim(),
            idType: g.idType.trim(),
            idNumber: g.idNumber.trim(),
          }))
        })
      });

      if (response.ok) {
        setSubmitSuccess(true);
        setTimeout(() => {
          onClose();
          setSubmitSuccess(false);
          setGuests([{ id: 1, name: '', email: '', phone: '', idType: 'Aadhaar', idNumber: '' }]);
          setHostelId('');
          setCheckIn('');
          setCheckOut('');
          setPurpose('');
          setInvitedBy('');
          setDepartment('');
          setEventType('');
          setEventName('');
        }, 2000);
      }
    } catch (err) {
      console.error('Failed to submit bulk booking');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-slate-900 rounded-2xl border border-white/10 w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl mx-4">
        <div className="bg-gradient-to-r from-purple-500/20 to-blue-500/20 border-b border-white/10 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">Bulk Booking Request</h2>
                <p className="text-white/60 text-sm">Book accommodation for multiple guests at once</p>
              </div>
            </div>
            <button onClick={onClose} className="text-white/60 hover:text-white p-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-180px)] p-6">
          {submitSuccess ? (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-10 h-10 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Booking Request Submitted!</h3>
              <p className="text-white/60">Your bulk booking request has been submitted for approval.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-xl p-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-white font-semibold">Department Booking Portal</h3>
                    <p className="text-white/60 text-sm">Submit bulk accommodation requests for seminars, conferences, or events</p>
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-white/70 text-sm font-medium mb-2">Department *</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    required
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:outline-none"
                  >
                    <option value="">Select your department</option>
                    {departments.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-white/70 text-sm font-medium mb-2">Event Type *</label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    required
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:outline-none"
                  >
                    <option value="">Select event type</option>
                    {eventTypes.map(e => (
                      <option key={e} value={e}>{e}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-white/70 text-sm font-medium mb-2">Event/Program Name *</label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    required
                    placeholder="e.g., International Conference on AI 2026"
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:border-purple-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-white/70 text-sm font-medium mb-2">Invited By (Faculty/Staff Name) *</label>
                  <input
                    type="text"
                    value={invitedBy}
                    onChange={(e) => setInvitedBy(e.target.value)}
                    required
                    placeholder="Name of the inviting faculty/staff"
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:border-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-white/70 text-sm font-medium mb-2">Select Hostel *</label>
                  <select
                    value={hostelId}
                    onChange={(e) => setHostelId(e.target.value)}
                    required
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:outline-none"
                  >
                    <option value="">Choose a hostel</option>
                    {hostels.map(h => (
                      <option key={h.hostelid} value={h.hostelid}>{h.hostelname}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-white/70 text-sm font-medium mb-2">Check-in Date *</label>
                  <input
                    type="date"
                    value={checkIn}
                    onChange={(e) => setCheckIn(e.target.value)}
                    required
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-white/70 text-sm font-medium mb-2">Check-out Date *</label>
                  <input
                    type="date"
                    value={checkOut}
                    onChange={(e) => setCheckOut(e.target.value)}
                    required
                    min={checkIn || new Date().toISOString().split('T')[0]}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:border-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-white/70 text-sm font-medium mb-2">Additional Notes (Optional)</label>
                <textarea
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  rows={2}
                  placeholder="Any special requirements or additional information..."
                  className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:border-purple-500 focus:outline-none resize-none"
                />
              </div>

              <div className="border-t border-white/10 pt-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                    </svg>
                    Guest Details ({guests.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={downloadTemplate}
                      className="flex items-center gap-2 bg-slate-700 text-white/80 px-3 py-2 rounded-lg hover:bg-slate-600 transition-colors text-sm"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Download Template
                    </button>
                    <label className="flex items-center gap-2 bg-green-500/20 text-green-400 px-3 py-2 rounded-lg hover:bg-green-500/30 transition-colors text-sm cursor-pointer">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                      {isParsingFile ? 'Parsing...' : 'Upload Excel'}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleFileUpload}
                        className="hidden"
                        disabled={isParsingFile}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={addGuest}
                      className="flex items-center gap-2 bg-purple-500/20 text-purple-400 px-3 py-2 rounded-lg hover:bg-purple-500/30 transition-colors text-sm font-medium"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add Guest
                    </button>
                  </div>
                </div>

                {uploadError && (
                  <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                    {uploadError}
                  </div>
                )}

                <div className="space-y-4">
                  {guests.map((guest, index) => (
                    <div key={guest.id} className="bg-slate-800/50 rounded-xl p-4 border border-white/5">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-white font-medium">Guest {index + 1}</span>
                        {guests.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeGuest(guest.id)}
                            className="text-red-400 hover:text-red-300 text-sm"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="grid md:grid-cols-3 gap-4">
                        <div>
                          <input
                            type="text"
                            value={guest.name}
                            onChange={(e) => updateGuest(guest.id, 'name', e.target.value)}
                            required
                            placeholder="Full Name *"
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-white/40 focus:border-purple-500 focus:outline-none text-sm"
                          />
                        </div>
                        <div>
                          <input
                            type="email"
                            value={guest.email}
                            onChange={(e) => updateGuest(guest.id, 'email', e.target.value)}
                            required
                            placeholder="Email *"
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-white/40 focus:border-purple-500 focus:outline-none text-sm"
                          />
                        </div>
                        <div>
                          <input
                            type="tel"
                            value={guest.phone}
                            onChange={(e) => updateGuest(guest.id, 'phone', e.target.value)}
                            required
                            placeholder="Phone *"
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-white/40 focus:border-purple-500 focus:outline-none text-sm"
                          />
                        </div>
                        <div>
                          <select
                            value={guest.idType}
                            onChange={(e) => updateGuest(guest.id, 'idType', e.target.value)}
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-white focus:border-purple-500 focus:outline-none text-sm"
                          >
                            <option value="Aadhaar">Aadhaar</option>
                            <option value="Passport">Passport</option>
                            <option value="DrivingLicense">Driving License</option>
                            <option value="VoterID">Voter ID</option>
                            <option value="PAN">PAN Card</option>
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <input
                            type="text"
                            value={guest.idNumber}
                            onChange={(e) => updateGuest(guest.id, 'idNumber', e.target.value)}
                            required
                            placeholder="ID Number *"
                            className="w-full bg-slate-700 border border-white/10 rounded-lg px-3 py-2 text-white placeholder-white/40 focus:border-purple-500 focus:outline-none text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {!submitSuccess && (
          <div className="border-t border-white/10 p-6 bg-slate-900/50">
            <div className="flex items-center justify-between">
              <p className="text-white/50 text-sm">
                Total guests: <span className="text-white font-bold">{guests.length}</span>
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 border border-white/20 text-white rounded-xl hover:bg-white/5 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="bg-gradient-to-r from-purple-500 to-blue-500 text-white font-bold py-3 px-8 rounded-xl hover:shadow-lg hover:shadow-purple-500/25 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Bulk Booking'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Custom hook for intersection observer (animations)
const useIntersectionObserver = (options = {}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.1, ...options });

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, isVisible] as const;
};

// Components
interface NavbarProps {
  onBulkBookingClick: () => void;
  branding?: { institutionName?: string; tagline?: string };
  logoUrl?: string;
}

const Navbar: React.FC<NavbarProps> = ({ onBulkBookingClick, branding, logoUrl }) => {
  const institutionName = branding?.institutionName || 'NITC Hostels';
  const tagline = branding?.tagline || 'Guest Management System';
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    setMobileMenuOpen(false);
  };

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
      scrolled ? 'bg-slate-900/95 backdrop-blur-lg shadow-2xl py-3' : 'bg-transparent py-6'
    }`}>
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {logoUrl ? (
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-lg p-1.5">
              <img src={logoUrl} alt={institutionName} className="w-full h-full object-contain" />
            </div>
          ) : (
            <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-lg">
              <span className="text-slate-900 font-black text-xl">{institutionName.charAt(0)}</span>
            </div>
          )}
          <div>
            <h1 className="text-white font-bold text-lg tracking-tight">{institutionName}</h1>
            <p className="text-amber-400/80 text-xs font-medium">{tagline}</p>
          </div>
        </div>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center gap-4">
          {['Home', 'About', 'Facilities', 'Dining', 'Hostels', 'Gallery', 'Contact'].map((item) => (
            <button
              key={item}
              onClick={() => scrollTo(item === 'Dining' ? 'dine-in' : item.toLowerCase())}
              className="text-white/80 hover:text-amber-400 transition-colors font-bold text-xs"
            >
              {item}
            </button>
          ))}
          <Link to="/booking-status" className="text-white/80 hover:text-amber-400 transition-colors font-bold text-xs">
            View Booking
          </Link>
          <Link to="/login" className="text-white/80 hover:text-amber-400 transition-colors font-bold text-xs">
            Login
          </Link>
          <button
            onClick={onBulkBookingClick}
            className="border-2 border-purple-500 text-purple-400 px-5 py-2 rounded-xl font-bold text-sm hover:bg-purple-500/10 transition-all"
          >
            Bulk Booking
          </button>
          <Link to="/newbooking" className="bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 px-6 py-2.5 rounded-xl font-bold text-sm hover:shadow-lg hover:shadow-amber-500/25 transition-all hover:-translate-y-0.5">
            Book Now
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden text-white p-2"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {mobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-slate-900/98 backdrop-blur-lg mt-4 py-6 px-6 space-y-4">
          {['Home', 'About', 'Facilities', 'Dining', 'Hostels', 'Gallery', 'Contact'].map((item) => (
            <button
              key={item}
              onClick={() => scrollTo(item === 'Dining' ? 'dine-in' : item.toLowerCase())}
              className="block w-full text-left text-white/80 hover:text-amber-400 py-2 font-bold"
            >
              {item}
            </button>
          ))}
          <Link to="/booking-status" className="block w-full text-left text-white/80 hover:text-amber-400 py-2 font-medium">
            View Booking
          </Link>
          <Link to="/login" className="block w-full text-left text-white/80 hover:text-amber-400 py-2 font-medium">
            Login
          </Link>
          <button
            onClick={() => { onBulkBookingClick(); setMobileMenuOpen(false); }}
            className="block w-full text-center border-2 border-purple-500 text-purple-400 px-6 py-3 rounded-xl font-bold"
          >
            Bulk Booking
          </button>
          <Link to="/newbooking" className="block w-full text-center bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 px-6 py-3 rounded-xl font-bold">
            Book Now
          </Link>
        </div>
      )}
    </nav>
  );
};

interface HeroSectionProps {
  config?: LandingPageConfig['hero'];
  images: Record<string, string>;
}

const HeroSection: React.FC<HeroSectionProps> = ({ config, images }) => {
  const heroBanners = (config?.banners || defaultBanners).map((b, i) => ({
    ...b,
    id: i + 1,
    image: images[`hero/banner_${i}`] || (defaultBanners[i]?.image || ''),
  }));
  const badgeText = config?.badgeText || 'Now accepting guest bookings';
  const ctaPrimary = config?.ctaButtons?.primary || 'Book Guest Room';
  const ctaSecondary = config?.ctaButtons?.secondary || 'Virtual Tour';
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroBanners.length]);

  return (
    <section id="home" className="relative h-screen overflow-hidden">
      {/* Background Slides */}
      {heroBanners.map((banner, index) => (
        <div
          key={banner.id}
          className={`absolute inset-0 transition-opacity duration-1000 ${
            index === currentSlide ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {banner.image ? (
            <img
              src={banner.image}
              alt={banner.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/60 via-slate-900/40 to-slate-900" />
        </div>
      ))}

      {/* Content */}
      <div className="relative z-10 h-full flex items-center">
        <div className="max-w-7xl mx-auto px-6 w-full">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 bg-amber-500/20 backdrop-blur-sm border border-amber-500/30 rounded-full px-4 py-2 mb-8">
              <span className="w-2 h-2 bg-amber-400 rounded-full animate-pulse" />
              <span className="text-amber-400 font-medium text-sm">{badgeText}</span>
            </div>

            <h1 className="text-5xl md:text-7xl font-black text-white leading-tight mb-6">
              {heroBanners[currentSlide]?.title}
            </h1>
            <p className="text-xl md:text-2xl text-white/70 mb-10 max-w-2xl">
              {heroBanners[currentSlide]?.subtitle}
            </p>

            <div className="flex flex-wrap gap-4">
              <Link to="/newbooking" className="group bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 px-8 py-4 rounded-2xl font-bold text-lg hover:shadow-2xl hover:shadow-amber-500/30 transition-all hover:-translate-y-1 flex items-center gap-3">
                {ctaPrimary}
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
              <button className="bg-white/10 backdrop-blur-sm border border-white/20 text-white px-8 py-4 rounded-2xl font-bold text-lg hover:bg-white/20 transition-all flex items-center gap-3">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {ctaSecondary}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Slide Indicators */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex gap-3 z-20">
        {heroBanners.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentSlide(index)}
            className={`h-2 rounded-full transition-all ${
              index === currentSlide ? 'w-10 bg-amber-500' : 'w-2 bg-white/40 hover:bg-white/60'
            }`}
          />
        ))}
      </div>

    </section>
  );
};

interface AboutSectionProps {
  config?: LandingPageConfig['about'];
  aboutImage?: string;
}

const AboutSection: React.FC<AboutSectionProps> = ({ config, aboutImage }) => {
  const [ref, isVisible] = useIntersectionObserver();
  const heading = config?.heading || 'Committed to Excellence in Student Living';
  const description = config?.description || 'National Institute of Technology Calicut provides world-class hostel accommodation for students, research scholars, and guests. Our hostels are designed to foster academic excellence while ensuring comfort and safety.';
  const stats = config?.stats || [
    { value: '12+', label: 'Hostels' },
    { value: '5000+', label: 'Students' },
    { value: '50+', label: 'Guest Rooms' },
    { value: '24/7', label: 'Support' }
  ];
  const imgSrc = aboutImage || '';

  return (
    <section id="about" className="py-32 bg-slate-900 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
          backgroundSize: '40px 40px'
        }} />
      </div>

      <div ref={ref} className={`max-w-7xl mx-auto px-6 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <span className="text-amber-500 font-bold text-sm tracking-widest uppercase">About Us</span>
            <h2 className="text-4xl md:text-5xl font-black text-white mt-4 mb-6 leading-tight">
              {heading.includes(' ') ? (
                <>
                  {heading.split(' ').slice(0, -2).join(' ')}{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">
                    {heading.split(' ').slice(-2).join(' ')}
                  </span>
                </>
              ) : heading}
            </h2>
            <p className="text-white/60 text-lg leading-relaxed mb-8">
              {description}
            </p>

            <div className="grid grid-cols-2 gap-6">
              {stats.map((stat, index) => (
                <div key={index} className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-6 border border-slate-700/50">
                  <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">
                    {stat.value}
                  </div>
                  <div className="text-white/60 font-medium mt-1">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 bg-gradient-to-r from-amber-500/20 to-orange-500/20 rounded-3xl blur-2xl" />
            {imgSrc ? (
              <img
                src={imgSrc}
                alt="Campus"
                className="relative rounded-3xl shadow-2xl w-full object-cover aspect-[4/3]"
              />
            ) : (
              <div className="relative rounded-3xl shadow-2xl w-full aspect-[4/3] bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 flex items-center justify-center">
                <span className="text-white/20 text-6xl font-black">NITC</span>
              </div>
            )}
            <div className="absolute -bottom-6 -right-6 bg-gradient-to-br from-amber-500 to-orange-500 text-slate-900 p-6 rounded-2xl shadow-xl">
              <div className="text-4xl font-black">60+</div>
              <div className="font-bold">Years of Excellence</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

interface FacilitiesSectionProps {
  config?: LandingPageConfig['facilities'];
}

const FacilitiesSection: React.FC<FacilitiesSectionProps> = ({ config }) => {
  const [ref, isVisible] = useIntersectionObserver();
  const items = config?.items || defaultFacilities;
  const heading = config?.heading || 'World-Class Facilities';
  const description = config?.description || 'Everything you need for a comfortable and productive stay';

  return (
    <section id="facilities" className="py-32 bg-slate-950 relative">
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-500/50 to-transparent" />

      <div ref={ref} className={`max-w-7xl mx-auto px-6 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <div className="text-center mb-16">
          <span className="text-amber-500 font-bold text-sm tracking-widest uppercase">Amenities</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-4">
            {heading}
          </h2>
          <p className="text-white/60 mt-4 max-w-2xl mx-auto text-lg">
            {description}
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((facility, index) => (
            <div
              key={index}
              className="group bg-slate-900/50 backdrop-blur-sm border border-slate-800 rounded-2xl p-8 hover:border-amber-500/50 transition-all duration-300 hover:-translate-y-2 hover:shadow-xl hover:shadow-amber-500/10"
              style={{ transitionDelay: `${index * 50}ms` }}
            >
              <div className="text-5xl mb-4 group-hover:scale-110 transition-transform">
                {facility.icon}
              </div>
              <h3 className="text-white font-bold text-xl mb-2">{facility.title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{facility.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const _ImageLightbox: React.FC<{ src: string; title: string; onClose: () => void }> = ({ src, title, onClose }) => (
  <div className="fixed inset-0 bg-black/95 z-[100] flex items-center justify-center p-4" onClick={onClose}>
    <button 
      onClick={onClose}
      className="absolute top-4 right-4 w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-white transition-colors z-10"
    >
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
    <div className="max-w-[90vw] max-h-[90vh] relative" onClick={(e) => e.stopPropagation()}>
      <img src={src} alt={title} className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl" />
      {title && (
        <p className="text-white text-center mt-4 text-lg font-medium">{title}</p>
      )}
    </div>
  </div>
);

interface HostelStaffMember {
  id: string;
  email?: string;
  fullName: string;
  role?: string;
  isPrimary?: boolean;
  phone?: string;
  designation?: string;
  profileImageUrl?: string;
}

interface HostelAmenityItem {
  name: string;
  category: string;
  icon?: string;
}

const HostelDetailModal: React.FC<{ hostel: HostelBasic; onClose: () => void }> = ({ hostel, onClose }) => {
  const [galleryImages, setGalleryImages] = useState<{ id: string; caption: string; imageUrl: string }[]>([]);
  const [isLoadingGallery, setIsLoadingGallery] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [heroSlide, setHeroSlide] = useState(0);
  const [hostelStaff, setHostelStaff] = useState<{ warden?: HostelStaffMember; caretaker?: HostelStaffMember; convener?: HostelStaffMember; wardens?: HostelStaffMember[] }>({});
  const [amenities, setAmenities] = useState<HostelAmenityItem[]>([]);

  useEffect(() => {
    const fetchGallery = async () => {
      setIsLoadingGallery(true);
      try {
        const response = await fetch(`/api/v1/hostels/${hostel.hostelid}/gallery`);
        if (response.ok) {
          const json = await response.json();
          const data = Array.isArray(json) ? json : (json?.data || []);
          if (data.length > 0) {
            setGalleryImages(data);
          } else if (hostel.imageurl) {
            // Fallback: use hostel's hero image if gallery table is empty
            setGalleryImages([{ id: 'hero', caption: hostel.hostelname, imageUrl: hostel.imageurl }]);
          }
        } else if (hostel.imageurl) {
          setGalleryImages([{ id: 'hero', caption: hostel.hostelname, imageUrl: hostel.imageurl }]);
        }
      } catch (error) {
        console.error('Failed to fetch gallery:', error);
      } finally {
        setIsLoadingGallery(false);
      }
    };

    const fetchHostelDetail = async () => {
      try {
        const response = await fetch(`/api/v1/hostels/${hostel.hostelid}`);
        if (response.ok) {
          const data = await response.json();
          setHostelStaff({
            warden: data.warden,
            caretaker: data.caretaker,
            convener: data.convener,
            wardens: data.wardens,
          });
        }
      } catch (error) {
        console.error('Failed to fetch hostel detail:', error);
      }
    };

    const fetchAmenities = async () => {
      try {
        const response = await fetch(`/api/v1/amenities/hostel/${hostel.hostelid}`);
        if (response.ok) {
          const json = await response.json();
          const raw = json?.data || json || [];
          // API returns grouped: [{ category, amenities: [{ name, icon }] }]
          // Flatten to [{ name, category, icon }]
          const flat: HostelAmenityItem[] = [];
          if (Array.isArray(raw)) {
            for (const group of raw) {
              if (group.amenities && Array.isArray(group.amenities)) {
                for (const a of group.amenities) {
                  flat.push({ name: a.name, category: group.category, icon: a.icon });
                }
              } else if (group.name) {
                flat.push({ name: group.name, category: group.category, icon: group.icon });
              }
            }
          }
          if (flat.length > 0) {
            setAmenities(flat);
          }
        }
      } catch (error) {
        console.error('Failed to fetch amenities:', error);
      }
    };

    fetchGallery();
    fetchHostelDetail();
    fetchAmenities();
  }, [hostel.hostelid]);

  useEffect(() => {
    if (galleryImages.length <= 1) return;
    const interval = setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % galleryImages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [galleryImages.length]);

  const getImageUrl = (url: string) => {
    if (!url) return '';
    // Base64 data URLs should be used as-is
    if (url.startsWith('data:')) return url;
    // URLs starting with http/https should be used as-is
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    // Legacy: prepend /objects/ for object storage paths
    return url.startsWith('/objects') ? url : `/objects/${url}`;
  };
  const heroImage = galleryImages.length > 0 ? getImageUrl(galleryImages[heroSlide]?.imageUrl) : null;

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);
  const goToPrevious = () => setLightboxIndex(prev => prev !== null && prev > 0 ? prev - 1 : galleryImages.length - 1);
  const goToNext = () => setLightboxIndex(prev => prev !== null && prev < galleryImages.length - 1 ? prev + 1 : 0);

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'Boys': return 'from-blue-500 to-blue-700';
      case 'Girls': return 'from-pink-500 to-pink-700';
      case 'Guest': return 'from-amber-500 to-amber-700';
      default: return 'from-purple-500 to-purple-700';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div 
        className="bg-slate-900 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl border border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`h-56 bg-gradient-to-br ${getTypeColor(hostel.hosteltype)} relative overflow-hidden`}>
          {heroImage ? (
            <img
              key={heroSlide}
              src={heroImage}
              alt={hostel.hostelname}
              className="w-full h-full object-cover opacity-60 transition-opacity duration-500"
            />
          ) : (
            <div className="w-full h-full bg-slate-800 flex items-center justify-center">
              <svg className="w-16 h-16 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/30 to-transparent" />
          {galleryImages.length > 1 && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex gap-2 z-10">
              {galleryImages.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setHeroSlide(idx)}
                  className={`w-2 h-2 rounded-full transition-all ${
                    idx === heroSlide ? 'w-6 bg-amber-500' : 'bg-white/40 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          )}
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 w-10 h-10 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div className="absolute bottom-6 left-8 right-8">
            <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-3 ${
              hostel.hosteltype === 'Boys' ? 'bg-blue-500/30 text-blue-200' :
              hostel.hosteltype === 'Girls' ? 'bg-pink-500/30 text-pink-200' :
              'bg-amber-500/30 text-amber-200'
            }`}>
              {hostel.hosteltype}
            </span>
            <h2 className="text-3xl font-black text-white">{hostel.hostelname}</h2>
            <p className="text-white/60 text-sm mt-1">{hostel.hostelcode}</p>
          </div>
        </div>

        <div className="p-8 overflow-y-auto max-h-[calc(90vh-14rem)]">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-slate-800/50 rounded-2xl p-4 text-center border border-slate-700/50">
              <p className="text-3xl font-black text-amber-400">{hostel.totalrooms}</p>
              <p className="text-white/50 text-sm">Total Rooms</p>
            </div>
            <div className="bg-slate-800/50 rounded-2xl p-4 text-center border border-slate-700/50">
              <p className="text-3xl font-black text-amber-400">{hostel.totalbeds}</p>
              <p className="text-white/50 text-sm">Bed Capacity</p>
            </div>
            <div className="bg-slate-800/50 rounded-2xl p-4 text-center border border-slate-700/50 col-span-2">
              <p className="text-lg font-bold text-white truncate">{hostel.address}</p>
              <p className="text-white/50 text-sm">Location</p>
            </div>
          </div>

          <div className="mb-8">
            <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
              <span className="w-8 h-8 bg-amber-500/20 rounded-lg flex items-center justify-center text-amber-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
              About
            </h3>
            <div 
              className="text-white/70 leading-relaxed prose prose-sm prose-invert max-w-none
                [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mt-3 [&_h2]:mb-2 [&_h2]:text-white
                [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-white
                [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2
                [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2
                [&_li]:my-1
                [&_a]:text-amber-400 [&_a]:underline
                [&_p]:my-2"
              dangerouslySetInnerHTML={{ __html: hostel.description || '' }}
            />
          </div>

          {/* Contact */}
          <div className="bg-slate-800/30 rounded-2xl p-6 border border-slate-700/30 mb-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <span className="w-8 h-8 bg-green-500/20 rounded-lg flex items-center justify-center text-green-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </span>
              Contact
            </h3>
            <div className="flex flex-wrap gap-6">
              {hostel.contactphone && (
                <div className="flex items-center gap-3">
                  <span className="text-white/50 text-sm">Phone:</span>
                  <a href={`tel:${hostel.contactphone}`} className="text-amber-400 hover:text-amber-300 font-medium">{hostel.contactphone}</a>
                </div>
              )}
              {hostel.contactemail && (
                <div className="flex items-center gap-3">
                  <span className="text-white/50 text-sm">Email:</span>
                  <a href={`mailto:${hostel.contactemail}`} className="text-amber-400 hover:text-amber-300 font-medium text-sm break-all">{hostel.contactemail}</a>
                </div>
              )}
            </div>
          </div>

          {/* Hostel Staff */}
          {(() => {
            const staffList: (HostelStaffMember & { label: string })[] = [];
            // Use wardens array if available (has role/isPrimary), otherwise fall back to single warden
            if (hostelStaff.wardens && hostelStaff.wardens.length > 0) {
              hostelStaff.wardens.forEach(w => staffList.push({ ...w, label: w.isPrimary ? 'Chief Warden' : (w.role || 'Warden') }));
            } else if (hostelStaff.warden) {
              staffList.push({ ...hostelStaff.warden, label: 'Warden' });
            }
            if (hostelStaff.caretaker) staffList.push({ ...hostelStaff.caretaker, label: 'Caretaker' });
            if (hostelStaff.convener) staffList.push({ ...hostelStaff.convener, label: 'Convener' });

            if (staffList.length === 0) return null;

            return (
              <div className="mb-6">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <span className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center text-blue-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </span>
                  Hostel Staff
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {staffList.map((person) => (
                    <div key={person.id} className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/30 flex items-start gap-3">
                      {person.profileImageUrl ? (
                        <img src={person.profileImageUrl} alt={person.fullName} className="w-12 h-12 rounded-full object-cover flex-shrink-0 border-2 border-slate-600" />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                          {person.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-amber-400 uppercase tracking-wider">{person.label}</span>
                        <p className="text-white font-semibold text-sm truncate">{person.fullName}</p>
                        {person.designation && <p className="text-white/50 text-xs truncate">{person.designation}</p>}
                        {person.phone && (
                          <a href={`tel:${person.phone}`} className="text-white/60 hover:text-amber-400 text-xs flex items-center gap-1 mt-1">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                            {person.phone}
                          </a>
                        )}
                        {person.email && (
                          <a href={`mailto:${person.email}`} className="text-white/60 hover:text-amber-400 text-xs truncate block mt-0.5">{person.email}</a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Amenities */}
          <div className="bg-slate-800/30 rounded-2xl p-6 border border-slate-700/30">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <span className="w-8 h-8 bg-purple-500/20 rounded-lg flex items-center justify-center text-purple-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
              </span>
              Amenities
            </h3>
            {amenities.length > 0 ? (
              <div className="space-y-4">
                {Object.entries(
                  amenities.reduce<Record<string, HostelAmenityItem[]>>((acc, a) => {
                    (acc[a.category] = acc[a.category] || []).push(a);
                    return acc;
                  }, {})
                ).map(([category, items]) => (
                  <div key={category}>
                    <p className="text-white/40 text-xs font-semibold uppercase tracking-wider mb-2">{category}</p>
                    <div className="flex flex-wrap gap-2">
                      {items.map((a) => (
                        <span key={a.name} className="px-3 py-1 bg-slate-700/50 text-white/70 rounded-full text-xs font-medium">
                          {a.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {['WiFi', 'CCTV', 'Reading Room', 'Water Cooler', 'Common Room'].map((amenity) => (
                  <span key={amenity} className="px-3 py-1 bg-slate-700/50 text-white/70 rounded-full text-xs font-medium">
                    {amenity}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Gallery Section */}
          <div className="mt-8">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <span className="w-8 h-8 bg-cyan-500/20 rounded-lg flex items-center justify-center text-cyan-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </span>
              Gallery
            </h3>
            {isLoadingGallery ? (
              <div className="flex justify-center py-8">
                <div className="w-8 h-8 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin"></div>
              </div>
            ) : galleryImages.length > 0 ? (
              <>
                {/* Lightbox Modal */}
                {lightboxIndex !== null && (
                  <div 
                    className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center"
                    onClick={closeLightbox}
                  >
                    <button 
                      className="absolute top-4 right-4 p-2 text-white/70 hover:text-white transition-colors z-10"
                      onClick={closeLightbox}
                    >
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                    <button 
                      className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-10"
                      onClick={(e) => { e.stopPropagation(); goToPrevious(); }}
                    >
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <div className="max-w-[90vw] max-h-[85vh] relative" onClick={(e) => e.stopPropagation()}>
                      <img
                        src={getImageUrl(galleryImages[lightboxIndex].imageUrl)}
                        alt={galleryImages[lightboxIndex].caption || 'Gallery image'}
                        className="max-w-full max-h-[85vh] object-contain rounded-lg"
                      />
                      {galleryImages[lightboxIndex].caption && (
                        <p className="text-white text-center mt-4 text-lg">{galleryImages[lightboxIndex].caption}</p>
                      )}
                    </div>
                    <button 
                      className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-10"
                      onClick={(e) => { e.stopPropagation(); goToNext(); }}
                    >
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/70 text-sm">
                      {lightboxIndex + 1} / {galleryImages.length}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {galleryImages.map((image, index) => (
                    <div 
                      key={image.id} 
                      className="relative rounded-xl overflow-hidden group aspect-video cursor-pointer"
                      onClick={() => openLightbox(index)}
                    >
                      <img
                        src={getImageUrl(image.imageUrl)}
                        alt={image.caption || 'Gallery image'}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                        </svg>
                        {image.caption && (
                          <p className="absolute bottom-2 left-2 right-2 text-white text-sm font-medium truncate">{image.caption}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="bg-slate-800/30 rounded-xl p-8 text-center border border-slate-700/30">
                <svg className="w-12 h-12 mx-auto text-slate-600 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-white/50">No gallery images available</p>
              </div>
            )}
          </div>

          <div className="mt-8 flex gap-4">
            <Link
              to="/newbooking"
              className="flex-1 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 font-bold py-3 px-6 rounded-xl text-center hover:shadow-lg hover:shadow-amber-500/30 transition-all"
            >
              Book Now
            </Link>
            <button
              onClick={onClose}
              className="px-6 py-3 border border-slate-600 text-white rounded-xl hover:bg-slate-800 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Dine-In Section - Mess Facilities & Menu
const messMenuSlides = [
  { src: '/images/mess-menu/page-01.jpg', alt: 'NITC Hostels Mess Menu Cover' },
  { src: '/images/mess-menu/page-02.jpg', alt: 'Mandatory Food Items' },
  { src: '/images/mess-menu/page-03.jpg', alt: 'Day 1 Menu' },
  { src: '/images/mess-menu/page-04.jpg', alt: 'Day 2 Menu' },
  { src: '/images/mess-menu/page-05.jpg', alt: 'Day 3 Menu' },
  { src: '/images/mess-menu/page-06.jpg', alt: 'Day 4 Menu' },
  { src: '/images/mess-menu/page-07.jpg', alt: 'Day 5 Menu' },
  { src: '/images/mess-menu/page-08.jpg', alt: 'Day 6 Menu' },
  { src: '/images/mess-menu/page-09.jpg', alt: 'Day 7 Menu' },
  { src: '/images/mess-menu/page-10.jpg', alt: 'Evening Tea & Snacks' },
];

const messTimings = [
  { meal: 'Breakfast', open: '7:00 AM', close: '9:00 AM' },
  { meal: 'Lunch', open: '11:45 AM', close: '2:00 PM' },
  { meal: 'Evening Tea', open: '4:00 PM', close: '5:30 PM' },
  { meal: 'Dinner', open: '7:00 PM', close: '9:00 PM' },
];

const messesByCampus = [
  { campus: 'Central Campus', messes: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'PG2'] },
  { campus: 'West Campus', messes: ['MBH1 Mess 1', 'MBH1 Mess 2', 'MBH2 Mess 1', 'MBH2 Mess 2'] },
  { campus: 'LH Campus', messes: ['LH1', 'MLH1', 'MLH2', 'MBA'] },
];

interface DineInSectionProps {
  config?: LandingPageConfig['dineIn'];
  images?: Record<string, string>;
}

const DineInSection: React.FC<DineInSectionProps> = ({ config, images }) => {
  const [ref, isVisible] = useIntersectionObserver();
  const [currentSlide, setCurrentSlide] = useState(0);
  const heading = config?.heading || 'Dine-In Facilities';
  const subtitle = config?.subtitle || 'Hygienic, nutritious, and affordable meals served across 16 messes on campus';
  const cfgTimings = config?.timings && config.timings.length > 0 ? config.timings : messTimings;
  const cfgPricing = config?.messPricing && config.messPricing.length > 0 ? config.messPricing : [];
  const cfgMesses = config?.messesByCampus && config.messesByCampus.length > 0 ? config.messesByCampus : messesByCampus;
  const cfgMenuSlides = config?.menuSlides && config.menuSlides.length > 0 ? config.menuSlides : messMenuSlides;
  // Use DB images if uploaded, otherwise fall back to the slide src (static path or default)
  const slides = cfgMenuSlides.map((slide: { src: string; alt: string }, idx: number) => ({
    src: images?.[`dineIn/menu_${idx}`] || slide.src,
    alt: slide.alt,
  }));

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section id="dine-in" className="py-24 bg-slate-800" ref={ref}>
      <div className={`max-w-7xl mx-auto px-6 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        {/* Section Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-full px-4 py-1.5 mb-6">
            <span className="text-amber-400 text-sm font-medium">Mess & Dining</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">{heading}</h2>
          <p className="text-white/60 max-w-2xl mx-auto">{subtitle}</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 mb-16">
          {/* About the Messes */}
          <div className="space-y-6">
            <h3 className="text-2xl font-bold text-white">About the Messes</h3>
            <div className="space-y-4 text-white/70 text-sm leading-relaxed">
              <p>
                The Hostels Department of the National Institute of Technology Calicut (NITC) operates a well-structured
                and efficiently managed mess system to cater to the diverse dietary needs of hostel residents. A total of
                <span className="text-amber-400 font-semibold"> 16 messes</span> are functioning across the campus, ensuring timely,
                hygienic, nutritious, and affordable meals.
              </p>
              <p>
                The mess system includes <span className="text-white font-medium">mixed messes</span> offering both South Indian and North Indian cuisines,
                with vegetarian and non-vegetarian options. A separate <span className="text-white font-medium">Pure Vegetarian Mess</span> accommodates
                students with specific dietary preferences, including Jain food.
              </p>
              <ul className="space-y-2 pl-4">
                <li className="flex items-start gap-2"><span className="text-amber-400 mt-1">&#9679;</span> Exclusive messes for first-year hostel residents</li>
                <li className="flex items-start gap-2"><span className="text-amber-400 mt-1">&#9679;</span> Girls-only messes for students in girls' hostels</li>
                <li className="flex items-start gap-2"><span className="text-amber-400 mt-1">&#9679;</span> Ramadan Mess during the holy month</li>
                <li className="flex items-start gap-2"><span className="text-amber-400 mt-1">&#9679;</span> Special nutritious meals for unwell students</li>
                <li className="flex items-start gap-2"><span className="text-amber-400 mt-1">&#9679;</span> Occasional food festivals with grand feasts</li>
              </ul>
            </div>

            {/* Mess Timings */}
            <div className="mt-8">
              <h4 className="text-lg font-semibold text-white mb-4">Mess Timings</h4>
              <div className="bg-slate-900/60 rounded-xl border border-white/10 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left px-4 py-3 text-amber-400 font-semibold">Meal</th>
                      <th className="text-left px-4 py-3 text-amber-400 font-semibold">Opening</th>
                      <th className="text-left px-4 py-3 text-amber-400 font-semibold">Closing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cfgTimings.map((t) => (
                      <tr key={t.meal} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                        <td className="px-4 py-3 text-white font-medium">{t.meal}</td>
                        <td className="px-4 py-3 text-white/70">{t.open}</td>
                        <td className="px-4 py-3 text-white/70">{t.close}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mess Pricing */}
            {cfgPricing.length > 0 && (
              <div className="mt-8">
                <h4 className="text-lg font-semibold text-white mb-4">Mess Pricing</h4>
                <div className="bg-slate-900/60 rounded-xl border border-white/10 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="text-left px-4 py-3 text-amber-400 font-semibold">Category</th>
                        <th className="text-left px-4 py-3 text-amber-400 font-semibold">Meal</th>
                        <th className="text-center px-4 py-3 text-amber-400 font-semibold">Card Holder</th>
                        <th className="text-center px-4 py-3 text-amber-400 font-semibold">Per Day</th>
                        <th className="text-center px-4 py-3 text-amber-400 font-semibold">Guest</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cfgPricing.map((row, idx) => (
                        <tr key={idx} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="px-4 py-3 text-white font-medium">{row.category}</td>
                          <td className="px-4 py-3 text-white/70">{row.meal}</td>
                          <td className="px-4 py-3 text-white/70 text-center">{row.cardHolder}</td>
                          <td className="px-4 py-3 text-white/70 text-center">{row.perDay}</td>
                          <td className="px-4 py-3 text-amber-400 font-semibold text-center">{row.guest}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Mess Menu Slideshow */}
          <div>
            <h3 className="text-2xl font-bold text-white mb-6">Weekly Mess Menu</h3>
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-white/10 aspect-[3/4]">
              {slides.map((slide, i) => (
                <img
                  key={i}
                  src={slide.src}
                  alt={slide.alt}
                  className={`absolute inset-0 w-full h-full object-cover rounded-2xl transition-opacity duration-700 ${
                    i === currentSlide ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              ))}
              {/* Navigation dots */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentSlide(i)}
                    className={`w-2 h-2 rounded-full transition-all ${
                      i === currentSlide ? 'bg-amber-400 w-6' : 'bg-white/30 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
              {/* Prev/Next arrows */}
              <button
                onClick={() => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/40 hover:bg-black/60 rounded-full flex items-center justify-center text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button
                onClick={() => setCurrentSlide((prev) => (prev + 1) % slides.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/40 hover:bg-black/60 rounded-full flex items-center justify-center text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>
            <p className="text-center text-white/40 text-xs mt-3">Menu for 2025-2026 | Swipe or click arrows to navigate</p>
          </div>
        </div>

        {/* Messes by Campus */}
        <div>
          <h3 className="text-2xl font-bold text-white mb-6 text-center">Our Messes</h3>
          <div className="grid md:grid-cols-3 gap-6">
            {cfgMesses.map((group) => (
              <div key={group.campus} className="bg-slate-900/60 rounded-xl border border-white/10 p-6">
                <h4 className="text-amber-400 font-semibold mb-4">{group.campus}</h4>
                <div className="flex flex-wrap gap-2">
                  {group.messes.map((m) => (
                    <span key={m} className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-full text-white/80 text-sm">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

const HostelsSection: React.FC = () => {
  const [ref, isVisible] = useIntersectionObserver();
  const [hostels, setHostels] = useState<HostelBasic[]>([]);
  const [filter, setFilter] = useState('All');
  const [selectedHostel, setSelectedHostel] = useState<HostelBasic | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchHostels = async () => {
      setIsLoading(true);
      try {
        const response = await fetch('/api/v1/hostels');
        if (response.ok) {
          const data = await response.json();
          // API returns {success, data: [...], pagination: {...}}
          if (data.success && Array.isArray(data.data)) {
            // Map PascalCase API response to lowercase frontend types
            const mappedHostels = data.data.map((h: Record<string, unknown>) => ({
              hostelid: h.Id || h.id,
              hostelcode: h.Code || h.code,
              hostelname: h.Name || h.name,
              hosteltype: h.Type || h.type,
              description: h.Description || h.description || '',
              address: h.Address || h.address || '',
              imageurl: h.ImageUrl || h.imageUrl || '',
              totalrooms: Number(h.TotalRooms || h.totalRooms) || 0,
              totalbeds: Number(h.TotalBeds || h.totalBeds) || 0,
              contactphone: h.ContactPhone || h.contactPhone || '',
              contactemail: h.ContactEmail || h.contactEmail || '',
              isactive: h.IsActive ?? h.isActive ?? true,
              isfeatured: h.IsFeatured ?? h.isFeatured ?? false,
            }));
            console.log('HostelsSection fetched:', mappedHostels);
            setHostels(mappedHostels.filter((h: any) => h.isfeatured));
          } else if (Array.isArray(data)) {
            setHostels(data);
          } else {
            setHostels(mockHostelsFromDB);
          }
        } else {
          setHostels(mockHostelsFromDB);
        }
      } catch (error) {
        console.error('Failed to fetch hostels:', error);
        setHostels(mockHostelsFromDB);
      } finally {
        setIsLoading(false);
      }
    };
    fetchHostels();
  }, []);

  const categories = ['All', 'Boys', 'Girls', 'Guest'];
  const filteredHostels = filter === 'All' 
    ? hostels 
    : hostels.filter(h => h.hosteltype === filter);

  const totalRooms = hostels.reduce((sum, h) => sum + h.totalrooms, 0);
  const totalBeds = hostels.reduce((sum, h) => sum + h.totalbeds, 0);

  return (
    <section id="hostels" className="py-32 bg-slate-900">
      <div ref={ref} className={`max-w-7xl mx-auto px-6 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <div className="text-center mb-12">
          <span className="text-amber-500 font-bold text-sm tracking-widest uppercase">Accommodation</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-4">
            Our <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">Hostels</span>
          </h2>
          <p className="text-white/60 mt-4 max-w-2xl mx-auto">
            {hostels.length} hostels with {totalRooms.toLocaleString()} rooms and capacity for {totalBeds.toLocaleString()} students
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-4 mb-12">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-6 py-2 rounded-full font-medium transition-all ${
                filter === cat
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900'
                  : 'bg-slate-800/50 text-white/60 hover:text-white hover:bg-slate-800'
              }`}
            >
              {cat} {cat !== 'All' && `(${hostels.filter(h => h.hosteltype === cat).length})`}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <div className="w-12 h-12 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredHostels.map((hostel, index) => (
              <div
                key={hostel.hostelid}
                onClick={() => setSelectedHostel(hostel)}
                className="group relative overflow-hidden rounded-3xl bg-slate-800/50 border border-slate-700/50 hover:border-amber-500/30 transition-all duration-500 cursor-pointer hover:-translate-y-2 hover:shadow-xl hover:shadow-amber-500/10"
                style={{ transitionDelay: `${index * 50}ms` }}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  {hostel.imageurl ? (
                    <img
                      src={hostel.imageurl}
                      alt={hostel.hostelname}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 flex items-center justify-center group-hover:scale-110 transition-transform duration-700">
                      <span className="text-white/10 text-4xl font-black">{hostel.hostelcode}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent" />
                </div>

                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-3 ${
                    hostel.hosteltype === 'Boys' ? 'bg-blue-500/20 text-blue-400' :
                    hostel.hosteltype === 'Girls' ? 'bg-pink-500/20 text-pink-400' :
                    hostel.hosteltype === 'Guest' ? 'bg-amber-500/20 text-amber-400' :
                    'bg-purple-500/20 text-purple-400'
                  }`}>
                    {hostel.hosteltype}
                  </span>
                  <h3 className="text-xl font-bold text-white mb-1">{hostel.hostelname}</h3>
                  <p className="text-white/50 text-sm mb-3 line-clamp-2" dangerouslySetInnerHTML={{ __html: hostel.description || '' }} />
                  <div className="flex gap-4 text-sm">
                    <span className="text-white/80">
                      <span className="text-amber-400 font-bold">{hostel.totalrooms}</span> Rooms
                    </span>
                    <span className="text-white/80">
                      <span className="text-amber-400 font-bold">{hostel.totalbeds}</span> Capacity
                    </span>
                  </div>
                </div>

                <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="bg-amber-500 text-slate-900 px-3 py-1 rounded-full text-xs font-bold">
                    View Details
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedHostel && (
        <HostelDetailModal hostel={selectedHostel} onClose={() => setSelectedHostel(null)} />
      )}
    </section>
  );
};

interface GallerySectionProps {
  config?: LandingPageConfig['gallery'];
  images: Record<string, string>;
}

const GallerySection: React.FC<GallerySectionProps> = ({ config, images }) => {
  const [ref, isVisible] = useIntersectionObserver();
  const [filter, setFilter] = useState('All');
  const categories = ['All', ...(config?.categories || ['Building', 'Rooms', 'Dining', 'Events'])];

  // Build gallery images: if config has items, use those with uploaded images; otherwise use defaults
  const galleryItems: GalleryImage[] = config?.items
    ? config.items.map((item, i) => ({
        id: i + 1,
        src: images[`gallery/gallery_${i}`] || '',
        category: item.category,
        title: item.title,
      })).filter(img => img.src)
    : defaultGalleryImages.map((img, i) => ({
        ...img,
        src: images[`gallery/gallery_${i}`] || img.src,
      })).filter(img => img.src);

  const filteredImages = filter === 'All'
    ? galleryItems
    : galleryItems.filter(img => img.category === filter);

  return (
    <section id="gallery" className="py-32 bg-slate-950">
      <div ref={ref} className={`max-w-7xl mx-auto px-6 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <div className="text-center mb-12">
          <span className="text-amber-500 font-bold text-sm tracking-widest uppercase">Gallery</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-4">
            {config?.heading || 'Explore Our Campus'}
          </h2>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap justify-center gap-4 mb-12">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-6 py-2 rounded-full font-medium transition-all ${
                filter === cat
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900'
                  : 'bg-slate-800/50 text-white/60 hover:text-white hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Gallery Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {filteredImages.map((image, index) => (
            <div
              key={image.id}
              className="group relative aspect-square overflow-hidden rounded-2xl cursor-pointer"
              style={{ transitionDelay: `${index * 50}ms` }}
            >
              <img
                src={image.src}
                alt={image.title}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div className="text-center">
                  <p className="text-white font-bold text-lg">{image.title}</p>
                  <p className="text-amber-400 text-sm">{image.category}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

interface ContactSectionProps {
  config?: LandingPageConfig['contact'];
}

const ContactSection: React.FC<ContactSectionProps> = ({ config }) => {
  const [ref, isVisible] = useIntersectionObserver();
  const contactItems = config?.contacts || defaultContacts;
  const mapUrl = config?.mapEmbedUrl || 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1956.0291868194695!2d75.9327!3d11.3214!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ba644c949ad9c2f%3A0x11eaboratory!2sNIT%20Calicut%20Guest%20House!5e0!3m2!1sen!2sin!4v1704371234567!5m2!1sen!2sin&z=17';
  const address = config?.address || 'NIT Campus (P.O), Calicut, Kerala - 673 601';
  const mapsLink = config?.mapsLink || 'https://maps.app.goo.gl/yeigyjFajv5krRkj6';

  return (
    <section id="contact" className="py-32 bg-slate-900 relative">
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-500/50 to-transparent" />

      <div ref={ref} className={`max-w-7xl mx-auto px-6 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <div className="text-center mb-16">
          <span className="text-amber-500 font-bold text-sm tracking-widest uppercase">Get in Touch</span>
          <h2 className="text-4xl md:text-5xl font-black text-white mt-4">
            Contact <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">Us</span>
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-8 mb-16">
          {contactItems.map((contact, index) => (
            <div
              key={index}
              className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-8 hover:border-amber-500/30 transition-all"
            >
              <span className="inline-block px-3 py-1 bg-amber-500/20 text-amber-400 rounded-full text-xs font-bold mb-4">
                {contact.type}
              </span>
              <h3 className="text-xl font-bold text-white mb-1">{contact.name}</h3>
              {contact.designation && (
                <p className="text-white/50 text-sm mb-4">{contact.designation}</p>
              )}
              <div className="space-y-2 text-sm">
                {contact.email && (
                  <a href={`mailto:${contact.email}`} className="flex items-center gap-2 text-white/70 hover:text-amber-400 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    {contact.email}
                  </a>
                )}
                {contact.phone && (
                  <a href={`tel:${contact.phone}`} className="flex items-center gap-2 text-white/70 hover:text-amber-400 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                    {contact.phone}
                  </a>
                )}
                {contact.location && (
                  <p className="flex items-center gap-2 text-white/70">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    {contact.location}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Map */}
        <div className="bg-slate-800/50 rounded-2xl overflow-hidden border border-slate-700/50">
          <iframe
            src={mapUrl}
            width="100%"
            height="400"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="NIT Calicut Guest House Location"
            className="grayscale hover:grayscale-0 transition-all duration-500"
          />
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/70">
              <svg className="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>{address}</span>
            </div>
            <a
              href={mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-amber-500/20 text-amber-400 rounded-lg hover:bg-amber-500/30 transition-colors text-sm font-medium"
            >
              Open in Google Maps
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

// ---- Welcome Message Modal ----
const WelcomeMessageModal: React.FC<{ config?: LandingPageConfig['welcomeMessage']; photoUrl?: string }> = ({ config, photoUrl }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!config?.enabled) return;
    const dismissed = sessionStorage.getItem('welcomeMessageDismissed');
    if (!dismissed) {
      // Small delay so the page loads first
      const timer = setTimeout(() => setVisible(true), 600);
      return () => clearTimeout(timer);
    }
  }, [config?.enabled]);

  const dismiss = () => {
    setVisible(false);
    sessionStorage.setItem('welcomeMessageDismissed', '1');
  };

  if (!config?.enabled || !visible) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" onClick={dismiss}>
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fadeIn"
      />
      {/* Modal */}
      <div
        className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto animate-modalSlideUp"
        onClick={e => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={dismiss}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors z-10"
          aria-label="Close"
        >
          <svg className="w-4 h-4 text-slate-600 dark:text-slate-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="p-8">
          {photoUrl ? (
            <div className="flex flex-col sm:flex-row gap-8 items-center">
              {/* Photo — left side */}
              <div className="flex-shrink-0">
                <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl overflow-hidden ring-4 ring-amber-400/30 shadow-lg">
                  <img src={photoUrl} alt="Chairman" className="w-full h-full object-cover" />
                </div>
              </div>

              {/* Content — right side */}
              <div className="flex-1 min-w-0">
                {config.title && (
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
                    {config.title}
                  </h2>
                )}
                {config.content && (
                  <div
                    className="text-slate-600 dark:text-slate-300 leading-relaxed prose prose-sm dark:prose-invert max-w-none text-sm"
                    dangerouslySetInnerHTML={{ __html: config.content }}
                  />
                )}
                <div className="mt-6">
                  <button
                    onClick={dismiss}
                    className="px-8 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold rounded-xl hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-amber-500/25"
                  >
                    Got it
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-4">
              <div className="flex justify-center mb-5">
                <div className="w-12 h-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-400" />
              </div>
              {config.title && (
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white text-center mb-3">
                  {config.title}
                </h2>
              )}
              {config.content && (
                <div
                  className="text-slate-600 dark:text-slate-300 leading-relaxed text-center prose prose-sm dark:prose-invert max-w-none text-base"
                  dangerouslySetInnerHTML={{ __html: config.content }}
                />
              )}
              <div className="mt-8 flex justify-center">
                <button
                  onClick={dismiss}
                  className="px-8 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold rounded-xl hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-amber-500/25"
                >
                  Got it
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes modalSlideUp {
          from { opacity: 0; transform: translateY(30px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .animate-fadeIn { animation: fadeIn 0.3s ease-out forwards; }
        .animate-modalSlideUp { animation: modalSlideUp 0.4s ease-out forwards; }
      `}</style>
    </div>
  );
};

interface FooterProps {
  config?: LandingPageConfig['footer'];
  branding?: { institutionName?: string; tagline?: string };
  logoUrl?: string;
}

const Footer: React.FC<FooterProps> = ({ config, branding, logoUrl }) => {
  const institutionName = branding?.institutionName || 'NITC Hostels';
  const tagline = branding?.tagline || 'Guest Management System';
  const description = config?.description || 'Providing world-class accommodation and guest management services for the National Institute of Technology Calicut community.';
  const quickLinks = config?.quickLinks || [
    { label: 'Book a Room', url: '/newbooking' },
    { label: 'Track Your Booking', url: '/booking-status' },
    { label: 'Staff Login', url: '/login' },
    { label: 'Hostel Rules & Regulations', url: '/documents/hostel-rules.pdf' },
  ];
  const legalLinks = config?.legalLinks || [
    { label: 'Privacy Policy', url: '#' },
    { label: 'Terms of Service', url: '#' },
    { label: 'Cookie Policy', url: '#' },
  ];
  const copyrightText = config?.copyrightText || `\u00A9 ${new Date().getFullYear()} ${institutionName}. All rights reserved.`;

  return (
    <footer className="bg-slate-950 py-16">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-4 gap-12 mb-12">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              {logoUrl ? (
                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center p-1">
                  <img src={logoUrl} alt={institutionName} className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center">
                  <span className="text-slate-900 font-black">{institutionName.charAt(0)}</span>
                </div>
              )}
              <div>
                <h3 className="text-white font-bold">{institutionName}</h3>
                <p className="text-white/50 text-xs">{tagline}</p>
              </div>
            </div>
            <p className="text-white/50 max-w-sm">
              {description}
            </p>
          </div>

          <div>
            <h4 className="text-white font-bold mb-4">Quick Links</h4>
            <ul className="space-y-2">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.url}
                    className="text-white/50 hover:text-amber-400 transition-colors text-sm"
                    {...(link.url.endsWith('.pdf') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >{link.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold mb-4">Contact</h4>
            <ul className="space-y-2 text-sm text-white/50">
              <li>NIT Campus (P.O)</li>
              <li>Calicut, Kerala - 673 601</li>
              <li>hostels@nitc.ac.in</li>
              <li>+91-495-2286100</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-white/40 text-sm">
            {copyrightText}
          </p>
          <div className="flex gap-4">
            {legalLinks.map((link) => (
              <a key={link.label} href={link.url} className="text-white/40 hover:text-white/70 text-sm transition-colors">
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

const BackToTop: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={`fixed bottom-6 right-6 z-50 w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-500 text-slate-900 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-amber-500/30 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
      }`}
      aria-label="Back to top"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
      </svg>
    </button>
  );
};

// Main App Component
const LandingPage: React.FC = () => {
  const [bulkBookingOpen, setBulkBookingOpen] = useState(false);
  const [lpConfig, setLpConfig] = useState<LandingPageConfig | null>(null);
  const [lpImages, setLpImages] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch('/api/v1/config/landing-page')
      .then(r => r.json())
      .then(data => {
        if (data.success && data.data) {
          setLpConfig(data.data.config);
          setLpImages(data.data.images || {});
        }
      })
      .catch(() => {}); // silently fall back to hardcoded
  }, []);

  const vis = lpConfig?.visibility || {};
  const branding = lpConfig?.branding;
  const logoUrl = lpImages['branding/logo'];

  return (
    <div className="min-h-screen bg-slate-900">
      <Navbar onBulkBookingClick={() => setBulkBookingOpen(true)} branding={branding} logoUrl={logoUrl} />
      {vis.hero !== false && <HeroSection config={lpConfig?.hero} images={lpImages} />}
      {vis.about !== false && <AboutSection config={lpConfig?.about} aboutImage={lpImages['about/main']} />}
      {vis.facilities !== false && <FacilitiesSection config={lpConfig?.facilities} />}
      {vis.dineIn !== false && <DineInSection config={lpConfig?.dineIn} images={lpImages} />}
      {vis.hostels !== false && <HostelsSection />}
      {vis.gallery !== false && <GallerySection config={lpConfig?.gallery} images={lpImages} />}
      {vis.contact !== false && <ContactSection config={lpConfig?.contact} />}
      <Footer config={lpConfig?.footer} branding={branding} logoUrl={logoUrl} />
      <BulkBookingModal isOpen={bulkBookingOpen} onClose={() => setBulkBookingOpen(false)} />
      <BackToTop />
      <WelcomeMessageModal config={lpConfig?.welcomeMessage} photoUrl={lpImages['welcome/photo']} />
    </div>
  );
};

export default LandingPage;
