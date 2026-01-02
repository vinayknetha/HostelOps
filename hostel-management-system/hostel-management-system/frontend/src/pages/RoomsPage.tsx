import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Card, CardContent, Button, SearchInput,
  PageHeader, Spinner, EmptyState, Pagination, cn, Icons
} from '../components/ui';
import { RoomDto, RoomTypeDto } from '../services/api';

interface Hostel {
  hostelid: string;
  hostelcode: string;
  hostelname: string;
  hosteltype: string;
  totalrooms: number;
  description?: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const mockRooms: RoomDto[] = [
  { id: 1, roomNumber: 'GH-101', hostelId: 3, hostelName: 'Guest House Atithi', roomTypeId: 1, roomTypeName: 'Standard Single', floorNumber: 1, capacity: 1, status: 'Available', amenities: ['WiFi', 'AC', 'TV'], basePrice: 800, isActive: true },
  { id: 2, roomNumber: 'GH-102', hostelId: 3, hostelName: 'Guest House Atithi', roomTypeId: 1, roomTypeName: 'Standard Single', floorNumber: 1, capacity: 1, status: 'Occupied', amenities: ['WiFi', 'AC', 'TV'], basePrice: 800, isActive: true },
  { id: 3, roomNumber: 'GH-201', hostelId: 3, hostelName: 'Guest House Atithi', roomTypeId: 2, roomTypeName: 'Standard Double', floorNumber: 2, capacity: 2, status: 'Available', amenities: ['WiFi', 'AC', 'TV', 'Fridge'], basePrice: 1200, isActive: true },
  { id: 4, roomNumber: 'GH-301', hostelId: 3, hostelName: 'Guest House Atithi', roomTypeId: 3, roomTypeName: 'Deluxe Single', floorNumber: 3, capacity: 1, status: 'Maintenance', amenities: ['WiFi', 'AC', 'TV', 'Fridge', 'Tea Maker'], basePrice: 1500, isActive: true },
  { id: 5, roomNumber: 'GH-401', hostelId: 3, hostelName: 'Guest House Atithi', roomTypeId: 5, roomTypeName: 'Suite', floorNumber: 4, capacity: 4, status: 'Available', amenities: ['WiFi', 'AC', 'TV', 'Fridge', 'Living Room', 'Balcony'], basePrice: 3500, isActive: true },
  { id: 6, roomNumber: 'VIP-01', hostelId: 4, hostelName: 'Guest Hostel (GHL)', roomTypeId: 6, roomTypeName: 'Executive Suite', floorNumber: 1, capacity: 2, status: 'Occupied', amenities: ['WiFi', 'AC', 'TV', 'Mini Bar', 'Living Room'], basePrice: 5000, isActive: true },
  { id: 7, roomNumber: 'VIP-P1', hostelId: 4, hostelName: 'Guest Hostel (GHL)', roomTypeId: 7, roomTypeName: 'Presidential Suite', floorNumber: 1, capacity: 4, status: 'Available', amenities: ['WiFi', 'AC', 'TV', 'Mini Bar', 'Kitchen', 'Dining', 'Butler'], basePrice: 8000, isActive: true },
  { id: 8, roomNumber: 'GH-103', hostelId: 3, hostelName: 'Guest House Atithi', roomTypeId: 1, roomTypeName: 'Standard Single', floorNumber: 1, capacity: 1, status: 'Blocked', amenities: ['WiFi', 'AC', 'TV'], basePrice: 800, isActive: true },
];

const mockRoomTypes: RoomTypeDto[] = [
  { id: 1, name: 'Standard Single', code: 'GH-STD-S', baseCapacity: 1, maxCapacity: 1, basePrice: 800, amenities: ['WiFi', 'AC', 'TV', 'Bathroom'], isActive: true },
  { id: 2, name: 'Standard Double', code: 'GH-STD-D', baseCapacity: 2, maxCapacity: 2, basePrice: 1200, amenities: ['WiFi', 'AC', 'TV', 'Bathroom', 'Fridge'], isActive: true },
  { id: 3, name: 'Deluxe Single', code: 'GH-DLX-S', baseCapacity: 1, maxCapacity: 1, basePrice: 1500, amenities: ['WiFi', 'AC', 'TV', 'Bathroom', 'Fridge', 'Tea Maker'], isActive: true },
  { id: 4, name: 'Deluxe Double', code: 'GH-DLX-D', baseCapacity: 2, maxCapacity: 2, basePrice: 2000, amenities: ['WiFi', 'AC', 'TV', 'Bathroom', 'Fridge', 'Tea Maker', 'Sofa'], isActive: true },
  { id: 5, name: 'Suite', code: 'GH-SUITE', baseCapacity: 2, maxCapacity: 4, basePrice: 3500, amenities: ['WiFi', 'AC', 'TV', 'Bathroom', 'Fridge', 'Living Room', 'Balcony'], isActive: true },
];

const statusConfig: Record<string, { color: string; bgColor: string; label: string }> = {
  Available: { color: 'text-success-600', bgColor: 'bg-success-100 dark:bg-success-900/30', label: 'Available' },
  Occupied: { color: 'text-info-600', bgColor: 'bg-info-100 dark:bg-info-900/30', label: 'Occupied' },
  Maintenance: { color: 'text-warning-600', bgColor: 'bg-warning-100 dark:bg-warning-900/30', label: 'Maintenance' },
  Blocked: { color: 'text-error-600', bgColor: 'bg-error-100 dark:bg-error-900/30', label: 'Blocked' },
  Reserved: { color: 'text-primary-600', bgColor: 'bg-primary-100 dark:bg-primary-900/30', label: 'Reserved' },
};

const RoomStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const config = statusConfig[status] || statusConfig.Available;
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium', config.bgColor, config.color)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', config.color.replace('text-', 'bg-'))} />
      {config.label}
    </span>
  );
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

