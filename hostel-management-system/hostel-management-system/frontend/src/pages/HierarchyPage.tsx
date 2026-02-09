import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, PageHeader, Spinner, cn, Icons, UserProfileTooltip } from '../components/ui';
// Uses authFetch which handles auth internally
import { authFetch } from '../utils/authFetch';
import type { HostelDto, SimpleUserDto } from '../services/api';

// ─── Types ───────────────────────────────────────────
interface CampusGroup {
  campus: string;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ElementType;
  convener?: SimpleUserDto;
  hostels: HostelDto[];
}

// ─── Campus config ───────────────────────────────────
const campusConfig: Record<string, { label: string; color: string; bgColor: string; borderColor: string; icon: React.ElementType }> = {
  Central: {
    label: 'Central Campus',
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-50 dark:bg-blue-900/20',
    borderColor: 'border-blue-200 dark:border-blue-800',
    icon: Icons.Building2,
  },
  West: {
    label: 'West Campus (Boys)',
    color: 'text-emerald-600 dark:text-emerald-400',
    bgColor: 'bg-emerald-50 dark:bg-emerald-900/20',
    borderColor: 'border-emerald-200 dark:border-emerald-800',
    icon: Icons.Building,
  },
  WestLadies: {
    label: 'West Campus (Ladies)',
    color: 'text-purple-600 dark:text-purple-400',
    bgColor: 'bg-purple-50 dark:bg-purple-900/20',
    borderColor: 'border-purple-200 dark:border-purple-800',
    icon: Icons.Building,
  },
};

// ─── Connector line SVG ──────────────────────────────
const VerticalConnector: React.FC<{ height?: number; className?: string }> = ({ height = 32, className }) => (
  <div className={cn('flex justify-center', className)}>
    <svg width="2" height={height} className="text-neutral-300 dark:text-neutral-600">
      <line x1="1" y1="0" x2="1" y2={height} stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
    </svg>
  </div>
);

