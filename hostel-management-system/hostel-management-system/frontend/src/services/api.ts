import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios';

// ============================================
// Types
// ============================================
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalPages: number;
  totalCount: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDescending?: boolean;
}

// Auth Types
export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: UserDto;
}

export interface UserDto {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  phone?: string;
  department?: string;
  designation?: string;
  profileImage?: string;
  roles: string[];
  hostelId?: string;
  hostelName?: string;
  isActive?: boolean;
}

// Booking Types
export interface BookingDto {
  id: number;
  bookingNumber: string;
  bookingType: string;
  status: string;
  guestId?: number;
  guestName?: string;
  invitedByUserId?: number;
  invitedByName?: string;
  hostelId: number;
  hostelName?: string;
  checkInDate: string;
  checkOutDate: string;
  numberOfGuests: number;
  purpose?: string;
  specialRequests?: string;
  totalAmount: number;
  taxAmount: number;
  discountAmount: number;
  finalAmount: number;
  paymentStatus: string;
  currentApprovalLevel?: number;
  rooms?: BookingRoomDto[];
  createdAt: string;
}

export interface BookingRoomDto {
  id: number;
  roomId: number;
  roomNumber: string;
  roomTypeName: string;
  checkInDate: string;
  checkOutDate: string;
  actualCheckIn?: string;
  actualCheckOut?: string;
  pricePerNight: number;
  totalPrice: number;
  status: string;
}

export interface CreateBookingRequest {
  guestId?: number;
  hostelId: number;
  checkInDate: string;
  checkOutDate: string;
  numberOfGuests: number;
  purpose?: string;
  specialRequests?: string;
  roomSelections: RoomSelectionDto[];
}

export interface RoomSelectionDto {
  roomTypeId: number;
  quantity: number;
}

// Room Types
export interface RoomDto {
  id: number;
  roomNumber: string;
  hostelId: number;
  hostelName?: string;
  roomTypeId: number;
  roomTypeName?: string;
  floorNumber: number;
  capacity: number;
  status: string;
  description?: string;
  amenities?: string[];
  basePrice: number;
  isActive: boolean;
}

export interface RoomTypeDto {
  id: number;
  name: string;
  code: string;
  description?: string;
  baseCapacity: number;
  maxCapacity: number;
  basePrice: number;
  amenities?: string[];
  images?: string[];
  isActive: boolean;
}

export interface RoomAvailabilityDto {
  roomId: number;
  roomNumber: string;
  roomTypeName: string;
  date: string;
  status: string;
  price: number;
}

// Guest Types
export interface GuestDto {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender?: string;
  nationality?: string;
  idProofType?: string;
  idProofNumber?: string;
  organization?: string;
  designation?: string;
  purpose?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  isBlacklisted: boolean;
  totalBookings?: number;
  lastVisit?: string;
}

export interface CreateGuestRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender?: string;
  nationality?: string;
  idProofType?: string;
  idProofNumber?: string;
  organization?: string;
  designation?: string;
  purpose?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
}

// Hostel Types
export interface HostelDto {
  id: number;
  name: string;
  code: string;
  type: string;
  description?: string;
  address?: string;
  contactPhone?: string;
  contactEmail?: string;
  totalRooms: number;
  totalBeds: number;
  availableRooms?: number;
  amenities?: string[];
  checkInTime?: string;
  checkOutTime?: string;
  images?: string[];
  isActive: boolean;
}

// Dashboard Types
export interface DashboardStatsDto {
  totalBookings: number;
  activeBookings: number;
  pendingApprovals: number;
  checkInsToday: number;
  checkOutsToday: number;
  occupancyRate: number;
  totalRevenue: number;
  todayRevenue: number;
}

export interface OccupancyTrendDto {
  date: string;
  occupancyRate: number;
  totalRooms: number;
  occupiedRooms: number;
}

// Payment Types
export interface PaymentDto {
  id: number;
  paymentNumber: string;
  bookingId: number;
  bookingNumber?: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string;
  transactionId?: string;
  paymentDate?: string;
  payerName?: string;
  payerEmail?: string;
}

export interface InitiatePaymentRequest {
  bookingId: number;
  amount: number;
  paymentMethod: string;
  returnUrl?: string;
}

export interface PaymentInitiationResponse {
  paymentId: number;
  orderId: string;
  amount: number;
  currency: string;
  paymentUrl?: string;
  gatewayOrderId?: string;
}

// ============================================
// API Client Configuration
// ============================================
const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || '/api/v1';

