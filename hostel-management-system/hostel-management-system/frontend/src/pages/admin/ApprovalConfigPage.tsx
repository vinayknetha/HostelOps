import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, CardHeader, PageHeader, Button, Icons
} from '../../components/ui';
import MermaidDiagram from '../../components/ui/MermaidDiagram';
import { authFetch } from '../../utils/authFetch';
import toast from 'react-hot-toast';

// ─── Mermaid Diagram Definitions ──────────────────────────────────
const BOOKING_LIFECYCLE_CHART = `
flowchart TD
    subgraph CREATION["STAGE 1: Booking Created"]
        A[Guest/Staff submits booking] --> B{Booking saved\\nstatus = Pending\\nlevel = 1}
        B --> C1["Email 1: BOOKING_PENDING\\nTo: Guest\\nChannel: Email + SMS"]
        B --> C2["Email 2: BOOKING_RECEIVED\\nTo: Highest-level Admin FYI\\nChannel: InApp + Email + SMS"]
        B --> C3["Email 3: APPROVAL_REQUIRED_1\\nTo: Level 1 Approvers\\nChannel: InApp + Email + SMS"]
        B --> C4{invitedByEmail provided\\nAND not a system user?}
        C4 -->|Yes| C5["Email 4: Token Approval Email\\nTo: External inviting staff\\nChannel: Email only"]
        C4 -->|No| C6["Skipped"]
    end

    subgraph LEVEL1["STAGE 2: Level 1 Approval"]
        D{Level 1 Approver\\ntakes action}
        D -->|Approve| E{More levels\\nconfigured?}
        D -->|Reject| F["Rejected\\nNO EMAIL SENT ⚠"]
        E -->|Yes| G["Email 5: APPROVAL_REQUIRED_2\\nTo: Level 2 Approvers"]
        E -->|No| H[Final Approval]
    end

    subgraph LEVEL2["STAGE 3: Level 2 Approval"]
        I{Level 2 Approver\\ntakes action}
        I -->|Approve| J{More levels?}
        I -->|Reject| K["Rejected\\nNO EMAIL SENT ⚠"]
        J -->|Yes| L["APPROVAL_REQUIRED_N\\nTo: Next level"]
        J -->|No| M[Final Approval]
    end

    subgraph PAYMENT["STAGE 4: Payment"]
        M --> N["PaymentPending\\n48h token generated"]
        N --> O["Email 6: Payment Required\\nTo: Guest\\nIncludes: Payment link"]
    end

    subgraph CONFIRMED["STAGE 5: Confirmed"]
        P[Guest pays via Razorpay] --> Q["Confirmed"]
        Q --> R["Email 7: BOOKING_CONFIRMED\\nTo: Guest"]
        Q --> S["Event: PaymentCompleted\\nTo: Hostel Staff"]
    end

    subgraph CHECKIN["STAGE 6: Check-in / Check-out"]
        T["Check-in"] --> U["Event → Hostel Staff"]
        V["Check-out"] --> W["Event → Hostel Staff"]
    end

    subgraph ESCALATION["Background: Escalation"]
        X{Stale beyond\\nescalation hours?} -->|Yes| Y["Escalation Notification\\nTo: Current-level approvers"]
    end

    CREATION --> LEVEL1
    LEVEL1 --> LEVEL2
    LEVEL2 --> PAYMENT
    PAYMENT --> CONFIRMED
    CONFIRMED --> CHECKIN
`;

const ROLES_ACTIONS_CHART = `
flowchart LR
    subgraph ROLES["System Roles"]
        R2["TENANT_ADMIN"]
        R3["HOSTEL_ADMIN"]
        R4["WARDEN"]
        R5["CARETAKER"]
        R6["STAFF / Faculty"]
        R7["Guest"]
    end

    subgraph ACTIONS["Actions & Emails"]
        A1["Create Booking\\n→ BOOKING_PENDING to Guest\\n→ BOOKING_RECEIVED to Admin\\n→ APPROVAL_REQUIRED to L1\\n→ Token email to Inviter"]
        A2["Approve L1\\n→ APPROVAL_REQUIRED to L2\\nor Payment email"]
        A3["Approve L2+\\n→ Next level or Payment"]
        A4["Reject\\n→ none ⚠ GAP"]
        A5["Final Approve\\n→ Payment Required to Guest"]
        A6["Complete Payment\\n→ BOOKING_CONFIRMED to Guest\\n→ Event to Staff"]
        A7["Check-in / Check-out\\n→ Event to Staff"]
    end

    R6 --> A1
    R7 --> A1
    R3 --> A1
    R6 --> A2
    R4 --> A2
    R3 --> A3
    R2 --> A3
    R3 --> A5
    R7 --> A6
    R4 --> A7
    R5 --> A7
    R3 --> A7
    R3 --> A4
    R4 --> A4
`;