// ─── Person card ─────────────────────────────────────
const PersonCard: React.FC<{
  name: string;
  role: string;
  email?: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ElementType;
  size?: 'lg' | 'md' | 'sm';
  userId?: string;
  phone?: string;
  department?: string;
  designation?: string;
  profileImage?: string;
  onHoverStart?: (e: React.MouseEvent, userId: string) => void | Promise<void>;
  onHoverEnd?: () => void;
}> = ({ name, role, email, color, bgColor, borderColor, icon: Icon, size = 'md', userId, phone: _phone, department: _department, designation: _designation, profileImage: _profileImage, onHoverStart, onHoverEnd }) => {
  const sizeClasses = {
    lg: 'p-3',
    md: 'p-2.5',
    sm: 'px-2.5 py-1.5',
  };
  const iconSizeClasses = {
    lg: 'w-10 h-10',
    md: 'w-8 h-8',
    sm: 'w-6 h-6',
  };
  const iconInner = {
    lg: 'w-5 h-5',
    md: 'w-4 h-4',
    sm: 'w-3.5 h-3.5',
  };
  const titleSize = {
    lg: 'text-base font-bold',
    md: 'text-sm font-semibold',
    sm: 'text-xs font-semibold leading-tight',
  };

  return (
    <div
      className={cn(
        'rounded-xl border shadow-sm transition-shadow',
        bgColor,
        borderColor,
        sizeClasses[size],
        userId && onHoverStart && 'hover:shadow-md cursor-pointer'
      )}
    >
      <div className={cn('flex items-center', size === 'sm' ? 'gap-2' : 'gap-3')}>
        <div className={cn('rounded-full flex items-center justify-center shrink-0', bgColor, color, iconSizeClasses[size])}>
          <Icon className={iconInner[size]} />
        </div>
        <div 
          style={{ flex: '1 1 0%', minWidth: 0 }}
          onMouseEnter={userId && onHoverStart ? (e) => onHoverStart(e, userId) : undefined}
          onMouseLeave={onHoverEnd}
        >
          <p className={cn(color, titleSize[size])} style={{ wordBreak: 'break-word' }}>{name}</p>
          <p className={cn(size === 'sm' ? 'text-[10px] leading-tight' : 'text-xs', 'text-neutral-500 dark:text-neutral-400')}>{role}</p>
          {email && size !== 'sm' && (
            <p className="text-[10px] text-neutral-400 dark:text-neutral-500 print-hide-email" style={{ wordBreak: 'break-word' }}>{email}</p>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Hostel node ─────────────────────────────────────
const HostelNode: React.FC<{
  hostel: HostelDto;
  campusColor: string;
  expanded: boolean;
  onToggle: () => void;
  onHoverStart: (e: React.MouseEvent, userId: string) => void | Promise<void>;
  onHoverEnd: () => void;
}> = ({ hostel, campusColor, expanded, onToggle, onHoverStart, onHoverEnd }) => (
  <div className="w-full">
    <button
      onClick={onToggle}
      className={cn(
        'w-full text-left rounded-lg border p-2.5 transition-all',
        'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700',
        'hover:shadow-md hover:border-neutral-300 dark:hover:border-neutral-600'
      )}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
        <Icons.Home className={cn('w-4 h-4', campusColor)} style={{ flexShrink: 0 }} />
        <span className="font-medium text-sm text-neutral-800 dark:text-white" style={{ flex: '1 1 0%', minWidth: 0 }}>
          {hostel.name}
        </span>
        <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500" style={{ flexShrink: 0 }}>
          {hostel.code}
        </span>
        <Icons.ChevronDown
          className={cn('w-4 h-4 text-neutral-400 transition-transform duration-200', expanded && 'rotate-180')}
          style={{ flexShrink: 0 }}
        />
      </div>
    </button>

    {expanded && (
      <div className="relative">
          {/* Connection line */}
          <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-neutral-200 dark:bg-neutral-700" />
          
          <div className="pl-12 pt-2 space-y-2">
            {/* Show wardens from junction table if available, else fallback to single warden */}
            {hostel.wardens && hostel.wardens.length > 0 ? (
              hostel.wardens.map((w) => (
                <div key={w.id} className="relative">
                  <div className="absolute left-[-1.5rem] top-1/2 w-6 h-0.5 bg-neutral-200 dark:bg-neutral-700" />
                  <PersonCard
                    name={w.fullName}
                    role={w.role === 'Warden' ? (w.isPrimary && hostel.wardens!.length > 1 ? 'Senior Warden' : 'Warden') : `Warden — ${w.role}`}
                    email={w.email}
                    userId={w.id}
                    onHoverStart={onHoverStart}
                    onHoverEnd={onHoverEnd}
                    color="text-amber-600 dark:text-amber-400"
                    bgColor="bg-amber-50 dark:bg-amber-900/20"
                    borderColor="border-amber-200 dark:border-amber-800"
                    icon={Icons.Shield}
                    size="sm"
                  />
                </div>
              ))
            ) : hostel.warden ? (
              <div className="relative">
                <div className="absolute left-[-1.5rem] top-1/2 w-6 h-0.5 bg-neutral-200 dark:bg-neutral-700" />
                <PersonCard
                  name={hostel.warden.fullName}
                  role="Warden"
                  email={hostel.warden.email}
                  userId={hostel.warden.id}
                  onHoverStart={onHoverStart}
                  onHoverEnd={onHoverEnd}
                  color="text-amber-600 dark:text-amber-400"
                  bgColor="bg-amber-50 dark:bg-amber-900/20"
                  borderColor="border-amber-200 dark:border-amber-800"
                  icon={Icons.Shield}
                  size="sm"
                />
              </div>
            ) : null}
            {hostel.caretaker && (
              <div className="relative">
                <div className="absolute left-[-1.5rem] top-1/2 w-6 h-0.5 bg-neutral-200 dark:bg-neutral-700" />
                <PersonCard
                  name={hostel.caretaker.fullName}
                  role="Caretaker"
                  email={hostel.caretaker.email}
                  userId={hostel.caretaker.id}
                  onHoverStart={onHoverStart}
                  onHoverEnd={onHoverEnd}
                  color="text-teal-600 dark:text-teal-400"
                  bgColor="bg-teal-50 dark:bg-teal-900/20"
                  borderColor="border-teal-200 dark:border-teal-800"
                  icon={Icons.UserCheck}
                  size="sm"
                />
              </div>
            )}
            {(!hostel.warden && (!hostel.wardens || hostel.wardens.length === 0) && !hostel.caretaker) && (
              <p className="text-xs text-neutral-400 italic py-1">No staff assigned</p>
            )}
          </div>
      </div>
    )}
  </div>
);

// ─── Campus group card ───────────────────────────────
const CampusCard: React.FC<{
  group: CampusGroup;
  expandedHostels: Set<string>;
  onToggleHostel: (id: string) => void;
  onHoverStart: (e: React.MouseEvent, userId: string) => void | Promise<void>;
  onHoverEnd: () => void;
}> = ({ group, expandedHostels, onToggleHostel, onHoverStart, onHoverEnd }) => {

  return (
    <div>
      <Card className={cn('border-2', group.borderColor)}>
        <CardContent className="p-0">
          {/* Campus header */}
          <div className={cn('px-4 py-3 rounded-t-lg', group.bgColor)}>
            <div className="flex items-center gap-2">
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', group.bgColor, group.color)}>
                <group.icon className="w-4 h-4" />
              </div>
              <div>
                <h3 className={cn('font-bold text-sm', group.color)}>{group.label}</h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {group.hostels.length} hostel{group.hostels.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Convener */}
          {group.convener && (
            <div className="px-4 pt-3">
              <p className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-1">
                Convener
              </p>
              <PersonCard
                name={group.convener.fullName}
                role="Convener"
                email={group.convener.email}
                userId={group.convener.id}
                onHoverStart={onHoverStart}
                onHoverEnd={onHoverEnd}
                color={group.color}
                bgColor={group.bgColor}
                borderColor={group.borderColor}
                icon={Icons.Crown}
                size="md"
              />
            </div>
          )}

          <div className="print-hide-connector"><VerticalConnector height={16} /></div>

          {/* Hostels list */}
          <div className="px-4 pb-4">
            <p className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-1.5">
              Hostels
            </p>
            <div className="space-y-1.5">
              {group.hostels.map((hostel) => (
                <HostelNode
                  key={hostel.id}
                  hostel={hostel}
                  campusColor={group.color}
                  expanded={expandedHostels.has(hostel.id)}
                  onToggle={() => onToggleHostel(hostel.id)}
                  onHoverStart={onHoverStart}
                  onHoverEnd={onHoverEnd}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// ─── Legend ───────────────────────────────────────────
const Legend: React.FC = () => (
  <div className="flex flex-wrap gap-4 text-xs text-neutral-500 dark:text-neutral-400">
    {[
      { icon: Icons.Crown, label: 'Convener', color: 'text-indigo-500' },
      { icon: Icons.Shield, label: 'Warden', color: 'text-amber-500' },
      { icon: Icons.UserCheck, label: 'Caretaker', color: 'text-teal-500' },
      { icon: Icons.Home, label: 'Hostel', color: 'text-neutral-500' },
    ].map(({ icon: Icon, label, color }) => (
      <div key={label} className="flex items-center gap-1.5">
        <Icon className={cn('w-3.5 h-3.5', color)} />
        <span>{label}</span>
      </div>
    ))}
  </div>
);

// ═════════════════════════════════════════════════════
// Main Page Component
// ═════════════════════════════════════════════════════
export default function HierarchyPage() {
  const [hostels, setHostels] = useState<HostelDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedHostels, setExpandedHostels] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  
  // Tooltip state
  const [tooltipUser, setTooltipUser] = useState<{
    id: string;
    fullName: string;
    email: string;
    phone?: string;
    department?: string;
    designation?: string;
    profileImage?: string;
    role?: string;
  } | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Tooltip handlers
  const handlePersonHover = async (e: React.MouseEvent, userId: string) => {
    // Clear any existing timeout
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
    }

    // Find basic user data from hostels array first
    let basicUserData: { id: string; fullName: string; email: string; role: string } | null = null;
    
    // Search in all possible locations for basic info
    for (const hostel of hostels) {
      // Check wardens array
      if (hostel.wardens) {
        const warden = hostel.wardens.find((w) => w.id === userId);
        if (warden) {
          basicUserData = {
            id: warden.id,
            fullName: warden.fullName,
            email: warden.email,
            role: warden.role,
          };
          break;
        }
      }
      // Check single warden
      if (hostel.warden && hostel.warden.id === userId) {
        basicUserData = {
          id: hostel.warden.id,
          fullName: hostel.warden.fullName,
          email: hostel.warden.email,
          role: 'Warden',
        };
        break;
      }
      // Check caretaker
      if (hostel.caretaker && hostel.caretaker.id === userId) {
        basicUserData = {
          id: hostel.caretaker.id,
          fullName: hostel.caretaker.fullName,
          email: hostel.caretaker.email,
          role: 'Caretaker',
        };
        break;
      }
    }
    
    // Check conveners in campus groups
    if (!basicUserData) {
      for (const group of campusGroups) {
        if (group.convener && group.convener.id === userId) {
          basicUserData = {
            id: group.convener.id,
            fullName: group.convener.fullName,
            email: group.convener.email,
            role: 'Convener',
          };
          break;
        }
      }
    }
    
    if (!basicUserData) return;

    // Set a timeout to fetch full user data and show tooltip
    tooltipTimeoutRef.current = setTimeout(async () => {
      try {
        // Fetch full user details including phone, department, designation, profileImage
        const response = await authFetch(`/api/v1/users/${userId}`);
        if (response.ok) {
          const result = await response.json();
          if (result.success && result.data) {
            const fullUser = result.data;
            setTooltipPosition({ x: e.clientX, y: e.clientY });
            setTooltipUser({
              id: basicUserData!.id,
              fullName: basicUserData!.fullName,
              email: basicUserData!.email,
              role: basicUserData!.role,
              phone: fullUser.phone,
              department: fullUser.department,
              designation: fullUser.designation,
              profileImage: fullUser.profileImageUrl,
            });
          } else {
            // If fetch failed, show basic data
            setTooltipPosition({ x: e.clientX, y: e.clientY });
            setTooltipUser(basicUserData);
          }
        } else {
          // If fetch failed, show basic data
          setTooltipPosition({ x: e.clientX, y: e.clientY });
          setTooltipUser(basicUserData);
        }
      } catch (err) {
        // On error, show basic data without phone/department/designation
        setTooltipPosition({ x: e.clientX, y: e.clientY });
        setTooltipUser(basicUserData);
      }
    }, 300);
  };

  const handlePersonLeave = () => {
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
      tooltipTimeoutRef.current = null;
    }
    setTooltipUser(null);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (tooltipTimeoutRef.current) {
        clearTimeout(tooltipTimeoutRef.current);
      }
    };
  }, []);

  const allExpanded = hostels.length > 0 && expandedHostels.size === hostels.length;

  const zoomIn = () => setZoom((z) => Math.min(z + 0.1, 2));
  const zoomOut = () => setZoom((z) => Math.max(z - 0.1, 0.3));
  const zoomReset = () => setZoom(1);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleAll = () => {
    if (allExpanded) {
      setExpandedHostels(new Set());
    } else {
      setExpandedHostels(new Set(hostels.map((h) => h.id)));
    }
  };

  const handleToggleHostel = (id: string) => {
    setExpandedHostels((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePrint = async () => {
    if (!printRef.current) return;
    // Expand all hostels first
    setExpandedHostels(new Set(hostels.map((h) => h.id)));
    // Wait for React to render expanded content
    await new Promise((r) => setTimeout(r, 600));
    window.print();
  };

  useEffect(() => {
    fetchHostels();
  }, []);

  const fetchHostels = async () => {
    try {
      setLoading(true);
      const res = await authFetch('/api/v1/hostels?pageSize=100');
      if (!res.ok) throw new Error('Failed to fetch hostels');
      const data = await res.json();
      // API may return { data: [...] } or [...] directly
      setHostels(Array.isArray(data) ? data : data.data ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  // Build campus groups from hostel data
  const campusGroups: CampusGroup[] = useMemo(() => {
    const grouped: Record<string, HostelDto[]> = {};
    for (const h of hostels) {
      const campus = h.campus || 'Unknown';
      if (!grouped[campus]) grouped[campus] = [];
      grouped[campus].push(h);
    }

    // Desired order
    const order = ['Central', 'West', 'WestLadies'];
    const groups: CampusGroup[] = [];

    for (const key of order) {
      const list = grouped[key];
      if (!list || list.length === 0) continue;
      const config = campusConfig[key] ?? campusConfig.Central;
      // Pick convener from any hostel in this group (they share the same one)
      const convener = list.find((h) => h.convener)?.convener;
      groups.push({
        campus: key,
        ...config,
        convener,
        hostels: list.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')),
      });
    }

    // Any remaining campuses (e.g. Unknown) — add at the beginning so they appear first
    const extras: CampusGroup[] = [];
    for (const [key, list] of Object.entries(grouped)) {
      if (order.includes(key) || list.length === 0) continue;
      extras.push({
        campus: key,
        label: key === 'Unknown' ? 'Other / Unassigned' : key,
        color: 'text-neutral-600 dark:text-neutral-400',
        bgColor: 'bg-neutral-50 dark:bg-neutral-800',
        borderColor: 'border-neutral-200 dark:border-neutral-700',
        icon: Icons.Building2,
        convener: list.find((h) => h.convener)?.convener,
        hostels: list.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')),
      });
    }

    return [...groups, ...extras];
  }, [hostels]);

  // Count totals - use unique IDs to avoid counting same person multiple times
  const uniqueWardenIds = new Set<string>();
  hostels.forEach((h) => {
    if (h.wardens && h.wardens.length > 0) {
      // Add all warden IDs from junction table
      h.wardens.forEach((w) => uniqueWardenIds.add(w.id));
    } else if (h.wardenId) {
      // Add single warden ID
      uniqueWardenIds.add(h.wardenId);
    }
  });
  const totalWardens = uniqueWardenIds.size;
  const totalCaretakers = new Set(hostels.filter((h) => h.caretaker).map((h) => h.caretakerId)).size;
  const totalConveners = new Set(hostels.filter((h) => h.convener).map((h) => h.convenerId)).size;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <Icons.AlertCircle className="w-12 h-12 mx-auto text-red-400 mb-4" />
          <p className="text-red-600 dark:text-red-400">{error}</p>
          <button
            onClick={fetchHostels}
            className="mt-4 text-sm text-primary-600 hover:underline"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Print styles */}
      <style>{`
        @media print {
          @page { size: landscape; margin: 2mm; }
          body, html {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
          }
          /* Hide everything not needed */
          body > * { display: none !important; }
          #root { display: block !important; }
          #root > * { display: block !important; }
          #root > * > * { display: block !important; }
          #root > * > * > * { display: block !important; }
          nav, aside, header, footer, .no-print { display: none !important; }

          /* Main layout wrappers — flatten */
          #root, #root > div, #root > div > div, #root > div > div > div,
          #root > div > div > div > div {
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            position: static !important;
            margin: 0 !important;
            padding: 0 !important;
            display: block !important;
          }

          /* KEY: use transform scale to shrink to fit one page */
          .print-hierarchy {
            position: relative !important;
            left: 0 !important;
            top: 0 !important;
            width: 200% !important;
            max-width: none !important;
            transform: scale(0.50) !important;
            transform-origin: top left !important;
            padding: 1mm !important;
            margin: 0 !important;
            font-size: 7pt !important;
            line-height: 1.25 !important;
            overflow: visible !important;
          }
          .print-hierarchy * {
            box-shadow: none !important;
            text-shadow: none !important;
            overflow: visible !important;
          }

          /* Typography */
          .print-hierarchy p, .print-hierarchy span { font-size: 6pt !important; }
          .print-hierarchy h3 { font-size: 7.5pt !important; margin: 0 !important; }

          /* 3-column flex for campus cards */
          .print-hierarchy .grid {
            display: flex !important;
            gap: 4px !important;
            align-items: flex-start !important;
          }
          .print-hierarchy .grid > * {
            flex: 1 1 0% !important;
            min-width: 0 !important;
          }

          /* Compact spacing */
          .print-hierarchy .space-y-4 > * + * { margin-top: 2px !important; }
          .print-hierarchy .space-y-1\.5 > * + * { margin-top: 1px !important; }
          .print-hierarchy .space-y-1 > * + * { margin-top: 0px !important; }
          .print-hierarchy .gap-4, .print-hierarchy .gap-3, .print-hierarchy .gap-2 { gap: 2px !important; }

          /* Compact padding */
          .print-hierarchy .p-0 { padding: 0 !important; }
          .print-hierarchy .p-2\.5,
          .print-hierarchy .p-3,
          .print-hierarchy .p-4,
          .print-hierarchy .px-4,
          .print-hierarchy .py-3,
          .print-hierarchy .px-2\.5,
          .print-hierarchy .py-1\.5 {
            padding: 1px 3px !important;
          }
          .print-hierarchy .pl-3 { padding-left: 4px !important; }
          .print-hierarchy .pt-1\.5, .print-hierarchy .pt-3 { padding-top: 1px !important; }
          .print-hierarchy .pb-4, .print-hierarchy .pb-3 { padding-bottom: 1px !important; }
          .print-hierarchy .mb-1\.5, .print-hierarchy .mb-1 { margin-bottom: 0 !important; }

          /* Borders & radius */
          .print-hierarchy .rounded-xl, .print-hierarchy .rounded-lg, .print-hierarchy .rounded-t-lg { border-radius: 2px !important; }
          .print-hierarchy .border, .print-hierarchy .border-2 { border-width: 0.5px !important; }

          /* Icons — small */
          .print-hierarchy svg { width: 8px !important; height: 8px !important; }
          .print-hierarchy .w-10, .print-hierarchy .h-10,
          .print-hierarchy .w-8, .print-hierarchy .h-8 {
            width: 12px !important; height: 12px !important;
          }
          .print-hierarchy .w-6, .print-hierarchy .h-6 {
            width: 10px !important; height: 10px !important;
          }

          /* Hide emails & connectors */
          .print-hierarchy .print-hide-email { display: none !important; }
          .print-hierarchy .print-hide-connector { display: none !important; }

          /* Chairperson — small */
          .print-hierarchy .max-w-sm { max-width: 180px !important; }

          /* Prevent page breaks */
          .print-hierarchy { page-break-inside: avoid; }

          /* Print-only title */
          .print-only-title { display: block !important; font-size: 9pt !important; }
        }
      `}</style>
      {/* Floating zoom/print toolbar */}
      <div className="no-print sticky top-2 z-50 flex justify-end px-4 sm:px-6 mb-2">
        <div className="inline-flex items-center gap-1 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg shadow-lg px-1 py-1">
          <button
            onClick={zoomOut}
            title="Zoom out"
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
          >
            <Icons.Minus className="w-4 h-4" />
          </button>
          <button
            onClick={zoomReset}
            title="Reset zoom"
            className="px-2 py-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-mono text-neutral-600 dark:text-neutral-300 min-w-[3rem] text-center transition-colors"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={zoomIn}
            title="Zoom in"
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
          >
            <Icons.Plus className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-neutral-200 dark:bg-neutral-600 mx-0.5" />
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
          >
            {isFullscreen ? <Icons.Minimize2 className="w-4 h-4" /> : <Icons.Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={handlePrint}
            title="Print"
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 transition-colors"
          >
            <Icons.Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={printRef}
        className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 print-hierarchy origin-top"
        style={zoom !== 1 ? { transform: `scale(${zoom})` } : undefined}
      >
      <PageHeader
        title="Organization Hierarchy"
        description="NITC hostel management structure — Conveners, Wardens, and Caretakers across campuses"
        className="no-print"
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              onClick={handleToggleAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm sm:px-4 sm:gap-2 font-medium rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
            >
              {allExpanded ? (
                <><Icons.ChevronsUp className="w-4 h-4" /><span className="hidden xs:inline">Collapse All</span><span className="xs:hidden">Collapse</span></>
              ) : (
                <><Icons.ChevronsDown className="w-4 h-4" /><span className="hidden xs:inline">Expand All</span><span className="xs:hidden">Expand</span></>
              )}
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm sm:px-4 sm:gap-2 font-medium rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
            >
              <Icons.Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        }
      />

      {/* Summary stats — hidden in print */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Campuses', value: campusGroups.length, icon: Icons.MapPin, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-900/20' },
          { label: 'Conveners', value: totalConveners, icon: Icons.Crown, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20' },
          { label: 'Wardens', value: totalWardens, icon: Icons.Shield, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20' },
          { label: 'Caretakers', value: totalCaretakers, icon: Icons.UserCheck, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-900/20' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div
            key={label}
            className={cn('rounded-xl border p-4', bg, 'border-neutral-200 dark:border-neutral-700')}
          >
            <div className="flex items-center gap-3">
              <div className={cn('rounded-full p-2.5 flex items-center justify-center', bg)}>
                <Icon className={cn('w-5 h-5', color)} />
              </div>
              <div className="flex flex-col">
                <p className="text-2xl font-bold text-neutral-900 dark:text-white leading-none">{value}</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Print-only title — visible only in @media print */}
      <div className="print-only-title" style={{ display: 'none', textAlign: 'center', marginBottom: '2px', fontSize: '9pt', fontWeight: 'bold' }}>
        NITC Hostel Organization Hierarchy
      </div>

      {/* Chairperson node at top */}
      <div className="flex justify-center">
        <div className="w-full max-w-md">
          <PersonCard
            name="Dr. Haribabu K"
            role="Chairperson, COW"
            color="text-rose-600 dark:text-rose-400"
            bgColor="bg-rose-50 dark:bg-rose-900/20"
            borderColor="border-rose-300 dark:border-rose-800"
            icon={Icons.Award}
            size="md"
          />
        </div>
      </div>

      <div className="print-hide-connector"><VerticalConnector height={24} /></div>

      {/* Campus groups */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {campusGroups.map((group) => (
          <CampusCard 
            key={group.campus} 
            group={group} 
            expandedHostels={expandedHostels} 
            onToggleHostel={handleToggleHostel}
            onHoverStart={handlePersonHover}
            onHoverEnd={handlePersonLeave}
          />
        ))}
      </div>

      {/* Legend — hidden in print */}
      <div className="no-print pt-4 border-t border-neutral-200 dark:border-neutral-700">
        <Legend />
      </div>
      
      {/* User Profile Tooltip */}
      <UserProfileTooltip
        user={tooltipUser}
        position={tooltipPosition}
        isVisible={!!tooltipUser}
      />
      </div>
    </div>
  );
}