class ApiClient {
  private client: AxiosInstance;
  private refreshPromise: Promise<string> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor - add auth token
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('accessToken');
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error: AxiosError) => Promise.reject(error)
    );

    // Response interceptor - handle errors and token refresh
    this.client.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

        // Handle 401 - attempt token refresh
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            const newToken = await this.refreshToken();
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            return this.client(originalRequest);
          } catch (refreshError) {
            // Refresh failed - logout user
            this.logout();
            window.location.href = '/login';
            return Promise.reject(refreshError);
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private async refreshToken(): Promise<string> {
    // Prevent multiple simultaneous refresh requests
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = new Promise<string>(async (resolve, reject) => {
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (!refreshToken) {
          throw new Error('No refresh token');
        }

        const response = await axios.post<ApiResponse<LoginResponse>>(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken }
        );

        if (response.data.success && response.data.data) {
          const { accessToken, refreshToken: newRefreshToken } = response.data.data;
          localStorage.setItem('accessToken', accessToken);
          localStorage.setItem('refreshToken', newRefreshToken);
          resolve(accessToken);
        } else {
          throw new Error('Refresh failed');
        }
      } catch (error) {
        reject(error);
      } finally {
        this.refreshPromise = null;
      }
    });

    return this.refreshPromise;
  }

  private logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
  }

  // Generic request methods
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get<ApiResponse<T>>(url, config);
    if (!response.data.success) {
      throw new Error(response.data.message || 'Request failed');
    }
    return response.data.data as T;
  }

  async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.post<ApiResponse<T>>(url, data, config);
    if (!response.data.success) {
      throw new Error(response.data.message || 'Request failed');
    }
    return response.data.data as T;
  }

  async put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.put<ApiResponse<T>>(url, data, config);
    if (!response.data.success) {
      throw new Error(response.data.message || 'Request failed');
    }
    return response.data.data as T;
  }

  async patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.patch<ApiResponse<T>>(url, data, config);
    if (!response.data.success) {
      throw new Error(response.data.message || 'Request failed');
    }
    return response.data.data as T;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.delete<ApiResponse<T>>(url, config);
    if (!response.data.success) {
      throw new Error(response.data.message || 'Request failed');
    }
    return response.data.data as T;
  }
}

const apiClient = new ApiClient();

// ============================================
// API Services
// ============================================

