import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useAuthStore } from '../store';
import { User, Mail, Phone, Building2, Shield, Calendar, MapPin, Briefcase, Camera, Loader2, Edit3, Trash2 } from 'lucide-react';
import { authFetch } from '../utils/authFetch';
import toast from 'react-hot-toast';

interface HostelInfo {
  hostelid: string;
  hostelname: string;
}

const ProfilePage: React.FC = () => {
  const { user, setUser } = useAuthStore();
  const [hostelInfo, setHostelInfo] = useState<HostelInfo | null>(null);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [cropImage, setCropImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user?.hostelId) {
      authFetch(`/api/v1/hostels/${user.hostelId}`)
        .then(res => res.json())
        .then(jsonData => {
          const data = jsonData?.data || jsonData;
          if (data && data.hostelname) setHostelInfo(data);
        })
        .catch(err => console.error('Error fetching hostel:', err));
    }
  }, [user?.hostelId]);

  // Load profile image from user detail endpoint
  useEffect(() => {
    if (!user?.id) return;
    authFetch(`/api/v1/users/${user.id}`)
      .then(res => res.json())
      .then(json => {
        const data = json?.data ?? json;
        if (data?.profileImageUrl) setProfileImageUrl(data.profileImageUrl);
      })
      .catch(() => {});
  }, [user?.id]);

  // Also use profileImage from auth store
  useEffect(() => {
    if ((user as any)?.profileImage && !profileImageUrl) {
      setProfileImageUrl((user as any).profileImage);
    }
  }, [user]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB'); return; }
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
    setCropImage(dataUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCropComplete = async (croppedDataUrl: string) => {
    setCropImage(null);
    setShowPhotoModal(false);
    if (!user?.id) return;
    setIsUploadingPhoto(true);
    try {
      const response = await authFetch(`/api/v1/users/${user.id}/profile-image`, {
        method: 'PUT',
        body: JSON.stringify({ imageData: croppedDataUrl }),
      });
      if (response.ok) {
        toast.success('Profile photo updated');
        setProfileImageUrl(croppedDataUrl);
        if (user) setUser({ ...user, profileImage: croppedDataUrl } as any);
      } else {
        toast.error('Failed to update photo');
      }
    } catch {
      toast.error('Failed to upload photo');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!user?.id) return;
    setIsUploadingPhoto(true);
    try {
      const response = await authFetch(`/api/v1/users/${user.id}/profile-image`, {
        method: 'PUT',
        body: JSON.stringify({ imageData: null }),
      });
      if (response.ok) {
        toast.success('Profile photo removed');
        setProfileImageUrl(null);
        setShowPhotoModal(false);
        if (user) setUser({ ...user, profileImage: undefined } as any);
      } else {
        toast.error('Failed to remove photo');
      }
    } catch {
      toast.error('Failed to remove photo');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-neutral-500">Please log in to view your profile.</p>
      </div>
    );
  }

  const displayName = user.displayName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'User';
  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const roleDisplay = user.roles?.map((r: any) => typeof r === 'string' ? r : (r?.name || r?.code || '')).join(', ')?.replace(/_/g, ' ') || 'No Role';

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">My Profile</h1>
        <p className="text-neutral-500 dark:text-neutral-400 mt-1">View and manage your account information</p>
      </div>

      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 overflow-hidden">
        <div className="bg-gradient-to-r from-primary-600 to-primary-700 h-32 relative">
          <div className="absolute -bottom-12 left-8 group">
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
            {profileImageUrl ? (
              <img src={profileImageUrl} alt={displayName} className="w-24 h-24 rounded-full border-4 border-white dark:border-neutral-700 shadow-lg object-cover bg-white" />
            ) : (
              <div className="w-24 h-24 rounded-full bg-white dark:bg-neutral-700 border-4 border-white dark:border-neutral-700 shadow-lg flex items-center justify-center">
                <span className="text-3xl font-bold text-primary-600 dark:text-primary-400">{initials}</span>
              </div>
            )}
            <button
              onClick={() => setShowPhotoModal(true)}
              disabled={isUploadingPhoto}
              className="absolute bottom-0 right-0 w-8 h-8 bg-primary-600 hover:bg-primary-700 text-white rounded-full flex items-center justify-center shadow-lg border-2 border-white dark:border-neutral-700 transition-colors"
              title="View / change profile photo"
            >
              {isUploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="pt-16 pb-6 px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">{displayName}</h2>
              <p className="text-neutral-500 dark:text-neutral-400">{user.email}</p>
            </div>
            <div className="mt-4 md:mt-0">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400 text-sm font-medium">
                <Shield className="w-4 h-4" />
                {roleDisplay}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white border-b border-neutral-200 dark:border-neutral-700 pb-2">
                Personal Information
              </h3>
              <InfoRow icon={<User className="w-5 h-5" />} label="Full Name" value={displayName} />
              <InfoRow icon={<Mail className="w-5 h-5" />} label="Email Address" value={user.email} />
              {user.phone && <InfoRow icon={<Phone className="w-5 h-5" />} label="Phone Number" value={user.phone} />}
              {user.department && <InfoRow icon={<Briefcase className="w-5 h-5" />} label="Department" value={user.department} />}
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white border-b border-neutral-200 dark:border-neutral-700 pb-2">
                Account Details
              </h3>
              <InfoRow icon={<Shield className="w-5 h-5" />} label="Role" value={roleDisplay} />
              <InfoRow icon={<Building2 className="w-5 h-5" />} label="Assigned Hostel" value={hostelInfo?.hostelname || 'Not Assigned'} />
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </div>
                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Account Status</p>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    user.isActive
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                  }`}>
                    {user.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              {user.designation && <InfoRow icon={<MapPin className="w-5 h-5" />} label="Designation" value={user.designation} />}
            </div>
          </div>
        </div>
      </div>

      {/* Photo Preview Modal */}
      {showPhotoModal && !cropImage && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowPhotoModal(false)}>
          <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="bg-gradient-to-br from-primary-500 to-primary-700 p-8 flex justify-center">
              {profileImageUrl ? (
                <img src={profileImageUrl} alt={displayName} className="w-64 h-64 rounded-full object-cover border-4 border-white/20 shadow-xl" />
              ) : (
                <div className="w-64 h-64 rounded-full bg-white/10 border-4 border-white/20 flex items-center justify-center">
                  <span className="text-7xl font-bold text-white/80">{initials}</span>
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-center text-lg font-semibold text-neutral-900 dark:text-white mb-4">{displayName}</p>
              <div className="flex gap-3">
                {profileImageUrl && (
                  <button
                    onClick={handleRemovePhoto}
                    disabled={isUploadingPhoto}
                    className="px-4 py-2.5 border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium inline-flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove
                  </button>
                )}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 px-4 py-2.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium inline-flex items-center justify-center gap-2"
                >
                  <Edit3 className="w-4 h-4" />
                  {profileImageUrl ? 'Change Photo' : 'Upload Photo'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Crop Modal */}
      {cropImage && (
        <ImageCropModal
          imageUrl={cropImage}
          onConfirm={handleCropComplete}
          onCancel={() => setCropImage(null)}
        />
      )}
    </div>
  );
};

const InfoRow: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="flex items-center gap-3">
    <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-400">
      {icon}
    </div>
    <div>
      <p className="text-sm text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className="font-medium text-neutral-900 dark:text-white">{value}</p>
    </div>
  </div>
);

// ─── Image Crop Modal (WhatsApp-style) ───
const ImageCropModal: React.FC<{
  imageUrl: string;
  onConfirm: (croppedDataUrl: string) => void;
  onCancel: () => void;
}> = ({ imageUrl, onConfirm, onCancel }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const FRAME = 300;
  const OUTPUT = 400;

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setImgSize({ w: img.width, h: img.height });
      const s = Math.max(FRAME / img.width, FRAME / img.height);
      setScale(s);
      setOffset({ x: (FRAME - img.width * s) / 2, y: (FRAME - img.height * s) / 2 });
    };
    img.src = imageUrl;
  }, [imageUrl]);

  const clampOffset = useCallback((ox: number, oy: number, s: number) => {
    const sw = imgSize.w * s;
    const sh = imgSize.h * s;
    return {
      x: Math.min(0, Math.max(FRAME - sw, ox)),
      y: Math.min(0, Math.max(FRAME - sh, oy)),
    };
  }, [imgSize]);

  const onPointerDown = (e: React.PointerEvent) => {
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setOffset(clampOffset(dragStart.current.ox + dx, dragStart.current.oy + dy, scale));
  };
  const onPointerUp = () => setDragging(false);

  const handleZoom = (newScale: number) => {
    const minScale = Math.max(FRAME / imgSize.w, FRAME / imgSize.h);
    const s = Math.max(minScale, Math.min(3, newScale));
    const cx = FRAME / 2, cy = FRAME / 2;
    const nx = cx - ((cx - offset.x) / scale) * s;
    const ny = cy - ((cy - offset.y) / scale) * s;
    setScale(s);
    setOffset(clampOffset(nx, ny, s));
  };

  const handleSave = () => {
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const ctx = canvas.getContext('2d')!;
    ctx.beginPath();
    ctx.arc(OUTPUT / 2, OUTPUT / 2, OUTPUT / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    const ratio = OUTPUT / FRAME;
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, offset.x * ratio, offset.y * ratio, imgSize.w * scale * ratio, imgSize.h * scale * ratio);
      onConfirm(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.src = imageUrl;
  };

  const minScale = imgSize.w > 0 ? Math.max(FRAME / imgSize.w, FRAME / imgSize.h) : 1;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl p-6 max-w-sm w-full" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-4 text-center">Adjust Photo</h3>
        <div className="flex justify-center mb-4">
          <div
            ref={containerRef}
            className="relative overflow-hidden cursor-grab active:cursor-grabbing"
            style={{ width: FRAME, height: FRAME, borderRadius: '50%', border: '3px solid rgba(99,102,241,0.5)' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
          >
            {imgSize.w > 0 && (
              <img src={imageUrl} alt="Crop preview" draggable={false} className="select-none"
                style={{ position: 'absolute', left: offset.x, top: offset.y, width: imgSize.w * scale, height: imgSize.h * scale, maxWidth: 'none' }} />
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 mb-6 px-2">
          <svg className="w-4 h-4 text-neutral-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>
          <input type="range" min={minScale} max={3} step={0.01} value={scale} onChange={e => handleZoom(parseFloat(e.target.value))} className="flex-1 accent-primary-600" />
          <svg className="w-5 h-5 text-neutral-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>
        </div>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 px-4 py-2.5 border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors font-medium">Cancel</button>
          <button onClick={handleSave} className="flex-1 px-4 py-2.5 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium">Save Photo</button>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
