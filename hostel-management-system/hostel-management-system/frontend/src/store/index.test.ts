import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useAuthStore, useUIStore, useBookingStore, useHostelStore, useBookingFormStore } from './index';
import { createMockUser, createMockBooking, createMockHostel } from '../test/test-utils';

describe('AuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
    });
    localStorage.clear();
  });

  describe('initial state', () => {
    it('should have null user initially', () => {
      const { user } = useAuthStore.getState();
      expect(user).toBeNull();
    });

    it('should not be authenticated initially', () => {
      const { isAuthenticated } = useAuthStore.getState();
      expect(isAuthenticated).toBe(false);
    });

    it('should not be loading initially', () => {
      const { isLoading } = useAuthStore.getState();
      expect(isLoading).toBe(false);
    });
  });

  describe('setUser', () => {
    it('should set user and mark as authenticated', () => {
      const mockUser = createMockUser();
      useAuthStore.getState().setUser(mockUser);

      const { user, isAuthenticated } = useAuthStore.getState();
      expect(user).toEqual(mockUser);
      expect(isAuthenticated).toBe(true);
    });

    it('should clear authentication when user is set to null', () => {
      const mockUser = createMockUser();
      useAuthStore.getState().setUser(mockUser);
      useAuthStore.getState().setUser(null);

      const { user, isAuthenticated } = useAuthStore.getState();
      expect(user).toBeNull();
      expect(isAuthenticated).toBe(false);
    });
  });

  describe('setTokens', () => {
    it('should set tokens in state and localStorage', () => {
      useAuthStore.getState().setTokens('access-123', 'refresh-456');

      const { accessToken, refreshToken } = useAuthStore.getState();
      expect(accessToken).toBe('access-123');
      expect(refreshToken).toBe('refresh-456');
      expect(localStorage.getItem('accessToken')).toBe('access-123');
      expect(localStorage.getItem('refreshToken')).toBe('refresh-456');
    });
  });

  describe('login', () => {
    it('should set user, tokens, and authenticate', () => {
      const mockUser = createMockUser();
      useAuthStore.getState().login(mockUser, 'access-token', 'refresh-token');

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.accessToken).toBe('access-token');
      expect(state.refreshToken).toBe('refresh-token');
      expect(state.isAuthenticated).toBe(true);
      expect(state.isLoading).toBe(false);
    });

    it('should store tokens in localStorage', () => {
      const mockUser = createMockUser();
      useAuthStore.getState().login(mockUser, 'access-token', 'refresh-token');

      expect(localStorage.getItem('accessToken')).toBe('access-token');
      expect(localStorage.getItem('refreshToken')).toBe('refresh-token');
    });
  });

  describe('logout', () => {
    it('should clear all auth state', () => {
      const mockUser = createMockUser();
      useAuthStore.getState().login(mockUser, 'access-token', 'refresh-token');
      useAuthStore.getState().logout();

      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.accessToken).toBeNull();
      expect(state.refreshToken).toBeNull();
      expect(state.isAuthenticated).toBe(false);
    });

    it('should remove tokens from localStorage', () => {
      useAuthStore.getState().login(createMockUser(), 'access-token', 'refresh-token');
      useAuthStore.getState().logout();

      expect(localStorage.getItem('accessToken')).toBeNull();
      expect(localStorage.getItem('refreshToken')).toBeNull();
    });
  });

  describe('setLoading', () => {
    it('should set loading state', () => {
      useAuthStore.getState().setLoading(true);
      expect(useAuthStore.getState().isLoading).toBe(true);

      useAuthStore.getState().setLoading(false);
      expect(useAuthStore.getState().isLoading).toBe(false);
    });
  });

  describe('hasRole', () => {
    it('should return true if user has the role', () => {
      const mockUser = createMockUser({ roles: ['ADMIN', 'STAFF'] });
      useAuthStore.getState().setUser(mockUser);

      expect(useAuthStore.getState().hasRole('ADMIN')).toBe(true);
      expect(useAuthStore.getState().hasRole('STAFF')).toBe(true);
    });

    it('should return false if user does not have the role', () => {
      const mockUser = createMockUser({ roles: ['STAFF'] });
      useAuthStore.getState().setUser(mockUser);

      expect(useAuthStore.getState().hasRole('ADMIN')).toBe(false);
    });

    it('should return false if user is null', () => {
      expect(useAuthStore.getState().hasRole('ADMIN')).toBe(false);
    });
  });

  describe('hasAnyRole', () => {
    it('should return true if user has any of the roles', () => {
      const mockUser = createMockUser({ roles: ['STAFF'] });
      useAuthStore.getState().setUser(mockUser);

      expect(useAuthStore.getState().hasAnyRole(['ADMIN', 'STAFF'])).toBe(true);
    });

    it('should return false if user has none of the roles', () => {
      const mockUser = createMockUser({ roles: ['GUEST'] });
      useAuthStore.getState().setUser(mockUser);

      expect(useAuthStore.getState().hasAnyRole(['ADMIN', 'STAFF'])).toBe(false);
    });

    it('should return false if user is null', () => {
      expect(useAuthStore.getState().hasAnyRole(['ADMIN', 'STAFF'])).toBe(false);
    });
  });
});

