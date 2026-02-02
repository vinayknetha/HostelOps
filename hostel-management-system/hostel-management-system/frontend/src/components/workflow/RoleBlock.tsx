import React from 'react';
import { motion } from 'framer-motion';

interface Role {
  id: string;
  code: string;
  name: string;
  description: string;
}

interface RoleBlockProps {
  role: Role;
  isUsed?: boolean;
}

const getRoleColor = (code: string): string => {
  const colors: Record<string, string> = {
    'HOSTEL_ADMIN': 'bg-purple-500',
    'WARDEN': 'bg-blue-500',
    'CARETAKER': 'bg-teal-500',
    'STAFF': 'bg-slate-500',
    'DEPT_HEAD': 'bg-amber-500',
  };
  return colors[code] || 'bg-slate-500';
};

export const RoleBlock: React.FC<RoleBlockProps> = ({ role, isUsed = false }) => {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('roleCode', role.code);
    e.dataTransfer.setData('roleName', role.name);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <motion.div
      draggable={!isUsed}
      onDragStart={handleDragStart as any}
      whileHover={!isUsed ? { scale: 1.02 } : {}}
      whileTap={!isUsed ? { scale: 0.98 } : {}}
      className={`
        ${getRoleColor(role.code)}
        ${isUsed ? 'opacity-40 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}
        text-white px-4 py-3 rounded-xl shadow-lg
        transition-all duration-200
        flex flex-col
      `}
      title={isUsed ? 'This role is already assigned to a level' : `Drag ${role.name} to an approval slot`}
    >
      <span className="font-bold text-sm">{role.name}</span>
      {role.description && <span className="text-xs opacity-80">{role.description}</span>}
    </motion.div>
  );
};

export default RoleBlock;
