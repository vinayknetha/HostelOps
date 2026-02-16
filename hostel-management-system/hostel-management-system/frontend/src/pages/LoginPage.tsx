import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Icons } from '../components/ui';
import { useAuthStore } from '../store';
import { useTenantBranding } from '../hooks/useTenantBranding';

// Validation schema
const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, logout } = useAuthStore();
  const { logoUrl, institutionName } = useTenantBranding();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setError(null);
    logout();

    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email, password: data.password }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || result.error || 'Invalid email or password');
      }

      // API returns data wrapped in { success, data: { user, accessToken, refreshToken } }
      const { user, accessToken, refreshToken } = result.data;
      login(user, accessToken, refreshToken);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Invalid email or password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-3/5 bg-gradient-to-br from-primary-900 via-primary-800 to-primary-900 relative overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmZmZmYiIGZpbGwtb3BhY2l0eT0iMC40Ij48cGF0aCBkPSJNMzYgMzRoLTJ2LTRoMnY0em0wLThoLTJ2LTRoMnY0em0wLThoLTJWMTRoMnY0em0wLThoLTJWNmgydjR6bTAgMzJoLTJ2LTRoMnY0em0wIDhoLTJ2LTRoMnY0em0tOC0xNmgtMnYtNGgydjR6bTAgOGgtMnYtNGgydjR6bTAtMTZoLTJ2LTRoMnY0em0wLThoLTJWNmgydjR6bTAgMzJoLTJ2LTRoMnY0em0wIDhoLTJ2LTRoMnY0em0tOC0xNmgtMnYtNGgydjR6bTAgOGgtMnYtNGgydjR6bTAtMTZoLTJ2LTRoMnY0em0wLThoLTJWNmgydjR6bTAgMzJoLTJ2LTRoMnY0em0wIDhoLTJ2LTRoMnY0em0tOC0xNmgtMnYtNGgydjR6bTAgOGgtMnYtNGgydjR6bTAtMTZoLTJ2LTRoMnY0em0wLThoLTJWNmgydjR6bTAgMzJoLTJ2LTRoMnY0em0wIDhoLTJ2LTRoMnY0eiIvPjwvZz48L2c+PC9zdmc+')]" />
        </div>
        
        {/* Content */}
        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Logo */}
            <div className="flex items-center gap-4 mb-12">
              {logoUrl ? (
                <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center p-2">
                  <img src={logoUrl} alt={institutionName} className="w-full h-full object-contain" />
                </div>
              ) : (
                <div className="w-16 h-16 bg-white/10 backdrop-blur rounded-2xl flex items-center justify-center">
                  <Icons.Building2 className="w-10 h-10 text-white" />
                </div>
              )}
              <div>
                <h1 className="text-3xl font-bold text-white">{institutionName}</h1>
                <p className="text-primary-200">Management System</p>
              </div>
            </div>

            {/* Features */}
            <div className="space-y-6 mb-12">
              <h2 className="text-4xl xl:text-5xl font-bold text-white leading-tight">
                Streamline Your<br />
                <span className="text-accent-400">Hostel Operations</span>
              </h2>
              <p className="text-lg text-primary-200 max-w-md">
                A comprehensive platform for managing guest accommodations, bookings, and hostel operations at NIT Calicut.
              </p>
            </div>

            {/* Feature list */}
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: Icons.CalendarCheck, text: 'Easy Booking Management' },
                { icon: Icons.Shield, text: 'Multi-level Approvals' },
                { icon: Icons.CreditCard, text: 'Online Payments' },
                { icon: Icons.BarChart3, text: 'Real-time Analytics' },
              ].map((feature, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + index * 0.1 }}
                  className="flex items-center gap-3 text-white/90"
                >
                  <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <span className="text-sm">{feature.text}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Decorative elements */}
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-black/20 to-transparent" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-accent-500/20 rounded-full blur-3xl" />
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary-400/20 rounded-full blur-3xl" />
      </div>

      {/* Right side - Login Form */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white dark:bg-neutral-900">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            {logoUrl ? (
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center p-1.5 shadow">
                <img src={logoUrl} alt={institutionName} className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-12 h-12 bg-primary-600 rounded-xl flex items-center justify-center">
                <Icons.Building2 className="w-7 h-7 text-white" />
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-neutral-900 dark:text-white">{institutionName}</h1>
              <p className="text-xs text-neutral-500">Management System</p>
            </div>
          </div>

          {/* Form header */}
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">Welcome back</h2>
            <p className="text-neutral-500 mt-2">Sign in to your account to continue</p>
          </div>

          {/* Error alert */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 bg-error-50 dark:bg-error-900/20 border border-error-200 dark:border-error-800 rounded-lg"
            >
              <div className="flex items-center gap-2 text-error-700 dark:text-error-300">
                <Icons.AlertCircle className="w-5 h-5" />
                <p className="text-sm">{error}</p>
              </div>
            </motion.div>
          )}

          {/* Login form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Input
              label="Email address"
              type="email"
              placeholder="you@nitc.ac.in"
              leftIcon={<Icons.Mail className="w-4 h-4" />}
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                leftIcon={<Icons.Lock className="w-4 h-4" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="hover:text-neutral-600"
                  >
                    {showPassword ? (
                      <Icons.EyeOff className="w-4 h-4" />
                    ) : (
                      <Icons.Eye className="w-4 h-4" />
                    )}
                  </button>
                }
                error={errors.password?.message}
                {...register('password')}
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                  {...register('rememberMe')}
                />
                <span className="text-sm text-neutral-600 dark:text-neutral-400">Remember me</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={isLoading}
            >
              Sign in
            </Button>
          </form>

          {/* Demo credentials by role - NITC Role Matrix */}
          <div className="mt-8">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-3 text-center">
              Click a role to fill Demo Credentials
            </p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { role: 'Super Admin', email: 'superadmin@hostels.in', password: 'SuperAdmin@123', icon: Icons.ShieldAlert, color: 'bg-purple-700', desc: 'Platform admin' },
                { role: 'Tenant Admin', email: 'admin@nitc.ac.in', password: 'Admin@123', icon: Icons.Building, color: 'bg-indigo-600', desc: 'Tenant management' },
                { role: 'Admin', email: 'hosteladmin@nitc.ac.in', password: 'Admin@123', icon: Icons.Shield, color: 'bg-red-500', desc: 'Full access' },
                { role: 'Warden', email: 'warden@nitc.ac.in', password: 'Warden@123', icon: Icons.CheckCircle, color: 'bg-amber-500', desc: 'Hostel management' },
                { role: 'Caretaker', email: 'caretaker@nitc.ac.in', password: 'Caretaker@123', icon: Icons.Home, color: 'bg-green-500', desc: 'Operations' },
                { role: 'Faculty', email: 'faculty@nitc.ac.in', password: 'Faculty@123', icon: Icons.Users, color: 'bg-purple-500', desc: 'Bulk bookings' },
                { role: 'Student', email: 'student@nitc.ac.in', password: 'Student@123', icon: Icons.User, color: 'bg-blue-500', desc: 'NITC student' },
                { role: 'Guest', email: 'guest@nitc.ac.in', password: 'Guest@123', icon: Icons.UserPlus, color: 'bg-neutral-500', desc: 'External guest' },
              ].map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => {
                    setValue('email', item.email);
                    setValue('password', item.password);
                  }}
                  className="flex flex-col items-center gap-1 p-2 bg-neutral-50 dark:bg-neutral-800 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-all cursor-pointer border-2 border-transparent hover:border-primary-500 hover:scale-105"
                >
                  <div className={`w-8 h-8 ${item.color} rounded-full flex items-center justify-center`}>
                    <item.icon className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">{item.role}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-neutral-400 text-center mt-3">Click a role to auto-fill credentials</p>
          </div>

          {/* Footer */}
          <div className="mt-8 text-center">
            <p className="text-sm text-neutral-500">
              Need help?{' '}
              <a href="mailto:support@nitc.ac.in" className="text-primary-600 hover:underline">
                Contact support
              </a>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;
