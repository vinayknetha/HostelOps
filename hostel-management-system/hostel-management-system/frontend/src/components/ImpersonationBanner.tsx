import { useEffect, useState } from 'react';
import { AlertTriangle, Eye, Shield, X, Clock } from 'lucide-react';
import { useAuthStore } from '../store';
import { superAdminService } from '../services/api';

export function ImpersonationBanner() {
  const {
    isImpersonating,
    impersonationMode,
    impersonationExpiresAt,
    user,
    endImpersonation,
  } = useAuthStore();

  const [remainingTime, setRemainingTime] = useState<string>('');
  const [isEnding, setIsEnding] = useState(false);

  useEffect(() => {
    if (!isImpersonating || !impersonationExpiresAt) return;

    const updateRemainingTime = () => {
      const now = new Date();
      const expires = new Date(impersonationExpiresAt);
      const diff = expires.getTime() - now.getTime();

      if (diff <= 0) {
        setRemainingTime('Expired');
        // Auto-end session when expired
        handleEndSession();
        return;
      }

      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setRemainingTime(`${minutes}m ${seconds}s`);
    };

    updateRemainingTime();
    const interval = setInterval(updateRemainingTime, 1000);

    return () => clearInterval(interval);
  }, [isImpersonating, impersonationExpiresAt]);

  const handleEndSession = async () => {
    setIsEnding(true);
    try {
      await superAdminService.endImpersonation({ reason: 'manual' });
    } catch (error) {
      console.error('Failed to end impersonation on server:', error);
    } finally {
      endImpersonation();
      setIsEnding(false);
      // Reload to refresh with original user context
      window.location.reload();
    }
  };

  if (!isImpersonating) return null;

  const isViewOnly = impersonationMode === 'view_only';
  const bannerColor = isViewOnly
    ? 'bg-amber-500 border-amber-600'
    : 'bg-orange-500 border-orange-600';
  const iconColor = isViewOnly ? 'text-amber-900' : 'text-orange-900';

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-50 ${bannerColor} border-b-2 text-white shadow-lg`}
    >
      <div className="container mx-auto px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Mode Icon */}
            <div className={`p-1.5 rounded-full bg-white/20`}>
              {isViewOnly ? (
                <Eye className={`h-5 w-5 ${iconColor}`} />
              ) : (
                <Shield className={`h-5 w-5 ${iconColor}`} />
              )}
            </div>

            {/* Impersonation Info */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                <span className="font-semibold">
                  Impersonating: {user?.firstName} {user?.lastName}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm opacity-90">
                <span className="hidden sm:inline">|</span>
                <span>
                  Mode:{' '}
                  <span className="font-medium">
                    {isViewOnly ? 'View Only' : 'Full Access'}
                  </span>
                </span>
                {isViewOnly && (
                  <span className="text-xs bg-white/20 px-2 py-0.5 rounded">
                    Write operations disabled
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Side - Timer and End Button */}
          <div className="flex items-center gap-4">
            {/* Remaining Time */}
            <div className="flex items-center gap-1.5 text-sm">
              <Clock className="h-4 w-4" />
              <span className="font-mono">{remainingTime}</span>
            </div>

            {/* End Session Button */}
            <button
              onClick={handleEndSession}
              disabled={isEnding}
              className={`
                flex items-center gap-1.5 px-3 py-1.5 rounded-md
                bg-white/20 hover:bg-white/30 transition-colors
                text-sm font-medium
                disabled:opacity-50 disabled:cursor-not-allowed
              `}
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">
                {isEnding ? 'Ending...' : 'End Session'}
              </span>
            </button>
          </div>
        </div>

        {/* User Details Row */}
        <div className="flex items-center gap-4 mt-1 text-xs opacity-80">
          <span>Email: {user?.email}</span>
          {user?.roles && user.roles.length > 0 && (
            <>
              <span>|</span>
              <span>Roles: {user.roles.map((r: any) => typeof r === 'string' ? r : r?.code || r?.name || String(r)).join(', ')}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default ImpersonationBanner;