// ─── Email Reference Table Data ──────────────────────────────────
interface EmailRef {
  num: string;
  template: string;
  trigger: string;
  recipient: string;
  channels: string;
  hasTemplate: string;
}

const EMAIL_REFS: EmailRef[] = [
  { num: '1', template: 'BOOKING_PENDING', trigger: 'Booking created', recipient: 'Guest', channels: 'Email + SMS', hasTemplate: 'Yes' },
  { num: '2', template: 'BOOKING_RECEIVED', trigger: 'Booking created', recipient: 'Highest-level Admin (FYI)', channels: 'InApp + Email + SMS', hasTemplate: 'Yes' },
  { num: '3', template: 'APPROVAL_REQUIRED_1', trigger: 'Booking created', recipient: 'Level 1 approvers', channels: 'InApp + Email + SMS', hasTemplate: 'Yes' },
  { num: '4', template: 'Token approval email', trigger: 'Booking created', recipient: 'External inviting staff', channels: 'Email', hasTemplate: 'Inline HTML' },
  { num: '5', template: 'APPROVAL_REQUIRED_2', trigger: 'Level 1 approved', recipient: 'Level 2 approvers', channels: 'InApp + Email + SMS', hasTemplate: 'Yes' },
  { num: '6', template: 'APPROVAL_REQUIRED (fallback)', trigger: 'Level N approved', recipient: 'Level N+1 approvers', channels: 'InApp + Email + SMS', hasTemplate: 'Yes' },
  { num: '7', template: 'Payment Required', trigger: 'Final approval', recipient: 'Guest', channels: 'Email + SMS', hasTemplate: 'Inline text' },
  { num: '8', template: 'BOOKING_CONFIRMED', trigger: 'Payment completed', recipient: 'Guest', channels: 'Email + SMS', hasTemplate: 'Yes' },
  { num: '9', template: 'PaymentCompleted event', trigger: 'Payment completed', recipient: 'Hostel staff', channels: 'InApp + Email + SMS', hasTemplate: 'Event system' },
  { num: '10', template: 'CheckIn event', trigger: 'Guest checked in', recipient: 'Hostel staff', channels: 'InApp + Email + SMS', hasTemplate: 'Event system' },
  { num: '11', template: 'CheckOut event', trigger: 'Guest checked out', recipient: 'Hostel staff', channels: 'InApp + Email + SMS', hasTemplate: 'Event system' },
  { num: '12', template: 'Escalation reminder', trigger: 'Stale approval (30min)', recipient: 'Current-level approvers', channels: 'InApp + Email', hasTemplate: 'Inline text' },
  { num: '-', template: 'BOOKING_REJECTED', trigger: 'Booking rejected', recipient: 'Guest / Inviter', channels: '-', hasTemplate: 'MISSING' },
  { num: '-', template: 'BOOKING_CANCELLED', trigger: 'Booking cancelled', recipient: 'Guest', channels: '-', hasTemplate: 'MISSING' },
  { num: '-', template: 'PAYMENT_REMINDER', trigger: 'Payment link expiring', recipient: 'Guest', channels: '-', hasTemplate: 'MISSING' },
];