const RoomCard: React.FC<{ room: RoomDto; onClick: () => void }> = ({ room, onClick }) => {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -2 }}
      className="card-hover cursor-pointer"
      onClick={onClick}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">{room.roomNumber}</h3>
            <p className="text-sm text-neutral-500">{room.roomTypeName}</p>
          </div>
          <RoomStatusBadge status={room.status} />
        </div>
        
        <div className="flex items-center gap-4 text-sm text-neutral-600 dark:text-neutral-400 mb-3">
          <span className="flex items-center gap-1">
            <Icons.Building2 className="w-4 h-4" />
            Floor {room.floorNumber}
          </span>
          <span className="flex items-center gap-1">
            <Icons.Users className="w-4 h-4" />
            {room.capacity} {room.capacity === 1 ? 'Guest' : 'Guests'}
          </span>
        </div>
        
        <div className="flex flex-wrap gap-1 mb-3">
          {room.amenities?.slice(0, 4).map((amenity) => (
            <span key={amenity} className="px-2 py-0.5 bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 text-xs rounded">
              {amenity}
            </span>
          ))}
          {(room.amenities?.length || 0) > 4 && (
            <span className="px-2 py-0.5 text-neutral-500 text-xs">
              +{(room.amenities?.length || 0) - 4} more
            </span>
          )}
        </div>
        
        <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-neutral-700">
          <span className="text-lg font-bold text-primary-600">{formatCurrency(room.basePrice)}</span>
          <span className="text-xs text-neutral-500">per night</span>
        </div>
      </div>
    </motion.div>
  );
};