// Auth Service
export const authService = {
  login: (data: LoginRequest) => apiClient.post<LoginResponse>('/auth/login', data),
  logout: () => apiClient.post('/auth/logout'),
  refreshToken: (refreshToken: string) => apiClient.post<LoginResponse>('/auth/refresh', { refreshToken }),
  forgotPassword: (email: string) => apiClient.post('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) => apiClient.post('/auth/reset-password', { token, password }),
  changePassword: (currentPassword: string, newPassword: string) => 
    apiClient.post('/auth/change-password', { currentPassword, newPassword }),
  getProfile: () => apiClient.get<UserDto>('/auth/profile'),
  updateProfile: (data: Partial<UserDto>) => apiClient.put<UserDto>('/auth/profile', data),
};

// Bookings Service
export const bookingsService = {
  getAll: (params?: PaginationParams & { status?: string; hostelId?: number }) =>
    apiClient.get<PagedResponse<BookingDto>>('/bookings', { params }),
  getById: (id: number) => apiClient.get<BookingDto>(`/bookings/${id}`),
  create: (data: CreateBookingRequest) => apiClient.post<BookingDto>('/bookings', data),
  update: (id: number, data: Partial<CreateBookingRequest>) => apiClient.put<BookingDto>(`/bookings/${id}`, data),
  cancel: (id: number, reason?: string) => apiClient.post(`/bookings/${id}/cancel`, { reason }),
  checkIn: (id: number) => apiClient.post<BookingDto>(`/bookings/${id}/check-in`),
  checkOut: (id: number) => apiClient.post<BookingDto>(`/bookings/${id}/check-out`),
  getMyBookings: (params?: PaginationParams) => apiClient.get<PagedResponse<BookingDto>>('/bookings/my', { params }),
  calculateCost: (data: CreateBookingRequest) => apiClient.post<{ totalAmount: number; breakdown: unknown[] }>('/bookings/calculate-cost', data),
};

// Rooms Service
export const roomsService = {
  getAll: (params?: PaginationParams & { hostelId?: number; status?: string }) =>
    apiClient.get<PagedResponse<RoomDto>>('/rooms', { params }),
  getById: (id: number) => apiClient.get<RoomDto>(`/rooms/${id}`),
  getAvailable: (hostelId: number, checkIn: string, checkOut: string, roomTypeId?: number) =>
    apiClient.get<RoomDto[]>('/rooms/available', { params: { hostelId, checkInDate: checkIn, checkOutDate: checkOut, roomTypeId } }),
  checkAvailability: (data: { hostelId: number; checkInDate: string; checkOutDate: string; roomTypeId?: number }) =>
    apiClient.post<RoomAvailabilityDto[]>('/rooms/availability/check', data),
  getRoomTypes: (hostelId?: number) => apiClient.get<RoomTypeDto[]>('/rooms/types', { params: { hostelId } }),
  getRoomTypeById: (id: number) => apiClient.get<RoomTypeDto>(`/rooms/types/${id}`),
};

// Guests Service
export const guestsService = {
  getAll: (params?: PaginationParams & { search?: string }) =>
    apiClient.get<PagedResponse<GuestDto>>('/guests', { params }),
  getById: (id: number) => apiClient.get<GuestDto>(`/guests/${id}`),
  create: (data: CreateGuestRequest) => apiClient.post<GuestDto>('/guests', data),
  update: (id: number, data: Partial<CreateGuestRequest>) => apiClient.put<GuestDto>(`/guests/${id}`, data),
  search: (query: string) => apiClient.get<GuestDto[]>('/guests/search', { params: { query } }),
  getBookingHistory: (id: number) => apiClient.get<BookingDto[]>(`/guests/${id}/bookings`),
};

// Hostels Service
export const hostelsService = {
  getAll: (params?: { type?: string; isActive?: boolean }) =>
    apiClient.get<HostelDto[]>('/hostels', { params }),
  getById: (id: number) => apiClient.get<HostelDto>(`/hostels/${id}`),
  getStatistics: (id: number) => apiClient.get<{ occupancyRate: number; availableRooms: number }>(`/hostels/${id}/statistics`),
};

// Approvals Service
export const approvalsService = {
  getPending: (params?: PaginationParams) =>
    apiClient.get<PagedResponse<BookingDto>>('/approvals/pending', { params }),
  approve: (bookingId: number, comments?: string) =>
    apiClient.post(`/approvals/${bookingId}/approve`, { comments }),
  reject: (bookingId: number, reason: string) =>
    apiClient.post(`/approvals/${bookingId}/reject`, { reason }),
  getHistory: (bookingId: number) => apiClient.get(`/approvals/${bookingId}/history`),
};

// Payments Service
export const paymentsService = {
  getAll: (params?: PaginationParams & { status?: string; bookingId?: number }) =>
    apiClient.get<PagedResponse<PaymentDto>>('/payments', { params }),
  getById: (id: number) => apiClient.get<PaymentDto>(`/payments/${id}`),
  initiate: (data: InitiatePaymentRequest) => apiClient.post<PaymentInitiationResponse>('/payments/initiate', data),
  verify: (paymentId: string) => apiClient.get(`/payments/verify/${paymentId}`),
  getByBooking: (bookingId: number) => apiClient.get<PaymentDto[]>(`/payments/booking/${bookingId}`),
  downloadReceipt: (id: number) => apiClient.get(`/payments/${id}/receipt`, { responseType: 'blob' }),
};

// Reports Service
export const reportsService = {
  getDashboardStats: (hostelId?: number) =>
    apiClient.get<DashboardStatsDto>('/reports/dashboard', { params: { hostelId } }),
  getOccupancyTrend: (days?: number, hostelId?: number) =>
    apiClient.get<OccupancyTrendDto[]>('/reports/occupancy/trend', { params: { days, hostelId } }),
  getRevenueReport: (startDate: string, endDate: string, hostelId?: number) =>
    apiClient.get('/reports/revenue', { params: { startDate, endDate, hostelId } }),
  getBookingsByDepartment: (startDate: string, endDate: string) =>
    apiClient.get('/reports/bookings/by-department', { params: { startDate, endDate } }),
  exportReport: (reportType: string, startDate: string, endDate: string, format?: string) =>
    apiClient.get(`/reports/export/${reportType}`, { 
      params: { startDate, endDate, format }, 
      responseType: 'blob' 
    }),
};

// Users Service
export const usersService = {
  getAll: (params?: PaginationParams & { role?: string; department?: string }) =>
    apiClient.get<PagedResponse<UserDto>>('/users', { params }),
  getById: (id: number) => apiClient.get<UserDto>(`/users/${id}`),
  create: (data: unknown) => apiClient.post<UserDto>('/users', data),
  update: (id: number, data: unknown) => apiClient.put<UserDto>(`/users/${id}`, data),
  deactivate: (id: number) => apiClient.patch(`/users/${id}/deactivate`),
  activate: (id: number) => apiClient.patch(`/users/${id}/activate`),
};

export default apiClient;
