import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTenantBranding } from '../hooks/useTenantBranding';
import { FacultyEmailLookup } from '../components/FacultyEmailLookup';
import { motion, AnimatePresence } from 'framer-motion';

interface Hostel {
  hostelid: string;
  hostelcode?: string;
  hostelname: string;
  hosteltype: string;
  totalrooms?: number;
  location?: string;
  description?: string;
  isfeatured?: boolean;
}

interface Building {
  id: string;
  hostelId: string;
  buildingName: string;
  buildingCode?: string;
  totalRooms: number;
  totalBeds: number;
  floorCount: number;
  floors: BuildingFloor[];
}

interface BuildingFloor {
  id: string;
  buildingId: string;
  floorNumber: number;
  floorName: string;
  roomCount: number;
  bedCount: number;
  displayOrder: number;
}

interface Room {
  id: string;
  roomNumber: string;
  floorNumber: number;
  status: string;
  bedCount: number;
  roomTypeName?: string;
  defaultTariff?: number;
  roomCategory?: string;
}

interface RoomType {
  roomtypeid: string;
  typename: string;
  description: string;
  maxoccupancy: number;
  defaulttariff: number;
  amenities?: string[];
}

interface GuestDetails {
  fullName: string;
  email: string;
  phoneCountryCode: string;
  phoneNumber: string;
  idProofType: string;
  idProofNumber: string;
  address: string;
  organization: string;
  designation: string;
}

interface BookingDetails {
  purpose: string;
  department: string;
  invitedBy: string;
  invitedByEmail: string;
  invitedByDesignation: string;
  invitedByContact: string;
  specialRequests: string;
  numberOfGuests: number;
}

const VISIT_PURPOSES = [
  'Conference/Seminar',
  'Official Visit',
  'Interview',
  'Examination',
  'Research Collaboration',
  'Guest Lecture',
  'Convocation',
  'Alumni Visit',
  'Family Visit (Staff)',
  'Other',
];

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Electrical Engineering',
  'Electronics & Communication',
  'Mechanical Engineering',
  'Civil Engineering',
  'Chemical Engineering',
  'Architecture',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Management Studies',
  'Biotechnology',
  'External Organization',
  'Other',
];

const ID_PROOF_TYPES = [
  'Aadhar Card',
  'Passport',
  'Driving License',
  'Voter ID',
  'PAN Card',
  'Government ID',
];

const COUNTRY_CODES = [
  { code: '+91', country: 'IND', name: 'India' },
  { code: '+1', country: 'USA', name: 'United States' },
  { code: '+1', country: 'CAN', name: 'Canada' },
  { code: '+44', country: 'GBR', name: 'United Kingdom' },
  { code: '+61', country: 'AUS', name: 'Australia' },
  { code: '+49', country: 'DEU', name: 'Germany' },
  { code: '+33', country: 'FRA', name: 'France' },
  { code: '+81', country: 'JPN', name: 'Japan' },
  { code: '+86', country: 'CHN', name: 'China' },
  { code: '+65', country: 'SGP', name: 'Singapore' },
  { code: '+971', country: 'UAE', name: 'UAE' },
  { code: '+966', country: 'SAU', name: 'Saudi Arabia' },
  { code: '+974', country: 'QAT', name: 'Qatar' },
  { code: '+60', country: 'MYS', name: 'Malaysia' },
  { code: '+94', country: 'LKA', name: 'Sri Lanka' },
  { code: '+977', country: 'NPL', name: 'Nepal' },
  { code: '+880', country: 'BGD', name: 'Bangladesh' },
];

const roomStatusColors: Record<string, { bg: string; border: string; text: string }> = {
  Available: { bg: 'bg-emerald-500/15', border: 'border-emerald-500', text: 'text-emerald-400' },
  Occupied: { bg: 'bg-blue-500/15', border: 'border-blue-500', text: 'text-blue-400' },
  Maintenance: { bg: 'bg-amber-500/15', border: 'border-amber-500', text: 'text-amber-400' },
  Blocked: { bg: 'bg-red-500/15', border: 'border-red-500', text: 'text-red-400' },
  Reserved: { bg: 'bg-purple-500/15', border: 'border-purple-500', text: 'text-purple-400' },
};

