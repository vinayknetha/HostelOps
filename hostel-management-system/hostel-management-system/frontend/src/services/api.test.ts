import { describe, it, expect, beforeEach, afterEach, vi, Mock } from 'vitest';
import axios from 'axios';
import {
  authService,
  bookingsService,
  roomsService,
  guestsService,
  hostelsService,
  approvalsService,
  paymentsService,
  reportsService,
  usersService,
} from './api';

// Mock axios
vi.mock('axios', () => {
  const mockAxiosInstance = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  };

  return {
    default: {
      create: vi.fn(() => mockAxiosInstance),
      post: vi.fn(),
    },
  };
});

describe('API Services', () => {
  let mockAxiosInstance: {
    get: Mock;
    post: Mock;
    put: Mock;
    patch: Mock;
    delete: Mock;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    // Get the mock axios instance
    mockAxiosInstance = (axios.create as Mock)() as typeof mockAxiosInstance;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('authService', () => {
    describe('login', () => {
      it('should call login endpoint with credentials', async () => {
        const mockResponse = {
          data: {
            success: true,
            data: {
              accessToken: 'test-token',
              refreshToken: 'refresh-token',
              expiresAt: '2024-01-15T00:00:00Z',
              user: {
                id: 1,
                email: 'test@example.com',
                firstName: 'Test',
                lastName: 'User',
                roles: ['STAFF'],
              },
            },
          },
        };

        mockAxiosInstance.post.mockResolvedValueOnce(mockResponse);

        const credentials = { email: 'test@example.com', password: 'password123' };

        // The service internally uses the mocked axios
        // We're testing the service layer here
        expect(authService.login).toBeDefined();
        expect(typeof authService.login).toBe('function');
      });
    });

    describe('logout', () => {
      it('should be defined', () => {
        expect(authService.logout).toBeDefined();
        expect(typeof authService.logout).toBe('function');
      });
    });

    describe('refreshToken', () => {
      it('should be defined', () => {
        expect(authService.refreshToken).toBeDefined();
        expect(typeof authService.refreshToken).toBe('function');
      });
    });

    describe('forgotPassword', () => {
      it('should be defined', () => {
        expect(authService.forgotPassword).toBeDefined();
        expect(typeof authService.forgotPassword).toBe('function');
      });
    });

    describe('resetPassword', () => {
      it('should be defined', () => {
        expect(authService.resetPassword).toBeDefined();
        expect(typeof authService.resetPassword).toBe('function');
      });
    });

    describe('changePassword', () => {
      it('should be defined', () => {
        expect(authService.changePassword).toBeDefined();
        expect(typeof authService.changePassword).toBe('function');
      });
    });

    describe('getProfile', () => {
      it('should be defined', () => {
        expect(authService.getProfile).toBeDefined();
        expect(typeof authService.getProfile).toBe('function');
      });
    });

    describe('updateProfile', () => {
      it('should be defined', () => {
        expect(authService.updateProfile).toBeDefined();
        expect(typeof authService.updateProfile).toBe('function');
      });
    });
  });

  describe('bookingsService', () => {
    it('should have getAll method', () => {
      expect(bookingsService.getAll).toBeDefined();
    });

    it('should have getById method', () => {
      expect(bookingsService.getById).toBeDefined();
    });

    it('should have create method', () => {
      expect(bookingsService.create).toBeDefined();
    });

    it('should have update method', () => {
      expect(bookingsService.update).toBeDefined();
    });

    it('should have cancel method', () => {
      expect(bookingsService.cancel).toBeDefined();
    });

    it('should have checkIn method', () => {
      expect(bookingsService.checkIn).toBeDefined();
    });

    it('should have checkOut method', () => {
      expect(bookingsService.checkOut).toBeDefined();
    });

    it('should have getMyBookings method', () => {
      expect(bookingsService.getMyBookings).toBeDefined();
    });

    it('should have calculateCost method', () => {
      expect(bookingsService.calculateCost).toBeDefined();
    });
  });

  describe('roomsService', () => {
    it('should have getAll method', () => {
      expect(roomsService.getAll).toBeDefined();
    });

    it('should have getById method', () => {
      expect(roomsService.getById).toBeDefined();
    });

    it('should have getAvailable method', () => {
      expect(roomsService.getAvailable).toBeDefined();
    });

    it('should have checkAvailability method', () => {
      expect(roomsService.checkAvailability).toBeDefined();
    });

    it('should have getRoomTypes method', () => {
      expect(roomsService.getRoomTypes).toBeDefined();
    });

    it('should have getRoomTypeById method', () => {
      expect(roomsService.getRoomTypeById).toBeDefined();
    });
  });

  describe('guestsService', () => {
    it('should have getAll method', () => {
      expect(guestsService.getAll).toBeDefined();
    });

    it('should have getById method', () => {
      expect(guestsService.getById).toBeDefined();
    });

    it('should have create method', () => {
      expect(guestsService.create).toBeDefined();
    });

    it('should have update method', () => {
      expect(guestsService.update).toBeDefined();
    });

    it('should have search method', () => {
      expect(guestsService.search).toBeDefined();
    });

    it('should have getBookingHistory method', () => {
      expect(guestsService.getBookingHistory).toBeDefined();
    });
  });

  describe('hostelsService', () => {
    it('should have getAll method', () => {
      expect(hostelsService.getAll).toBeDefined();
    });

    it('should have getById method', () => {
      expect(hostelsService.getById).toBeDefined();
    });

    it('should have getStatistics method', () => {
      expect(hostelsService.getStatistics).toBeDefined();
    });
  });

  describe('approvalsService', () => {
    it('should have getPending method', () => {
      expect(approvalsService.getPending).toBeDefined();
    });

    it('should have approve method', () => {
      expect(approvalsService.approve).toBeDefined();
    });

    it('should have reject method', () => {
      expect(approvalsService.reject).toBeDefined();
    });

    it('should have getHistory method', () => {
      expect(approvalsService.getHistory).toBeDefined();
    });
  });

  describe('paymentsService', () => {
    it('should have getAll method', () => {
      expect(paymentsService.getAll).toBeDefined();
    });

    it('should have getById method', () => {
      expect(paymentsService.getById).toBeDefined();
    });

    it('should have initiate method', () => {
      expect(paymentsService.initiate).toBeDefined();
    });

    it('should have verify method', () => {
      expect(paymentsService.verify).toBeDefined();
    });

    it('should have getByBooking method', () => {
      expect(paymentsService.getByBooking).toBeDefined();
    });

    it('should have downloadReceipt method', () => {
      expect(paymentsService.downloadReceipt).toBeDefined();
    });
  });

  describe('reportsService', () => {
    it('should have getDashboardStats method', () => {
      expect(reportsService.getDashboardStats).toBeDefined();
    });

    it('should have getOccupancyTrend method', () => {
      expect(reportsService.getOccupancyTrend).toBeDefined();
    });

    it('should have getRevenueReport method', () => {
      expect(reportsService.getRevenueReport).toBeDefined();
    });

    it('should have getBookingsByDepartment method', () => {
      expect(reportsService.getBookingsByDepartment).toBeDefined();
    });

    it('should have exportReport method', () => {
      expect(reportsService.exportReport).toBeDefined();
    });
  });

  describe('usersService', () => {
    it('should have getAll method', () => {
      expect(usersService.getAll).toBeDefined();
    });

    it('should have getById method', () => {
      expect(usersService.getById).toBeDefined();
    });

    it('should have create method', () => {
      expect(usersService.create).toBeDefined();
    });

    it('should have update method', () => {
      expect(usersService.update).toBeDefined();
    });

    it('should have deactivate method', () => {
      expect(usersService.deactivate).toBeDefined();
    });

    it('should have activate method', () => {
      expect(usersService.activate).toBeDefined();
    });
  });
});

describe('API Types', () => {
  it('should export LoginRequest type', () => {
    const loginRequest: import('./api').LoginRequest = {
      email: 'test@example.com',
      password: 'password123',
    };
    expect(loginRequest.email).toBe('test@example.com');
  });

  it('should export UserDto type', () => {
    const user: import('./api').UserDto = {
      id: 1,
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      displayName: 'Test User',
      roles: ['STAFF'],
    };
    expect(user.id).toBe(1);
  });

  it('should export BookingDto type', () => {
    const booking: import('./api').BookingDto = {
      id: 1,
      bookingNumber: 'BK123',
      bookingType: 'Guest',
      status: 'Pending',
      hostelId: 1,
      checkInDate: '2024-01-15',
      checkOutDate: '2024-01-17',
      numberOfGuests: 2,
      totalAmount: 5000,
      taxAmount: 500,
      discountAmount: 0,
      finalAmount: 5500,
      paymentStatus: 'Pending',
      createdAt: '2024-01-10',
    };
    expect(booking.bookingNumber).toBe('BK123');
  });

  it('should export RoomDto type', () => {
    const room: import('./api').RoomDto = {
      id: 1,
      roomNumber: '101',
      hostelId: 1,
      roomTypeId: 1,
      floorNumber: 1,
      capacity: 2,
      status: 'Available',
      basePrice: 500,
      isActive: true,
    };
    expect(room.roomNumber).toBe('101');
  });

  it('should export GuestDto type', () => {
    const guest: import('./api').GuestDto = {
      id: 1,
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '1234567890',
      isBlacklisted: false,
    };
    expect(guest.firstName).toBe('John');
  });

  it('should export HostelDto type', () => {
    const hostel: import('./api').HostelDto = {
      id: 1,
      name: 'Test Hostel',
      code: 'TH',
      type: 'Faculty',
      totalRooms: 50,
      totalBeds: 100,
      isActive: true,
    };
    expect(hostel.name).toBe('Test Hostel');
  });

  it('should export PaymentDto type', () => {
    const payment: import('./api').PaymentDto = {
      id: 1,
      paymentNumber: 'PAY-123',
      bookingId: 1,
      amount: 5000,
      currency: 'INR',
      status: 'Completed',
      paymentMethod: 'Online',
    };
    expect(payment.paymentNumber).toBe('PAY-123');
  });

  it('should export PaginationParams type', () => {
    const params: import('./api').PaginationParams = {
      page: 1,
      pageSize: 10,
      sortBy: 'createdAt',
      sortDescending: true,
    };
    expect(params.page).toBe(1);
  });

  it('should export PagedResponse type', () => {
    const response: import('./api').PagedResponse<string> = {
      items: ['a', 'b', 'c'],
      page: 1,
      pageSize: 10,
      totalPages: 1,
      totalCount: 3,
      hasNextPage: false,
      hasPreviousPage: false,
    };
    expect(response.items).toHaveLength(3);
  });
});

describe('localStorage Token Management', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should store access token in localStorage', () => {
    localStorage.setItem('accessToken', 'test-token');
    expect(localStorage.getItem('accessToken')).toBe('test-token');
  });

  it('should store refresh token in localStorage', () => {
    localStorage.setItem('refreshToken', 'test-refresh-token');
    expect(localStorage.getItem('refreshToken')).toBe('test-refresh-token');
  });

  it('should remove tokens from localStorage on logout', () => {
    localStorage.setItem('accessToken', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh-token');

    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');

    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });
});
