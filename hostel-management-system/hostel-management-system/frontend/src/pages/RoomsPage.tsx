import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Card, CardContent, Button, SearchInput,
  PageHeader, Spinner, EmptyState, Pagination, cn, Icons
} from '../components/ui';
import { RoomDto } from '../services/api';
import { HostelBuilding, HostelFloor } from '../types/hostel';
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
  Facility: { color: 'text-violet-600', bgColor: 'bg-violet-100 dark:bg-violet-900/30', label: 'Facility' },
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

const formatFloor = (floorNumber: number) =>
  floorNumber === 0 ? 'Ground Floor' : `Floor ${floorNumber}`;

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

const RoomCard: React.FC<{ room: RoomDto; onClick: () => void }> = ({ room, onClick }) => {
  const isFacility = room.roomCategory === 'Facility';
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
          {isFacility ? <RoomStatusBadge status="Facility" /> : <RoomStatusBadge status={room.status} />}
        </div>

        <div className="flex items-center gap-4 text-sm text-neutral-600 dark:text-neutral-400 mb-3">
          <span className="flex items-center gap-1">
            <Icons.Building2 className="w-4 h-4" />
            {formatFloor(room.floorNumber)}
          </span>
          <span className="flex items-center gap-1">
            <Icons.Users className="w-4 h-4" />
            {isFacility ? `Capacity: ${room.capacity}` : `${room.capacity} ${room.capacity === 1 ? 'Guest' : 'Guests'}`}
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

        {!isFacility && (
          <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-neutral-700">
            <span className="text-lg font-bold text-primary-600">{formatCurrency(room.basePrice)}</span>
            <span className="text-xs text-neutral-500">per night</span>
          </div>
        )}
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

const RoomModal: React.FC<{
  mode: 'create' | 'edit';
  hostel: Hostel;
  building: HostelBuilding;
  floor: HostelFloor;
  existingRooms: RoomDto[];
  room?: RoomDto | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ mode, hostel, building, floor, existingRooms, room, onClose, onSaved }) => {
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [availableAmenities, setAvailableAmenities] = useState<RoomAmenity[]>([]);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isEditing, setIsEditing] = useState(mode === 'create');
  const [activeTab, setActiveTab] = useState<'info' | 'bookings' | 'activity'>('info');
  const [bookings, setBookings] = useState<any[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [activity, setActivity] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [roomCategory, setRoomCategory] = useState<'Bookable' | 'Facility'>(room?.roomCategory || 'Bookable');

  const isCreate = mode === 'create' || isDuplicating;
  const isFacility = roomCategory === 'Facility';

  const [form, setForm] = useState(() => ({
    roomNumber: isCreate
      ? generateRoomNumber(hostel.hostelcode, building.buildingCode, floor.floorNumber, existingRooms, building.id)
      : room?.roomNumber || '',
    roomTypeId: '',
    bedCount: room?.capacity || 1,
    dailyRate: room?.basePrice || 0,
    status: room?.status || 'Available',
    description: room?.description || '',
  }));

  useEffect(() => {
    const load = async () => {
      try {
        const [typesRes, amenitiesRes] = await Promise.all([
          authFetch('/api/v1/rooms/types'),
          authFetch('/api/v1/amenities/category/Room'),
        ]);
        const typesData = await typesRes.json();
        const amenitiesData = await amenitiesRes.json();

        const types: RoomType[] = Array.isArray(typesData) ? typesData : (typesData?.data || []);
        setRoomTypes(types);

        if (amenitiesData.success) {
          setAvailableAmenities(amenitiesData.data);
        }

        if (isCreate && types.length > 0) {
          const bookableTypes = types.filter(t => !t.isFacilityType);
          const firstType = bookableTypes.length > 0 ? bookableTypes[0] : types[0];
          setForm(f => ({ ...f, roomTypeId: firstType.id, bedCount: firstType.maxOccupancy, dailyRate: firstType.basePrice || 0 }));
        }

        if (!isCreate && room) {
          // Reconcile stored amenity names against current available names
          const availNames = amenitiesData.success ? (amenitiesData.data as RoomAmenity[]).map(a => a.name) : [];
          const reconciled = (room.amenities || []).filter(name => availNames.includes(name));
          setSelectedAmenities(reconciled);
          const matchingType = types.find((t) => t.name === room.roomTypeName);
          if (matchingType) {
            setForm(f => ({ ...f, roomTypeId: matchingType.id }));
          } else if (types.length > 0) {
            setForm(f => ({ ...f, roomTypeId: types[0].id }));
          }
        }
      } catch (error) {
        console.error('Failed to load data:', error);
        toast.error('Failed to load room data');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (activeTab === 'bookings' && room && bookings.length === 0 && !bookingsLoading) {
      setBookingsLoading(true);
      authFetch(`/api/v1/rooms/${room.id}/bookings`)
        .then(res => res.json())
        .then(data => { if (data.success) setBookings(data.data); })
        .catch(() => toast.error('Failed to load booking history'))
        .finally(() => setBookingsLoading(false));
    }
    if (activeTab === 'activity' && room && activity.length === 0 && !activityLoading) {
      setActivityLoading(true);
      authFetch(`/api/v1/rooms/${room.id}/activity`)
        .then(res => res.json())
        .then(data => { if (data.success) setActivity(data.data); })
        .catch(() => toast.error('Failed to load activity log'))
        .finally(() => setActivityLoading(false));
    }
  }, [activeTab]);

  const handleTypeChange = (typeId: string) => {
    const rt = roomTypes.find(t => t.id === typeId);
    if (isCreate) {
      setForm(f => ({ ...f, roomTypeId: typeId, bedCount: rt?.maxOccupancy || f.bedCount, dailyRate: rt?.basePrice || f.dailyRate }));
    } else {
      setForm(f => ({ ...f, roomTypeId: typeId }));
    }
  };

  const toggleAmenity = (amenityName: string) => {
    setSelectedAmenities(prev =>
      prev.includes(amenityName)
        ? prev.filter(a => a !== amenityName)
        : [...prev, amenityName]
    );
  };

  const handleSubmit = async () => {
    if (!form.roomTypeId) {
      toast.error('Room type is required');
      return;
    }
    if (isCreate && !form.roomNumber.trim()) {
      toast.error('Room number is required');
      return;
    }
    if (!Number.isFinite(form.bedCount) || form.bedCount < 1) {
      toast.error('Bed count must be at least 1');
      return;
    }
    if (!isFacility && form.dailyRate != null && form.dailyRate < 0) {
      toast.error('Daily rate cannot be negative');
      return;
    }
    setSaving(true);
    try {
      if (isCreate) {
        const res = await authFetch('/api/v1/rooms', {
          method: 'POST',
          body: JSON.stringify({
            hostelId: hostel.hostelid,
            buildingId: building.id,
            roomTypeId: form.roomTypeId,
            roomNumber: form.roomNumber.trim(),
            floor: floor.floorNumber,
            block: building.buildingName || null,
            bedCount: form.bedCount,
            dailyRate: isFacility ? 0 : (form.dailyRate || null),
            description: form.description || null,
            isReservedForWarden: false,
            roomCategory,
          }),
        });
        const data = await res.json();
        if (data.success) {
          if (selectedAmenities.length > 0 && data.data?.id) {
            await authFetch(`/api/v1/rooms/${data.data.id}/amenities`, {
              method: 'PUT',
              body: JSON.stringify({ amenities: selectedAmenities }),
            });
          }
          toast.success(`${isFacility ? 'Facility' : 'Room'} ${form.roomNumber} created`);
          onSaved();
          onClose();
        } else {
          toast.error(data.message || 'Failed to create room');
        }
      } else {
        const [roomRes, amenitiesRes] = await Promise.all([
          authFetch(`/api/v1/rooms/${room!.id}`, {
            method: 'PUT',
            body: JSON.stringify({
              floor: floor.floorNumber,
              bedCount: form.bedCount,
              dailyRate: isFacility ? 0 : (form.dailyRate || null),
              status: form.status,
              description: form.description || null,
              roomCategory,
            }),
          }),
          authFetch(`/api/v1/rooms/${room!.id}/amenities`, {
            method: 'PUT',
            body: JSON.stringify({ amenities: selectedAmenities }),
          }),
        ]);
        const roomData = await roomRes.json();
        const amenitiesData = await amenitiesRes.json();
        if (roomData.success && amenitiesData.success) {
          toast.success('Room updated successfully');
          onSaved();
          onClose();
        } else {
          toast.error(roomData.message || amenitiesData.message || 'Failed to update room');
        }
      }
    } catch (error) {
      console.error('Failed to save room:', error);
      toast.error(isCreate ? 'Failed to create room' : 'Failed to update room');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!room) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/v1/rooms/${room.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success(`Room ${room.roomNumber} deleted`);
        onSaved();
        onClose();
      } else {
        toast.error(data.message || 'Failed to delete room');
      }
    } catch {
      toast.error('Failed to delete room');
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleDuplicate = () => {
    const newRoomNumber = generateRoomNumber(hostel.hostelcode, building.buildingCode, floor.floorNumber, existingRooms, building.id);
    setForm(f => ({ ...f, roomNumber: newRoomNumber, status: 'Available' }));
    setIsDuplicating(true);
    setActiveTab('info');
  };

  const floorLabel = floor.floorName || (floor.floorNumber === 0 ? 'Ground Floor' : `Floor ${floor.floorNumber}`);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-neutral-900 dark:text-white">
              {isDuplicating ? `Duplicate ${isFacility ? 'Facility' : 'Room'}` : isCreate ? `Add ${isFacility ? 'Facility' : 'Room'}` : isEditing ? `Edit ${isFacility ? 'Facility' : 'Room'}` : room?.roomNumber || (isFacility ? 'Facility' : 'Room')}
            </h2>
            <p className="text-xs text-neutral-500">
              {hostel.hostelname} &rsaquo; {building.buildingName} &rsaquo; {floorLabel}
            </p>
          </div>
          <div className="flex items-center gap-0.5">
            {mode === 'edit' && !isDuplicating && !isEditing && (
              <button
                type="button"
                onClick={() => { setIsEditing(true); setActiveTab('info'); }}
                className="p-1.5 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg transition-colors text-primary-600"
                title="Edit room"
              >
                <Icons.Pencil className="w-4 h-4" />
              </button>
            )}
            {mode === 'edit' && !isDuplicating && (
              <>
                <button
                  type="button"
                  onClick={handleDuplicate}
                  className="p-1.5 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg transition-colors text-primary-600"
                  title="Duplicate room"
                >
                  <Icons.Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors text-red-500"
                  title="Delete room"
                >
                  <Icons.Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button onClick={onClose} className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg">
              <Icons.X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3">
          {loading ? (
            <div className="flex justify-center py-8"><Spinner size="lg" /></div>
          ) : (
            <>
              {/* View mode (read-only) */}
              {!isEditing && !isCreate ? (
                <>
                  {/* Tab bar */}
                  <div className="flex border-b border-neutral-200 dark:border-neutral-700 -mx-5 px-5 -mt-1">
                    {([
                      { id: 'info' as const, label: isFacility ? 'Facility Info' : 'Room Info', icon: Icons.Info },
                      ...(!isFacility ? [{ id: 'bookings' as const, label: 'Booking History', icon: Icons.CalendarDays }] : []),
                      { id: 'activity' as const, label: 'Activity', icon: Icons.Activity },
                    ]).map(tab => (
                      <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                          activeTab === tab.id
                            ? 'border-primary-500 text-primary-600'
                            : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                        }`}>
                        <tab.icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Room Info tab */}
                  {activeTab === 'info' && (
                    <>
                      {/* Status + Type row */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-neutral-600 dark:text-neutral-400">
                          {roomTypes.find(t => t.id === form.roomTypeId)?.name || room?.roomTypeName}
                        </span>
                        <RoomStatusBadge status={form.status} />
                      </div>

                      {/* Info row */}
                      <div className={cn('grid gap-3', isFacility ? 'grid-cols-1' : 'grid-cols-2')}>
                        <div className="px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900">
                          <div className="text-[10px] uppercase tracking-wider text-neutral-400 mb-0.5">{isFacility ? 'Capacity' : 'Bed Count'}</div>
                          <div className="text-sm font-semibold text-neutral-900 dark:text-white">{form.bedCount}</div>
                        </div>
                        {!isFacility && (
                          <div className="px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900">
                            <div className="text-[10px] uppercase tracking-wider text-neutral-400 mb-0.5">Rate/Night</div>
                            <div className="text-sm font-semibold text-neutral-900 dark:text-white">{formatCurrency(form.dailyRate)}</div>
                          </div>
                        )}
                      </div>

                      {/* Description */}
                      {form.description && (
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-neutral-400 mb-0.5">Description</div>
                          <p className="text-sm text-neutral-700 dark:text-neutral-300">{form.description}</p>
                        </div>
                      )}

                      {/* Amenities */}
                      {selectedAmenities.length > 0 && (
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-neutral-400 mb-1">Amenities</div>
                          <div className="flex flex-wrap gap-1.5">
                            {selectedAmenities.map((name) => (
                              <span key={name} className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300">
                                {name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Booking History tab */}
                  {activeTab === 'bookings' && (
                    <div className="min-h-[120px]">
                      {bookingsLoading ? (
                        <div className="flex justify-center py-8"><Spinner size="lg" /></div>
                      ) : bookings.length === 0 ? (
                        <EmptyState
                          icon={<Icons.CalendarDays className="w-full h-full" />}
                          title="No bookings found"
                          description="No bookings have been made for this room yet"
                        />
                      ) : (
                        <div className="space-y-2">
                          {bookings.map((b: any) => {
                            const statusCfg: Record<string, string> = {
                              Confirmed: 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400',
                              CheckedIn: 'bg-info-100 text-info-700 dark:bg-info-900/30 dark:text-info-400',
                              CheckedOut: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300',
                              Cancelled: 'bg-error-100 text-error-700 dark:bg-error-900/30 dark:text-error-400',
                              Pending: 'bg-warning-100 text-warning-700 dark:bg-warning-900/30 dark:text-warning-400',
                            };
                            const badgeClass = statusCfg[b.status] || statusCfg.Pending;
                            const guestName = b.guest ? `${b.guest.firstName} ${b.guest.lastName}`.trim() : 'Unknown Guest';
                            const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
                            return (
                              <div key={b.id} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs font-mono font-medium text-neutral-700 dark:text-neutral-300">{b.bookingNumber}</span>
                                  <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-medium', badgeClass)}>{b.status}</span>
                                </div>
                                <p className="text-sm font-medium text-neutral-900 dark:text-white mb-1">{guestName}</p>
                                <div className="flex items-center justify-between text-xs text-neutral-500">
                                  <span>{fmtDate(b.checkInDate)} – {fmtDate(b.checkOutDate)}</span>
                                  {b.totalAmount != null && <span className="font-medium text-neutral-700 dark:text-neutral-300">{formatCurrency(b.totalAmount)}</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Activity tab */}
                  {activeTab === 'activity' && (
                    <div className="min-h-[120px]">
                      {activityLoading ? (
                        <div className="flex justify-center py-8"><Spinner size="lg" /></div>
                      ) : activity.length === 0 ? (
                        <EmptyState
                          icon={<Icons.Activity className="w-full h-full" />}
                          title="No activity yet"
                          description="Changes to this room will appear here"
                        />
                      ) : (
                        <div className="space-y-0">
                          {activity.map((a: any, i: number) => {
                            const actionColors: Record<string, string> = {
                              StatusChanged: 'bg-amber-400',
                              Created: 'bg-emerald-400',
                              Updated: 'bg-blue-400',
                              Deleted: 'bg-red-400',
                            };
                            const dotColor = actionColors[a.action] || 'bg-neutral-400';
                            const timeAgo = (dateStr: string) => {
                              const diff = Date.now() - new Date(dateStr).getTime();
                              const mins = Math.floor(diff / 60000);
                              if (mins < 1) return 'just now';
                              if (mins < 60) return `${mins}m ago`;
                              const hrs = Math.floor(mins / 60);
                              if (hrs < 24) return `${hrs}h ago`;
                              const days = Math.floor(hrs / 24);
                              if (days < 30) return `${days}d ago`;
                              return new Date(dateStr).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
                            };
                            return (
                              <div key={a.id} className="flex gap-3 py-2.5">
                                <div className="flex flex-col items-center pt-1.5">
                                  <div className={cn('w-2 h-2 rounded-full shrink-0', dotColor)} />
                                  {i < activity.length - 1 && <div className="w-px flex-1 bg-neutral-200 dark:bg-neutral-700 mt-1" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm text-neutral-900 dark:text-white">{a.description}</p>
                                  <p className="text-xs text-neutral-500 mt-0.5">
                                    {a.performedByName && <span>by {a.performedByName}{a.performedByRole ? ` (${a.performedByRole})` : ''} &middot; </span>}
                                    {timeAgo(a.createdAt)}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-end pt-1">
                    <Button size="sm" variant="outline" onClick={onClose}>Close</Button>
                  </div>
                </>
              ) : (
                <>
                  {/* Category toggle (create only) */}
                  {isCreate && (
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Category</label>
                      <div className="flex border border-neutral-300 dark:border-neutral-600 rounded-lg overflow-hidden">
                        {(['Bookable', 'Facility'] as const).map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setRoomCategory(cat);
                              const filtered = roomTypes.filter(t => cat === 'Facility' ? t.isFacilityType : !t.isFacilityType);
                              if (filtered.length > 0) {
                                const first = filtered[0];
                                const newRoomNumber = cat === 'Facility'
                                  ? generateFacilityRoomNumber(hostel.hostelcode, building.buildingCode, floor.floorNumber, existingRooms, building.id, first.code)
                                  : generateRoomNumber(hostel.hostelcode, building.buildingCode, floor.floorNumber, existingRooms, building.id);
                                setForm(f => ({
                                  ...f,
                                  roomTypeId: first.id,
                                  bedCount: first.maxOccupancy,
                                  dailyRate: cat === 'Facility' ? 0 : (first.basePrice || 0),
                                  status: 'Available',
                                  roomNumber: newRoomNumber,
                                }));
                              }
                            }}
                            className={cn(
                              'flex-1 px-3 py-1.5 text-sm font-medium transition-colors',
                              roomCategory === cat
                                ? cat === 'Facility' ? 'bg-violet-600 text-white' : 'bg-primary-600 text-white'
                                : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                            )}
                          >
                            {cat === 'Bookable' ? 'Room' : 'Facility'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Row 1: Room Number + Room Type */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                        {isFacility ? 'Facility ID' : 'Room Number'} {isCreate && '*'}
                      </label>
                      {isCreate ? (
                        <input
                          type="text"
                          value={form.roomNumber}
                          onChange={e => setForm(f => ({ ...f, roomNumber: e.target.value }))}
                          placeholder={isFacility ? 'e.g., MBH1-A-8-CB01' : 'e.g., MBH1-A-8-001'}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
                          autoFocus
                        />
                      ) : (
                        <div className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 text-sm">
                          {form.roomNumber}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">{isFacility ? 'Facility Type' : 'Room Type'} *</label>
                      <select
                        value={form.roomTypeId}
                        onChange={e => {
                          handleTypeChange(e.target.value);
                          if (isFacility && isCreate) {
                            const rt = roomTypes.find(t => t.id === e.target.value);
                            if (rt) {
                              setForm(f => ({
                                ...f,
                                roomNumber: generateFacilityRoomNumber(hostel.hostelcode, building.buildingCode, floor.floorNumber, existingRooms, building.id, rt.code),
                              }));
                            }
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
                      >
                        {roomTypes.filter(rt => isFacility ? rt.isFacilityType : !rt.isFacilityType).length === 0 && <option value="">No types</option>}
                        {roomTypes.filter(rt => isFacility ? rt.isFacilityType : !rt.isFacilityType).map(rt => (
                          <option key={rt.id} value={rt.id}>{rt.name} (max {rt.maxOccupancy})</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Row 2: Bed Count/Capacity, Rate (bookable only), Status (edit) */}
                  <div className={cn('grid gap-3', !isCreate && !isFacility ? 'grid-cols-3' : !isCreate && isFacility ? 'grid-cols-2' : isFacility ? 'grid-cols-1' : 'grid-cols-2')}>
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">{isFacility ? 'Capacity' : 'Bed Count'}</label>
                      <input
                        type="number"
                        value={form.bedCount}
                        onChange={e => setForm(f => ({ ...f, bedCount: parseInt(e.target.value) || (isFacility ? 0 : 1) }))}
                        min={isFacility ? 0 : 1}
                        max={isFacility ? 200 : 10}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    {!isFacility && (
                      <div>
                        <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Rate/Night</label>
                        <input
                          type="number"
                          value={form.dailyRate}
                          onChange={e => setForm(f => ({ ...f, dailyRate: parseFloat(e.target.value) || 0 }))}
                          min={0}
                          step={50}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
                        />
                      </div>
                    )}
                    {!isCreate && (
                      <div>
                        <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Status</label>
                        <select
                          value={form.status}
                          onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
                        >
                          {isFacility ? (
                            <>
                              <option value="Available">Active</option>
                              <option value="Maintenance">Maintenance</option>
                            </>
                          ) : (
                            <>
                              <option value="Available">Available</option>
                              <option value="Occupied">Occupied</option>
                              <option value="Maintenance">Maintenance</option>
                              <option value="Blocked">Blocked</option>
                              <option value="Reserved">Reserved</option>
                            </>
                          )}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Description</label>
                    <input
                      type="text"
                      value={form.description}
                      onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                      placeholder="Optional description"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>

                  {/* Amenities */}
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1.5">Amenities</label>
                    <div className="flex flex-wrap gap-1.5">
                      {availableAmenities.map((amenity) => {
                        const isSelected = selectedAmenities.includes(amenity.name);
                        return (
                          <button
                            key={amenity.id}
                            type="button"
                            onClick={() => toggleAmenity(amenity.name)}
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all',
                              isSelected
                                ? 'bg-primary-600 text-white'
                                : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-600'
                            )}
                          >
                            {isSelected && <Icons.Check className="w-3 h-3" />}
                            {amenity.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={isEditing && mode === 'edit' ? () => setIsEditing(false) : onClose}>Cancel</Button>
                    <Button size="sm" variant="primary" onClick={handleSubmit} disabled={saving}>
                      {saving
                        ? <><Icons.Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> {isCreate ? 'Creating...' : 'Saving...'}</>
                        : isCreate
                          ? <><Icons.Plus className="w-3.5 h-3.5 mr-1.5" /> Create {isFacility ? 'Facility' : 'Room'}</>
                          : <><Icons.Check className="w-3.5 h-3.5 mr-1.5" /> Save Changes</>
                      }
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </motion.div>

      {/* Delete Confirmation */}
      {showDeleteConfirm && room && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50" onClick={() => setShowDeleteConfirm(false)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl max-w-sm w-full p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-full">
                <Icons.Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white">Delete Room</h3>
            </div>
            <p className="text-neutral-600 dark:text-neutral-400 mb-6">
              Are you sure you want to delete room <strong>{room.roomNumber}</strong>? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setShowDeleteConfirm(false)} disabled={deleting}>
                Cancel
              </Button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deleting ? <Icons.Loader2 className="w-4 h-4 animate-spin" /> : <Icons.Trash2 className="w-4 h-4" />}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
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

const statusColors: Record<string, { bg: string; border: string; text: string }> = {
  Available: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', border: 'border-emerald-300 dark:border-emerald-700', text: 'text-emerald-700 dark:text-emerald-400' },
  Occupied: { bg: 'bg-blue-50 dark:bg-blue-900/20', border: 'border-blue-300 dark:border-blue-700', text: 'text-blue-700 dark:text-blue-400' },
  Maintenance: { bg: 'bg-amber-50 dark:bg-amber-900/20', border: 'border-amber-300 dark:border-amber-700', text: 'text-amber-700 dark:text-amber-400' },
  Blocked: { bg: 'bg-red-50 dark:bg-red-900/20', border: 'border-red-300 dark:border-red-700', text: 'text-red-700 dark:text-red-400' },
  Reserved: { bg: 'bg-purple-50 dark:bg-purple-900/20', border: 'border-purple-300 dark:border-purple-700', text: 'text-purple-700 dark:text-purple-400' },
  Facility: { bg: 'bg-violet-50 dark:bg-violet-900/20', border: 'border-violet-400 dark:border-violet-600', text: 'text-violet-700 dark:text-violet-400' },
};

const RoomIcon: React.FC<{ room: RoomDto; onClick: () => void }> = ({ room, onClick }) => {
  const isFacility = room.roomCategory === 'Facility';
  const colors = isFacility ? statusColors.Facility : (statusColors[room.status] || statusColors.Available);
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-[72px] h-[72px] rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all hover:scale-105 hover:shadow-md',
        colors.bg, colors.border,
        isFacility && 'border-dashed'
      )}
      title={`${room.roomNumber} - ${isFacility ? room.roomTypeName || 'Facility' : room.status}`}
    >
      <span className={cn('text-sm font-bold leading-none', colors.text)}>
        {isFacility
          ? <Icons.Warehouse className="w-4 h-4 mx-auto" />
          : room.roomNumber}
      </span>
      <span className="text-[10px] text-neutral-500 leading-none">
        {isFacility ? room.roomTypeName?.split(' ')[0] || 'Facility' : `${room.capacity} Bed`}
      </span>
    </button>
  );
};

const RoomIconGrid: React.FC<{ rooms: RoomDto[]; onRoomClick: (room: RoomDto) => void }> = ({ rooms, onRoomClick }) => (
  <div>
    <div className="flex flex-wrap gap-2 mb-4">
      {Object.entries(statusColors).filter(([s]) => s !== 'Facility').map(([status, colors]) => (
        <div key={status} className="flex items-center gap-1.5">
          <div className={cn('w-3 h-3 rounded border', colors.bg, colors.border)} />
          <span className="text-xs text-neutral-600 dark:text-neutral-400">{status}</span>
        </div>
      ))}
      {/* Facility legend with dashed border */}
      <div className="flex items-center gap-1.5">
        <div className={cn('w-3 h-3 rounded border border-dashed', statusColors.Facility.bg, statusColors.Facility.border)} />
        <span className="text-xs text-neutral-600 dark:text-neutral-400">Facility</span>
      </div>
    </div>
    <div className="flex flex-wrap gap-2">
      {rooms.map((room) => (
        <RoomIcon key={room.id} room={room} onClick={() => onRoomClick(room)} />
      ))}
    </div>
  </div>
);

const HostelCard: React.FC<{
  hostel: Hostel;
  roomCount: { total: number; available: number; occupied: number; maintenance: number };
  onClick: () => void;
}> = ({ hostel, roomCount, onClick }) => {
  const getGenderColor = (gender: string) => {
    switch (gender) {
      case 'Boys': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'Girls': return 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400';
      case 'Guest': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400';
      default: return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-900/30 dark:text-neutral-400';
    }
  };

  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <div
        className="bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 overflow-hidden cursor-pointer shadow-sm hover:shadow-lg transition-all h-full"
        onClick={onClick}
      >
        <div className="h-32 bg-gradient-to-br from-primary-500 to-primary-700 relative">
          <div className="absolute inset-0 flex items-center justify-center">
            <h2 className="text-3xl font-bold text-white/90 text-center px-4">{hostel.hostelname}</h2>
          </div>
          <div className="absolute inset-0 bg-black/20" />
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getGenderColor(hostel.hosteltype)}`}>
              {hostel.hosteltype}
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="mb-3">
            <h3 className="font-semibold text-lg text-neutral-900 dark:text-white">{hostel.hostelname}</h3>
            <p className="text-sm text-neutral-500">{hostel.hostelcode}</p>
          </div>

          {hostel.description && (
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4 line-clamp-2">
              {hostel.description}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="text-center p-2 bg-neutral-50 dark:bg-neutral-800 rounded-lg">
              <p className="text-lg font-bold text-neutral-900 dark:text-white">{roomCount.total}</p>
              <p className="text-xs text-neutral-500">Rooms</p>
            </div>
            <div className="text-center p-2 bg-success-50 dark:bg-success-900/20 rounded-lg">
              <p className="text-lg font-bold text-success-600">{roomCount.available}</p>
              <p className="text-xs text-success-600">Available</p>
            </div>
            <div className="text-center p-2 bg-info-50 dark:bg-info-900/20 rounded-lg">
              <p className="text-lg font-bold text-info-600">{roomCount.occupied}</p>
              <p className="text-xs text-info-600">Occupied</p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center gap-2 text-sm text-neutral-500">
              <Icons.Building2 className="w-4 h-4" />
              {hostel.totalrooms} Total Capacity
            </div>
            <div className="flex items-center gap-1 text-primary-600 text-sm font-medium">
              View Buildings
              <Icons.ChevronRight className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// ── BuildingCard ────────────────────────────────────────
const BuildingCard: React.FC<{
  building: HostelBuilding;
  hostelCode: string;
  onFloorClick: (building: HostelBuilding, floor: HostelFloor) => void;
}> = ({ building, hostelCode, onFloorClick }) => {
  const floors = building.floors
    ? [...building.floors].sort((a, b) => (b.displayOrder ?? b.floorNumber) - (a.displayOrder ?? a.floorNumber))
    : [];
  const floorCount = floors.length || building.floorCount || 0;

  return (
    <motion.div variants={itemVariants} whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
      <Card className="overflow-hidden h-full">
        {/* Hero banner */}
        <div className="h-24 bg-gradient-to-br from-teal-500 to-teal-700 relative">
          <div className="absolute inset-0 flex items-center justify-center">
            <h3 className="text-xl font-bold text-white/90 text-center px-4">{building.buildingName}</h3>
          </div>
          <div className="absolute inset-0 bg-black/10" />
          <div className="absolute bottom-2 left-3">
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-white/20 text-white backdrop-blur-sm">
              {building.buildingCode || hostelCode}
            </span>
          </div>
        </div>

        <CardContent className="p-4">
          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="text-center">
              <p className="text-lg font-bold text-neutral-900 dark:text-white">{floorCount}</p>
              <p className="text-xs text-neutral-500">Floors</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-neutral-900 dark:text-white">{building.totalRooms}</p>
              <p className="text-xs text-neutral-500">Rooms</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-neutral-900 dark:text-white">{building.totalBeds}</p>
              <p className="text-xs text-neutral-500">Beds</p>
            </div>
          </div>

          {/* Floor timeline */}
          {floors.length > 0 && (
            <div className="relative pl-4 space-y-2">
              <div className="absolute left-1 top-0 bottom-0 w-1 rounded-full bg-neutral-200 dark:bg-neutral-700" />
              {floors.map((floor) => {
                const floorNumber = floor.floorNumber ?? 0;
                const lowerName = (floor.floorName || '').toLowerCase();
                const isGround = floorNumber === 0 || lowerName.includes('ground');
                const floorTitle = floor.floorName || (isGround ? 'Ground Floor' : `Floor ${floorNumber}`);

                return (
                  <div
                    key={floor.id}
                    className="relative rounded-lg border border-neutral-200 dark:border-neutral-700 p-3 bg-white dark:bg-neutral-800 cursor-pointer hover:border-teal-400 hover:bg-teal-50/50 dark:hover:bg-teal-900/10 transition-colors group"
                    onClick={() => onFloorClick(building, floor)}
                  >
                    <div className="absolute -left-3 top-4 w-5 h-5 rounded-full bg-white dark:bg-neutral-800 border-2 border-teal-500" />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center">
                          <Icons.Layers className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-neutral-900 dark:text-white">{floorTitle}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {(floor.roomCount ?? 0) > 0 && (
                          <span className="text-sm font-bold text-neutral-900 dark:text-white">{floor.roomCount} Rooms</span>
                        )}
                        {(floor.bedCount ?? 0) > 0 && (
                          <span className="text-xs text-neutral-500">{floor.bedCount} Beds</span>
                        )}
                        <Icons.ChevronRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {floors.length === 0 && (
            <p className="text-sm text-neutral-500 text-center py-4">No floors configured</p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

// ── DrillBreadcrumb ────────────────────────────────────────
const DrillBreadcrumb: React.FC<{
  hostel?: Hostel | null;
  building?: HostelBuilding | null;
  floor?: HostelFloor | null;
  onHostelsClick: () => void;
  onBuildingsClick: () => void;
}> = ({ hostel, building, floor, onHostelsClick, onBuildingsClick }) => {
  return (
    <nav className="flex items-center gap-1.5 text-sm flex-wrap">
      <button
        onClick={onHostelsClick}
        className="text-primary-600 hover:text-primary-700 font-medium hover:underline"
      >
        Room Management
      </button>
      {hostel && (
        <>
          <Icons.ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
          <button
            onClick={onBuildingsClick}
            className={cn(
              'font-medium',
              building ? 'text-primary-600 hover:text-primary-700 hover:underline' : 'text-neutral-900 dark:text-white'
            )}
          >
            {hostel.hostelname}
          </button>
        </>
      )}
      {building && (
        <>
          <Icons.ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
          <span className={cn('font-medium', floor ? 'text-neutral-900 dark:text-white' : 'text-neutral-900 dark:text-white')}>
            {building.buildingName}
          </span>
        </>
      )}
      {floor && (
        <>
          <Icons.ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
          <span className="font-medium text-neutral-900 dark:text-white">
            {floor.floorName || formatFloor(floor.floorNumber)}
          </span>
        </>
      )}
    </nav>
  );
};

interface RoomType {
  id: string;
  code: string;
  name: string;
  maxOccupancy: number;
  basePrice: number;
  isFacilityType?: boolean;
}

const generateRoomNumber = (
  hostelCode: string,
  buildingCode: string,
  floorNumber: number,
  existingRooms: RoomDto[],
  buildingId: string,
): string => {
  const cleanHostelCode = hostelCode.replace(/-/g, '');
  const prefix = `${cleanHostelCode}-${buildingCode}-${floorNumber}-`;

  // Find rooms on the same building + floor
  const floorRooms = existingRooms.filter(
    r => r.buildingId === buildingId && Number(r.floorNumber) === floorNumber
  );

  // Room number format: 3-digit seq e.g. 001, 022
  let maxSeq = 0;
  for (const r of floorRooms) {
    const rn = r.roomNumber || '';
    if (rn.startsWith(prefix)) {
      const seq = parseInt(rn.slice(prefix.length), 10);
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }

  if (maxSeq === 0 && floorRooms.length > 0) {
    maxSeq = floorRooms.length;
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
};

const FACILITY_CODE_PREFIX: Record<string, string> = {
  WARDEN_ROOM: 'WR',
  COMMON_BATH: 'CB',
  COMMON_AREA: 'CA',
  TV_ROOM: 'TV',
};

const generateFacilityRoomNumber = (
  hostelCode: string,
  buildingCode: string,
  floorNumber: number,
  existingRooms: RoomDto[],
  buildingId: string,
  typeCode: string,
): string => {
  const cleanHostelCode = hostelCode.replace(/-/g, '');
  const facilityPrefix = FACILITY_CODE_PREFIX[typeCode] || 'FC';
  const prefix = `${cleanHostelCode}-${buildingCode}-${floorNumber}-${facilityPrefix}`;
  const floorRooms = existingRooms.filter(
    r => r.buildingId === buildingId && Number(r.floorNumber) === floorNumber
  );
  let maxSeq = 0;
  for (const r of floorRooms) {
    const rn = r.roomNumber || '';
    if (rn.startsWith(prefix)) {
      const seq = parseInt(rn.slice(prefix.length), 10);
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(2, '0')}`;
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Read query params once on mount via initializers (avoids effect timing issues)
  const qpHostelId = searchParams.get('hostelId');
  const qpFloorNumber = searchParams.get('floorNumber');
  const qpBuildingId = searchParams.get('buildingId');
  const qpHostelName = searchParams.get('hostelName');
  const qpView = searchParams.get('view');

  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [roomStats, setRoomStats] = useState<RoomStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedHostel, setSelectedHostel] = useState<Hostel | null>(() => {
    // If arriving via query params, create a synthetic hostel immediately
    if (qpHostelId) {
      return {
        hostelid: qpHostelId,
        hostelcode: '',
        hostelname: qpHostelName || '',
        hosteltype: '',
        totalrooms: 0,
      };
    }
    return null;
  });
  const [selectedRoom, setSelectedRoom] = useState<RoomDto | null>(null);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'icons'>(qpView === 'icons' ? 'icons' : 'grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [capacityFilter, setCapacityFilter] = useState<string>('all');
  const [hostelTypeFilter, setHostelTypeFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [cameFromHostel] = useState(() => !!qpHostelId);
  const pageSize = 12;

  // Building drill-down state
  const [buildings, setBuildings] = useState<HostelBuilding[]>([]);
  const [buildingsLoading, setBuildingsLoading] = useState(false);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [selectedBuilding, setSelectedBuilding] = useState<HostelBuilding | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<HostelFloor | null>(null);

  const isWarden = hasAnyRole(['WARDEN', 'CARETAKER']);
  const userHostelId = isWarden ? user?.hostelId : null;

  useEffect(() => {
    loadData();
  }, [userHostelId]);

  // When hostel is selected, load buildings AND all rooms for the hostel
  useEffect(() => {
    if (selectedHostel) {
      loadBuildingsForHostel(selectedHostel.hostelid);
      loadRoomsForHostel(selectedHostel.hostelid);
    } else {
      setBuildings([]);
      setSelectedBuilding(null);
      setSelectedFloor(null);
      setRooms([]);
    }
  }, [selectedHostel]);

  // Auto-drill from URL query params once buildings load
  useEffect(() => {
    if (buildings.length > 0 && qpBuildingId) {
      const building = buildings.find(b => b.id === qpBuildingId);
      if (building && !selectedBuilding) {
        setSelectedBuilding(building);
        if (qpFloorNumber !== null && qpFloorNumber !== undefined) {
          const floorNum = Number(qpFloorNumber);
          const floor = building.floors?.find(f => f.floorNumber === floorNum);
          if (floor) {
            setSelectedFloor(floor);
          }
        }
      }
    }
  }, [buildings, qpBuildingId, qpFloorNumber]);

  // Ensure rooms are loaded when building+floor are selected (safety for back-navigation)
  useEffect(() => {
    if (selectedHostel && selectedBuilding && selectedFloor && rooms.length === 0 && !roomsLoading) {
      loadRoomsForHostel(selectedHostel.hostelid);
    }
  }, [selectedBuilding, selectedFloor]);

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
        const hostelsData = hostelsResponse.data?.items || hostelsResponse.data || [];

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
          if (qpHostelId) {
            const realHostel = mappedHostels.find(h => h.hostelid === qpHostelId);
            if (realHostel) {
              setSelectedHostel(realHostel);
            }
          }
        }

        const stats: RoomStats[] = mappedHostels.map((h: Hostel) => ({
          hostelid: h.hostelid,
          hostelname: h.hostelname,
          total: h.totalrooms,
          available: Math.floor(h.totalrooms * 0.6),
          occupied: Math.floor(h.totalrooms * 0.35),
          other: Math.floor(h.totalrooms * 0.05),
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

  const loadBuildingsForHostel = async (hostelId: string) => {
    setBuildingsLoading(true);
    try {
      const res = await authFetch(`/api/v1/hostels/${hostelId}/buildings-with-floors`);
      if (res.ok) {
        const response = await res.json();
        const data: HostelBuilding[] = response.data || [];
        setBuildings(data);
      }
    } catch (error) {
      console.error('Failed to load buildings:', error);
    } finally {
      setBuildingsLoading(false);
    }
  };

  const loadRoomsForHostel = async (hostelId: string) => {
    setRoomsLoading(true);
    try {
      const res = await authFetch(`/api/v1/rooms?hostelId=${hostelId}&pageSize=500`);
      if (!res.ok) {
        console.error('Rooms API failed:', res.status, res.statusText);
      }
      if (res.ok) {
        const response = await res.json();
        const data = response.data?.items || response.items || response.data || [];

        const mappedRooms: RoomDto[] = data.map((r: any) => ({
          id: r.id || r.roomid,
          roomNumber: r.roomNumber || r.roomnumber,
          hostelId: r.hostelId || r.hostelid || r.hostel?.id,
          hostelName: r.hostelName || r.hostelname || r.hostel?.name || r.Hostel?.Name || '',
          roomTypeId: r.roomTypeId || r.roomtypeid,
          roomTypeName: r.roomType?.typeName || r.roomType?.name || r.RoomType?.Name || r.roomTypeName || r.roomtypename || 'Standard',
          floorNumber: Number(r.floorNumber ?? r.floornumber ?? r.floor ?? 0),
          capacity: Number(r.bedCount || r.bedcount) || 2,
          status: r.status || r.Status || 'Available',
          amenities: r.amenities
            ? (Array.isArray(r.amenities)
              ? r.amenities
              : typeof r.amenities === 'string' && r.amenities.startsWith('[')
                ? JSON.parse(r.amenities)
                : r.amenities.split(',').map((a: string) => a.trim()))
            : [],
          description: r.description || r.notes || '',
          basePrice: parseFloat(r.dailyRate ?? r.roomType?.basePrice) || 0,
          isActive: r.isActive ?? r.isactive ?? true,
          buildingId: r.buildingId || r.buildingid || undefined,
          roomCategory: r.roomCategory || r.roomcategory || 'Bookable',
        }));
        setRooms(mappedRooms);

        // Update roomStats with real data (exclude facility rooms from bookable stats)
        setRoomStats(prev => {
          const bookableRooms = mappedRooms.filter(r => r.roomCategory !== 'Facility');
          const realStat: RoomStats = {
            hostelid: hostelId,
            hostelname: mappedRooms[0]?.hostelName || prev.find(s => s.hostelid === hostelId)?.hostelname || '',
            total: bookableRooms.length,
            available: bookableRooms.filter(r => r.status === 'Available').length,
            occupied: bookableRooms.filter(r => r.status === 'Occupied').length,
            other: bookableRooms.filter(r => r.status !== 'Available' && r.status !== 'Occupied').length,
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
    } finally {
      setRoomsLoading(false);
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

  const availableCapacities = useMemo(() => {
    const caps = [...new Set(rooms.filter(r => r.roomCategory !== 'Facility').map(r => r.capacity))].sort((a, b) => a - b);
    return caps;
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    if (!selectedHostel || !selectedBuilding || !selectedFloor) return [];
    const targetFloor = Number(selectedFloor.floorNumber);
    return rooms.filter((room) => {
      // Filter by selected floor number (Number() guards against string vs number mismatch)
      if (Number(room.floorNumber) !== targetFloor) return false;
      // Filter by building
      if (room.buildingId && room.buildingId !== selectedBuilding.id) return false;
      const matchesSearch = (room.roomNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (room.roomTypeName || '').toLowerCase().includes(searchQuery.toLowerCase());
      const isFacility = room.roomCategory === 'Facility';
      let matchesStatus: boolean;
      if (statusFilter === 'Facility') {
        matchesStatus = isFacility;
      } else if (statusFilter === 'all') {
        matchesStatus = true;
      } else {
        // Non-facility status filters exclude facility rooms
        matchesStatus = !isFacility && room.status === statusFilter;
      }
      const matchesCapacity = capacityFilter === 'all' || room.capacity === parseInt(capacityFilter);
      return matchesSearch && matchesStatus && matchesCapacity;
    });
  }, [rooms, selectedHostel, selectedBuilding, selectedFloor, searchQuery, statusFilter, capacityFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, capacityFilter, selectedHostel, selectedBuilding, selectedFloor]);

  const paginatedRooms = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRooms.slice(start, start + pageSize);
  }, [filteredRooms, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredRooms.length / pageSize);

  // Stats are computed from floor-filtered rooms when at rooms level
  const floorRooms = useMemo(() => {
    if (!selectedFloor) return rooms;
    const targetFloor = Number(selectedFloor.floorNumber);
    return rooms.filter(r => Number(r.floorNumber) === targetFloor);
  }, [rooms, selectedFloor]);

  const stats = useMemo(() => {
    const bookable = floorRooms.filter(r => r.roomCategory !== 'Facility');
    return {
      total: bookable.length,
      available: bookable.filter(r => r.status === 'Available').length,
      occupied: bookable.filter(r => r.status === 'Occupied').length,
      maintenance: bookable.filter(r => r.status === 'Maintenance').length,
      blocked: bookable.filter(r => r.status === 'Blocked').length,
      facilities: floorRooms.filter(r => r.roomCategory === 'Facility').length,
    };
  }, [floorRooms]);

  // Helpers to resolve building/floor for a room in edit mode
  const getRoomBuilding = (r: RoomDto): HostelBuilding => {
    const found = buildings.find(b => b.id === r.buildingId);
    if (found) return found;
    // Fallback placeholder
    return {
      id: r.buildingId || '',
      buildingName: 'Building',
      buildingCode: '',
      totalRooms: 0,
      totalBeds: 0,
      floorCount: 0,
      displayOrder: 0,
      isActive: true,
      floors: [],
    };
  };

  const getRoomFloor = (r: RoomDto): HostelFloor => {
    const bld = buildings.find(b => b.id === r.buildingId);
    const found = bld?.floors?.find(f => f.floorNumber === Number(r.floorNumber));
    if (found) return found;
    // Fallback placeholder
    return {
      id: '',
      floorNumber: r.floorNumber,
      floorName: r.floorNumber === 0 ? 'Ground Floor' : `Floor ${r.floorNumber}`,
      displayOrder: r.floorNumber,
      isActive: true,
    };
  };

  // Navigation helpers
  const goToHostels = () => {
    setSelectedHostel(null);
    setSelectedBuilding(null);
    setSelectedFloor(null);
    setRooms([]);
    setSearchQuery('');
    setStatusFilter('all');
    setCapacityFilter('all');
    setCurrentPage(1);
  };

  const goToBuildings = () => {
    setSelectedBuilding(null);
    setSelectedFloor(null);
    // Don't clear rooms — they persist at the hostel level and are reused when user picks another floor
    setSearchQuery('');
    setStatusFilter('all');
    setCapacityFilter('all');
    setCurrentPage(1);
  };

  const handleFloorClick = (building: HostelBuilding, floor: HostelFloor) => {
    setSelectedBuilding(building);
    setSelectedFloor(floor);
    setViewMode('icons');
    // Safety: if rooms haven't loaded yet, reload them
    if (selectedHostel && rooms.length === 0) {
      loadRoomsForHostel(selectedHostel.hostelid);
    }
  };

  const [isExporting, setIsExporting] = useState(false);
  const handleExportAll = async () => {
    setIsExporting(true);
    try {
      const res = await authFetch('/api/v1/rooms/export');
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const disposition = res.headers.get('content-disposition');
      const filenameMatch = disposition?.match(/filename="([^"]+)"|filename=([^;\s]+)/);
      a.download = filenameMatch?.[1] || filenameMatch?.[2] || `Hostel-Room-Collection-${new Date().toISOString().slice(0,10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Export downloaded successfully');
    } catch (err) {
      console.error('Export error:', err);
      toast.error('Failed to export rooms');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  // ═══════════════════════════════════════════════
  // LEVEL 3: Rooms view (hostel + building + floor selected)
  // ═══════════════════════════════════════════════
  if (selectedHostel && selectedBuilding && selectedFloor) {
    const floorLabel = selectedFloor.floorName || `Floor ${selectedFloor.floorNumber}`;

    return (
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
        <PageHeader
          title={
            <div className="flex items-center gap-3">
              <button
                onClick={goToBuildings}
                className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <Icons.ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <span className="text-neutral-900 dark:text-white">{selectedHostel.hostelname}</span>
                <p className="text-sm font-normal text-neutral-500">
                  {selectedBuilding.buildingName} &bull; {floorLabel}
                </p>
              </div>
            </div>
          }
          actions={
            <div className="flex items-center gap-3">
              <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />} onClick={handleExportAll} disabled={isExporting}>
                {isExporting ? 'Exporting...' : 'Export'}
              </Button>
              <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />} onClick={() => setShowAddRoom(true)}>
                Add Room
              </Button>
            </div>
          }
        />

        <motion.div variants={itemVariants}>
          <DrillBreadcrumb
            hostel={selectedHostel}
            building={selectedBuilding}
            floor={selectedFloor}
            onHostelsClick={goToHostels}
            onBuildingsClick={goToBuildings}
          />
        </motion.div>

        <motion.div variants={itemVariants} className={cn('grid gap-4', stats.facilities > 0 ? 'grid-cols-2 md:grid-cols-5' : 'grid-cols-2 md:grid-cols-4')}>
          <StatCard title="Available" value={stats.available} total={stats.total} color="bg-success-500" />
          <StatCard title="Occupied" value={stats.occupied} total={stats.total} color="bg-info-500" />
          <StatCard title="Maintenance" value={stats.maintenance} total={stats.total} color="bg-warning-500" />
          <StatCard title="Blocked" value={stats.blocked} total={stats.total} color="bg-error-500" />
          {stats.facilities > 0 && <StatCard title="Facilities" value={stats.facilities} total={stats.total + stats.facilities} color="bg-violet-500" />}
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
                    <option value="Facility">Facility Spaces</option>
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
                      title="Card view"
                    >
                      <Icons.LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setViewMode('list')}
                      className={cn(
                        'p-2.5 transition-colors',
                        viewMode === 'list' ? 'bg-primary-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      )}
                      title="List view"
                    >
                      <Icons.List className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setViewMode('icons')}
                      className={cn(
                        'p-2.5 transition-colors',
                        viewMode === 'icons' ? 'bg-primary-600 text-white' : 'hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      )}
                      title="Icon grid view"
                    >
                      <Icons.Grid3X3 className="w-4 h-4" />
                    </button>
                  </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {roomsLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : filteredRooms.length === 0 ? (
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
        ) : viewMode === 'icons' ? (
          <motion.div variants={itemVariants}>
            <Card>
              <CardContent className="p-4">
                <RoomIconGrid rooms={filteredRooms} onRoomClick={(room) => setSelectedRoom(room)} />
              </CardContent>
            </Card>
          </motion.div>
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
                        <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">{formatFloor(room.floorNumber)}</td>
                        <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">{room.capacity} Guest{room.capacity > 1 ? 's' : ''}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {room.amenities?.slice(0, 3).map((a) => (
                              <span key={a} className="px-2 py-0.5 bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 text-xs rounded">{a}</span>
                            ))}
                            {(room.amenities?.length || 0) > 3 && <span className="text-xs text-neutral-500">+{(room.amenities?.length || 0) - 3}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-primary-600">{room.roomCategory === 'Facility' ? '--' : formatCurrency(room.basePrice)}</td>
                        <td className="px-4 py-3">{room.roomCategory === 'Facility' ? <RoomStatusBadge status="Facility" /> : <RoomStatusBadge status={room.status} />}</td>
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

        {totalPages > 1 && viewMode !== 'icons' && (
          <motion.div variants={itemVariants} className="flex justify-center">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </motion.div>
        )}

        <AnimatePresence>
          {selectedRoom && selectedHostel && (
            <RoomModal
              mode="edit"
              hostel={selectedHostel}
              building={getRoomBuilding(selectedRoom)}
              floor={getRoomFloor(selectedRoom)}
              existingRooms={rooms}
              room={selectedRoom}
              onClose={() => setSelectedRoom(null)}
              onSaved={() => loadRoomsForHostel(selectedHostel.hostelid)}
            />
          )}
        </AnimatePresence>

        {showAddRoom && selectedHostel && selectedBuilding && selectedFloor && (
          <RoomModal
            mode="create"
            hostel={selectedHostel}
            building={selectedBuilding}
            floor={selectedFloor}
            existingRooms={rooms}
            onClose={() => setShowAddRoom(false)}
            onSaved={() => loadRoomsForHostel(selectedHostel.hostelid)}
          />
        )}
      </motion.div>
    );
  }

  // ═══════════════════════════════════════════════
  // LEVEL 2: Buildings view (hostel selected, no floor)
  // ═══════════════════════════════════════════════
  if (selectedHostel) {
    return (
      <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
        <PageHeader
          title={
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (cameFromHostel && qpHostelId) {
                    navigate(`/hostels/${qpHostelId}`);
                  } else {
                    goToHostels();
                  }
                }}
                className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <Icons.ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <span className="text-neutral-900 dark:text-white">{selectedHostel.hostelname}</span>
                <p className="text-sm font-normal text-neutral-500">{selectedHostel.hostelcode} &bull; Select a building and floor</p>
              </div>
            </div>
          }
        />

        <motion.div variants={itemVariants}>
          <DrillBreadcrumb
            hostel={selectedHostel}
            onHostelsClick={goToHostels}
            onBuildingsClick={goToBuildings}
          />
        </motion.div>

        {buildingsLoading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : buildings.length === 0 ? (
          <EmptyState
            icon={<Icons.Building2 className="w-full h-full" />}
            title="No buildings found"
            description="This hostel doesn't have any buildings configured yet"
          />
        ) : (
          <motion.div variants={containerVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {buildings.map((building) => (
              <BuildingCard
                key={building.id}
                building={building}
                hostelCode={selectedHostel.hostelcode}
                onFloorClick={handleFloorClick}
              />
            ))}
          </motion.div>
        )}
      </motion.div>
    );
  }

  // ═══════════════════════════════════════════════
  // LEVEL 1: Hostels selection (default)
  // ═══════════════════════════════════════════════
  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="Room Management"
        description="Select a hostel to view and manage its rooms"
        actions={
          <div className="flex items-center gap-3">
            <Button variant="outline" leftIcon={<Icons.Download className="w-4 h-4" />} onClick={handleExportAll} disabled={isExporting}>
              {isExporting ? 'Exporting...' : 'Export All'}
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
