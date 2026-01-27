import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons } from '../ui';

interface ApprovalLevel {
  id: string;
  order: number;
  name: string;
  roleCode: string | null;
  roleName: string | null;
  userId: string | null;
  escalationHours: number;
}

interface ApprovalSlotProps {
  level: ApprovalLevel;
  onDrop: (roleCode: string, roleName: string) => void;
  onRemove: () => void;
  onUpdateName: (name: string) => void;
  onUpdateEscalation: (hours: number) => void;
}

const getRoleColor = (code: string): string => {
  const colors: Record<string, string> = {
    'HOSTEL_ADMIN': 'bg-purple-500',
    'WARDEN': 'bg-blue-500',
    'CARETAKER': 'bg-teal-500',
    'STAFF': 'bg-slate-500',
    'DEPT_HEAD': 'bg-amber-500',
  };
  return colors[code] || 'bg-emerald-500';
};

export const ApprovalSlot: React.FC<ApprovalSlotProps> = ({
  level,
  onDrop,
  onRemove,
  onUpdateName,
  onUpdateEscalation,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(level.name);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const roleCode = e.dataTransfer.getData('roleCode');
    const roleName = e.dataTransfer.getData('roleName');
    if (roleCode) {
      onDrop(roleCode, roleName);
    }
  };

  const handleNameSave = () => {
    onUpdateName(editName);
    setIsEditing(false);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className={`
        relative border-2 rounded-2xl p-4 transition-all duration-200
        ${isDragOver
          ? 'border-amber-500 bg-amber-500/10 scale-[1.02]'
          : level.roleCode
            ? 'border-slate-600 bg-slate-800/50'
            : 'border-dashed border-slate-600 bg-slate-800/30'
        }
      `}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Level Number Badge */}
      <div className="absolute -top-3 -left-3 w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-sm shadow-lg">
        {level.order}
      </div>

      {/* Level Name */}
      <div className="mb-3 ml-4">
        {isEditing ? (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleNameSave}
              onKeyDown={(e) => e.key === 'Enter' && handleNameSave()}
              className="bg-slate-700 text-white px-2 py-1 rounded text-sm border border-slate-600 focus:border-amber-500 focus:outline-none"
              autoFocus
            />
          </div>
        ) : (
          <h4
            className="text-white/80 text-sm font-medium cursor-pointer hover:text-white transition-colors"
            onClick={() => setIsEditing(true)}
            title="Click to edit name"
          >
            {level.name}
          </h4>
        )}
      </div>

      {/* Role Display / Drop Zone */}
      <div className="min-h-[60px] flex items-center justify-center">
        <AnimatePresence mode="wait">
          {level.roleCode ? (
            <motion.div
              key="role"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="flex items-center gap-3"
            >
              <div className={`${getRoleColor(level.roleCode)} text-white px-4 py-2 rounded-lg shadow-lg`}>
                <span className="font-bold">{level.roleCode}</span>
                {level.roleName && (
                  <span className="text-xs opacity-80 ml-1">({level.roleName})</span>
                )}
              </div>
              <button
                onClick={onRemove}
                className="p-1.5 hover:bg-red-500/20 rounded-full transition-colors group"
                title="Remove role"
              >
                <Icons.X className="w-4 h-4 text-slate-400 group-hover:text-red-400" />
              </button>
            </motion.div>
          ) : (
            <motion.p
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`text-sm ${isDragOver ? 'text-amber-400' : 'text-slate-500'}`}
            >
              {isDragOver ? 'Drop role here' : 'Drag a role here'}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Escalation Hours */}
      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>Escalation:</span>
        <select
          value={level.escalationHours}
          onChange={(e) => onUpdateEscalation(parseInt(e.target.value))}
          className="bg-slate-700 text-white px-2 py-1 rounded text-xs border border-slate-600 focus:border-amber-500 focus:outline-none"
        >
          <option value={12}>12 hours</option>
          <option value={24}>24 hours</option>
          <option value={48}>48 hours</option>
          <option value={72}>72 hours</option>
        </select>
      </div>
    </motion.div>
  );
};

export default ApprovalSlot;
