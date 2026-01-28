import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store';
import { User, Mail, Phone, Building2, Shield, Calendar, MapPin, Briefcase } from 'lucide-react';
import { authFetch } from '../utils/authFetch';

interface HostelInfo {
  hostelid: string;
  hostelname: string;
}

const ProfilePage: React.FC = () => {
  const { user } = useAuthStore();
  const [hostelInfo, setHostelInfo] = useState<HostelInfo | null>(null);

  useEffect(() => {
    if (user?.hostelId) {
      authFetch(`/api/v1/hostels/${user.hostelId}`)
        .then(res => res.json())
        .then(jsonData => {
          // Handle wrapped responses
          const data = jsonData?.data || jsonData;
          if (data && data.hostelname) {
            setHostelInfo(data);
          }
        })
        .catch(err => console.error('Error fetching hostel:', err));
    }
  }, [user?.hostelId]);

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
          <div className="absolute -bottom-12 left-8">
            <div className="w-24 h-24 rounded-full bg-white dark:bg-neutral-700 border-4 border-white dark:border-neutral-700 shadow-lg flex items-center justify-center">
              <span className="text-3xl font-bold text-primary-600 dark:text-primary-400">{initials}</span>
            </div>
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
              
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                  <User className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </div>
                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Full Name</p>
                  <p className="font-medium text-neutral-900 dark:text-white">{displayName}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                  <Mail className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </div>
                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Email Address</p>
                  <p className="font-medium text-neutral-900 dark:text-white">{user.email}</p>
                </div>
              </div>

              {user.phone && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                    <Phone className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">Phone Number</p>
                    <p className="font-medium text-neutral-900 dark:text-white">{user.phone}</p>
                  </div>
                </div>
              )}

              {user.department && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                    <Briefcase className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">Department</p>
                    <p className="font-medium text-neutral-900 dark:text-white">{user.department}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-neutral-900 dark:text-white border-b border-neutral-200 dark:border-neutral-700 pb-2">
                Account Details
              </h3>
              
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </div>
                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Role</p>
                  <p className="font-medium text-neutral-900 dark:text-white">{roleDisplay}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </div>
                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Assigned Hostel</p>
                  <p className="font-medium text-neutral-900 dark:text-white">
                    {hostelInfo?.hostelname || 'Not Assigned'}
                  </p>
                </div>
              </div>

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

              {user.designation && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-700 flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                  </div>
                  <div>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">Designation</p>
                    <p className="font-medium text-neutral-900 dark:text-white">{user.designation}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
