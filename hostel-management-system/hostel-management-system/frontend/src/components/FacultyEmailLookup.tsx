import React, { useState, useRef, useEffect } from 'react';

interface FacultyUser {
  id: string;
  email: string;
  fullName: string;
  department: string;
  designation: string;
}

interface Props {
  value: string;
  onChange: (email: string, resolved?: FacultyUser | null) => void;
  /** Extra class names for the outer wrapper */
  className?: string;
  /** Whether to use dark (public booking) styling */
  dark?: boolean;
}

export const FacultyEmailLookup: React.FC<Props> = ({ value, onChange, className, dark }) => {
  const [resolvedUser, setResolvedUser] = useState<FacultyUser | null>(null);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value || value.length < 5 || !value.includes('@')) {
      setResolvedUser(null);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/lookup?email=${encodeURIComponent(value.trim())}`);
        const data = await res.json();
        if (data.found) {
          setResolvedUser(data.user);
          onChange(value, data.user);
        } else {
          setResolvedUser(null);
          onChange(value, null);
        }
      } catch {
        setResolvedUser(null);
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [value]);

  const inputClasses = dark
    ? 'w-full px-4 py-3 rounded-xl bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors'
    : 'w-full px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500';

  return (
    <div className={className}>
      <label className={`block text-sm ${dark ? 'text-slate-400' : 'font-medium text-neutral-700 dark:text-neutral-300'} mb-${dark ? '2' : '1.5'}`}>
        Faculty Email {loading && <span className="ml-1 text-xs opacity-60">(looking up...)</span>}
      </label>
      <input
        type="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="faculty@nitc.ac.in"
        className={inputClasses}
      />
      {resolvedUser && (
        <div className={`mt-2 flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm ${dark ? 'bg-emerald-900/30 border border-emerald-700 text-emerald-300' : 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300'}`}>
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
          <span className="font-medium">{resolvedUser.fullName}</span>
          {resolvedUser.department && <span className="opacity-70">({resolvedUser.department})</span>}
          {resolvedUser.designation && <span className="opacity-70">- {resolvedUser.designation}</span>}
        </div>
      )}
    </div>
  );
};
