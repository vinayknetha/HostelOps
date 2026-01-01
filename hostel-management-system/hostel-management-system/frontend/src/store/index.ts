import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { UserDto, HostelDto, BookingDto } from '../services/api';

// ============================================
// Auth Store
// ============================================
interface AuthState {
  user: UserDto | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  // Actions
  setUser: (user: UserDto | null) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  login: (user: UserDto, accessToken: string, refreshToken: string) => void;
  logout: () => void;
  setLoading: (isLoading: boolean) => void;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      
      setTokens: (accessToken, refreshToken) => {
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', refreshToken);
        set({ accessToken, refreshToken });
      },
      
      login: (user, accessToken, refreshToken) => {
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', refreshToken);
        set({
          user,
          accessToken,
          refreshToken,
          isAuthenticated: true,
          isLoading: false,
        });
      },
      
      logout: () => {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
        });
      },
      
      setLoading: (isLoading) => set({ isLoading }),
      
      hasRole: (role) => {
        const { user } = get();
        return user?.roles?.includes(role) ?? false;
      },
      
      hasAnyRole: (roles) => {
        const { user } = get();
        return roles.some(role => user?.roles?.includes(role)) ?? false;
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// ============================================
// UI Store
// ============================================
interface UIState {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  theme: 'light' | 'dark' | 'system';
  notifications: Notification[];
  
  // Actions
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  addNotification: (notification: Omit<Notification, 'id'>) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
}

interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      sidebarOpen: true,
      sidebarCollapsed: false,
      theme: 'system',
      notifications: [],

      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      
      setTheme: (theme) => {
        set({ theme });
        // Apply theme to document
        const root = window.document.documentElement;
        root.classList.remove('light', 'dark');
        if (theme === 'system') {
          const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
          root.classList.add(systemTheme);
        } else {
          root.classList.add(theme);
        }
      },
      
      addNotification: (notification) => {
        const id = Math.random().toString(36).substring(7);
        set((state) => ({
          notifications: [...state.notifications, { ...notification, id }],
        }));
        // Auto remove after duration
        if (notification.duration !== 0) {
          setTimeout(() => {
            get().removeNotification(id);
          }, notification.duration || 5000);
        }
      },
      
      removeNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        })),
      
      clearNotifications: () => set({ notifications: [] }),
    }),
    {
      name: 'ui-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        theme: state.theme,
      }),
    }
  )
);

// ============================================
// Booking Store
// ============================================
interface BookingFilters {
  status?: string;
  hostelId?: number;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

interface BookingState {
  bookings: BookingDto[];
  selectedBooking: BookingDto | null;
  filters: BookingFilters;
  isLoading: boolean;
  totalCount: number;
  currentPage: number;
  pageSize: number;
  
  // Actions
  setBookings: (bookings: BookingDto[]) => void;
  setSelectedBooking: (booking: BookingDto | null) => void;
  setFilters: (filters: Partial<BookingFilters>) => void;
  resetFilters: () => void;
  setLoading: (isLoading: boolean) => void;
  setPagination: (totalCount: number, currentPage: number, pageSize: number) => void;
}

const defaultBookingFilters: BookingFilters = {
  status: undefined,
  hostelId: undefined,
  dateFrom: undefined,
  dateTo: undefined,
  search: undefined,
};

export const useBookingStore = create<BookingState>((set) => ({
  bookings: [],
  selectedBooking: null,
  filters: defaultBookingFilters,
  isLoading: false,
  totalCount: 0,
  currentPage: 1,
  pageSize: 10,

  setBookings: (bookings) => set({ bookings }),
  setSelectedBooking: (booking) => set({ selectedBooking: booking }),
  setFilters: (filters) => set((state) => ({ filters: { ...state.filters, ...filters } })),
  resetFilters: () => set({ filters: defaultBookingFilters }),
  setLoading: (isLoading) => set({ isLoading }),
  setPagination: (totalCount, currentPage, pageSize) => set({ totalCount, currentPage, pageSize }),
}));

// ============================================
// Hostel Store
// ============================================
interface HostelState {
  hostels: HostelDto[];
  selectedHostel: HostelDto | null;
  isLoading: boolean;
  
  // Actions
  setHostels: (hostels: HostelDto[]) => void;
  setSelectedHostel: (hostel: HostelDto | null) => void;
  setLoading: (isLoading: boolean) => void;
}

export const useHostelStore = create<HostelState>((set) => ({
  hostels: [],
  selectedHostel: null,
  isLoading: false,

  setHostels: (hostels) => set({ hostels }),
  setSelectedHostel: (hostel) => set({ selectedHostel: hostel }),
  setLoading: (isLoading) => set({ isLoading }),
}));

// ============================================
// Booking Form Store (for multi-step booking)
// ============================================
interface BookingFormState {
  step: number;
  hostelId: number | null;
  checkInDate: string | null;
  checkOutDate: string | null;
  numberOfGuests: number;
  roomSelections: { roomTypeId: number; quantity: number }[];
  guestDetails: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    idProofType?: string;
    idProofNumber?: string;
    organization?: string;
    purpose?: string;
  } | null;
  specialRequests: string;
  
  // Actions
  setStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  setHostel: (hostelId: number) => void;
  setDates: (checkIn: string, checkOut: string) => void;
  setNumberOfGuests: (count: number) => void;
  setRoomSelections: (selections: { roomTypeId: number; quantity: number }[]) => void;
  setGuestDetails: (details: BookingFormState['guestDetails']) => void;
  setSpecialRequests: (requests: string) => void;
  reset: () => void;
}

const initialBookingFormState = {
  step: 1,
  hostelId: null,
  checkInDate: null,
  checkOutDate: null,
  numberOfGuests: 1,
  roomSelections: [],
  guestDetails: null,
  specialRequests: '',
};

export const useBookingFormStore = create<BookingFormState>((set) => ({
  ...initialBookingFormState,

  setStep: (step) => set({ step }),
  nextStep: () => set((state) => ({ step: Math.min(state.step + 1, 5) })),
  prevStep: () => set((state) => ({ step: Math.max(state.step - 1, 1) })),
  setHostel: (hostelId) => set({ hostelId }),
  setDates: (checkInDate, checkOutDate) => set({ checkInDate, checkOutDate }),
  setNumberOfGuests: (numberOfGuests) => set({ numberOfGuests }),
  setRoomSelections: (roomSelections) => set({ roomSelections }),
  setGuestDetails: (guestDetails) => set({ guestDetails }),
  setSpecialRequests: (specialRequests) => set({ specialRequests }),
  reset: () => set(initialBookingFormState),
}));
