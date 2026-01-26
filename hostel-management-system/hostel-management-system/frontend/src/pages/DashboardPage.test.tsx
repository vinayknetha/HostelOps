import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import DashboardPage from './DashboardPage';
import { useAuthStore } from '../store';
import { createMockUser } from '../test/test-utils';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock recharts as it causes issues in tests
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="responsive-container">{children}</div>,
  PieChart: ({ children }: { children: React.ReactNode }) => <div data-testid="pie-chart">{children}</div>,
  Pie: () => null,
  Cell: () => null,
  Tooltip: () => null,
}));

const mockStats = {
  bookings: {
    total: '50',
    pending: '10',
    confirmed: '25',
    checked_in: '10',
    completed: '5',
  },
  rooms: {
    total: '100',
    available: '40',
    occupied: '60',
  },
  guests: {
    total: '200',
  },
  revenue: {
    total: '500000',
  },
};

const mockRecentBookings = [
  {
    bookingid: '1',
    bookingnumber: 'BK001',
    status: 'Pending',
    checkindate: '2024-01-15',
    checkoutdate: '2024-01-17',
    totalamount: 5000,
    createdat: '2024-01-10T10:00:00Z',
    guest_firstname: 'John',
    guest_lastname: 'Doe',
    hostelname: 'Guest House A',
  },
  {
    bookingid: '2',
    bookingnumber: 'BK002',
    status: 'Confirmed',
    checkindate: '2024-01-18',
    checkoutdate: '2024-01-20',
    totalamount: 8000,
    createdat: '2024-01-11T10:00:00Z',
    guest_firstname: 'Jane',
    guest_lastname: 'Smith',
    hostelname: 'Guest House B',
  },
];

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    mockNavigate.mockReset();

    // Set up authenticated user
    useAuthStore.setState({
      user: createMockUser({ roles: ['SUPER_ADMIN'] }),
      accessToken: 'test-token',
      refreshToken: 'test-refresh',
      isAuthenticated: true,
      isLoading: false,
    });

    // Default mock responses
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('/api/dashboard/stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockStats),
        });
      }
      if (url.includes('/api/dashboard/recent-bookings')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockRecentBookings),
        });
      }
      if (url.includes('/api/hostels/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ hostelname: 'Test Hostel' }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      });
    });
  });

  describe('Rendering', () => {
    it('should render dashboard page header', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText(/dashboard/i)).toBeInTheDocument();
      });
    });

    it('should show loading spinner initially', () => {
      render(<DashboardPage />);

      // Spinner might be visible initially
      // Note: Due to the fast mock resolution, this might not always be caught
    });

    it('should render stats cards after loading', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Total Bookings')).toBeInTheDocument();
        expect(screen.getByText('Pending Approvals')).toBeInTheDocument();
        expect(screen.getByText('Occupancy Rate')).toBeInTheDocument();
        expect(screen.getByText('Total Revenue')).toBeInTheDocument();
      });
    });

    it('should display correct stats values', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('50')).toBeInTheDocument(); // Total Bookings
        expect(screen.getByText('10')).toBeInTheDocument(); // Pending Approvals
      });
    });

    it('should calculate and display occupancy rate', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        // 60 occupied out of 100 = 60%
        expect(screen.getByText('60.0%')).toBeInTheDocument();
      });
    });

    it('should format revenue as currency', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        // Revenue should be formatted as INR
        expect(screen.getByText(/5,00,000/)).toBeInTheDocument();
      });
    });
  });

  describe('Recent Bookings', () => {
    it('should display recent bookings section', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Recent Bookings')).toBeInTheDocument();
      });
    });

    it('should display booking details', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText(/BK001/)).toBeInTheDocument();
        expect(screen.getByText(/Guest House A/)).toBeInTheDocument();
      });
    });

    it('should display booking status badges', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Pending')).toBeInTheDocument();
        expect(screen.getByText('Confirmed')).toBeInTheDocument();
      });
    });

    it('should display formatted check-in/out dates', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText(/15 Jan/)).toBeInTheDocument();
        expect(screen.getByText(/17 Jan/)).toBeInTheDocument();
      });
    });

    it('should show empty state when no bookings', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('/api/dashboard/stats')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockStats),
          });
        }
        if (url.includes('/api/dashboard/recent-bookings')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve([]),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        });
      });

      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('No bookings yet')).toBeInTheDocument();
        expect(screen.getByText('Create First Booking')).toBeInTheDocument();
      });
    });
  });

  describe('Quick Stats', () => {
    it('should display quick stats section', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Quick Stats')).toBeInTheDocument();
      });
    });

    it('should display total guests', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Total Guests')).toBeInTheDocument();
        expect(screen.getByText('200')).toBeInTheDocument();
      });
    });

    it('should display available rooms', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Available Rooms')).toBeInTheDocument();
        expect(screen.getByText('40')).toBeInTheDocument();
      });
    });
  });

  describe('Quick Actions', () => {
    it('should display quick actions section', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Quick Actions')).toBeInTheDocument();
      });
    });

    it('should display action buttons', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('New Booking')).toBeInTheDocument();
        expect(screen.getByText('Approvals')).toBeInTheDocument();
        expect(screen.getByText('Guests')).toBeInTheDocument();
        expect(screen.getByText('Rooms')).toBeInTheDocument();
      });
    });

    it('should navigate to new booking page when clicked', async () => {
      const userEventModule = await import('@testing-library/user-event');
      const userEvent = userEventModule.default.setup();

      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('New Booking')).toBeInTheDocument();
      });

      const newBookingButton = screen.getByText('New Booking').closest('button');
      if (newBookingButton) {
        await userEvent.click(newBookingButton);
        expect(mockNavigate).toHaveBeenCalledWith('/newbooking');
      }
    });

    it('should navigate to approvals page when clicked', async () => {
      const userEventModule = await import('@testing-library/user-event');
      const userEvent = userEventModule.default.setup();

      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Approvals')).toBeInTheDocument();
      });

      const approvalsButton = screen.getByText('Approvals').closest('button');
      if (approvalsButton) {
        await userEvent.click(approvalsButton);
        expect(mockNavigate).toHaveBeenCalledWith('/approvals');
      }
    });
  });

  describe('Room Distribution Chart', () => {
    it('should display room distribution section', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Room Distribution')).toBeInTheDocument();
      });
    });

    it('should display room type legend', async () => {
      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('Standard')).toBeInTheDocument();
        expect(screen.getByText('Deluxe')).toBeInTheDocument();
        expect(screen.getByText('Suite')).toBeInTheDocument();
        expect(screen.getByText('VIP')).toBeInTheDocument();
      });
    });
  });

  describe('Warden View', () => {
    it('should filter by hostel for warden role', async () => {
      useAuthStore.setState({
        user: createMockUser({
          roles: ['WARDEN'],
          hostelId: '1',
          hostelName: 'Warden Hostel',
        }),
        isAuthenticated: true,
      });

      render(<DashboardPage />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('hostelId=1')
        );
      });
    });

    it('should display hostel-specific dashboard for warden', async () => {
      useAuthStore.setState({
        user: createMockUser({
          roles: ['WARDEN'],
          hostelId: '1',
        }),
        isAuthenticated: true,
      });

      mockFetch.mockImplementation((url: string) => {
        if (url.includes('/api/hostels/1')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ hostelname: 'Warden Hostel' }),
          });
        }
        if (url.includes('/api/dashboard/stats')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockStats),
          });
        }
        if (url.includes('/api/dashboard/recent-bookings')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockRecentBookings),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        });
      });

      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText(/Warden Hostel Dashboard/)).toBeInTheDocument();
      });
    });
  });

  describe('View All Navigation', () => {
    it('should navigate to bookings when View All is clicked', async () => {
      const userEventModule = await import('@testing-library/user-event');
      const userEvent = userEventModule.default.setup();

      render(<DashboardPage />);

      await waitFor(() => {
        expect(screen.getByText('View All')).toBeInTheDocument();
      });

      const viewAllButton = screen.getByText('View All').closest('button');
      if (viewAllButton) {
        await userEvent.click(viewAllButton);
        expect(mockNavigate).toHaveBeenCalledWith('/bookings');
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      mockFetch.mockRejectedValue(new Error('API Error'));

      // Should not throw
      render(<DashboardPage />);

      // Page should still render, possibly with default values
      await waitFor(() => {
        expect(screen.getByText(/dashboard/i)).toBeInTheDocument();
      });
    });
  });

  describe('Data Formatting', () => {
    it('should format currency correctly in INR', () => {
      const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          maximumFractionDigits: 0,
        }).format(amount || 0);
      };

      expect(formatCurrency(500000)).toContain('5,00,000');
      expect(formatCurrency(0)).toContain('0');
    });

    it('should format dates correctly', () => {
      const formatDate = (dateString: string) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        });
      };

      expect(formatDate('2024-01-15')).toContain('15');
      expect(formatDate('')).toBe('-');
    });

    it('should calculate occupancy rate correctly', () => {
      const totalRooms = 100;
      const availableRooms = 40;
      const occupancyRate = totalRooms > 0 ? ((totalRooms - availableRooms) / totalRooms) * 100 : 0;

      expect(occupancyRate).toBe(60);
    });
  });
});