const PublicBookingPage: React.FC = () => {
  const { logoUrl, institutionName } = useTenantBranding();
  const [currentStep, setCurrentStep] = useState(1);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [selectedHostel, setSelectedHostel] = useState<string | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [loadingBuildings, setLoadingBuildings] = useState(false);
  const [selectedFloorKey, setSelectedFloorKey] = useState<string | null>(null); // "buildingId:floorNumber"
  const [floorRooms, setFloorRooms] = useState<Room[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [selectionStage, setSelectionStage] = useState<'hostel' | 'building' | 'room'>('hostel');
  const [selectedRoomType, setSelectedRoomType] = useState<string | null>(null);
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [idProofFile, setIdProofFile] = useState<File | null>(null);
  const [idProofUploading, setIdProofUploading] = useState(false);

  const [guestDetails, setGuestDetails] = useState<GuestDetails>({
    fullName: '',
    email: '',
    phoneCountryCode: '+91',
    phoneNumber: '',
    idProofType: '',
    idProofNumber: '',
    address: '',
    organization: '',
    designation: '',
  });

  const [bookingDetails, setBookingDetails] = useState<BookingDetails>({
    purpose: '',
    department: '',
    invitedBy: '',
    invitedByEmail: '',
    invitedByDesignation: '',
    invitedByContact: '',
    specialRequests: '',
    numberOfGuests: 1,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    // Default room types for fallback
    const defaultRoomTypes = [
      { roomtypeid: '1', typename: 'Guest Room - Standard', description: 'Standard AC guest room with attached bathroom, TV, WiFi', maxoccupancy: 2, defaulttariff: 800 },
      { roomtypeid: '2', typename: 'Guest Room - Deluxe', description: 'Deluxe AC guest room with attached bathroom, fridge, TV, sofa set, balcony', maxoccupancy: 2, defaulttariff: 1200 },
      { roomtypeid: '3', typename: 'Guest Room - Suite', description: 'Suite with living area, bedroom, dining, and premium amenities', maxoccupancy: 3, defaulttariff: 2000 },
    ];

    // Default hostels for fallback
    const defaultHostels = [
      { hostelid: '1', hostelname: 'NITC Guest House', hosteltype: 'Guest', location: 'Main Campus' },
    ];

    try {
      const [hostelsRes, roomTypesRes] = await Promise.all([
        fetch('/api/v1/hostels'),
        fetch('/api/v1/rooms/types')
      ]);

      if (hostelsRes.ok) {
        const hostelsResponse = await hostelsRes.json();
        // API returns {success, data: [...], pagination: {...}} - extract data array
        const hostelsData = hostelsResponse.success
          ? (Array.isArray(hostelsResponse.data) ? hostelsResponse.data : hostelsResponse.data?.items || [])
          : [];
        if (hostelsData.length > 0) {
          // Map camelCase API response to lowercase frontend types
          // API returns: id, code, name, type, address, totalRooms, etc.
          const mappedHostels = hostelsData.map((h: Record<string, unknown>) => ({
            hostelid: h.id,
            hostelcode: h.code,
            hostelname: h.name,
            hosteltype: h.type,
            totalrooms: h.totalRooms,
            location: h.address || '',
            isfeatured: h.isFeatured ?? false,
          }));
          setHostels(mappedHostels);
        } else if (Array.isArray(hostelsResponse)) {
          setHostels(hostelsResponse);
        } else {
          setHostels(defaultHostels);
        }
      } else {
        setHostels(defaultHostels);
      }

      if (roomTypesRes.ok) {
        const roomTypesResponse = await roomTypesRes.json();
        // API returns {success, data, message} - extract data array
        if (roomTypesResponse.success && Array.isArray(roomTypesResponse.data)) {
          // Map camelCase API response to lowercase frontend types
          // API returns: id, code, name, description, maxOccupancy, basePrice, amenities, isActive
          const mappedRoomTypes = roomTypesResponse.data.map((r: Record<string, unknown>) => ({
            roomtypeid: r.id,
            typename: r.name,
            description: r.description || '',
            maxoccupancy: r.maxOccupancy || 2,
            defaulttariff: r.basePrice || 800,
          }));
          setRoomTypes(mappedRoomTypes);
        } else if (Array.isArray(roomTypesResponse)) {
          setRoomTypes(roomTypesResponse);
        } else {
          setRoomTypes(defaultRoomTypes);
        }
      } else {
        setRoomTypes(defaultRoomTypes);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      setHostels(defaultHostels);
      setRoomTypes(defaultRoomTypes);
    }
  };

  const fetchBuildings = async (hostelId: string) => {
    setLoadingBuildings(true);
    setBuildings([]);
    setSelectedFloorKey(null);
    setFloorRooms([]);
    setSelectedRoom(null);
    try {
      const res = await fetch(`/api/v1/hostels/${hostelId}/buildings-with-floors`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setBuildings(data.data);
        }
      }
    } catch (e) {
      console.error('Error fetching buildings:', e);
    } finally {
      setLoadingBuildings(false);
    }
  };

  const fetchRooms = async (hostelId: string, floorNumber: number, buildingId?: string) => {
    setLoadingRooms(true);
    setFloorRooms([]);
    setSelectedRoom(null);
    try {
      let url = `/api/v1/rooms?hostelId=${hostelId}&floorNumber=${floorNumber}`;
      if (buildingId) url += `&buildingId=${buildingId}`;
      if (checkInDate && checkOutDate) url += `&checkInDate=${checkInDate}&checkOutDate=${checkOutDate}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setFloorRooms(data.data.filter((r: Room) => r.roomCategory !== 'Facility'));
        }
      }
    } catch (e) {
      console.error('Error fetching rooms:', e);
    } finally {
      setLoadingRooms(false);
    }
  };

  const handleSelectHostel = (hostelId: string) => {
    setSelectedHostel(hostelId);
    setSelectionStage('building');
    fetchBuildings(hostelId);
  };

  const handleSelectFloor = (buildingId: string, floor: BuildingFloor) => {
    const key = `${buildingId}:${floor.floorNumber}`;
    setSelectedFloorKey(key);
    setSelectionStage('room');
    fetchRooms(selectedHostel!, floor.floorNumber, buildingId);
  };

  const handleSelectRoom = (room: Room) => {
    setSelectedRoom(room);
  };

  const goBackToHostels = () => {
    setSelectionStage('hostel');
    setSelectedHostel(null);
    setBuildings([]);
    setSelectedFloorKey(null);
    setFloorRooms([]);
    setSelectedRoom(null);
  };

  const goBackToBuildings = () => {
    setSelectionStage('building');
    setSelectedFloorKey(null);
    setFloorRooms([]);
    setSelectedRoom(null);
  };

  // Derive selectedFloor info from selectedFloorKey
  const selectedFloorInfo = (() => {
    if (!selectedFloorKey) return null;
    const [bid, fn] = selectedFloorKey.split(':');
    for (const b of buildings) {
      if (b.id === bid) {
        const floor = b.floors.find(f => f.floorNumber === Number(fn));
        if (floor) return { building: b, floor };
      }
    }
    return null;
  })();

  const guestHostels = hostels.filter((h: any) => h.isfeatured);

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    
    for (let i = 0; i < firstDay.getDay(); i++) {
      days.push(null);
    }
    
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push(new Date(year, month, i));
    }
    
    return days;
  };

  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDisplayDate = (dateStr: string) => {
    if (!dateStr) return '---';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const isDateSelected = (date: Date) => {
    const dateStr = formatDate(date);
    return dateStr === checkInDate || dateStr === checkOutDate;
  };

  const isDateInRange = (date: Date) => {
    if (!checkInDate || !checkOutDate) return false;
    const dateStr = formatDate(date);
    return dateStr > checkInDate && dateStr < checkOutDate;
  };

  const handleDateClick = (date: Date) => {
    const dateStr = formatDate(date);
    if (!checkInDate || (checkInDate && checkOutDate)) {
      setCheckInDate(dateStr);
      setCheckOutDate('');
    } else if (dateStr > checkInDate) {
      setCheckOutDate(dateStr);
    } else {
      setCheckInDate(dateStr);
    }
  };

  const calculateNights = () => {
    if (!checkInDate || !checkOutDate) return 0;
    const [startYear, startMonth, startDay] = checkInDate.split('-').map(Number);
    const [endYear, endMonth, endDay] = checkOutDate.split('-').map(Number);
    const start = new Date(startYear, startMonth - 1, startDay);
    const end = new Date(endYear, endMonth - 1, endDay);
    return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  };

  const selectedRoomTypeObj = roomTypes.find(r => r.roomtypeid === selectedRoomType);
  const nights = calculateNights();
  const roomRate = selectedRoom?.defaultTariff || selectedRoomTypeObj?.defaulttariff || 0;
  const totalPrice = roomRate * nights;

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const canProceedToStep2 = selectedHostel && selectedRoom && checkInDate && checkOutDate;

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};

    if (!guestDetails.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    } else if (guestDetails.fullName.trim().length < 2) {
      newErrors.fullName = 'Name must be at least 2 characters';
    }
    
    if (!guestDetails.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestDetails.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    
    if (!guestDetails.phoneNumber.trim()) {
      newErrors.phoneNumber = 'Phone number is required';
    } else if (!/^\d{10}$/.test(guestDetails.phoneNumber)) {
      newErrors.phoneNumber = 'Please enter exactly 10 digits';
    }
    
    if (!guestDetails.idProofType) {
      newErrors.idProofType = 'Please select an ID proof type';
    }
    
    if (!guestDetails.idProofNumber.trim()) {
      newErrors.idProofNumber = 'ID proof number is required';
    } else if (guestDetails.idProofNumber.trim().length < 4) {
      newErrors.idProofNumber = 'Please enter a valid ID number';
    }
    
    if (!bookingDetails.purpose) {
      newErrors.purpose = 'Please select the purpose of your visit';
    }
    
    if (!bookingDetails.department) {
      newErrors.department = 'Please select the related department';
    }
    
    if (!bookingDetails.invitedBy.trim()) {
      newErrors.invitedBy = 'Invited By is mandatory - please enter faculty/department name';
    } else if (bookingDetails.invitedBy.trim().length < 3) {
      newErrors.invitedBy = 'Please enter a valid faculty or department name';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const [bookingNumber, setBookingNumber] = useState<string>('');

  const handleSubmitBooking = async () => {
    if (!selectedHostel || !selectedRoom || !checkInDate || !checkOutDate) {
      alert('Please select hostel, room, and valid check-in/check-out dates.');
      return;
    }
    if (nights <= 0) {
      alert('Check-out date must be after check-in date.');
      return;
    }
    if (!validateStep2()) return;

    setIsSubmitting(true);

    try {
      // Upload ID proof document if selected
      let idProofDocUrl: string | undefined;
      if (idProofFile) {
        setIdProofUploading(true);
        try {
          const formData = new FormData();
          formData.append('file', idProofFile);
          const uploadRes = await fetch('/api/v1/upload/id-proof', { method: 'POST', body: formData });
          if (uploadRes.ok) {
            const uploadData = await uploadRes.json();
            idProofDocUrl = uploadData.url;
          }
        } catch (uploadErr) {
          console.error('ID proof upload failed (non-blocking):', uploadErr);
        } finally {
          setIdProofUploading(false);
        }
      }

      const response = await fetch('/api/v1/bookings/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostelId: selectedHostel,
          roomId: selectedRoom?.id,
          roomTypeId: selectedRoomType,
          checkInDate,
          checkOutDate,
          guestDetails: { ...guestDetails, idProofDocUrl },
          bookingDetails,
          totalAmount: totalPrice,
          nights,
        }),
      });
      
      const result = await response.json();

      if (!response.ok) {
        if (response.status === 409) {
          alert(result.message || 'This room is already booked for the selected dates. Please choose a different room or dates.');
          return;
        }
        throw new Error(result.message || 'Failed to submit booking');
      }

      setBookingNumber(result.bookingNumber || '');
      setSubmitSuccess(true);
    } catch (error) {
      console.error('Error submitting booking:', error);
      alert('Failed to submit booking. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetBooking = () => {
    setCurrentStep(1);
    setSelectionStage('hostel');
    setSelectedHostel(null);
    setBuildings([]);
    setSelectedFloorKey(null);
    setFloorRooms([]);
    setSelectedRoom(null);
    setSelectedRoomType(null);
    setCheckInDate('');
    setCheckOutDate('');
    setGuestDetails({
      fullName: '',
      email: '',
      phoneCountryCode: '+91',
      phoneNumber: '',
      idProofType: '',
      idProofNumber: '',
      address: '',
      organization: '',
      designation: '',
    });
    setBookingDetails({
      purpose: '',
      department: '',
      invitedBy: '',
      invitedByEmail: '',
      invitedByDesignation: '',
      invitedByContact: '',
      specialRequests: '',
      numberOfGuests: 1,
    });
    setSubmitSuccess(false);
    setErrors({});
    setBookingNumber('');
    setIdProofFile(null);
  };

  if (submitSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-6">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-slate-800/50 backdrop-blur rounded-3xl border border-slate-700/50 p-8 max-w-lg w-full text-center"
        >
          <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">Booking Request Submitted!</h2>
          <p className="text-slate-400 mb-6">
            Your booking request has been submitted successfully. You will receive a confirmation email at <span className="text-amber-500">{guestDetails.email}</span> once your booking is approved.
          </p>
          <div className="bg-slate-900/50 rounded-xl p-4 mb-6 text-left">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-slate-500">Booking Reference</span>
                <p className="text-white font-mono">{bookingNumber}</p>
              </div>
              <div>
                <span className="text-slate-500">Guest House</span>
                <p className="text-white">{hostels.find(h => h.hostelid === selectedHostel)?.hostelname}</p>
              </div>
              <div>
                <span className="text-slate-500">Check-in</span>
                <p className="text-white">{formatDisplayDate(checkInDate)}</p>
              </div>
              <div>
                <span className="text-slate-500">Check-out</span>
                <p className="text-white">{formatDisplayDate(checkOutDate)}</p>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={resetBooking}
              className="flex-1 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-medium transition-colors"
            >
              New Booking
            </button>
            <Link
              to="/"
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 font-bold text-center transition-all hover:shadow-lg hover:shadow-amber-500/30"
            >
              Back to Home
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      <header className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-xl border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3">
              {logoUrl ? (
                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center p-1 shadow-lg">
                  <img src={logoUrl} alt={institutionName} className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center">
                  <svg className="w-6 h-6 text-slate-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
              )}
              <div className="hidden sm:block">
                <h1 className="text-xl font-bold text-white">{institutionName}</h1>
                <p className="text-xs text-slate-400">Guest Booking Portal</p>
              </div>
            </Link>
            <Link to="/login" className="text-slate-300 hover:text-white transition-colors flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span className="hidden sm:inline">Sign In</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-3">Book Your Stay</h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm sm:text-base">Browse available accommodations at NIT Calicut guest facilities and book your room online.</p>
        </div>

        <div className="flex items-center justify-center gap-4 mb-8">
          <div className={`flex items-center gap-2 ${currentStep >= 1 ? 'text-amber-500' : 'text-slate-500'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${currentStep >= 1 ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-slate-400'}`}>1</div>
            <span className="hidden sm:inline font-medium">Select Room</span>
          </div>
          <div className={`w-12 sm:w-24 h-0.5 ${currentStep >= 2 ? 'bg-amber-500' : 'bg-slate-700'}`} />
          <div className={`flex items-center gap-2 ${currentStep >= 2 ? 'text-amber-500' : 'text-slate-500'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${currentStep >= 2 ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-slate-400'}`}>2</div>
            <span className="hidden sm:inline font-medium">Guest Details</span>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="grid lg:grid-cols-3 gap-6 lg:gap-8"
            >
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-4 sm:p-6">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Select Dates
                  </h3>

                  <div className="bg-slate-900/50 rounded-xl p-3 sm:p-4">
                    <div className="flex items-center justify-between mb-4">
                      <button
                        onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
                        className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>
                      <span className="text-white font-medium">
                        {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                      </span>
                      <button
                        onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                        className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 mb-2">
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div key={day} className="text-center text-xs text-slate-500 py-2">{day}</div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {getDaysInMonth(currentMonth).map((date, idx) => (
                        <div key={idx} className="aspect-square">
                          {date ? (
                            <button
                              onClick={() => handleDateClick(date)}
                              disabled={date < new Date(new Date().setHours(0, 0, 0, 0))}
                              className={`w-full h-full rounded-lg text-sm transition-all ${
                                isDateSelected(date)
                                  ? 'bg-amber-500 text-slate-900 font-bold'
                                  : isDateInRange(date)
                                  ? 'bg-amber-500/30 text-amber-400'
                                  : date < new Date(new Date().setHours(0, 0, 0, 0))
                                  ? 'text-slate-600 cursor-not-allowed'
                                  : 'text-slate-300 hover:bg-slate-700'
                              }`}
                            >
                              {date.getDate()}
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>

                    {(checkInDate || checkOutDate) && (
                      <div className="mt-4 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">Check-in:</span>
                          <span className="text-amber-500 font-medium">{formatDisplayDate(checkInDate)}</span>
                        </div>
                        <svg className="w-4 h-4 text-slate-600 hidden sm:block" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                        </svg>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">Check-out:</span>
                          <span className="text-amber-500 font-medium">{formatDisplayDate(checkOutDate)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Unified Select Accommodation Section */}
                <div className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-4 sm:p-6">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                    Select Accommodation
                  </h3>

                  {/* Breadcrumb Trail */}
                  <div className="flex items-center gap-1.5 text-sm mb-5 flex-wrap">
                    <button
                      onClick={selectionStage !== 'hostel' ? goBackToHostels : undefined}
                      className={`transition-colors ${
                        selectionStage === 'hostel'
                          ? 'text-white font-semibold'
                          : 'text-amber-500 hover:text-amber-400 underline underline-offset-2 cursor-pointer'
                      }`}
                    >
                      Guest House
                    </button>
                    {(selectionStage === 'building' || selectionStage === 'room') && (
                      <>
                        <svg className="w-3.5 h-3.5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        <button
                          onClick={selectionStage !== 'building' ? goBackToBuildings : undefined}
                          className={`transition-colors ${
                            selectionStage === 'building'
                              ? 'text-white font-semibold'
                              : 'text-amber-500 hover:text-amber-400 underline underline-offset-2 cursor-pointer'
                          }`}
                        >
                          {hostels.find(h => h.hostelid === selectedHostel)?.hostelname || 'Building'}
                        </button>
                      </>
                    )}
                    {selectionStage === 'room' && selectedFloorInfo && (
                      <>
                        <svg className="w-3.5 h-3.5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        <span className="text-white font-semibold">
                          {selectedFloorInfo.floor.floorName || `Floor ${selectedFloorInfo.floor.floorNumber}`}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Stage Content */}
                  <AnimatePresence mode="wait">
                    {/* Stage 1: Hostel Grid */}
                    {selectionStage === 'hostel' && (
                      <motion.div
                        key="hostel-stage"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                          {guestHostels.length > 0 ? guestHostels.map(hostel => (
                            <button
                              key={hostel.hostelid}
                              onClick={() => handleSelectHostel(hostel.hostelid)}
                              className="p-4 rounded-xl text-left transition-all bg-slate-900/50 border-2 border-transparent hover:border-slate-600 hover:bg-slate-800/50"
                            >
                              <div className="flex items-start justify-between">
                                <div>
                                  <h4 className="font-semibold text-white">{hostel.hostelname}</h4>
                                  <p className="text-sm text-slate-400">{hostel.hostelcode}</p>
                                </div>
                                <span className="text-xs px-2 py-1 rounded-full bg-emerald-500/20 text-emerald-400">
                                  {hostel.totalrooms} rooms
                                </span>
                              </div>
                            </button>
                          )) : (
                            <div className="col-span-2 text-center py-8 text-slate-500">
                              Loading guest houses...
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}

                    {/* Stage 2: Building Cards with Floor Timelines */}
                    {selectionStage === 'building' && (
                      <motion.div
                        key="building-stage"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                      >
                        <button
                          onClick={goBackToHostels}
                          className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors mb-4"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                          </svg>
                          Back to Guest Houses
                        </button>

                        {loadingBuildings ? (
                          <div className="flex items-center justify-center py-12 gap-2 text-slate-400">
                            <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Loading buildings...
                          </div>
                        ) : buildings.length > 0 ? (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {buildings.map(building => {
                              const sortedFloors = [...building.floors].sort((a, b) => (b.displayOrder ?? b.floorNumber) - (a.displayOrder ?? a.floorNumber));
                              return (
                                <div key={building.id} className="bg-slate-900/40 rounded-xl border border-slate-700/50 p-4">
                                  {/* Building Header */}
                                  <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-full bg-teal-500/20 flex items-center justify-center">
                                      <svg className="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                      </svg>
                                    </div>
                                    <div>
                                      <p className="text-lg font-semibold text-white">{building.buildingName}</p>
                                      <p className="text-sm text-slate-400">{building.buildingCode}</p>
                                    </div>
                                  </div>

                                  {/* Floors — vertical timeline */}
                                  <div className="relative pl-4 space-y-2">
                                    <div className="absolute left-1 top-0 bottom-0 w-1 rounded-full bg-slate-700" />
                                    {sortedFloors.map(floor => {
                                      const isGround = floor.floorNumber === 0 || (floor.floorName || '').toLowerCase().includes('ground');
                                      const floorTitle = floor.floorName || (isGround ? 'Ground Floor' : `Floor ${floor.floorNumber}`);
                                      const floorLevel = isGround ? 'Ground' : `Level ${floor.floorNumber}`;

                                      return (
                                        <button
                                          key={floor.id}
                                          onClick={() => handleSelectFloor(building.id, floor)}
                                          className="relative w-full rounded-lg border border-slate-700 bg-slate-900/50 hover:border-slate-500 hover:bg-slate-800/50 p-3 text-left transition-all"
                                        >
                                          <div className="absolute -left-3 top-5 w-5 h-5 rounded-full border-2 bg-slate-800 border-blue-500" />
                                          <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                              <div className="w-7 h-7 rounded-full flex items-center justify-center bg-blue-500/20">
                                                <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                                </svg>
                                              </div>
                                              <div>
                                                <p className="text-sm font-semibold text-white">{floorTitle}</p>
                                                <p className="text-xs text-slate-500">{floorLevel}</p>
                                              </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              {floor.roomCount > 0 && (
                                                <span className="text-sm font-bold text-white">{floor.roomCount} Rooms</span>
                                              )}
                                              {floor.bedCount > 0 && (
                                                <span className="text-xs text-slate-500">{floor.bedCount} Beds</span>
                                              )}
                                              <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                              </svg>
                                            </div>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {/* Building Stats Footer */}
                                  <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-slate-700/50">
                                    <div className="text-center">
                                      <p className="text-lg font-bold text-white">{building.floorCount}</p>
                                      <p className="text-xs text-slate-500">Floors</p>
                                    </div>
                                    <div className="text-center">
                                      <p className="text-lg font-bold text-white">{building.totalRooms}</p>
                                      <p className="text-xs text-slate-500">Rooms</p>
                                    </div>
                                    <div className="text-center">
                                      <p className="text-lg font-bold text-white">{building.totalBeds}</p>
                                      <p className="text-xs text-slate-500">Beds</p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-center py-12 text-slate-500">
                            No buildings configured for this guest house.
                          </div>
                        )}
                      </motion.div>
                    )}

                    {/* Stage 3: Theater-Style Room Grid */}
                    {selectionStage === 'room' && (
                      <motion.div
                        key="room-stage"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                      >
                        <button
                          onClick={goBackToBuildings}
                          className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors mb-4"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                          </svg>
                          Back to {selectedFloorInfo?.building.buildingName || 'Floors'}
                        </button>

                        {/* Floor Header */}
                        {selectedFloorInfo && (
                          <div className="flex items-center gap-2 mb-4 text-sm text-slate-400">
                            <svg className="w-4 h-4 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            <span className="text-white font-medium">{selectedFloorInfo.building.buildingName}</span>
                            <span className="text-slate-600">&middot;</span>
                            <span>{selectedFloorInfo.floor.floorName || `Floor ${selectedFloorInfo.floor.floorNumber}`}</span>
                            {!loadingRooms && (
                              <>
                                <span className="text-slate-600">&middot;</span>
                                <span className="text-emerald-400">{floorRooms.filter(r => r.status === 'Available').length} Available</span>
                              </>
                            )}
                          </div>
                        )}

                        {loadingRooms ? (
                          <div className="flex items-center justify-center py-12 gap-2 text-slate-400">
                            <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Loading rooms...
                          </div>
                        ) : floorRooms.length > 0 ? (
                          <>
                            {/* Theater-style room tiles */}
                            <div className="flex flex-wrap gap-2">
                              {floorRooms.map(room => {
                                const isAvailable = room.status === 'Available';
                                const isRoomSelected = selectedRoom?.id === room.id;
                                const colors = roomStatusColors[room.status] || roomStatusColors.Available;
                                return (
                                  <button
                                    key={room.id}
                                    onClick={() => isAvailable && handleSelectRoom(room)}
                                    disabled={!isAvailable}
                                    title={`${room.roomNumber} - ${room.status}${room.roomTypeName ? ` (${room.roomTypeName})` : ''}`}
                                    className={`w-[72px] h-[72px] rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all ${
                                      isRoomSelected
                                        ? `${colors.bg} ${colors.border} ring-2 ring-amber-500 ring-offset-2 ring-offset-slate-900 scale-105`
                                        : isAvailable
                                        ? `${colors.bg} ${colors.border} hover:scale-105 hover:shadow-md cursor-pointer`
                                        : `${colors.bg} ${colors.border} opacity-40 cursor-not-allowed`
                                    }`}
                                  >
                                    <span className={`text-sm font-bold leading-none ${isRoomSelected ? 'text-amber-400' : colors.text}`}>
                                      {room.roomNumber}
                                    </span>
                                    <span className="text-[10px] text-slate-500 leading-none">
                                      {room.bedCount > 0 ? `${room.bedCount} Bed` : ''}
                                    </span>
                                    {room.defaultTariff ? (
                                      <span className="text-[9px] text-amber-500/70 leading-none">
                                        ₹{room.defaultTariff}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Legend */}
                            <div className="flex flex-wrap items-center gap-3 mt-4 pt-3 border-t border-slate-700/50">
                              {Object.entries(roomStatusColors).map(([status, colors]) => (
                                <div key={status} className="flex items-center gap-1.5">
                                  <div className={`w-3 h-3 rounded border ${colors.bg} ${colors.border}`} />
                                  <span className="text-xs text-slate-400">{status}</span>
                                </div>
                              ))}
                              <div className="flex items-center gap-1.5">
                                <div className="w-3 h-3 rounded border-2 border-amber-500 ring-1 ring-amber-500/50 bg-amber-500/15" />
                                <span className="text-xs text-slate-400">Selected</span>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="text-center py-12 text-slate-500">
                            No rooms on this floor.
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Selected Room Summary Chip */}
                  {selectedRoom && (
                    <div className="mt-4 pt-4 border-t border-slate-700/50">
                      <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                            <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                          <div>
                            <span className="text-white font-semibold">Room {selectedRoom.roomNumber}</span>
                            <span className="text-slate-400 text-sm">
                              {selectedRoom.roomTypeName ? ` - ${selectedRoom.roomTypeName}` : ''}
                              {selectedRoom.bedCount > 0 ? ` · ${selectedRoom.bedCount} Bed${selectedRoom.bedCount > 1 ? 's' : ''}` : ''}
                              {selectedRoom.defaultTariff ? ` · ₹${selectedRoom.defaultTariff}/night` : ''}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedRoom(null);
                            if (selectionStage !== 'room') setSelectionStage('room');
                          }}
                          className="text-xs text-slate-400 hover:text-white transition-colors flex items-center gap-1"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                          Change
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-1">
                <div className="sticky top-24 bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-4 sm:p-6">
                  <h3 className="text-lg font-semibold text-white mb-6">Booking Summary</h3>

                  <div className="space-y-4 mb-6">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Guest House</span>
                      <span className="text-white font-medium text-right">
                        {selectedHostel ? hostels.find(h => h.hostelid === selectedHostel)?.hostelname || '---' : '---'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Floor</span>
                      <span className="text-white font-medium text-right">{selectedFloorInfo?.floor.floorName || '---'}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Room</span>
                      <span className="text-white font-medium text-right">
                        {selectedRoom ? `${selectedRoom.roomNumber}${selectedRoom.roomTypeName ? ` (${selectedRoom.roomTypeName})` : ''}` : '---'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Check-in</span>
                      <span className="text-white font-medium">{formatDisplayDate(checkInDate)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Check-out</span>
                      <span className="text-white font-medium">{formatDisplayDate(checkOutDate)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">Duration</span>
                      <span className="text-white font-medium">{nights > 0 ? `${nights} night${nights > 1 ? 's' : ''}` : '---'}</span>
                    </div>
                  </div>

                  <div className="border-t border-slate-700 pt-4 mb-6">
                    {selectedRoom && roomRate > 0 && nights > 0 && (
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-slate-400">₹{roomRate} x {nights} nights</span>
                        <span className="text-white">₹{totalPrice}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-lg font-bold">
                      <span className="text-white">Total</span>
                      <span className="text-amber-500">₹{totalPrice > 0 ? totalPrice.toLocaleString('en-IN') : '---'}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setCurrentStep(2)}
                    disabled={!canProceedToStep2}
                    className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${
                      canProceedToStep2
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 hover:shadow-lg hover:shadow-amber-500/30 hover:-translate-y-0.5'
                        : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Continue to Guest Details
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid lg:grid-cols-3 gap-6 lg:gap-8"
            >
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-4 sm:p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                      <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      Primary Guest Details
                    </h3>
                    {import.meta.env.DEV && (
                      <button
                        type="button"
                        onClick={() => {
                          setGuestDetails({
                            fullName: 'Dr. Rajesh Kumar',
                            email: 'rajesh.kumar@iitb.ac.in',
                            phoneCountryCode: '+91',
                            phoneNumber: '9876543210',
                            idProofType: 'Aadhaar Card',
                            idProofNumber: '1234 5678 9012',
                            address: '123 Academic Block, IIT Bombay, Mumbai 400076',
                            organization: 'IIT Bombay',
                            designation: 'Associate Professor',
                          });
                          setBookingDetails({
                            purpose: 'Conference/Seminar',
                            department: 'Computer Science',
                            invitedBy: 'Prof. Anand Sharma',
                            invitedByEmail: '',
                            invitedByDesignation: 'Professor, CSE Department',
                            invitedByContact: '9845123456',
                            numberOfGuests: 1,
                            specialRequests: 'Vegetarian meals preferred',
                          });
                        }}
                        className="px-3 py-1.5 text-xs bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition-colors flex items-center gap-1.5"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        Demo Fill
                      </button>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-sm text-slate-400 mb-2">Full Name *</label>
                      <input
                        type="text"
                        value={guestDetails.fullName}
                        onChange={(e) => setGuestDetails({ ...guestDetails, fullName: e.target.value })}
                        placeholder="Enter your full name"
                        className={`w-full px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.fullName ? 'border-red-500' : 'border-slate-700'} text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors`}
                      />
                      {errors.fullName && <p className="text-red-400 text-xs mt-1">{errors.fullName}</p>}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Email Address *</label>
                      <input
                        type="email"
                        value={guestDetails.email}
                        onChange={(e) => setGuestDetails({ ...guestDetails, email: e.target.value })}
                        placeholder="your.email@example.com"
                        className={`w-full px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.email ? 'border-red-500' : 'border-slate-700'} text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors`}
                      />
                      {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email}</p>}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Phone Number *</label>
                      <div className="flex gap-2">
                        <select
                          value={guestDetails.phoneCountryCode}
                          onChange={(e) => setGuestDetails({ ...guestDetails, phoneCountryCode: e.target.value })}
                          className="w-28 sm:w-32 px-2 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white focus:outline-none focus:border-amber-500 transition-colors text-sm"
                        >
                          {COUNTRY_CODES.map((c, idx) => (
                            <option key={`${c.code}-${c.country}-${idx}`} value={c.code}>
                              {c.code} {c.country}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={10}
                          value={guestDetails.phoneNumber}
                          onChange={(e) => {
                            const value = e.target.value.replace(/\D/g, '');
                            setGuestDetails({ ...guestDetails, phoneNumber: value });
                          }}
                          placeholder="9876543210"
                          className={`flex-1 px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.phoneNumber ? 'border-red-500' : 'border-slate-700'} text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors`}
                        />
                      </div>
                      {errors.phoneNumber && <p className="text-red-400 text-xs mt-1">{errors.phoneNumber}</p>}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">ID Proof Type *</label>
                      <select
                        value={guestDetails.idProofType}
                        onChange={(e) => setGuestDetails({ ...guestDetails, idProofType: e.target.value })}
                        className={`w-full px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.idProofType ? 'border-red-500' : 'border-slate-700'} text-white focus:outline-none focus:border-amber-500 transition-colors`}
                      >
                        <option value="">Select ID proof</option>
                        {ID_PROOF_TYPES.map(type => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                      {errors.idProofType && <p className="text-red-400 text-xs mt-1">{errors.idProofType}</p>}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">ID Proof Number *</label>
                      <input
                        type="text"
                        value={guestDetails.idProofNumber}
                        onChange={(e) => setGuestDetails({ ...guestDetails, idProofNumber: e.target.value })}
                        placeholder="Enter ID number"
                        className={`w-full px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.idProofNumber ? 'border-red-500' : 'border-slate-700'} text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors`}
                      />
                      {errors.idProofNumber && <p className="text-red-400 text-xs mt-1">{errors.idProofNumber}</p>}
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-sm text-slate-400 mb-2">Upload ID Proof Document</label>
                      <div className="relative">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={(e) => setIdProofFile(e.target.files?.[0] || null)}
                          className="hidden"
                          id="id-proof-upload"
                        />
                        <label
                          htmlFor="id-proof-upload"
                          className="flex items-center gap-3 w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-slate-400 hover:border-amber-500/50 transition-colors cursor-pointer"
                        >
                          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                          </svg>
                          <span className="truncate">
                            {idProofFile ? idProofFile.name : 'Choose file (JPEG, PNG, PDF — max 5MB)'}
                          </span>
                          {idProofFile && (
                            <button
                              type="button"
                              onClick={(e) => { e.preventDefault(); setIdProofFile(null); }}
                              className="ml-auto text-slate-500 hover:text-red-400 flex-shrink-0"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          )}
                        </label>
                      </div>
                      {idProofUploading && (
                        <p className="text-amber-400 text-xs mt-1 flex items-center gap-1">
                          <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Uploading document...
                        </p>
                      )}
                      <p className="text-slate-500 text-xs mt-1">Upload a scanned copy of your ID proof for verification</p>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-sm text-slate-400 mb-2">Address</label>
                      <textarea
                        value={guestDetails.address}
                        onChange={(e) => setGuestDetails({ ...guestDetails, address: e.target.value })}
                        placeholder="Your residential address"
                        rows={2}
                        className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Organization / Institution</label>
                      <input
                        type="text"
                        value={guestDetails.organization}
                        onChange={(e) => setGuestDetails({ ...guestDetails, organization: e.target.value })}
                        placeholder="Your organization"
                        className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Designation</label>
                      <input
                        type="text"
                        value={guestDetails.designation}
                        onChange={(e) => setGuestDetails({ ...guestDetails, designation: e.target.value })}
                        placeholder="Your designation"
                        className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-4 sm:p-6">
                  <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                    Visit Details
                  </h3>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Purpose of Visit *</label>
                      <select
                        value={bookingDetails.purpose}
                        onChange={(e) => setBookingDetails({ ...bookingDetails, purpose: e.target.value })}
                        className={`w-full px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.purpose ? 'border-red-500' : 'border-slate-700'} text-white focus:outline-none focus:border-amber-500 transition-colors`}
                      >
                        <option value="">Select purpose</option>
                        {VISIT_PURPOSES.map(purpose => (
                          <option key={purpose} value={purpose}>{purpose}</option>
                        ))}
                      </select>
                      {errors.purpose && <p className="text-red-400 text-xs mt-1">{errors.purpose}</p>}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Related Department *</label>
                      <select
                        value={bookingDetails.department}
                        onChange={(e) => setBookingDetails({ ...bookingDetails, department: e.target.value })}
                        className={`w-full px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.department ? 'border-red-500' : 'border-slate-700'} text-white focus:outline-none focus:border-amber-500 transition-colors`}
                      >
                        <option value="">Select department</option>
                        {DEPARTMENTS.map(dept => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                      {errors.department && <p className="text-red-400 text-xs mt-1">{errors.department}</p>}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Number of Guests</label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setBookingDetails({ ...bookingDetails, numberOfGuests: Math.max(1, bookingDetails.numberOfGuests - 1) })}
                          className="w-10 h-10 rounded-lg bg-slate-700 hover:bg-slate-600 text-white transition-colors flex items-center justify-center"
                        >
                          -
                        </button>
                        <span className="text-white font-medium w-8 text-center">{bookingDetails.numberOfGuests}</span>
                        <button
                          type="button"
                          onClick={() => setBookingDetails({ ...bookingDetails, numberOfGuests: Math.min(selectedRoom?.bedCount || 4, bookingDetails.numberOfGuests + 1) })}
                          className="w-10 h-10 rounded-lg bg-slate-700 hover:bg-slate-600 text-white transition-colors flex items-center justify-center"
                        >
                          +
                        </button>
                        <span className="text-xs text-slate-500">Max: {selectedRoom?.bedCount || 4}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 backdrop-blur rounded-2xl border-2 border-amber-500/50 p-4 sm:p-6">
                  <h3 className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Invited By (Required)
                  </h3>
                  <p className="text-sm text-slate-400 mb-4">Faculty or department representative who has invited you to NITC</p>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-sm text-slate-400 mb-2">Faculty / Department Name *</label>
                      <input
                        type="text"
                        value={bookingDetails.invitedBy}
                        onChange={(e) => setBookingDetails({ ...bookingDetails, invitedBy: e.target.value })}
                        placeholder="e.g., Dr. John Doe / Department of Computer Science"
                        className={`w-full px-4 py-3 rounded-xl bg-slate-900/50 border ${errors.invitedBy ? 'border-red-500' : 'border-slate-700'} text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors`}
                      />
                      {errors.invitedBy && <p className="text-red-400 text-xs mt-1">{errors.invitedBy}</p>}
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Designation of Host</label>
                      <input
                        type="text"
                        value={bookingDetails.invitedByDesignation}
                        onChange={(e) => setBookingDetails({ ...bookingDetails, invitedByDesignation: e.target.value })}
                        placeholder="e.g., Professor, HoD"
                        className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm text-slate-400 mb-2">Host Contact</label>
                      <input
                        type="text"
                        value={bookingDetails.invitedByContact}
                        onChange={(e) => setBookingDetails({ ...bookingDetails, invitedByContact: e.target.value })}
                        placeholder="Email or phone"
                        className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div className="mt-4">
                    <FacultyEmailLookup
                      dark
                      value={bookingDetails.invitedByEmail}
                      onChange={(email, resolved) => {
                        setBookingDetails(prev => ({ ...prev, invitedByEmail: email }));
                        if (resolved) {
                          setBookingDetails(prev => ({
                            ...prev,
                            invitedBy: resolved.fullName || prev.invitedBy,
                            invitedByDesignation: resolved.designation || prev.invitedByDesignation,
                          }));
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-4 sm:p-6">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                    </svg>
                    Special Requests
                  </h3>

                  <textarea
                    value={bookingDetails.specialRequests}
                    onChange={(e) => setBookingDetails({ ...bookingDetails, specialRequests: e.target.value })}
                    placeholder="Any special requirements or requests (dietary needs, accessibility, etc.)"
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors resize-none"
                  />
                </div>
              </div>

              <div className="lg:col-span-1">
                <div className="sticky top-24 bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-4 sm:p-6">
                  <h3 className="text-lg font-semibold text-white mb-6">Booking Summary</h3>

                  <div className="space-y-3 mb-6 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Guest House</span>
                      <span className="text-white font-medium text-right max-w-[60%]">
                        {hostels.find(h => h.hostelid === selectedHostel)?.hostelname}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Floor</span>
                      <span className="text-white font-medium text-right max-w-[60%]">{selectedFloorInfo?.floor.floorName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Room</span>
                      <span className="text-white font-medium text-right max-w-[60%]">{selectedRoom?.roomNumber}{selectedRoom?.roomTypeName ? ` (${selectedRoom.roomTypeName})` : ''}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Check-in</span>
                      <span className="text-white font-medium">{formatDisplayDate(checkInDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Check-out</span>
                      <span className="text-white font-medium">{formatDisplayDate(checkOutDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Duration</span>
                      <span className="text-white font-medium">{nights} night{nights > 1 ? 's' : ''}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Guests</span>
                      <span className="text-white font-medium">{bookingDetails.numberOfGuests}</span>
                    </div>
                  </div>

                  <div className="border-t border-slate-700 pt-4 mb-6">
                    {roomRate > 0 && (
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-slate-400">₹{roomRate} x {nights} nights</span>
                      <span className="text-white">₹{totalPrice.toLocaleString('en-IN')}</span>
                    </div>
                    )}
                    <div className="flex justify-between text-lg font-bold">
                      <span className="text-white">Total</span>
                      <span className="text-amber-500">₹{totalPrice.toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <button
                      onClick={handleSubmitBooking}
                      disabled={isSubmitting}
                      className="w-full py-4 rounded-xl font-bold text-lg transition-all bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 hover:shadow-lg hover:shadow-amber-500/30 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? (
                        <>
                          <svg className="animate-spin w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Submitting...
                        </>
                      ) : (
                        'Submit Booking Request'
                      )}
                    </button>

                    <button
                      onClick={() => setCurrentStep(1)}
                      className="w-full py-3 rounded-xl font-medium text-slate-300 bg-slate-700/50 hover:bg-slate-700 transition-colors"
                    >
                      Back to Room Selection
                    </button>
                  </div>

                  <p className="text-xs text-slate-500 text-center mt-4">
                    Your booking will be reviewed and confirmed by the hostel administration.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-slate-800 mt-16 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center text-slate-500 text-sm">
          <p>National Institute of Technology Calicut - Guest Accommodation Services</p>
          <p className="mt-2">For inquiries, contact: guesthouse@nitc.ac.in | +91-495-2286-XXX</p>
        </div>
      </footer>
    </div>
  );
};

export default PublicBookingPage;
