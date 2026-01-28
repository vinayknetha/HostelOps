import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Card, CardContent, Button, Badge, PageHeader, Spinner, Icons
} from '../../components/ui';
import { RoleBlock } from '../../components/workflow/RoleBlock';
import { ApprovalSlot } from '../../components/workflow/ApprovalSlot';
import toast from 'react-hot-toast';
import { authFetch } from '../../utils/authFetch';

interface Role {
  id: string;
  code: string;
  name: string;
  description: string;
}

interface ApprovalLevel {
  id: string;
  order: number;
  name: string;
  roleCode: string | null;
  roleName: string | null;
  userId: string | null;
  escalationHours: number;
}

interface Workflow {
  id: string;
  name: string;
  bookingType: string;
  description: string | null;
  isActive: boolean;
  levels: ApprovalLevel[];
}

const BOOKING_TYPES = ['Guest', 'Staff', 'Conference', 'Event', 'Workshop'];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const ApprovalConfigPage: React.FC = () => {
  const [bookingType, setBookingType] = useState<string>('Guest');
  const [availableRoles, setAvailableRoles] = useState<Role[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [currentWorkflow, setCurrentWorkflow] = useState<Workflow | null>(null);
  const [levels, setLevels] = useState<ApprovalLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Load roles and workflows on mount
  useEffect(() => {
    loadRoles();
    loadWorkflows();
  }, []);

  // Update levels when booking type changes
  useEffect(() => {
    const workflow = workflows.find(w => w.bookingType === bookingType && w.isActive);
    setCurrentWorkflow(workflow || null);

    if (workflow && workflow.levels.length > 0) {
      setLevels(workflow.levels.map(l => ({
        id: l.id || crypto.randomUUID(),
        order: l.order,
        name: l.name,
        roleCode: l.roleCode,
        roleName: l.roleName,
        userId: l.userId,
        escalationHours: l.escalationHours || 48
      })));
    } else {
      // Initialize with 3 default empty levels
      setLevels([
        { id: crypto.randomUUID(), order: 1, name: 'Approval 1', roleCode: null, roleName: null, userId: null, escalationHours: 48 },
        { id: crypto.randomUUID(), order: 2, name: 'Approval 2', roleCode: null, roleName: null, userId: null, escalationHours: 24 },
        { id: crypto.randomUUID(), order: 3, name: 'Approval 3', roleCode: null, roleName: null, userId: null, escalationHours: 24 },
      ]);
    }
    setHasChanges(false);
  }, [bookingType, workflows]);

  const loadRoles = async () => {
    // Roles that should not be shown in the approval workflow configuration
    // Using standard SCREAMING_SNAKE_CASE format
    const excludedRoles = ['GUEST', 'SUPER_ADMIN', 'TENANT_ADMIN'];
    
    try {
      const response = await authFetch('/api/v1/config/roles');
      const data = await response.json();
      console.log('[Hierarchy] Raw roles from API:', data.data);
      if (data.success) {
        // Filter out excluded roles (GUEST, SUPER_ADMIN, TENANT_ADMIN)
        const filteredRoles = (data.data || []).filter((role: Role) => {
          if (excludedRoles.includes(role.code)) {
            console.log('[Hierarchy] Excluding role:', role.code);
            return false;
          }
          return true;
        });
        console.log('[Hierarchy] Filtered roles:', filteredRoles.map((r: Role) => r.code));
        setAvailableRoles(filteredRoles);
      }
    } catch (error) {
      console.error('Failed to load roles:', error);
      // Fallback to default roles if API fails
      setAvailableRoles([
        { id: '1', code: 'DEPT_HEAD', name: 'Department Head', description: 'Department level authority' },
        { id: '2', code: 'WARDEN', name: 'Warden', description: 'Approve bookings and manage rooms' },
        { id: '3', code: 'HOSTEL_ADMIN', name: 'Hostel Administrator', description: 'Full hostel management' },
        { id: '4', code: 'CARETAKER', name: 'Caretaker', description: 'Day-to-day operations' },
        { id: '5', code: 'STAFF', name: 'Staff', description: 'General staff' },
      ]);
    }
  };

  const loadWorkflows = async () => {
    setIsLoading(true);
    try {
      const response = await authFetch('/api/v1/config/workflows');
      const data = await response.json();
      if (data.success) {
        // Transform the API response to match our interface
        const transformed = (data.data || []).map((w: any) => ({
          id: w.id,
          name: w.name,
          bookingType: w.bookingType,
          description: w.description,
          isActive: w.isActive,
          levels: (w.levels || []).map((l: any) => ({
            id: l.id,
            order: l.levelOrder,
            name: l.levelName,
            roleCode: l.approverRoleCode,
            roleName: null,
            userId: l.approverUserId,
            escalationHours: l.escalationHours || 48
          }))
        }));
        setWorkflows(transformed);
      }
    } catch (error) {
      console.error('Failed to load workflows:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = (levelId: string, roleCode: string, roleName: string) => {
    setLevels(prev => prev.map(level =>
      level.id === levelId ? { ...level, roleCode, roleName } : level
    ));
    setHasChanges(true);
  };

  const handleRemoveRole = (levelId: string) => {
    setLevels(prev => prev.map(level =>
      level.id === levelId ? { ...level, roleCode: null, roleName: null } : level
    ));
    setHasChanges(true);
  };

  const handleUpdateLevelName = (levelId: string, name: string) => {
    setLevels(prev => prev.map(level =>
      level.id === levelId ? { ...level, name } : level
    ));
    setHasChanges(true);
  };

  const handleUpdateEscalation = (levelId: string, hours: number) => {
    setLevels(prev => prev.map(level =>
      level.id === levelId ? { ...level, escalationHours: hours } : level
    ));
    setHasChanges(true);
  };

  const addLevel = () => {
    const newOrder = levels.length + 1;
    setLevels([...levels, {
      id: crypto.randomUUID(),
      order: newOrder,
      name: `Approval ${newOrder}`,
      roleCode: null,
      roleName: null,
      userId: null,
      escalationHours: 24
    }]);
    setHasChanges(true);
  };

  const removeLevel = (levelId: string) => {
    if (levels.length <= 1) {
      toast.error('At least one approval level is required');
      return;
    }
    const updatedLevels = levels
      .filter(l => l.id !== levelId)
      .map((l, index) => ({ ...l, order: index + 1 }));
    setLevels(updatedLevels);
    setHasChanges(true);
  };

  const saveWorkflow = async () => {
    // Validate at least one level has a role
    const configuredLevels = levels.filter(l => l.roleCode);
    if (configuredLevels.length === 0) {
      toast.error('Please assign at least one role to an approval level');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: `${bookingType} Booking Approval`,
        bookingType,
        description: `Approval workflow for ${bookingType.toLowerCase()} bookings`,
        levels: configuredLevels.map(l => ({
          levelOrder: l.order,
          levelName: l.name,
          approverRoleCode: l.roleCode,
          approverUserId: l.userId,
          escalationHours: l.escalationHours,
          isRequired: true
        }))
      };

      let response;
      if (currentWorkflow) {
        // Update existing workflow - first delete old levels, then update
        response = await authFetch(`/api/v1/config/workflows/${currentWorkflow.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: payload.name, description: payload.description, isActive: true })
        });

        // Delete existing levels and add new ones
        for (const level of currentWorkflow.levels) {
          await authFetch(`/api/v1/config/workflows/${currentWorkflow.id}/levels/${level.id}`, {
            method: 'DELETE'
          });
        }

        // Add new levels
        for (const level of payload.levels) {
          await authFetch(`/api/v1/config/workflows/${currentWorkflow.id}/levels`, {
            method: 'POST',
            body: JSON.stringify(level)
          });
        }
      } else {
        // Create new workflow
        response = await authFetch('/api/v1/config/workflows', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      if (response.ok) {
        toast.success('Workflow saved successfully');
        setHasChanges(false);
        loadWorkflows(); // Reload to get fresh data
      } else {
        const error = await response.json();
        toast.error(error.message || 'Failed to save workflow');
      }
    } catch (error) {
      console.error('Failed to save workflow:', error);
      toast.error('Failed to save workflow');
    } finally {
      setIsSaving(false);
    }
  };

  // Get used roles to show as dimmed
  const usedRoleCodes = new Set(levels.filter(l => l.roleCode).map(l => l.roleCode!));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="Approval Hierarchy"
        description="Configure the approval hierarchy and workflow for different booking types"
        actions={
          <div className="flex items-center gap-3">
            {hasChanges && (
              <Badge variant="warning">Unsaved Changes</Badge>
            )}
            <Button
              onClick={saveWorkflow}
              disabled={!hasChanges || isSaving}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isSaving ? (
                <>
                  <Spinner size="sm" className="mr-2" />
                  Saving...
                </>
              ) : (
                <>
                  <Icons.Save className="w-4 h-4 mr-2" />
                  Save Workflow
                </>
              )}
            </Button>
          </div>
        }
      />

      {/* Booking Type Selector */}
      <Card>
        <CardContent className="p-4">
          <label className="block text-sm font-medium text-slate-400 mb-3">
            Select Booking Type
          </label>
          <div className="flex flex-wrap gap-2">
            {BOOKING_TYPES.map((type) => {
              const hasWorkflow = workflows.some(w => w.bookingType === type && w.isActive);
              return (
                <button
                  key={type}
                  onClick={() => setBookingType(type)}
                  className={`
                    px-4 py-2 rounded-lg font-medium transition-all
                    ${bookingType === type
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }
                  `}
                >
                  {type}
                  {hasWorkflow && (
                    <Icons.Check className="w-4 h-4 ml-2 inline-block text-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Main Configuration Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Available Roles Panel */}
        <Card className="lg:col-span-1">
          <CardContent className="p-4">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Icons.Users className="w-5 h-5 text-amber-500" />
              Available Roles
            </h3>
            <p className="text-sm text-slate-400 mb-4">
              Drag roles to approval levels on the right
            </p>
            <div className="space-y-3">
              {availableRoles.map((role) => (
                <RoleBlock
                  key={role.id}
                  role={role}
                  isUsed={usedRoleCodes.has(role.code)}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Approval Levels Panel */}
        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Icons.Workflow className="w-5 h-5 text-amber-500" />
                Approval Flow for {bookingType} Bookings
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={addLevel}
                className="text-amber-500 border-amber-500/50 hover:bg-amber-500/10"
              >
                <Icons.Plus className="w-4 h-4 mr-1" />
                Add Level
              </Button>
            </div>

            <p className="text-sm text-slate-400 mb-6">
              Drop roles into each approval level. Bookings will progress through these levels in order.
            </p>

            {/* Flow Visualization */}
            <div className="relative">
              {/* Connection Lines */}
              <div className="absolute left-[20px] top-[40px] bottom-[40px] w-0.5 bg-gradient-to-b from-amber-500 via-amber-500/50 to-emerald-500 z-0" />

              <div className="space-y-6 relative z-10">
                {/* Start Node */}
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center shadow-lg">
                    <Icons.FileText className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-slate-300 font-medium">Booking Submitted</span>
                </div>

                {/* Approval Levels */}
                <AnimatePresence mode="popLayout">
                  {levels.map((level, index) => (
                    <motion.div
                      key={level.id}
                      layout
                      className="ml-14 relative"
                    >
                      {/* Remove Level Button */}
                      {levels.length > 1 && (
                        <button
                          onClick={() => removeLevel(level.id)}
                          className="absolute -right-2 -top-2 w-6 h-6 bg-red-500/20 hover:bg-red-500/40 rounded-full flex items-center justify-center transition-colors z-20"
                          title="Remove level"
                        >
                          <Icons.X className="w-3 h-3 text-red-400" />
                        </button>
                      )}
                      <ApprovalSlot
                        level={level}
                        onDrop={(roleCode, roleName) => handleDrop(level.id, roleCode, roleName)}
                        onRemove={() => handleRemoveRole(level.id)}
                        onUpdateName={(name) => handleUpdateLevelName(level.id, name)}
                        onUpdateEscalation={(hours) => handleUpdateEscalation(level.id, hours)}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>

                {/* End Node */}
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg">
                    <Icons.Check className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-slate-300 font-medium">Fully Approved</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Preview Section */}
      <Card>
        <CardContent className="p-4">
          <h3 className="text-lg font-semibold text-white mb-4">Workflow Preview</h3>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="info">Submitted</Badge>
            {levels.filter(l => l.roleCode).map((level, index) => (
              <React.Fragment key={level.id}>
                <Icons.ArrowRight className="w-4 h-4 text-slate-500" />
                <Badge variant="warning">{level.name}: {level.roleCode}</Badge>
              </React.Fragment>
            ))}
            <Icons.ArrowRight className="w-4 h-4 text-slate-500" />
            <Badge variant="success">Approved</Badge>
          </div>
          {levels.filter(l => l.roleCode).length === 0 && (
            <p className="text-slate-500 text-sm mt-2">
              No approval levels configured. Drag roles to the slots above.
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default ApprovalConfigPage;
