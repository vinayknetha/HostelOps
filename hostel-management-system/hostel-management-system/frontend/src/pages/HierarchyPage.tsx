import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, PageHeader, Spinner, Badge, cn, Icons } from '../components/ui';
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
}> = ({ name, role, email, color, bgColor, borderColor, icon: Icon, size = 'md' }) => {
  const sizeClasses = {
    lg: 'p-5',
    md: 'p-4',
    sm: 'p-3',
  };
  const iconSizeClasses = {
    lg: 'w-12 h-12',
    md: 'w-10 h-10',
    sm: 'w-8 h-8',
  };
  const iconInner = {
    lg: 'w-6 h-6',
    md: 'w-5 h-5',
    sm: 'w-4 h-4',
  };
  const titleSize = {
    lg: 'text-lg font-bold',
    md: 'text-sm font-semibold',
    sm: 'text-xs font-semibold',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        'rounded-xl border shadow-sm',
        bgColor,
        borderColor,
        sizeClasses[size]
      )}
    >
      <div className="flex items-center gap-3">
        <div className={cn('rounded-full flex items-center justify-center', bgColor, color, iconSizeClasses[size])}>
          <Icon className={iconInner[size]} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn(color, titleSize[size], 'truncate')}>{name}</p>
          <p className={cn(size === 'sm' ? 'text-[10px]' : 'text-xs', 'text-neutral-500 dark:text-neutral-400')}>{role}</p>
          {email && (
            <p className={cn(size === 'sm' ? 'text-[10px]' : 'text-xs', 'text-neutral-400 dark:text-neutral-500 truncate mt-0.5')}>{email}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// ─── Hostel node ─────────────────────────────────────
const HostelNode: React.FC<{
  hostel: HostelDto;
  campusColor: string;
  expanded: boolean;
  onToggle: () => void;
}> = ({ hostel, campusColor, expanded, onToggle }) => (
  <motion.div
    layout
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className="w-full"
  >
    <button
      onClick={onToggle}
      className={cn(
        'w-full text-left rounded-lg border p-3 transition-all',
        'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700',
        'hover:shadow-md hover:border-neutral-300 dark:hover:border-neutral-600'
      )}
    >
      <div className="flex items-center gap-2">
        <Icons.Home className={cn('w-4 h-4 flex-shrink-0', campusColor)} />
        <span className="font-medium text-sm text-neutral-900 dark:text-white truncate min-w-0 flex-1">
          {hostel.name}
        </span>
        <span className="flex-shrink-0 text-xs font-mono px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-700 text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
          {hostel.code}
        </span>
        <motion.div
          className="flex-shrink-0"
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <Icons.ChevronDown className="w-4 h-4 text-neutral-400" />
        </motion.div>
      </div>
    </button>

    <AnimatePresence>
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="pl-6 pt-2 space-y-2">
            {/* Show wardens from junction table if available, else fallback to single warden */}
            {hostel.wardens && hostel.wardens.length > 0 ? (
              hostel.wardens.map((w) => (
                <PersonCard
                  key={w.id}
                  name={w.fullName}
                  role={w.role === 'Warden' ? (w.isPrimary && hostel.wardens!.length > 1 ? 'Senior Warden' : 'Warden') : `Warden — ${w.role}`}
                  email={w.email}
                  color="text-amber-600 dark:text-amber-400"
                  bgColor="bg-amber-50 dark:bg-amber-900/20"
                  borderColor="border-amber-200 dark:border-amber-800"
                  icon={Icons.Shield}
                  size="sm"
                />
              ))
            ) : hostel.warden ? (
              <PersonCard
                name={hostel.warden.fullName}
                role="Warden"
                email={hostel.warden.email}
                color="text-amber-600 dark:text-amber-400"
                bgColor="bg-amber-50 dark:bg-amber-900/20"
                borderColor="border-amber-200 dark:border-amber-800"
                icon={Icons.Shield}
                size="sm"
              />
            ) : null}
            {hostel.caretaker && (
              <PersonCard
                name={hostel.caretaker.fullName}
                role="Caretaker"
                email={hostel.caretaker.email}
                color="text-teal-600 dark:text-teal-400"
                bgColor="bg-teal-50 dark:bg-teal-900/20"
                borderColor="border-teal-200 dark:border-teal-800"
                icon={Icons.UserCheck}
                size="sm"
              />
            )}
            {(!hostel.warden && (!hostel.wardens || hostel.wardens.length === 0) && !hostel.caretaker) && (
              <p className="text-xs text-neutral-400 italic py-1">No staff assigned</p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  </motion.div>
);

// ─── Campus group card ───────────────────────────────
const CampusCard: React.FC<{
  group: CampusGroup;
  expandedHostels: Set<string>;
  onToggleHostel: (id: string) => void;
}> = ({ group, expandedHostels, onToggleHostel }) => {

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Card className={cn('border-2', group.borderColor)}>
        <CardContent className="p-0">
          {/* Campus header */}
          <div className={cn('px-5 py-4 rounded-t-lg', group.bgColor)}>
            <div className="flex items-center gap-3">
              <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', group.bgColor, group.color)}>
                <group.icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className={cn('font-bold text-base', group.color)}>{group.label}</h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {group.hostels.length} hostel{group.hostels.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Convener */}
          {group.convener && (
            <div className="px-5 pt-4">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">
                Convener
              </p>
              <PersonCard
                name={group.convener.fullName}
                role="Convener"
                email={group.convener.email}
                color={group.color}
                bgColor={group.bgColor}
                borderColor={group.borderColor}
                icon={Icons.Crown}
                size="md"
              />
            </div>
          )}

          <VerticalConnector height={24} />

          {/* Hostels list */}
          <div className="px-5 pb-5">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">
              Hostels
            </p>
            <div className="space-y-2">
              {group.hostels.map((hostel) => (
                <HostelNode
                  key={hostel.id}
                  hostel={hostel}
                  campusColor={group.color}
                  expanded={expandedHostels.has(hostel.id)}
                  onToggle={() => onToggleHostel(hostel.id)}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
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
  const printRef = useRef<HTMLDivElement>(null);

  const allExpanded = hostels.length > 0 && expandedHostels.size === hostels.length;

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

  const handlePrint = () => {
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
        hostels: list.sort((a, b) => a.name.localeCompare(b.name)),
      });
    }

    // Any remaining campuses
    for (const [key, list] of Object.entries(grouped)) {
      if (order.includes(key) || list.length === 0) continue;
      groups.push({
        campus: key,
        label: key,
        color: 'text-neutral-600 dark:text-neutral-400',
        bgColor: 'bg-neutral-50 dark:bg-neutral-800',
        borderColor: 'border-neutral-200 dark:border-neutral-700',
        icon: Icons.Building2,
        convener: list.find((h) => h.convener)?.convener,
        hostels: list.sort((a, b) => a.name.localeCompare(b.name)),
      });
    }

    return groups;
  }, [hostels]);

  // Count totals - use wardens array (junction table) when available, fallback to single warden
  const totalWardens = hostels.reduce((acc, h) => {
    if (h.wardens && h.wardens.length > 0) {
      // Count unique warden IDs (same person can be warden of multiple hostels)
      return acc + h.wardens.length;
    }
    return acc + (h.warden ? 1 : 0);
  }, 0);
  const totalCaretakers = hostels.filter((h) => h.caretaker).length;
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
    <div className="p-6 max-w-7xl mx-auto space-y-6 print-hierarchy" ref={printRef}>
      {/* Print styles */}
      <style>{`
        @media print {
          /* Hide everything except the hierarchy page */
          body * { visibility: hidden; }
          .print-hierarchy, .print-hierarchy * { visibility: visible; }
          .print-hierarchy {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 20px !important;
          }
          /* Hide non-printable elements */
          .no-print, nav, aside, header, .no-print * { display: none !important; }
          /* Expand all hostel nodes for print */
          .print-hierarchy button { pointer-events: none; }
          /* Force light background for print */
          .print-hierarchy .dark\\:bg-neutral-800 { background: white !important; }
          .print-hierarchy .dark\\:text-white { color: #111 !important; }
          /* Remove shadows and animations */
          .print-hierarchy * {
            box-shadow: none !important;
            animation: none !important;
            transition: none !important;
          }
          /* Page break control */
          .print-hierarchy .grid { break-inside: avoid; }
          @page {
            size: A4 landscape;
            margin: 15mm;
          }
        }
      `}</style>

      <PageHeader
        title="Organization Hierarchy"
        description="NITC hostel management structure — Conveners, Wardens, and Caretakers across campuses"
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

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Campuses', value: campusGroups.length, icon: Icons.MapPin, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-900/20' },
          { label: 'Conveners', value: totalConveners, icon: Icons.Crown, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20' },
          { label: 'Wardens', value: totalWardens, icon: Icons.Shield, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20' },
          { label: 'Caretakers', value: totalCaretakers, icon: Icons.UserCheck, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-900/20' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn('rounded-xl border p-4', bg, 'border-neutral-200 dark:border-neutral-700')}
          >
            <div className="flex items-center gap-3">
              <Icon className={cn('w-5 h-5', color)} />
              <div>
                <p className="text-2xl font-bold text-neutral-900 dark:text-white">{value}</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{label}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Chairperson node at top */}
      <div className="flex justify-center">
        <div className="w-full max-w-md">
          <PersonCard
            name="Dr. Haribabu K"
            role="Chairperson, COW (Committee of Wardens)"
            color="text-rose-600 dark:text-rose-400"
            bgColor="bg-rose-50 dark:bg-rose-900/20"
            borderColor="border-rose-300 dark:border-rose-800"
            icon={Icons.Award}
            size="lg"
          />
        </div>
      </div>

      <VerticalConnector height={40} />

      {/* Campus groups */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {campusGroups.map((group) => (
          <CampusCard key={group.campus} group={group} expandedHostels={expandedHostels} onToggleHostel={handleToggleHostel} />
        ))}
      </div>

      {/* Legend */}
      <div className="pt-4 border-t border-neutral-200 dark:border-neutral-700">
        <Legend />
      </div>
    </div>
  );
}
