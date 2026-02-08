import React, { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Create a fresh query client for each test
const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        staleTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });

interface WrapperProps {
  children: React.ReactNode;
}

function AllTheProviders({ children }: WrapperProps) {
  const queryClient = createTestQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  );
}

const customRender = (ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) =>
  render(ui, { wrapper: AllTheProviders, ...options });

// Re-export everything
export * from '@testing-library/react';
export { customRender as render };

// Mock data factories
export const createMockUser = (overrides = {}) => ({
  id: 1,
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User',
  displayName: 'Test User',
  phone: '1234567890',
  department: 'IT',
  designation: 'Developer',
  roles: ['STAFF'],
  hostelId: '1',
  hostelName: 'Test Hostel',
  isActive: true,
  ...overrides,
});

export const createMockBooking = (overrides = {}) => ({
  id: 1,
  bookingNumber: 'BK123456',
  bookingType: 'Guest',
  status: 'Pending',
  guestId: 1,
  guestName: 'John Doe',
  hostelId: 1,
  hostelName: 'Test Hostel',
  checkInDate: '2024-01-15',
  checkOutDate: '2024-01-17',
  numberOfGuests: 2,
  purpose: 'Conference',
  totalAmount: 5000,
  taxAmount: 500,
  discountAmount: 0,
  finalAmount: 5500,
  paymentStatus: 'Pending',
  currentApprovalLevel: 1,
  createdAt: '2024-01-10T10:00:00Z',
  ...overrides,
});

export const createMockHostel = (overrides = {}) => ({
  id: '1',
  name: 'Test Hostel',
  code: 'TH',
  type: 'Faculty',
  description: 'A test hostel',
  totalRooms: 50,
  totalBeds: 100,
  availableRooms: 20,
  isActive: true,
  ...overrides,
});

export const createMockRoom = (overrides = {}) => ({
  id: 1,
  roomNumber: '101',
  hostelId: 1,
  hostelName: 'Test Hostel',
  roomTypeId: 1,
  roomTypeName: 'Single',
  floorNumber: 1,
  capacity: 1,
  status: 'Available',
  basePrice: 500,
  isActive: true,
  ...overrides,
});

export const createMockGuest = (overrides = {}) => ({
  id: 1,
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  phone: '9876543210',
  organization: 'Test Org',
  designation: 'Manager',
  idProofType: 'Aadhaar',
  idProofNumber: '1234-5678-9012',
  isBlacklisted: false,
  totalBookings: 3,
  ...overrides,
});

export const createMockLoginResponse = (overrides = {}) => ({
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  user: createMockUser(),
  ...overrides,
});
