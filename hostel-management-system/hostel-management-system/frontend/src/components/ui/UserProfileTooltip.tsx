import React from 'react';
import { Building, Mail, Phone } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility function for merging classnames
function cn(...inputs: (string | undefined | null | boolean)[]) {
  return twMerge(clsx(inputs));
}

interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  department?: string;
  designation?: string;
  profileImage?: string;
  role?: string;
}

interface UserProfileTooltipProps {
  user: UserProfile | null;
  position: { x: number; y: number };
  isVisible: boolean;
}

export const UserProfileTooltip: React.FC<UserProfileTooltipProps> = ({
  user,
  position,
  isVisible,
}) => {
  if (!isVisible || !user) return null;

  // Get initials for avatar fallback
  const getInitials = (name: string) => {
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <div
      className="fixed z-50 pointer-events-none"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        transform: 'translate(-50%, -120%)',
      }}
    >
      <div
        className={cn(
          'bg-white dark:bg-neutral-800 rounded-lg shadow-lg border border-neutral-200 dark:border-neutral-700',
          'p-4 min-w-[280px] max-w-[320px]',
          'animate-in fade-in-0 zoom-in-95 duration-200'
        )}
      >
        {/* Header with Avatar */}
        <div className="flex items-start gap-3 mb-3">
          <div className="relative flex-shrink-0">
            {user.profileImage ? (
              <img
                src={user.profileImage}
                alt={user.fullName}
                className="w-12 h-12 rounded-full object-cover border-2 border-neutral-200 dark:border-neutral-600"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-semibold text-sm border-2 border-neutral-200 dark:border-neutral-600">
                {getInitials(user.fullName)}
              </div>
            )}
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-neutral-800" />
          </div>
          
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-base text-neutral-900 dark:text-white truncate">
              {user.fullName}
            </h3>
            {user.designation && (
              <p className="text-xs text-neutral-600 dark:text-neutral-400 truncate">
                {user.designation}
              </p>
            )}
            {user.role && (
              <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                {user.role}
              </span>
            )}
          </div>
        </div>

        {/* Separator */}
        <div className="border-t border-neutral-200 dark:border-neutral-700 my-3" />

        {/* Contact Information */}
        <div className="space-y-2">
          {user.department && (
            <div className="flex items-center gap-2 text-xs">
              <Building className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
              <span className="text-neutral-700 dark:text-neutral-300 truncate">
                {user.department}
              </span>
            </div>
          )}
          
          <div className="flex items-center gap-2 text-xs">
            <Mail className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
            <span className="text-neutral-700 dark:text-neutral-300 truncate">
              {user.email}
            </span>
          </div>
          
          {user.phone && (
            <div className="flex items-center gap-2 text-xs">
              <Phone className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
              <span className="text-neutral-700 dark:text-neutral-300">
                {user.phone}
              </span>
            </div>
          )}
        </div>

        {/* Arrow pointer */}
        <div
          className="absolute left-1/2 bottom-0 transform -translate-x-1/2 translate-y-full"
          style={{ width: 0, height: 0 }}
        >
          <div className="w-0 h-0 border-l-8 border-r-8 border-t-8 border-l-transparent border-r-transparent border-t-white dark:border-t-neutral-800" />
          <div className="absolute w-0 h-0 border-l-8 border-r-8 border-t-8 border-l-transparent border-r-transparent border-t-neutral-200 dark:border-t-neutral-700 -top-[1px] left-1/2 transform -translate-x-1/2" />
        </div>
      </div>
    </div>
  );
};