const RoomDetailsModal: React.FC<{ room: RoomDto | null; onClose: () => void }> = ({ room, onClose }) => {
  if (!room) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-100">{room.roomNumber}</h2>
              <p className="text-neutral-500">{room.roomTypeName} • {room.hostelName}</p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors">
              <Icons.X className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <RoomStatusBadge status={room.status} />
            <span className="text-2xl font-bold text-primary-600">{formatCurrency(room.basePrice)}<span className="text-sm font-normal text-neutral-500">/night</span></span>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Floor</p>
              <p className="font-semibold">{room.floorNumber}</p>
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Capacity</p>
              <p className="font-semibold">{room.capacity} {room.capacity === 1 ? 'Guest' : 'Guests'}</p>
            </div>
          </div>
          
          <div>
            <h4 className="font-medium mb-2">Amenities</h4>
            <div className="flex flex-wrap gap-2">
              {room.amenities?.map((amenity) => (
                <span key={amenity} className="inline-flex items-center gap-1 px-3 py-1 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 text-sm rounded-full">
                  <Icons.Check className="w-3 h-3" />
                  {amenity}
                </span>
              ))}
            </div>
          </div>
          
          <div className="flex gap-3 pt-4">
            {room.status === 'Available' && (
              <Button variant="primary" className="flex-1">
                <Icons.CalendarPlus className="w-4 h-4 mr-2" />
                Book Now
              </Button>
            )}
            {room.status === 'Available' && (
              <Button variant="outline">
                <Icons.Ban className="w-4 h-4 mr-2" />
                Block
              </Button>
            )}
            {room.status === 'Blocked' && (
              <Button variant="primary" className="flex-1">
                <Icons.Check className="w-4 h-4 mr-2" />
                Unblock
              </Button>
            )}
            <Button variant="secondary">
              <Icons.Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const StatCard: React.FC<{ title: string; value: number; total: number; color: string }> = ({ title, value, total, color }) => {
  const percentage = total > 0 ? (value / total) * 100 : 0;
  
  return (
    <div className="p-4 bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-neutral-500">{title}</span>
        <span className="text-lg font-bold">{value}</span>
      </div>
      <div className="h-2 bg-neutral-100 dark:bg-neutral-700 rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
};

const HostelCard: React.FC<{ 
  hostel: Hostel; 
  roomCount: { total: number; available: number; occupied: number; maintenance: number };
  onClick: () => void;
}> = ({ hostel, roomCount, onClick }) => {
  const typeColors: Record<string, string> = {
    Boys: 'from-blue-500 to-indigo-600',
    Girls: 'from-pink-500 to-rose-600',
    Guest: 'from-amber-500 to-orange-600',
  };

  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -4, scale: 1.02 }}
      className="bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 overflow-hidden cursor-pointer shadow-sm hover:shadow-lg transition-all"
      onClick={onClick}
    >
      <div className={`h-3 bg-gradient-to-r ${typeColors[hostel.hosteltype] || 'from-slate-500 to-slate-600'}`} />
      <div className="p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white">{hostel.hostelname}</h3>
            <p className="text-sm text-neutral-500">{hostel.hostelcode}</p>
          </div>
          <span className={cn(
            'px-3 py-1 rounded-full text-xs font-medium',
            hostel.hosteltype === 'Boys' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
            hostel.hosteltype === 'Girls' ? 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400' :
            'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
          )}>
            {hostel.hosteltype}
          </span>
        </div>
        
        <div className="grid grid-cols-4 gap-2 mb-4">
          <div className="text-center p-2 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
            <p className="text-lg font-bold text-neutral-900 dark:text-white">{roomCount.total}</p>
            <p className="text-xs text-neutral-500">Total</p>
          </div>
          <div className="text-center p-2 bg-success-50 dark:bg-success-900/20 rounded-lg">
            <p className="text-lg font-bold text-success-600">{roomCount.available}</p>
            <p className="text-xs text-success-600">Available</p>
          </div>
          <div className="text-center p-2 bg-info-50 dark:bg-info-900/20 rounded-lg">
            <p className="text-lg font-bold text-info-600">{roomCount.occupied}</p>
            <p className="text-xs text-info-600">Occupied</p>
          </div>
          <div className="text-center p-2 bg-warning-50 dark:bg-warning-900/20 rounded-lg">
            <p className="text-lg font-bold text-warning-600">{roomCount.maintenance}</p>
            <p className="text-xs text-warning-600">Other</p>
          </div>
        </div>
        
        <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center gap-2 text-sm text-neutral-500">
            <Icons.Building2 className="w-4 h-4" />
            {hostel.totalrooms} Total Capacity
          </div>
          <div className="flex items-center gap-1 text-primary-600 text-sm font-medium">
            View Rooms
            <Icons.ChevronRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </motion.div>
  );
};