const IDENTIFIED_GAPS = [
  { id: 1, title: 'Rejection', desc: 'No email sent to guest or inviting staff when booking is rejected' },
  { id: 2, title: 'Cancellation', desc: 'No email sent to guest when booking is cancelled' },
  { id: 3, title: 'Inviting staff (system user)', desc: 'If inviting staff is a registered user but doesn\'t hold the Level 1 approver role, they receive NO approval email' },
  { id: 4, title: 'Payment SMS on token path', desc: 'Token-based approval endpoint does NOT send SMS to guest for payment (only email), while in-app endpoint sends both' },
  { id: 5, title: 'Payment reminder', desc: 'No reminder sent before payment link expires (48h)' },
  { id: 6, title: 'No approver confirmation', desc: 'Approver receives no confirmation that their action was recorded' },
];

// ─── Types ───────────────────────────────────────────────────────────
interface ApprovalLevel {
  id: string;
  order: number;
  name: string;
  roleId: string | null;
  roleCode: string;
  roleName: string | null;
  escalationHours: number;
  isRequired: boolean;
}

interface Role {
  id: string;
  code: string;
  name: string;
}

// ─── Permissions Matrix (static, kept for reference) ─────────────────
interface Permission {
  action: string;
  admin: boolean;
  warden: boolean;
  caretaker: boolean;
  studentsNITC: boolean;
  nonNITC: boolean;
  centresFaculties: boolean;
}

const PERMISSIONS: Permission[] = [
  { action: 'Create / Modify Hostel Policies', admin: true, warden: false, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'Add / Remove Hostels', admin: true, warden: false, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'Enable / Disable Guest Booking', admin: true, warden: false, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'View All Bookings (Hostel-wide)', admin: true, warden: false, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'View Hostel-Specific Bookings', admin: true, warden: true, caretaker: true, studentsNITC: false, nonNITC: false, centresFaculties: true },
  { action: 'Approve / Reject Guest Booking', admin: true, warden: true, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'Modify Booking Dates / Details', admin: true, warden: true, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: true },
  { action: 'Assign Rooms to Guests', admin: true, warden: true, caretaker: true, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'Check-in / Check-out Confirmation', admin: true, warden: true, caretaker: true, studentsNITC: true, nonNITC: true, centresFaculties: true },
  { action: 'Update Room Availability Status', admin: true, warden: true, caretaker: true, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'Generate Reports (Usage / Revenue)', admin: true, warden: true, caretaker: true, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'User Management (Add/Remove Staff)', admin: true, warden: false, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: false },
  { action: 'Bulk bookings', admin: true, warden: false, caretaker: false, studentsNITC: false, nonNITC: false, centresFaculties: true },
];

const PermissionCell: React.FC<{ allowed: boolean }> = ({ allowed }) => (
  <div className="flex items-center justify-center py-3">
    <div className={`${allowed ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'} rounded-md p-1`}>
      {allowed ? <Icons.Check className="w-5 h-5" strokeWidth={3} /> : <Icons.X className="w-5 h-5" strokeWidth={3} />}
    </div>
  </div>
);

