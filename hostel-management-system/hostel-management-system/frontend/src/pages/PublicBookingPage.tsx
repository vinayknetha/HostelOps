import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

interface Hostel {
  hostelid: string;
  hostelcode: string;
  hostelname: string;
  hosteltype: string;
  totalrooms: number;
  description?: string;
}

interface RoomType {
  roomtypeid: string;
  typename: string;
  description: string;
  maxoccupancy: number;
  defaulttariff: number;
  amenities?: string[];
}

const PublicBookingPage: React.FC = () => {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [selectedHostel, setSelectedHostel] = useState<string | null>(null);
  const [selectedRoomType, setSelectedRoomType] = useState<string | null>(null);
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [guests, setGuests] = useState(1);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [hostelsRes, roomTypesRes] = await Promise.all([
        fetch('/api/hostels'),
        fetch('/api/room-types')
      ]);
      
      if (hostelsRes.ok) {
        const hostelsData = await hostelsRes.json();
        setHostels(hostelsData);
      }
      
      if (roomTypesRes.ok) {
        const roomTypesData = await roomTypesRes.json();
        setRoomTypes(roomTypesData);
      } else {
        setRoomTypes([
          { roomtypeid: '1', typename: 'Guest Room - Standard', description: 'Standard AC guest room with attached bathroom, TV, WiFi', maxoccupancy: 2, defaulttariff: 800 },
          { roomtypeid: '2', typename: 'Guest Room - Deluxe', description: 'Deluxe AC guest room with attached bathroom, fridge, TV, sofa set, balcony', maxoccupancy: 2, defaulttariff: 1200 },
          { roomtypeid: '3', typename: 'Guest Room - Suite', description: 'Suite with living area, bedroom, dining, and premium amenities', maxoccupancy: 3, defaulttariff: 2000 },
        ]);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const guestHostels = hostels.filter(h => h.hosteltype === 'Guest' || h.hostelname.toLowerCase().includes('guest'));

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
    return date.toISOString().split('T')[0];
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
    const start = new Date(checkInDate);
    const end = new Date(checkOutDate);
    return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  };

  const selectedRoom = roomTypes.find(r => r.roomtypeid === selectedRoomType);
  const nights = calculateNights();
  const totalPrice = selectedRoom ? selectedRoom.defaulttariff * nights : 0;

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      <header className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-xl border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-slate-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">NITC Hostels</h1>
                <p className="text-xs text-slate-400">Guest Booking Portal</p>
              </div>
            </Link>
            <Link to="/login" className="text-slate-300 hover:text-white transition-colors flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-3">Book Your Stay</h2>
          <p className="text-slate-400 max-w-2xl mx-auto">Browse available accommodations at NIT Calicut guest facilities and book your room online.</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Select Dates
              </h3>

              <div className="bg-slate-900/50 rounded-xl p-4">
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
                  <div className="mt-4 flex items-center justify-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Check-in:</span>
                      <span className="text-amber-500 font-medium">{checkInDate || '---'}</span>
                    </div>
                    <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Check-out:</span>
                      <span className="text-amber-500 font-medium">{checkOutDate || '---'}</span>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                Select Guest House
              </h3>

              <div className="grid sm:grid-cols-2 gap-4">
                {guestHostels.length > 0 ? guestHostels.map(hostel => (
                  <button
                    key={hostel.hostelid}
                    onClick={() => setSelectedHostel(hostel.hostelid)}
                    className={`p-4 rounded-xl text-left transition-all ${
                      selectedHostel === hostel.hostelid
                        ? 'bg-amber-500/20 border-2 border-amber-500'
                        : 'bg-slate-900/50 border-2 border-transparent hover:border-slate-600'
                    }`}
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
                    <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                    Loading guest houses...
                  </div>
                )}
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                Select Room Type
              </h3>

              <div className="space-y-4">
                {roomTypes.filter(r => r.typename.toLowerCase().includes('guest')).map(room => (
                  <button
                    key={room.roomtypeid}
                    onClick={() => setSelectedRoomType(room.roomtypeid)}
                    className={`w-full p-5 rounded-xl text-left transition-all ${
                      selectedRoomType === room.roomtypeid
                        ? 'bg-amber-500/20 border-2 border-amber-500'
                        : 'bg-slate-900/50 border-2 border-transparent hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h4 className="font-semibold text-white text-lg">{room.typename}</h4>
                        <p className="text-sm text-slate-400 mt-1">{room.description}</p>
                        <div className="flex items-center gap-4 mt-3">
                          <span className="text-xs flex items-center gap-1 text-slate-500">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            Up to {room.maxoccupancy} guests
                          </span>
                          <span className="text-xs flex items-center gap-1 text-slate-500">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            AC, WiFi, TV
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-amber-500">₹{room.defaulttariff}</div>
                        <div className="text-xs text-slate-500">per night</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>

          <div className="lg:col-span-1">
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="sticky top-24 bg-slate-800/50 backdrop-blur rounded-2xl border border-slate-700/50 p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-6">Booking Summary</h3>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Guest House</span>
                  <span className="text-white font-medium">
                    {selectedHostel ? hostels.find(h => h.hostelid === selectedHostel)?.hostelname || '---' : '---'}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Room Type</span>
                  <span className="text-white font-medium">{selectedRoom?.typename || '---'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Check-in</span>
                  <span className="text-white font-medium">{checkInDate || '---'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Check-out</span>
                  <span className="text-white font-medium">{checkOutDate || '---'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Duration</span>
                  <span className="text-white font-medium">{nights > 0 ? `${nights} night${nights > 1 ? 's' : ''}` : '---'}</span>
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Guests</span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setGuests(Math.max(1, guests - 1))}
                      className="w-8 h-8 rounded-lg bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                    >
                      -
                    </button>
                    <span className="text-white font-medium w-6 text-center">{guests}</span>
                    <button
                      onClick={() => setGuests(Math.min(selectedRoom?.maxoccupancy || 4, guests + 1))}
                      className="w-8 h-8 rounded-lg bg-slate-700 hover:bg-slate-600 text-white transition-colors"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-700 pt-4 mb-6">
                {selectedRoom && nights > 0 && (
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-400">₹{selectedRoom.defaulttariff} x {nights} nights</span>
                    <span className="text-white">₹{totalPrice}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold">
                  <span className="text-white">Total</span>
                  <span className="text-amber-500">₹{totalPrice > 0 ? totalPrice : '---'}</span>
                </div>
              </div>

              <button
                disabled={!selectedHostel || !selectedRoomType || !checkInDate || !checkOutDate}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${
                  selectedHostel && selectedRoomType && checkInDate && checkOutDate
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-900 hover:shadow-lg hover:shadow-amber-500/30 hover:-translate-y-0.5'
                    : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                }`}
              >
                Proceed to Book
              </button>

              <p className="text-xs text-slate-500 text-center mt-4">
                You'll need to sign in to complete your booking
              </p>
            </motion.div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800 mt-16 py-8">
        <div className="max-w-7xl mx-auto px-6 text-center text-slate-500 text-sm">
          <p>National Institute of Technology Calicut - Guest Accommodation Services</p>
          <p className="mt-2">For inquiries, contact: guesthouse@nitc.ac.in | +91-495-2286-XXX</p>
        </div>
      </footer>
    </div>
  );
};

export default PublicBookingPage;