const RoomsPage: React.FC = () => {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [_roomTypes, setRoomTypes] = useState<RoomTypeDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedHostel, setSelectedHostel] = useState<Hostel | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<RoomDto | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [hostelTypeFilter, setHostelTypeFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const hostelsRes = await fetch('/api/hostels');
      if (hostelsRes.ok) {
        const hostelsData = await hostelsRes.json();
        setHostels(hostelsData);
      }
      await new Promise(resolve => setTimeout(resolve, 300));
      setRooms(mockRooms);
      setRoomTypes(mockRoomTypes);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredHostels = useMemo(() => {
    return hostels.filter((hostel) => {
      const matchesSearch = hostel.hostelname.toLowerCase().includes(searchQuery.toLowerCase()) ||
        hostel.hostelcode.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = hostelTypeFilter === 'all' || hostel.hosteltype === hostelTypeFilter;
      return matchesSearch && matchesType;
    });
  }, [hostels, searchQuery, hostelTypeFilter]);

  const getRoomCountForHostel = (hostelName: string) => {
    const hostelRooms = rooms.filter(r => r.hostelName === hostelName);
    return {
      total: hostelRooms.length,
      available: hostelRooms.filter(r => r.status === 'Available').length,
      occupied: hostelRooms.filter(r => r.status === 'Occupied').length,
      maintenance: hostelRooms.filter(r => r.status === 'Maintenance' || r.status === 'Blocked').length,
    };
  };

  const filteredRooms = useMemo(() => {
    if (!selectedHostel) return [];
    return rooms.filter((room) => {
      const matchesHostel = room.hostelName === selectedHostel.hostelname;
      const matchesSearch = room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        room.roomTypeName?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || room.status === statusFilter;
      return matchesHostel && matchesSearch && matchesStatus;
    });
  }, [rooms, selectedHostel, searchQuery, statusFilter]);

  const paginatedRooms = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRooms.slice(start, start + pageSize);
  }, [filteredRooms, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredRooms.length / pageSize);

  const stats = useMemo(() => {
    const hostelRooms = selectedHostel ? rooms.filter(r => r.hostelName === selectedHostel.hostelname) : rooms;
    return {
      total: hostelRooms.length,
      available: hostelRooms.filter(r => r.status === 'Available').length,
      occupied: hostelRooms.filter(r => r.status === 'Occupied').length,
      maintenance: hostelRooms.filter(r => r.status === 'Maintenance').length,
      blocked: hostelRooms.filter(r => r.status === 'Blocked').length,
    };
  }, [rooms, selectedHostel]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (selectedHostel) {
    return (
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
        <PageHeader
          title={
            <div className="flex items-center gap-3">
              <button 
                onClick={() => {
                  setSelectedHostel(null);
                  setSearchQuery('');
                  setStatusFilter('all');
                  setCurrentPage(1);
                }}
                className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <Icons.ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <span className="text-neutral-900 dark:text-white">{selectedHostel.hostelname}</span>
                <p className="text-sm font-normal text-neutral-500">{selectedHostel.hostelcode} • {selectedHostel.hosteltype}</p>
              </div>
            </div>
          }
          actions={
            <div className="flex items-center gap-3">
              <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />}>
                Export
              </Button>
              <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
                Add Room
              </Button>
            </div>
          }
        />

        <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard title="Available" value={stats.available} total={stats.total} color="bg-success-500" />
          <StatCard title="Occupied" value={stats.occupied} total={stats.total} color="bg-info-500" />
          <StatCard title="Maintenance" value={stats.maintenance} total={stats.total} color="bg-warning-500" />
          <StatCard title="Blocked" value={stats.blocked} total={stats.total} color="bg-error-500" />
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="py-4">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <SearchInput
                    placeholder="Search rooms..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                
                <div className="flex gap-3">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="input min-w-[150px]"
                  >
                    <option value="all">All Status</option>
                    <option value="Available">Available</option>
                    <option value="Occupied">Occupied</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Blocked">Blocked</option>
                  </select>
                  
                  <div className="flex border border-neutral-200 dark:border-neutral-700 rounded-lg overflow-hidden">
                    <button
                      onClick={() => setViewMode('grid')}
                      className={cn(
                        'p-2.5 transition-colors',
                        viewMode === 'grid' ? 'bg-primary-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      )}
                    >
                      <Icons.LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setViewMode('list')}
                      className={cn(
                        'p-2.5 transition-colors',
                        viewMode === 'list' ? 'bg-primary-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      )}
                    >
                      <Icons.List className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {filteredRooms.length === 0 ? (
          <EmptyState
            icon={<Icons.DoorOpen className="w-full h-full" />}
            title="No rooms found"
            description="Try adjusting your filters or add a new room"
            action={
              <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
                Add Room
              </Button>
            }
          />
        ) : viewMode === 'grid' ? (
          <motion.div variants={containerVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paginatedRooms.map((room) => (
              <RoomCard key={room.id} room={room} onClick={() => setSelectedRoom(room)} />
            ))}
          </motion.div>
        ) : (
          <motion.div variants={itemVariants}>
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-neutral-50 dark:bg-neutral-800">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Room</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Floor</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Capacity</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Amenities</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Price</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">Status</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                    {paginatedRooms.map((room) => (
                      <tr key={room.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer" onClick={() => setSelectedRoom(room)}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-neutral-900 dark:text-white">{room.roomNumber}</p>
                          <p className="text-xs text-neutral-500">{room.roomTypeName}</p>
                        </td>
                        <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">Floor {room.floorNumber}</td>
                        <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">{room.capacity} Guest{room.capacity > 1 ? 's' : ''}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {room.amenities?.slice(0, 3).map((a) => (
                              <span key={a} className="px-2 py-0.5 bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 text-xs rounded">{a}</span>
                            ))}
                            {(room.amenities?.length || 0) > 3 && <span className="text-xs text-neutral-500">+{(room.amenities?.length || 0) - 3}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-primary-600">{formatCurrency(room.basePrice)}</td>
                        <td className="px-4 py-3"><RoomStatusBadge status={room.status} /></td>
                        <td className="px-4 py-3">
                          <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setSelectedRoom(room); }}>
                            <Icons.Eye className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </motion.div>
        )}

        {totalPages > 1 && (
          <motion.div variants={itemVariants} className="flex justify-center">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </motion.div>
        )}

        <AnimatePresence>
          {selectedRoom && (
            <RoomDetailsModal room={selectedRoom} onClose={() => setSelectedRoom(null)} />
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="Room Management"
        description="Select a hostel to view and manage its rooms"
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />}>
              Export All
            </Button>
            <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
              Add Hostel
            </Button>
          </div>
        }
      />

      <motion.div variants={itemVariants}>
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <SearchInput
                  placeholder="Search hostels..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              <div className="flex gap-3">
                <select
                  value={hostelTypeFilter}
                  onChange={(e) => setHostelTypeFilter(e.target.value)}
                  className="input min-w-[150px]"
                >
                  <option value="all">All Types</option>
                  <option value="Boys">Boys Hostels</option>
                  <option value="Girls">Girls Hostels</option>
                  <option value="Guest">Guest Houses</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {filteredHostels.length === 0 ? (
        <EmptyState
          icon={<Icons.Building2 className="w-full h-full" />}
          title="No hostels found"
          description="Try adjusting your search or filters"
        />
      ) : (
        <motion.div variants={containerVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHostels.map((hostel) => (
            <HostelCard
              key={hostel.hostelid}
              hostel={hostel}
              roomCount={getRoomCountForHostel(hostel.hostelname)}
              onClick={() => {
                setSelectedHostel(hostel);
                setSearchQuery('');
                setCurrentPage(1);
              }}
            />
          ))}
        </motion.div>
      )}
    </motion.div>
  );
};

export default RoomsPage;
