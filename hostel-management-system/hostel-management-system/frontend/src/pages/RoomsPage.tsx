import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Card, CardContent, Button, SearchInput,
  PageHeader, Spinner, EmptyState, Pagination, cn, Icons
} from '../components/ui';
import { RoomDto } from '../services/api';
import { useAuthStore } from '../store';
import { authFetch } from '../utils/authFetch';
import toast from 'react-hot-toast';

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

interface RoomAmenity {
  id: string;
  code: string;
  name: string;
  icon: string | null;
}

const RoomDetailsModal: React.FC<{
  room: RoomDto | null;
  onClose: () => void;
  onUpdate?: () => void;
}> = ({ room, onClose, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [availableAmenities, setAvailableAmenities] = useState<RoomAmenity[]>([]);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingAmenities, setLoadingAmenities] = useState(false);
  
  // Editable fields
  const [editFloor, setEditFloor] = useState<number>(0);
  const [editCapacity, setEditCapacity] = useState<number>(1);
  const [editDescription, setEditDescription] = useState<string>('');
  const [editRate, setEditRate] = useState<number>(0);

  // Fetch room amenities from API
  useEffect(() => {
    if (room) {
      fetchRoomAmenities();
      // Initialize all editable fields from room data
      setSelectedAmenities(room.amenities || []);
      setEditFloor(room.floorNumber || 0);
      setEditCapacity(room.capacity || 1);
      setEditDescription(room.description || '');
      setEditRate(room.basePrice || 0);
    }
  }, [room]);

  const fetchRoomAmenities = async () => {
    setLoadingAmenities(true);
    try {
      const response = await authFetch('/api/v1/amenities/category/Room');
      const data = await response.json();
      if (data.success) {
        setAvailableAmenities(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch amenities:', error);
    } finally {
      setLoadingAmenities(false);
    }
  };

  const toggleAmenity = (amenityName: string) => {
    setSelectedAmenities(prev => 
      prev.includes(amenityName)
        ? prev.filter(a => a !== amenityName)
        : [...prev, amenityName]
    );
  };

  const handleSaveRoom = async () => {
    if (!room) return;
    setSaving(true);
    try {
      // Update room details
      const roomResponse = await authFetch(`/api/v1/rooms/${room.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          floor: editFloor,
          bedCount: editCapacity,
          dailyRate: editRate || null,
          description: editDescription || null
        }),
      });
      
      // Update amenities
      const amenitiesResponse = await authFetch(`/api/v1/rooms/${room.id}/amenities`, {
        method: 'PUT',
        body: JSON.stringify({ amenities: selectedAmenities }),
      });
      
      const roomData = await roomResponse.json();
      const amenitiesData = await amenitiesResponse.json();
      
      if (roomData.success && amenitiesData.success) {
        toast.success('Room updated successfully');
        setIsEditing(false);
        onUpdate?.();
      } else {
        toast.error(roomData.message || amenitiesData.message || 'Failed to update room');
      }
    } catch (error) {
      console.error('Failed to save room:', error);
      toast.error('Failed to update room');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    // Reset all fields to original values
    if (room) {
      setSelectedAmenities(room.amenities || []);
      setEditFloor(room.floorNumber || 0);
      setEditCapacity(room.capacity || 1);
      setEditDescription(room.description || '');
      setEditRate(room.basePrice || 0);
    }
  };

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
            <div className="flex items-center gap-2">
              {!isEditing ? (
                <button 
                  onClick={() => setIsEditing(true)}
                  className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors text-primary-600"
                  title="Edit Room"
                >
                  <Icons.Pencil className="w-5 h-5" />
                </button>
              ) : (
                <>
                  <button 
                    onClick={handleCancelEdit}
                    className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors text-neutral-500"
                    title="Cancel"
                  >
                    <Icons.X className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={handleSaveRoom}
                    disabled={saving}
                    className="p-2 hover:bg-primary-100 dark:hover:bg-primary-900/30 rounded-lg transition-colors text-primary-600"
                    title="Save"
                  >
                    {saving ? <Icons.Loader2 className="w-5 h-5 animate-spin" /> : <Icons.Check className="w-5 h-5" />}
                  </button>
                </>
              )}
              <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors">
                <Icons.X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
        
        <div className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <RoomStatusBadge status={room.status} />
            {isEditing ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-neutral-500">Rate/Night:</span>
                <input
                  type="number"
                  value={editRate}
                  onChange={(e) => setEditRate(parseFloat(e.target.value) || 0)}
                  min={0}
                  step={50}
                  className="w-28 font-semibold bg-white dark:bg-neutral-600 border border-neutral-300 dark:border-neutral-500 rounded px-2 py-1 text-primary-600 text-right"
                />
              </div>
            ) : (
              <span className="text-2xl font-bold text-primary-600">{formatCurrency(room.basePrice)}<span className="text-sm font-normal text-neutral-500">/night</span></span>
            )}
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Floor</p>
              {isEditing ? (
                <input
                  type="number"
                  value={editFloor}
                  onChange={(e) => setEditFloor(parseInt(e.target.value) || 0)}
                  className="w-full font-semibold bg-white dark:bg-neutral-600 border border-neutral-300 dark:border-neutral-500 rounded px-2 py-1 text-neutral-900 dark:text-white"
                  min={0}
                />
              ) : (
                <p className="font-semibold">{room.floorNumber}</p>
              )}
            </div>
            <div className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
              <p className="text-xs text-neutral-500 mb-1">Capacity</p>
              {isEditing ? (
                <input
                  type="number"
                  value={editCapacity}
                  onChange={(e) => setEditCapacity(parseInt(e.target.value) || 1)}
                  className="w-full font-semibold bg-white dark:bg-neutral-600 border border-neutral-300 dark:border-neutral-500 rounded px-2 py-1 text-neutral-900 dark:text-white"
                  min={1}
                  max={10}
                />
              ) : (
                <p className="font-semibold">{room.capacity} {room.capacity === 1 ? 'Guest' : 'Guests'}</p>
              )}
            </div>
          </div>

          {isEditing && (
            <div>
              <p className="text-xs text-neutral-500 mb-1">Description</p>
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Room description (optional)"
                className="w-full bg-white dark:bg-neutral-600 border border-neutral-300 dark:border-neutral-500 rounded-lg px-3 py-2 text-neutral-900 dark:text-white text-sm"
                rows={2}
              />
            </div>
          )}
          
          <div>
            <h4 className="font-medium mb-3">Amenities</h4>
            
            {isEditing ? (
              <div className="space-y-2">
                {loadingAmenities ? (
                  <div className="flex items-center justify-center py-4">
                    <Icons.Loader2 className="w-5 h-5 animate-spin text-neutral-400" />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableAmenities.map((amenity) => {
                      const isSelected = selectedAmenities.includes(amenity.name);
                      return (
                        <button
                          key={amenity.id}
                          onClick={() => toggleAmenity(amenity.name)}
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all',
                            isSelected
                              ? 'bg-primary-600 text-white'
                              : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-600'
                          )}
                        >
                          {isSelected && <Icons.Check className="w-3.5 h-3.5" />}
                          {amenity.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedAmenities.length > 0 ? (
                  selectedAmenities.map((amenity) => (
                    <span key={amenity} className="inline-flex items-center gap-1 px-3 py-1 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 text-sm rounded-full">
                      <Icons.Check className="w-3 h-3" />
                      {amenity}
                    </span>
                  ))
                ) : (
                  <p className="text-sm text-neutral-500">No amenities assigned</p>
                )}
              </div>
            )}
          </div>
          
          {!isEditing && (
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
            </div>
          )}

          {isEditing && (
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1" onClick={handleCancelEdit}>
                Cancel
              </Button>
              <Button variant="primary" className="flex-1" onClick={handleSaveRoom} disabled={saving}>
                {saving ? <Icons.Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Icons.Check className="w-4 h-4 mr-2" />}
                Save Changes
              </Button>
            </div>
          )}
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

interface RoomType {
  id: string;
  code: string;
  name: string;
  maxOccupancy: number;
  basePrice: number;
}

const AddRoomModal: React.FC<{
  hostel: Hostel;
  onClose: () => void;
  onCreated: () => void;
}> = ({ hostel, onClose, onCreated }) => {
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    roomNumber: '',
    roomTypeId: '',
    floor: 1,
    bedCount: 1,
    dailyRate: 0,
    block: '',
  });

  useEffect(() => {
    authFetch('/api/v1/rooms/types')
      .then(r => r.json())
      .then(data => {
        const types = data?.data || [];
        setRoomTypes(types);
        if (types.length > 0) {
          setForm(f => ({ ...f, roomTypeId: types[0].id, bedCount: types[0].maxOccupancy, dailyRate: types[0].basePrice || 0 }));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleTypeChange = (typeId: string) => {
    const rt = roomTypes.find(t => t.id === typeId);
    setForm(f => ({ ...f, roomTypeId: typeId, bedCount: rt?.maxOccupancy || 1, dailyRate: rt?.basePrice || 0 }));
  };

  const handleSubmit = async () => {
    if (!form.roomNumber.trim() || !form.roomTypeId) {
      toast.error('Room number and type are required');
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch('/api/v1/rooms', {
        method: 'POST',
        body: JSON.stringify({
          hostelId: hostel.hostelid,
          roomTypeId: form.roomTypeId,
          roomNumber: form.roomNumber.trim(),
          floor: form.floor,
          block: form.block || null,
          bedCount: form.bedCount,
          dailyRate: form.dailyRate || null,
          isReservedForWarden: false,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Room ${form.roomNumber} created`);
        onCreated();
        onClose();
      } else {
        toast.error(data.message || 'Failed to create room');
      }
    } catch {
      toast.error('Failed to create room');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-md w-full"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white">Add Room</h2>
            <p className="text-sm text-neutral-500">{hostel.hostelname}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg">
            <Icons.X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          {loading ? (
            <div className="flex justify-center py-8"><Spinner size="lg" /></div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Room Number *</label>
                <input
                  type="text"
                  value={form.roomNumber}
                  onChange={e => setForm(f => ({ ...f, roomNumber: e.target.value }))}
                  placeholder="e.g., 101, A-201"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Room Type *</label>
                <select
                  value={form.roomTypeId}
                  onChange={e => handleTypeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                >
                  {roomTypes.map(rt => (
                    <option key={rt.id} value={rt.id}>{rt.name} (max {rt.maxOccupancy})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Floor</label>
                  <input
                    type="number"
                    value={form.floor}
                    onChange={e => setForm(f => ({ ...f, floor: parseInt(e.target.value) || 0 }))}
                    min={0}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Bed Count</label>
                  <input
                    type="number"
                    value={form.bedCount}
                    onChange={e => setForm(f => ({ ...f, bedCount: parseInt(e.target.value) || 1 }))}
                    min={1}
                    max={10}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Rate/Night</label>
                  <input
                    type="number"
                    value={form.dailyRate}
                    onChange={e => setForm(f => ({ ...f, dailyRate: parseFloat(e.target.value) || 0 }))}
                    min={0}
                    step={50}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">Block</label>
                <input
                  type="text"
                  value={form.block}
                  onChange={e => setForm(f => ({ ...f, block: e.target.value }))}
                  placeholder="e.g., A, B, Main"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
                <Button variant="primary" className="flex-1" onClick={handleSubmit} disabled={saving}>
                  {saving ? <><Icons.Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</> : <><Icons.Plus className="w-4 h-4 mr-2" /> Create Room</>}
                </Button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};

interface RoomStats {
  hostelid: string;
  hostelname: string;
  total: number;
  available: number;
  occupied: number;
  other: number;
}

const RoomsPage: React.FC = () => {
  const { user, hasAnyRole } = useAuthStore();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [roomStats, setRoomStats] = useState<RoomStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedHostel, setSelectedHostel] = useState<Hostel | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<RoomDto | null>(null);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [capacityFilter, setCapacityFilter] = useState<string>('all');
  const [hostelTypeFilter, setHostelTypeFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const isWarden = hasAnyRole(['WARDEN', 'CARETAKER']);
  const userHostelId = isWarden ? user?.hostelId : null;

  useEffect(() => {
    loadData();
  }, [userHostelId]);

  useEffect(() => {
    if (selectedHostel) {
      loadRoomsForHostel(selectedHostel.hostelid);
    }
  }, [selectedHostel]);

  // Keep selectedRoom in sync with rooms array after reload
  useEffect(() => {
    if (selectedRoom) {
      const updated = rooms.find(r => r.id === selectedRoom.id);
      if (updated) {
        setSelectedRoom(updated);
      }
    }
  }, [rooms]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const hostelsRes = await authFetch('/api/v1/hostels?pageSize=100');

      if (hostelsRes.ok) {
        const hostelsResponse = await hostelsRes.json();
        // API returns { success, data: [...] } with pagination
        const hostelsData = hostelsResponse.data?.items || hostelsResponse.data || [];

        // Map API properties to expected interface - handle both camelCase and PascalCase
        const mappedHostels: Hostel[] = hostelsData.map((h: any) => ({
          hostelid: h.id || h.Id || h.hostelid,
          hostelcode: h.code || h.Code || h.hostelCode || h.hostelcode || '',
          hostelname: h.name || h.Name || h.hostelName || h.hostelname || 'Unnamed Hostel',
          hosteltype: h.type || h.Type || h.hostelType || h.hosteltype || 'Guest',
          totalrooms: h.totalRooms || h.TotalRooms || h.totalrooms || 0,
          description: h.description || h.Description || '',
        }));

        if (userHostelId) {
          const userHostel = mappedHostels.find((h: Hostel) => h.hostelid === userHostelId);
          if (userHostel) {
            setHostels([userHostel]);
            setSelectedHostel(userHostel);
          }
        } else {
          setHostels(mappedHostels);
        }

        // Generate stats from hostels data (since /rooms/stats endpoint doesn't exist)
        const stats: RoomStats[] = mappedHostels.map((h: Hostel) => ({
          hostelid: h.hostelid,
          hostelname: h.hostelname,
          total: h.totalrooms,
          available: Math.floor(h.totalrooms * 0.6), // Mock: 60% available
          occupied: Math.floor(h.totalrooms * 0.35), // Mock: 35% occupied
          other: Math.floor(h.totalrooms * 0.05), // Mock: 5% maintenance/other
        }));

        if (userHostelId) {
          setRoomStats(stats.filter((s: RoomStats) => s.hostelid === userHostelId));
        } else {
          setRoomStats(stats);
        }
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadRoomsForHostel = async (hostelId: string) => {
    try {
      const res = await authFetch(`/api/v1/rooms?hostelId=${hostelId}&pageSize=100`);
      if (res.ok) {
        const response = await res.json();
        // API returns { success, data: { items: [...] } } or { items: [...] }
        const data = response.data?.items || response.items || response.data || [];

        const mappedRooms: RoomDto[] = data.map((r: any) => ({
          id: r.id || r.roomid,
          roomNumber: r.roomNumber || r.roomnumber,
          hostelId: r.hostelId || r.hostelid || r.hostel?.id,
          hostelName: r.hostelName || r.hostelname || r.hostel?.name || r.Hostel?.Name || '',
          roomTypeId: r.roomTypeId || r.roomtypeid,
          roomTypeName: r.roomType?.typeName || r.roomType?.name || r.RoomType?.Name || r.roomTypeName || r.roomtypename || 'Standard',
          floorNumber: Number(r.floorNumber || r.floornumber || r.floor) || 1,
          capacity: Number(r.bedCount || r.bedcount) || 2,
          status: r.status || r.Status || 'Available',
          amenities: r.amenities ? (Array.isArray(r.amenities) ? r.amenities : r.amenities.split(',').map((a: string) => a.trim())) : ['WiFi', 'AC'],
          basePrice: parseFloat(r.dailyRate ?? r.roomType?.basePrice) || 0,
          isActive: r.isActive ?? r.isactive ?? true,
        }));
        setRooms(mappedRooms);

        // Update roomStats with real data from actual rooms
        setRoomStats(prev => {
          const realStat: RoomStats = {
            hostelid: hostelId,
            hostelname: mappedRooms[0]?.hostelName || prev.find(s => s.hostelid === hostelId)?.hostelname || '',
            total: mappedRooms.length,
            available: mappedRooms.filter(r => r.status === 'Available').length,
            occupied: mappedRooms.filter(r => r.status === 'Occupied').length,
            other: mappedRooms.filter(r => r.status !== 'Available' && r.status !== 'Occupied').length,
          };
          const existing = prev.findIndex(s => s.hostelid === hostelId);
          if (existing >= 0) {
            const updated = [...prev];
            updated[existing] = realStat;
            return updated;
          }
          return [...prev, realStat];
        });
      }
    } catch (error) {
      console.error('Failed to load rooms:', error);
    }
  };

  const filteredHostels = useMemo(() => {
    return hostels.filter((hostel) => {
      const matchesSearch = (hostel.hostelname || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (hostel.hostelcode || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = hostelTypeFilter === 'all' || hostel.hosteltype === hostelTypeFilter;
      return matchesSearch && matchesType;
    });
  }, [hostels, searchQuery, hostelTypeFilter]);

  const getRoomCountForHostel = (hostelId: string) => {
    const stats = roomStats.find(s => s.hostelid === hostelId);
    return {
      total: stats ? Number(stats.total) : 0,
      available: stats ? Number(stats.available) : 0,
      occupied: stats ? Number(stats.occupied) : 0,
      maintenance: stats ? Number(stats.other) : 0,
    };
  };

  const availableFloors = useMemo(() => {
    const floors = [...new Set(rooms.map(r => r.floorNumber))].sort((a, b) => a - b);
    return floors;
  }, [rooms]);

  const availableCapacities = useMemo(() => {
    const caps = [...new Set(rooms.map(r => r.capacity))].sort((a, b) => a - b);
    return caps;
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    if (!selectedHostel) return [];
    return rooms.filter((room) => {
      const matchesSearch = (room.roomNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (room.roomTypeName || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || room.status === statusFilter;
      const matchesFloor = floorFilter === 'all' || room.floorNumber === parseInt(floorFilter);
      const matchesCapacity = capacityFilter === 'all' || room.capacity === parseInt(capacityFilter);
      return matchesSearch && matchesStatus && matchesFloor && matchesCapacity;
    });
  }, [rooms, selectedHostel, searchQuery, statusFilter, floorFilter, capacityFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, floorFilter, capacityFilter, selectedHostel]);

  const paginatedRooms = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRooms.slice(start, start + pageSize);
  }, [filteredRooms, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredRooms.length / pageSize);

  const stats = useMemo(() => {
    // When a hostel is selected, rooms are already filtered for that hostel via the API call
    // So just count from all rooms in state
    const hostelRooms = rooms;
    return {
      total: hostelRooms.length,
      available: hostelRooms.filter(r => r.status === 'Available').length,
      occupied: hostelRooms.filter(r => r.status === 'Occupied').length,
      maintenance: hostelRooms.filter(r => r.status === 'Maintenance').length,
      blocked: hostelRooms.filter(r => r.status === 'Blocked').length,
    };
  }, [rooms]);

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
                  setFloorFilter('all');
                  setCapacityFilter('all');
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
              <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />} onClick={() => setShowAddRoom(true)}>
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
              <div className="flex items-center gap-3">
                  <div className="flex-[3]">
                    <SearchInput
                      placeholder="Search rooms..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="input h-10 flex-[2]"
                  >
                    <option value="all">All Status</option>
                    <option value="Available">Available</option>
                    <option value="Occupied">Occupied</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Blocked">Blocked</option>
                  </select>

                  <select
                    value={floorFilter}
                    onChange={(e) => setFloorFilter(e.target.value)}
                    className="input h-10 flex-[2]"
                  >
                    <option value="all">All Floors</option>
                    {availableFloors.map((floor) => (
                      <option key={floor} value={floor}>Floor {floor}</option>
                    ))}
                  </select>

                  <select
                    value={capacityFilter}
                    onChange={(e) => setCapacityFilter(e.target.value)}
                    className="input h-10 flex-[2]"
                  >
                    <option value="all">All Capacities</option>
                    {availableCapacities.map((cap) => (
                      <option key={cap} value={cap}>{cap} {cap === 1 ? 'Guest' : 'Guests'}</option>
                    ))}
                  </select>

                  <div className="flex-shrink-0 flex border border-neutral-200 dark:border-neutral-700 rounded-lg overflow-hidden h-10">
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
            </CardContent>
          </Card>
        </motion.div>

        {filteredRooms.length === 0 ? (
          <EmptyState
            icon={<Icons.DoorOpen className="w-full h-full" />}
            title="No rooms found"
            description="Try adjusting your filters or add a new room"
            action={
              <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />} onClick={() => setShowAddRoom(true)}>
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
            <RoomDetailsModal
              room={selectedRoom}
              onClose={() => setSelectedRoom(null)}
              onUpdate={() => selectedHostel && loadRoomsForHostel(selectedHostel.hostelid)}
            />
          )}
        </AnimatePresence>

        {showAddRoom && selectedHostel && (
          <AddRoomModal
            hostel={selectedHostel}
            onClose={() => setShowAddRoom(false)}
            onCreated={() => loadRoomsForHostel(selectedHostel.hostelid)}
          />
        )}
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
            <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />} onClick={() => toast('Select a hostel first, then add rooms from within it.', { icon: '👆' })}>
              Add Room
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHostels.map((hostel) => (
            <HostelCard
              key={hostel.hostelid}
              hostel={hostel}
              roomCount={getRoomCountForHostel(hostel.hostelid)}
              onClick={() => {
                setSelectedHostel(hostel);
                setSearchQuery('');
                setCurrentPage(1);
              }}
            />
          ))}
        </div>
      )}
    </motion.div>
  );
};

export default RoomsPage;