// ─── Main Page ───────────────────────────────────────────────────────
const ApprovalConfigPage: React.FC = () => {
  const [levels, setLevels] = useState<ApprovalLevel[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [showPermissions, setShowPermissions] = useState(true);
  const [showLifecycleDiagram, setShowLifecycleDiagram] = useState(true);
  const [showRolesDiagram, setShowRolesDiagram] = useState(true);
  const [showEmailRef, setShowEmailRef] = useState(true);
  const [showGaps, setShowGaps] = useState(true);

  // Edit form state
  const [editForm, setEditForm] = useState({ name: '', roleCode: '', roleId: '', escalationHours: 48, isRequired: true });
  // Add form state
  const [addForm, setAddForm] = useState({ name: '', roleCode: '', roleId: '', escalationHours: 48, isRequired: true });

  const fetchData = useCallback(async () => {
    try {
      const [levelsRes, rolesRes] = await Promise.all([
        authFetch('/api/v1/config/approval-levels/manage'),
        authFetch('/api/v1/config/roles'),
      ]);
      const levelsData = await levelsRes.json();
      const rolesData = await rolesRes.json();
      if (levelsData.success) setLevels(levelsData.data.levels);
      if (rolesData.success) setRoles(rolesData.data.filter((r: Role) => r.code !== 'SUPER_ADMIN' && r.code !== 'TENANT_ADMIN'));
    } catch (err) {
      console.error('Failed to load approval config:', err);
      toast.error('Failed to load approval configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleAdd = async () => {
    if (!addForm.name.trim() || !addForm.roleCode) {
      toast.error('Level name and approver role are required');
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch('/api/v1/config/approval-levels', {
        method: 'POST',
        body: JSON.stringify({
          name: addForm.name.trim(),
          roleId: addForm.roleId || null,
          roleCode: addForm.roleCode,
          escalationHours: addForm.escalationHours,
          isRequired: addForm.isRequired,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Approval level added');
        setShowAddForm(false);
        setAddForm({ name: '', roleCode: '', roleId: '', escalationHours: 48, isRequired: true });
        await fetchData();
      } else {
        toast.error(data.message || 'Failed to add level');
      }
    } catch { toast.error('Failed to add level'); }
    finally { setSaving(false); }
  };

  const startEdit = (level: ApprovalLevel) => {
    setEditingId(level.id);
    setEditForm({
      name: level.name,
      roleCode: level.roleCode,
      roleId: level.roleId || '',
      escalationHours: level.escalationHours,
      isRequired: level.isRequired,
    });
  };

  const handleUpdate = async () => {
    if (!editingId || !editForm.name.trim() || !editForm.roleCode) {
      toast.error('Level name and approver role are required');
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch(`/api/v1/config/approval-levels/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editForm.name.trim(),
          roleId: editForm.roleId || null,
          roleCode: editForm.roleCode,
          escalationHours: editForm.escalationHours,
          isRequired: editForm.isRequired,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Approval level updated');
        setEditingId(null);
        await fetchData();
      } else {
        toast.error(data.message || 'Failed to update level');
      }
    } catch { toast.error('Failed to update level'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      const res = await authFetch(`/api/v1/config/approval-levels/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success('Approval level deleted');
        setDeleteConfirm(null);
        await fetchData();
      } else {
        toast.error(data.message || 'Failed to delete level');
      }
    } catch { toast.error('Failed to delete level'); }
    finally { setSaving(false); }
  };

  const handleMove = async (id: string, direction: 'up' | 'down') => {
    const idx = levels.findIndex(l => l.id === id);
    if ((direction === 'up' && idx === 0) || (direction === 'down' && idx === levels.length - 1)) return;
    const newLevels = [...levels];
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    [newLevels[idx], newLevels[swapIdx]] = [newLevels[swapIdx], newLevels[idx]];
    // Assign new order numbers
    const reordered = newLevels.map((l, i) => ({ ...l, order: i + 1 }));
    setLevels(reordered);
    try {
      const res = await authFetch('/api/v1/config/approval-levels-reorder', {
        method: 'PUT',
        body: JSON.stringify({ levels: reordered.map(l => ({ id: l.id, order: l.order })) }),
      });
      const data = await res.json();
      if (!data.success) {
        toast.error('Failed to reorder');
        await fetchData();
      }
    } catch {
      toast.error('Failed to reorder');
      await fetchData();
    }
  };

  const getRoleName = (code: string) => roles.find(r => r.code === code)?.name || code;

  const selectClass = "w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500";
  const inputClass = selectClass;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Icons.Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <PageHeader
        title="Approval Workflow Configuration"
        description="Configure approval levels for guest booking workflow"
      />

      {/* Info banner */}
      <Card className="border-l-4 border-l-primary-500 bg-primary-50 dark:bg-primary-900/20">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Icons.Info className="w-5 h-5 text-primary-600 dark:text-primary-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 text-sm text-slate-700 dark:text-slate-300">
              <p className="font-medium text-primary-600 dark:text-primary-400 mb-1">Booking Approval Workflow</p>
              <p>
                Each guest booking passes through the approval levels below in order.
                Approvers with the assigned role at each level can approve or reject the booking.
                Reorder levels using the arrow buttons. Changes take effect immediately for new bookings.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Approval Levels Editor */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Icons.GitBranch className="w-5 h-5 text-primary-600" />
              Approval Levels ({levels.length})
            </h3>
            {!showAddForm && (
              <Button
                size="sm"
                onClick={() => setShowAddForm(true)}
                leftIcon={<Icons.Plus className="w-4 h-4" />}
              >
                Add Level
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {levels.length === 0 && !showAddForm && (
            <div className="text-center py-12 text-neutral-500">
              <Icons.ListChecks className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No approval levels configured</p>
              <p className="text-sm mt-1">Add your first approval level to set up the booking workflow.</p>
            </div>
          )}

          {levels.map((level, idx) => (
            <motion.div
              key={level.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`border rounded-xl p-4 ${
                editingId === level.id
                  ? 'border-primary-300 dark:border-primary-700 bg-primary-50/50 dark:bg-primary-900/10'
                  : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800/50'
              }`}
            >
              {editingId === level.id ? (
                /* ── Edit Mode ── */
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-primary-600 dark:text-primary-400">
                    <Icons.Pencil className="w-4 h-4" />
                    Editing Level {level.order}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Level Name</label>
                      <input
                        className={inputClass}
                        value={editForm.name}
                        onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                        placeholder="e.g., Department Verification"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Approver Role</label>
                      <select
                        className={selectClass}
                        value={editForm.roleCode}
                        onChange={e => {
                          const role = roles.find(r => r.code === e.target.value);
                          setEditForm(f => ({ ...f, roleCode: e.target.value, roleId: role?.id || '' }));
                        }}
                      >
                        <option value="">Select role...</option>
                        {roles.map(r => <option key={r.id} value={r.code}>{r.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Escalation (hours)</label>
                      <input
                        type="number"
                        className={inputClass}
                        value={editForm.escalationHours}
                        onChange={e => setEditForm(f => ({ ...f, escalationHours: parseInt(e.target.value) || 0 }))}
                        min={1}
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editForm.isRequired}
                          onChange={e => setEditForm(f => ({ ...f, isRequired: e.target.checked }))}
                          className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                        />
                        <span className="text-sm text-neutral-700 dark:text-neutral-300">Required</span>
                      </label>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Button size="sm" onClick={handleUpdate} isLoading={saving}>
                      Save Changes
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : deleteConfirm === level.id ? (
                /* ── Delete Confirmation ── */
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Icons.AlertTriangle className="w-5 h-5 text-red-500" />
                    <span className="text-sm text-neutral-700 dark:text-neutral-300">
                      Delete <strong>"{level.name}"</strong>? This cannot be undone.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="danger" onClick={() => handleDelete(level.id)} isLoading={saving}>
                      Delete
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteConfirm(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                /* ── Display Mode ── */
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 font-bold text-sm">
                      {level.order}
                    </div>
                    <div>
                      <div className="font-medium text-neutral-900 dark:text-white">{level.name}</div>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="flex items-center gap-1">
                          <Icons.Shield className="w-3 h-3" />
                          {level.roleName || getRoleName(level.roleCode)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Icons.Clock className="w-3 h-3" />
                          {level.escalationHours}h escalation
                        </span>
                        {level.isRequired && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-[10px] font-medium">
                            Required
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleMove(level.id, 'up')}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 dark:hover:text-neutral-200 dark:hover:bg-neutral-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Move up"
                    >
                      <Icons.ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleMove(level.id, 'down')}
                      disabled={idx === levels.length - 1}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 dark:hover:text-neutral-200 dark:hover:bg-neutral-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Move down"
                    >
                      <Icons.ChevronDown className="w-4 h-4" />
                    </button>
                    <div className="w-px h-5 bg-neutral-200 dark:bg-neutral-700 mx-1" />
                    <button
                      onClick={() => startEdit(level)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:text-primary-400 dark:hover:bg-primary-900/20 transition-colors"
                      title="Edit level"
                    >
                      <Icons.Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(level.id)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:text-red-400 dark:hover:bg-red-900/20 transition-colors"
                      title="Delete level"
                    >
                      <Icons.Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          ))}

          {/* Add Level Form */}
          {showAddForm && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="border-2 border-dashed border-primary-300 dark:border-primary-700 rounded-xl p-4 bg-primary-50/30 dark:bg-primary-900/10"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-primary-600 dark:text-primary-400 mb-4">
                <Icons.Plus className="w-4 h-4" />
                Add New Approval Level (will be added as Level {levels.length + 1})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Level Name</label>
                  <input
                    className={inputClass}
                    value={addForm.name}
                    onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="e.g., HOD Verification"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Approver Role</label>
                  <select
                    className={selectClass}
                    value={addForm.roleCode}
                    onChange={e => {
                      const role = roles.find(r => r.code === e.target.value);
                      setAddForm(f => ({ ...f, roleCode: e.target.value, roleId: role?.id || '' }));
                    }}
                  >
                    <option value="">Select role...</option>
                    {roles.map(r => <option key={r.id} value={r.code}>{r.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Escalation (hours)</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={addForm.escalationHours}
                    onChange={e => setAddForm(f => ({ ...f, escalationHours: parseInt(e.target.value) || 0 }))}
                    min={1}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addForm.isRequired}
                      onChange={e => setAddForm(f => ({ ...f, isRequired: e.target.checked }))}
                      className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-neutral-700 dark:text-neutral-300">Required</span>
                  </label>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-4">
                <Button size="sm" onClick={handleAdd} isLoading={saving}>
                  Add Level
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { setShowAddForm(false); setAddForm({ name: '', roleCode: '', roleId: '', escalationHours: 48, isRequired: true }); }}>
                  Cancel
                </Button>
              </div>
            </motion.div>
          )}

          {/* Visual flow preview */}
          {levels.length >= 2 && (
            <div className="pt-4 border-t border-neutral-200 dark:border-neutral-700">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-3">Approval Flow Preview</p>
              <div className="flex items-center gap-2 flex-wrap">
                {levels.map((level, idx) => (
                  <React.Fragment key={level.id}>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800">
                      <span className="text-xs font-bold text-primary-700 dark:text-primary-300">{level.order}</span>
                      <span className="text-xs text-primary-600 dark:text-primary-400">{level.name}</span>
                    </div>
                    {idx < levels.length - 1 && (
                      <Icons.ArrowRight className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                    )}
                  </React.Fragment>
                ))}
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                  <Icons.CheckCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs text-emerald-600 dark:text-emerald-400">Confirmed</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Permissions Matrix (collapsible) */}
      <Card>
        <CardHeader>
          <button
            onClick={() => setShowPermissions(!showPermissions)}
            className="flex items-center justify-between w-full text-left"
          >
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Icons.Shield className="w-5 h-5 text-slate-500" />
              Authorization & Permissions Matrix
            </h3>
            {showPermissions
              ? <Icons.ChevronUp className="w-5 h-5 text-neutral-400" />
              : <Icons.ChevronDown className="w-5 h-5 text-neutral-400" />
            }
          </button>
        </CardHeader>
        {showPermissions && (
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-300 dark:border-slate-600">
                    <th className="px-6 py-4 text-left text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-80">Action / Permission</th>
                    <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">Admin</th>
                    <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">Warden</th>
                    <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">Caretaker</th>
                    <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">Students-NITC</th>
                    <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">Non-NITC</th>
                    <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white min-w-32">Centres/Faculties</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSIONS.map((permission, idx) => (
                    <tr
                      key={idx}
                      className={`border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                        idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/50'
                      }`}
                    >
                      <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">{permission.action}</td>
                      <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700"><PermissionCell allowed={permission.admin} /></td>
                      <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700"><PermissionCell allowed={permission.warden} /></td>
                      <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700"><PermissionCell allowed={permission.caretaker} /></td>
                      <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700"><PermissionCell allowed={permission.studentsNITC} /></td>
                      <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700"><PermissionCell allowed={permission.nonNITC} /></td>
                      <td className="px-4 py-0 text-center"><PermissionCell allowed={permission.centresFaculties} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        )}
      </Card>
      {/* Booking Lifecycle — Email Flow Diagram */}
      <Card>
        <CardHeader>
          <button
            onClick={() => setShowLifecycleDiagram(!showLifecycleDiagram)}
            className="flex items-center justify-between w-full text-left"
          >
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Icons.GitBranch className="w-5 h-5 text-blue-500" />
              Booking Lifecycle — Email Flow
            </h3>
            {showLifecycleDiagram
              ? <Icons.ChevronUp className="w-5 h-5 text-neutral-400" />
              : <Icons.ChevronDown className="w-5 h-5 text-neutral-400" />
            }
          </button>
        </CardHeader>
        {showLifecycleDiagram && (
          <CardContent>
            <MermaidDiagram chart={BOOKING_LIFECYCLE_CHART} className="py-4" />
          </CardContent>
        )}
      </Card>

      {/* Roles, Actions & Emails Diagram */}
      <Card>
        <CardHeader>
          <button
            onClick={() => setShowRolesDiagram(!showRolesDiagram)}
            className="flex items-center justify-between w-full text-left"
          >
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Icons.Users className="w-5 h-5 text-violet-500" />
              Roles, Actions & Emails Triggered
            </h3>
            {showRolesDiagram
              ? <Icons.ChevronUp className="w-5 h-5 text-neutral-400" />
              : <Icons.ChevronDown className="w-5 h-5 text-neutral-400" />
            }
          </button>
        </CardHeader>
        {showRolesDiagram && (
          <CardContent>
            <MermaidDiagram chart={ROLES_ACTIONS_CHART} className="py-4" />
          </CardContent>
        )}
      </Card>

      {/* Email/Notification Reference Table */}
      <Card>
        <CardHeader>
          <button
            onClick={() => setShowEmailRef(!showEmailRef)}
            className="flex items-center justify-between w-full text-left"
          >
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Icons.Mail className="w-5 h-5 text-emerald-500" />
              Email / Notification Reference
            </h3>
            {showEmailRef
              ? <Icons.ChevronUp className="w-5 h-5 text-neutral-400" />
              : <Icons.ChevronDown className="w-5 h-5 text-neutral-400" />
            }
          </button>
        </CardHeader>
        {showEmailRef && (
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-300 dark:border-slate-600">
                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 w-10">#</th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600">Template</th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600">Trigger</th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600">Recipient</th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600">Channels</th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-slate-900 dark:text-white">Has Template?</th>
                  </tr>
                </thead>
                <tbody>
                  {EMAIL_REFS.map((ref, idx) => (
                    <tr
                      key={idx}
                      className={`border-b border-slate-200 dark:border-slate-700 ${
                        ref.hasTemplate === 'MISSING'
                          ? 'bg-red-50 dark:bg-red-900/10'
                          : idx % 2 === 0
                            ? 'bg-white dark:bg-slate-900'
                            : 'bg-slate-50 dark:bg-slate-800/50'
                      }`}
                    >
                      <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 border-r border-slate-200 dark:border-slate-700">{ref.num}</td>
                      <td className="px-4 py-3 text-sm font-mono text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">{ref.template}</td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">{ref.trigger}</td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">{ref.recipient}</td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700">{ref.channels}</td>
                      <td className="px-4 py-3 text-sm">
                        {ref.hasTemplate === 'MISSING' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-medium">
                            MISSING
                          </span>
                        ) : (
                          <span className="text-slate-700 dark:text-slate-300">{ref.hasTemplate}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Identified Gaps */}
      <Card>
        <CardHeader>
          <button
            onClick={() => setShowGaps(!showGaps)}
            className="flex items-center justify-between w-full text-left"
          >
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Icons.AlertTriangle className="w-5 h-5 text-amber-500" />
              Identified Gaps ({IDENTIFIED_GAPS.length})
            </h3>
            {showGaps
              ? <Icons.ChevronUp className="w-5 h-5 text-neutral-400" />
              : <Icons.ChevronDown className="w-5 h-5 text-neutral-400" />
            }
          </button>
        </CardHeader>
        {showGaps && (
          <CardContent className="space-y-3">
            {IDENTIFIED_GAPS.map(gap => (
              <div
                key={gap.id}
                className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800"
              >
                <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 text-xs font-bold">
                  {gap.id}
                </span>
                <div>
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-200">{gap.title}</p>
                  <p className="text-sm text-amber-700 dark:text-amber-400 mt-0.5">{gap.desc}</p>
                </div>
              </div>
            ))}
          </CardContent>
        )}
      </Card>
    </motion.div>
  );
};

export default ApprovalConfigPage;