describe('UIStore', () => {
  beforeEach(() => {
    useUIStore.setState({
      sidebarOpen: true,
      sidebarCollapsed: false,
      theme: 'system',
      notifications: [],
    });
  });

  describe('sidebar', () => {
    it('should toggle sidebar open state', () => {
      expect(useUIStore.getState().sidebarOpen).toBe(true);

      useUIStore.getState().toggleSidebar();
      expect(useUIStore.getState().sidebarOpen).toBe(false);

      useUIStore.getState().toggleSidebar();
      expect(useUIStore.getState().sidebarOpen).toBe(true);
    });

    it('should set sidebar open state directly', () => {
      useUIStore.getState().setSidebarOpen(false);
      expect(useUIStore.getState().sidebarOpen).toBe(false);

      useUIStore.getState().setSidebarOpen(true);
      expect(useUIStore.getState().sidebarOpen).toBe(true);
    });

    it('should toggle sidebar collapsed state', () => {
      expect(useUIStore.getState().sidebarCollapsed).toBe(false);

      useUIStore.getState().toggleSidebarCollapsed();
      expect(useUIStore.getState().sidebarCollapsed).toBe(true);
    });
  });

  describe('theme', () => {
    it('should set theme', () => {
      useUIStore.getState().setTheme('dark');
      expect(useUIStore.getState().theme).toBe('dark');

      useUIStore.getState().setTheme('light');
      expect(useUIStore.getState().theme).toBe('light');
    });

    it('should apply theme class to document', () => {
      useUIStore.getState().setTheme('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);

      useUIStore.getState().setTheme('light');
      expect(document.documentElement.classList.contains('light')).toBe(true);
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
  });

  describe('notifications', () => {
    it('should add notification with generated id', () => {
      useUIStore.getState().addNotification({
        type: 'success',
        title: 'Success!',
        message: 'Operation completed',
      });

      const { notifications } = useUIStore.getState();
      expect(notifications).toHaveLength(1);
      expect(notifications[0].type).toBe('success');
      expect(notifications[0].title).toBe('Success!');
      expect(notifications[0].id).toBeDefined();
    });

    it('should remove notification by id', () => {
      useUIStore.getState().addNotification({
        type: 'error',
        title: 'Error!',
        duration: 0, // Prevent auto-removal
      });

      const { notifications } = useUIStore.getState();
      const notificationId = notifications[0].id;

      useUIStore.getState().removeNotification(notificationId);
      expect(useUIStore.getState().notifications).toHaveLength(0);
    });

    it('should clear all notifications', () => {
      useUIStore.getState().addNotification({ type: 'success', title: 'Test 1', duration: 0 });
      useUIStore.getState().addNotification({ type: 'error', title: 'Test 2', duration: 0 });

      useUIStore.getState().clearNotifications();
      expect(useUIStore.getState().notifications).toHaveLength(0);
    });

    it('should auto-remove notification after duration', async () => {
      vi.useFakeTimers();

      useUIStore.getState().addNotification({
        type: 'info',
        title: 'Auto remove',
        duration: 1000,
      });

      expect(useUIStore.getState().notifications).toHaveLength(1);

      vi.advanceTimersByTime(1000);
      expect(useUIStore.getState().notifications).toHaveLength(0);

      vi.useRealTimers();
    });
  });
});

describe('BookingStore', () => {
  beforeEach(() => {
    useBookingStore.setState({
      bookings: [],
      selectedBooking: null,
      filters: {},
      isLoading: false,
      totalCount: 0,
      currentPage: 1,
      pageSize: 10,
    });
  });

  describe('setBookings', () => {
    it('should set bookings array', () => {
      const mockBookings = [createMockBooking(), createMockBooking({ id: 2 })];
      useBookingStore.getState().setBookings(mockBookings);

      expect(useBookingStore.getState().bookings).toEqual(mockBookings);
    });
  });

  describe('setSelectedBooking', () => {
    it('should set selected booking', () => {
      const mockBooking = createMockBooking();
      useBookingStore.getState().setSelectedBooking(mockBooking);

      expect(useBookingStore.getState().selectedBooking).toEqual(mockBooking);
    });

    it('should clear selected booking when set to null', () => {
      const mockBooking = createMockBooking();
      useBookingStore.getState().setSelectedBooking(mockBooking);
      useBookingStore.getState().setSelectedBooking(null);

      expect(useBookingStore.getState().selectedBooking).toBeNull();
    });
  });

  describe('filters', () => {
    it('should set filters partially', () => {
      useBookingStore.getState().setFilters({ status: 'Pending' });
      expect(useBookingStore.getState().filters.status).toBe('Pending');

      useBookingStore.getState().setFilters({ hostelId: 1 });
      expect(useBookingStore.getState().filters.status).toBe('Pending');
      expect(useBookingStore.getState().filters.hostelId).toBe(1);
    });

    it('should reset filters to default', () => {
      useBookingStore.getState().setFilters({ status: 'Pending', hostelId: 1 });
      useBookingStore.getState().resetFilters();

      const { filters } = useBookingStore.getState();
      expect(filters.status).toBeUndefined();
      expect(filters.hostelId).toBeUndefined();
    });
  });

  describe('pagination', () => {
    it('should set pagination values', () => {
      useBookingStore.getState().setPagination(100, 5, 20);

      const state = useBookingStore.getState();
      expect(state.totalCount).toBe(100);
      expect(state.currentPage).toBe(5);
      expect(state.pageSize).toBe(20);
    });
  });

  describe('loading', () => {
    it('should set loading state', () => {
      useBookingStore.getState().setLoading(true);
      expect(useBookingStore.getState().isLoading).toBe(true);

      useBookingStore.getState().setLoading(false);
      expect(useBookingStore.getState().isLoading).toBe(false);
    });
  });
});

describe('HostelStore', () => {
  beforeEach(() => {
    useHostelStore.setState({
      hostels: [],
      selectedHostel: null,
      isLoading: false,
    });
  });

  describe('setHostels', () => {
    it('should set hostels array', () => {
      const mockHostels = [createMockHostel(), createMockHostel({ id: '2', name: 'Hostel 2' })];
      useHostelStore.getState().setHostels(mockHostels);

      expect(useHostelStore.getState().hostels).toEqual(mockHostels);
    });
  });

  describe('setSelectedHostel', () => {
    it('should set selected hostel', () => {
      const mockHostel = createMockHostel();
      useHostelStore.getState().setSelectedHostel(mockHostel);

      expect(useHostelStore.getState().selectedHostel).toEqual(mockHostel);
    });
  });

  describe('setLoading', () => {
    it('should set loading state', () => {
      useHostelStore.getState().setLoading(true);
      expect(useHostelStore.getState().isLoading).toBe(true);
    });
  });
});

describe('BookingFormStore', () => {
  beforeEach(() => {
    useBookingFormStore.getState().reset();
  });

  describe('initial state', () => {
    it('should have step 1 initially', () => {
      expect(useBookingFormStore.getState().step).toBe(1);
    });

    it('should have null values initially', () => {
      const state = useBookingFormStore.getState();
      expect(state.hostelId).toBeNull();
      expect(state.checkInDate).toBeNull();
      expect(state.checkOutDate).toBeNull();
      expect(state.guestDetails).toBeNull();
    });
  });

  describe('step navigation', () => {
    it('should set step directly', () => {
      useBookingFormStore.getState().setStep(3);
      expect(useBookingFormStore.getState().step).toBe(3);
    });

    it('should go to next step', () => {
      useBookingFormStore.getState().nextStep();
      expect(useBookingFormStore.getState().step).toBe(2);

      useBookingFormStore.getState().nextStep();
      expect(useBookingFormStore.getState().step).toBe(3);
    });

    it('should not exceed step 5', () => {
      useBookingFormStore.getState().setStep(5);
      useBookingFormStore.getState().nextStep();
      expect(useBookingFormStore.getState().step).toBe(5);
    });

    it('should go to previous step', () => {
      useBookingFormStore.getState().setStep(3);
      useBookingFormStore.getState().prevStep();
      expect(useBookingFormStore.getState().step).toBe(2);
    });

    it('should not go below step 1', () => {
      useBookingFormStore.getState().prevStep();
      expect(useBookingFormStore.getState().step).toBe(1);
    });
  });

  describe('form data', () => {
    it('should set hostel', () => {
      useBookingFormStore.getState().setHostel(5);
      expect(useBookingFormStore.getState().hostelId).toBe(5);
    });

    it('should set dates', () => {
      useBookingFormStore.getState().setDates('2024-01-15', '2024-01-17');
      expect(useBookingFormStore.getState().checkInDate).toBe('2024-01-15');
      expect(useBookingFormStore.getState().checkOutDate).toBe('2024-01-17');
    });

    it('should set number of guests', () => {
      useBookingFormStore.getState().setNumberOfGuests(4);
      expect(useBookingFormStore.getState().numberOfGuests).toBe(4);
    });

    it('should set room selections', () => {
      const selections = [{ roomTypeId: 1, quantity: 2 }];
      useBookingFormStore.getState().setRoomSelections(selections);
      expect(useBookingFormStore.getState().roomSelections).toEqual(selections);
    });

    it('should set guest details', () => {
      const guestDetails = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@test.com',
        phone: '1234567890',
      };
      useBookingFormStore.getState().setGuestDetails(guestDetails);
      expect(useBookingFormStore.getState().guestDetails).toEqual(guestDetails);
    });

    it('should set special requests', () => {
      useBookingFormStore.getState().setSpecialRequests('Need extra towels');
      expect(useBookingFormStore.getState().specialRequests).toBe('Need extra towels');
    });
  });

  describe('reset', () => {
    it('should reset all form state to initial values', () => {
      // Set some values
      useBookingFormStore.getState().setStep(3);
      useBookingFormStore.getState().setHostel(5);
      useBookingFormStore.getState().setDates('2024-01-15', '2024-01-17');
      useBookingFormStore.getState().setNumberOfGuests(4);

      // Reset
      useBookingFormStore.getState().reset();

      // Verify reset
      const state = useBookingFormStore.getState();
      expect(state.step).toBe(1);
      expect(state.hostelId).toBeNull();
      expect(state.checkInDate).toBeNull();
      expect(state.checkOutDate).toBeNull();
      expect(state.numberOfGuests).toBe(1);
    });
  });
});
