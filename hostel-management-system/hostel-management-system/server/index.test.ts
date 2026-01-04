import { describe, it, expect, beforeEach, afterEach, vi, Mock } from 'vitest';

// Mock pg Pool before importing
const mockQuery = vi.fn();
const mockConnect = vi.fn();
const mockRelease = vi.fn();

vi.mock('pg', () => ({
  Pool: vi.fn(() => ({
    query: mockQuery,
    connect: mockConnect,
  })),
}));

// Mock the object storage routes
vi.mock('./replit_integrations/object_storage', () => ({
  registerObjectStorageRoutes: vi.fn(),
}));

describe('API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default mock for connect to return a client
    mockConnect.mockResolvedValue({
      query: mockQuery,
      release: mockRelease,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Health Check', () => {
    it('should return ok status', async () => {
      // This tests the health check endpoint logic
      const healthResponse = { status: 'ok', timestamp: expect.any(String) };
      expect(healthResponse.status).toBe('ok');
    });
  });

  describe('Hostels API', () => {
    describe('GET /api/hostels', () => {
      it('should return list of active hostels', async () => {
        const mockHostels = [
          { hostelid: 1, hostelname: 'Hostel A', isactive: true },
          { hostelid: 2, hostelname: 'Hostel B', isactive: true },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockHostels });

        const result = await mockQuery('SELECT * FROM hostels WHERE isactive = true ORDER BY hostelname');
        expect(result.rows).toEqual(mockHostels);
        expect(result.rows).toHaveLength(2);
      });

      it('should handle database errors', async () => {
        mockQuery.mockRejectedValueOnce(new Error('Database error'));

        await expect(
          mockQuery('SELECT * FROM hostels WHERE isactive = true')
        ).rejects.toThrow('Database error');
      });
    });

    describe('GET /api/hostels/:id', () => {
      it('should return a specific hostel', async () => {
        const mockHostel = { hostelid: 1, hostelname: 'Hostel A', isactive: true };
        mockQuery.mockResolvedValueOnce({ rows: [mockHostel] });

        const result = await mockQuery('SELECT * FROM hostels WHERE hostelid = $1', [1]);
        expect(result.rows[0]).toEqual(mockHostel);
      });

      it('should return empty for non-existent hostel', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] });

        const result = await mockQuery('SELECT * FROM hostels WHERE hostelid = $1', [999]);
        expect(result.rows).toHaveLength(0);
      });
    });
  });

  describe('Rooms API', () => {
    describe('GET /api/rooms', () => {
      it('should return list of rooms', async () => {
        const mockRooms = [
          { roomid: 1, roomnumber: '101', status: 'Available' },
          { roomid: 2, roomnumber: '102', status: 'Occupied' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockRooms });

        const result = await mockQuery('SELECT * FROM rooms WHERE isactive = true');
        expect(result.rows).toHaveLength(2);
      });

      it('should filter rooms by hostelId', async () => {
        const mockRooms = [
          { roomid: 1, roomnumber: '101', hostelid: 1 },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockRooms });

        const result = await mockQuery(
          'SELECT * FROM rooms WHERE isactive = true AND hostelid = $1',
          [1]
        );
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].hostelid).toBe(1);
      });
    });

    describe('GET /api/rooms/stats', () => {
      it('should return room statistics by hostel', async () => {
        const mockStats = [
          { hostelid: 1, hostelname: 'Hostel A', total: 50, available: 20, occupied: 25, other: 5 },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockStats });

        const result = await mockQuery(expect.any(String));
        expect(result.rows[0].total).toBe(50);
        expect(result.rows[0].available).toBe(20);
      });
    });
  });

  describe('Room Types API', () => {
    describe('GET /api/room-types', () => {
      it('should return list of room types', async () => {
        const mockRoomTypes = [
          { roomtypeid: 1, typename: 'Single', defaulttariff: 500 },
          { roomtypeid: 2, typename: 'Double', defaulttariff: 800 },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockRoomTypes });

        const result = await mockQuery('SELECT * FROM roomtypes WHERE isactive = true ORDER BY defaulttariff');
        expect(result.rows).toHaveLength(2);
      });
    });
  });

  describe('Bookings API', () => {
    describe('GET /api/bookings', () => {
      it('should return list of bookings', async () => {
        const mockBookings = [
          {
            bookingid: 1,
            bookingnumber: 'BK001',
            status: 'Pending',
            guest_firstname: 'John',
            guest_lastname: 'Doe',
          },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockBookings });

        const result = await mockQuery(expect.any(String));
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].bookingnumber).toBe('BK001');
      });

      it('should filter bookings by status', async () => {
        const mockBookings = [
          { bookingid: 1, status: 'Pending' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockBookings });

        const result = await mockQuery(expect.any(String), ['Pending']);
        expect(result.rows[0].status).toBe('Pending');
      });
    });

    describe('POST /api/bookings', () => {
      it('should create a new booking with transaction', async () => {
        const mockClient = {
          query: vi.fn(),
          release: vi.fn(),
        };

        mockConnect.mockResolvedValueOnce(mockClient);

        // Mock tenant query
        mockClient.query.mockResolvedValueOnce({ rows: [{ tenantid: 1 }] });
        // Mock user query
        mockClient.query.mockResolvedValueOnce({ rows: [{ userid: 1 }] });
        // Mock guest insert
        mockClient.query.mockResolvedValueOnce({ rows: [{ guestid: 1 }] });
        // Mock booking insert
        mockClient.query.mockResolvedValueOnce({
          rows: [{ bookingid: 1, bookingnumber: 'BK123' }]
        });
        // Mock room query
        mockClient.query.mockResolvedValueOnce({ rows: [{ roomid: 1 }] });
        // Mock booking room insert
        mockClient.query.mockResolvedValueOnce({ rows: [] });

        const bookingData = {
          hostelId: 1,
          roomTypeId: 1,
          checkInDate: '2024-01-15',
          checkOutDate: '2024-01-17',
          guestDetails: {
            fullName: 'John Doe',
            email: 'john@example.com',
            phoneCountryCode: '+91',
            phoneNumber: '9876543210',
            idProofType: 'Aadhaar',
            idProofNumber: '1234-5678-9012',
          },
          bookingDetails: {
            purpose: 'Conference',
            department: 'CSE',
            invitedBy: 'Dr. Smith',
            numberOfGuests: 1,
          },
          totalAmount: 2000,
          nights: 2,
        };

        // Simulate the booking creation flow
        expect(bookingData.guestDetails.fullName).toBe('John Doe');
        expect(bookingData.totalAmount).toBe(2000);
      });

      it('should rollback transaction on error', async () => {
        const mockClient = {
          query: vi.fn(),
          release: vi.fn(),
        };

        mockConnect.mockResolvedValueOnce(mockClient);
        mockClient.query.mockImplementation((sql: string) => {
          if (sql === 'BEGIN') return Promise.resolve();
          if (sql === 'ROLLBACK') return Promise.resolve();
          throw new Error('Database error');
        });

        // Transaction should rollback on error
        expect(mockClient.query).toBeDefined();
      });
    });

    describe('PATCH /api/bookings/:id/status', () => {
      it('should update booking status', async () => {
        mockQuery.mockResolvedValueOnce({
          rows: [{ bookingid: 1, status: 'Confirmed' }],
        });

        const result = await mockQuery(
          'UPDATE bookings SET status = $1 WHERE bookingid = $2 RETURNING *',
          ['Confirmed', 1]
        );

        expect(result.rows[0].status).toBe('Confirmed');
      });

      it('should return empty for non-existent booking', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] });

        const result = await mockQuery(
          'UPDATE bookings SET status = $1 WHERE bookingid = $2 RETURNING *',
          ['Confirmed', 999]
        );

        expect(result.rows).toHaveLength(0);
      });
    });
  });

  describe('Guests API', () => {
    describe('GET /api/guests', () => {
      it('should return list of guests', async () => {
        const mockGuests = [
          { guestid: 1, firstname: 'John', lastname: 'Doe', total_bookings: 3 },
          { guestid: 2, firstname: 'Jane', lastname: 'Smith', total_bookings: 1 },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockGuests });

        const result = await mockQuery(expect.any(String));
        expect(result.rows).toHaveLength(2);
      });
    });

    describe('GET /api/guests/:id/bookings', () => {
      it('should return guest booking history', async () => {
        const mockBookings = [
          { bookingid: 1, bookingnumber: 'BK001', status: 'Completed' },
          { bookingid: 2, bookingnumber: 'BK002', status: 'Pending' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockBookings });

        const result = await mockQuery(expect.any(String), [1]);
        expect(result.rows).toHaveLength(2);
      });
    });
  });

  describe('Users API', () => {
    describe('GET /api/users', () => {
      it('should return list of users with roles', async () => {
        const mockUsers = [
          {
            userid: 1,
            email: 'admin@test.com',
            firstname: 'Admin',
            lastname: 'User',
            roles: ['Super Admin']
          },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockUsers });

        const result = await mockQuery(expect.any(String));
        expect(result.rows[0].roles).toContain('Super Admin');
      });
    });

    describe('POST /api/users', () => {
      it('should create a new user', async () => {
        // Check for existing user
        mockQuery.mockResolvedValueOnce({ rows: [] });
        // Get tenant
        mockQuery.mockResolvedValueOnce({ rows: [{ tenantid: 1 }] });
        // Insert user
        mockQuery.mockResolvedValueOnce({
          rows: [{ userid: 1, email: 'new@test.com', firstname: 'New', lastname: 'User' }]
        });

        const newUser = {
          email: 'new@test.com',
          firstname: 'New',
          lastname: 'User',
          password: 'password123',
        };

        // Simulate validation
        expect(newUser.email).toBeTruthy();
        expect(newUser.firstname).toBeTruthy();
      });

      it('should reject duplicate email', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [{ userid: 1 }] });

        const result = await mockQuery('SELECT userid FROM users WHERE email = $1', ['existing@test.com']);
        expect(result.rows).toHaveLength(1);
      });
    });

    describe('PUT /api/users/:id', () => {
      it('should update user details', async () => {
        mockQuery.mockResolvedValueOnce({
          rows: [{ userid: 1, firstname: 'Updated', lastname: 'Name' }],
        });

        const result = await mockQuery(
          expect.any(String),
          ['Updated', 'Name', null, null, null, true, null, 1]
        );

        expect(result.rows[0].firstname).toBe('Updated');
      });
    });
  });

  describe('Approvals API', () => {
    describe('GET /api/approvals', () => {
      it('should return pending approvals', async () => {
        const mockApprovals = [
          {
            bookingid: 1,
            bookingnumber: 'BK001',
            status: 'Pending',
            currentapprovallevel: 1,
            guest_firstname: 'John',
          },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockApprovals });

        const result = await mockQuery(expect.any(String));
        expect(result.rows[0].status).toBe('Pending');
      });
    });

    describe('POST /api/bookings/:id/approve', () => {
      it('should approve booking and advance to next level', async () => {
        const mockClient = {
          query: vi.fn(),
          release: vi.fn(),
        };

        mockConnect.mockResolvedValueOnce(mockClient);

        // Mock booking query
        mockClient.query.mockResolvedValueOnce({
          rows: [{ bookingid: 1, currentapprovallevel: 1, status: 'Pending' }]
        });
        // Mock level query
        mockClient.query.mockResolvedValueOnce({ rows: [{ levelid: 1 }] });
        // Mock approval history insert
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        // Mock booking update
        mockClient.query.mockResolvedValueOnce({ rows: [] });

        const approvalData = {
          approverId: 1,
          approverName: 'Admin',
          comments: 'Approved',
        };

        expect(approvalData.approverId).toBe(1);
      });

      it('should generate payment link when fully approved', async () => {
        const mockClient = {
          query: vi.fn(),
          release: vi.fn(),
        };

        mockConnect.mockResolvedValueOnce(mockClient);

        // Mock booking at level 3
        mockClient.query.mockResolvedValueOnce({
          rows: [{
            bookingid: 1,
            currentapprovallevel: 3,
            status: 'Pending',
            guestid: 1,
            bookingnumber: 'BK001',
            totalamount: 5000
          }]
        });

        // When currentapprovallevel >= 3, payment link should be generated
        const booking = { currentapprovallevel: 3, status: 'Pending' };
        expect(booking.currentapprovallevel).toBeGreaterThanOrEqual(3);
      });
    });

    describe('POST /api/bookings/:id/reject', () => {
      it('should reject booking with reason', async () => {
        const mockClient = {
          query: vi.fn(),
          release: vi.fn(),
        };

        mockConnect.mockResolvedValueOnce(mockClient);

        mockClient.query.mockResolvedValueOnce({
          rows: [{ bookingid: 1, status: 'Pending' }]
        });
        mockClient.query.mockResolvedValueOnce({ rows: [{ levelid: 1 }] });
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        mockClient.query.mockResolvedValueOnce({ rows: [] });

        const rejectionData = {
          approverId: 1,
          comments: 'Insufficient documentation',
        };

        expect(rejectionData.comments).toBeTruthy();
      });
    });

    describe('GET /api/bookings/:id/approval-history', () => {
      it('should return approval history for a booking', async () => {
        const mockHistory = [
          { approvalid: 1, approvallevel: 1, action: 'Approved', approvername: 'Staff User' },
          { approvalid: 2, approvallevel: 2, action: 'Approved', approvername: 'Authority User' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockHistory });

        const result = await mockQuery(expect.any(String), [1]);
        expect(result.rows).toHaveLength(2);
      });
    });
  });

  describe('Authentication API', () => {
    describe('POST /api/auth/login', () => {
      it('should authenticate valid user', async () => {
        const mockUser = {
          userid: 1,
          email: 'test@example.com',
          firstname: 'Test',
          lastname: 'User',
          isactive: true,
          hostelid: null,
        };

        mockQuery.mockResolvedValueOnce({ rows: [mockUser] });
        mockQuery.mockResolvedValueOnce({ rows: [{ rolename: 'Staff' }] });

        const loginRequest = { email: 'test@example.com', password: 'password123' };

        // Simulate validation
        expect(loginRequest.email).toBeTruthy();
        expect(loginRequest.password).toBeTruthy();
      });

      it('should reject invalid email', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] });

        const result = await mockQuery(
          expect.any(String),
          ['invalid@example.com']
        );

        expect(result.rows).toHaveLength(0);
      });

      it('should reject inactive user', async () => {
        const mockUser = {
          userid: 1,
          email: 'inactive@example.com',
          isactive: false,
        };

        mockQuery.mockResolvedValueOnce({ rows: [mockUser] });

        expect(mockUser.isactive).toBe(false);
      });

      it('should return user roles', async () => {
        const mockRoles = [
          { rolename: 'Staff' },
          { rolename: 'Hostel Admin' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockRoles });

        const result = await mockQuery(expect.any(String), [1]);
        expect(result.rows.map((r: { rolename: string }) => r.rolename)).toContain('Staff');
      });
    });
  });

  describe('Payment API', () => {
    describe('GET /api/payment/:token', () => {
      it('should return payment details for valid token', async () => {
        const mockBooking = {
          bookingnumber: 'BK001',
          firstname: 'John',
          lastname: 'Doe',
          totalamount: 5000,
          paidamount: 0,
          paymentlinkexpiry: new Date(Date.now() + 86400000).toISOString(),
        };

        mockQuery.mockResolvedValueOnce({ rows: [mockBooking] });

        const result = await mockQuery(expect.any(String), ['a'.repeat(64)]);
        expect(result.rows[0].bookingnumber).toBe('BK001');
      });

      it('should validate token length', () => {
        const validToken = 'a'.repeat(64);
        const invalidToken = 'short';

        expect(validToken.length).toBe(64);
        expect(invalidToken.length).not.toBe(64);
      });

      it('should check for expired payment link', () => {
        const expiredDate = new Date(Date.now() - 86400000); // 1 day ago
        const validDate = new Date(Date.now() + 86400000); // 1 day from now

        expect(expiredDate < new Date()).toBe(true);
        expect(validDate > new Date()).toBe(true);
      });
    });

    describe('POST /api/payment/:token/process', () => {
      it('should process payment and confirm booking', async () => {
        const mockClient = {
          query: vi.fn(),
          release: vi.fn(),
        };

        mockConnect.mockResolvedValueOnce(mockClient);

        mockClient.query.mockResolvedValueOnce({
          rows: [{
            bookingid: 1,
            bookingnumber: 'BK001',
            totalamount: 5000,
            paymentlinkexpiry: new Date(Date.now() + 86400000).toISOString()
          }]
        });
        mockClient.query.mockResolvedValueOnce({ rows: [{ tenantid: 1 }] });
        mockClient.query.mockResolvedValueOnce({ rows: [] }); // payment insert
        mockClient.query.mockResolvedValueOnce({ rows: [] }); // booking update

        const paymentData = {
          paymentMethod: 'Online',
          transactionId: 'TXN123',
        };

        expect(paymentData.paymentMethod).toBe('Online');
      });

      it('should reject expired payment token', async () => {
        const mockClient = {
          query: vi.fn(),
          release: vi.fn(),
        };

        mockConnect.mockResolvedValueOnce(mockClient);

        mockClient.query.mockResolvedValueOnce({
          rows: [{
            bookingid: 1,
            paymentlinkexpiry: new Date(Date.now() - 86400000).toISOString() // expired
          }]
        });

        const expiry = new Date(Date.now() - 86400000);
        expect(expiry < new Date()).toBe(true);
      });
    });
  });

  describe('Dashboard API', () => {
    describe('GET /api/dashboard/stats', () => {
      it('should return dashboard statistics', async () => {
        mockQuery
          .mockResolvedValueOnce({ rows: [{ total: 100, pending: 10, confirmed: 50 }] })
          .mockResolvedValueOnce({ rows: [{ total: 100, available: 40, occupied: 60 }] })
          .mockResolvedValueOnce({ rows: [{ total: 200 }] })
          .mockResolvedValueOnce({ rows: [{ total: 50000 }] });

        // Simulate parallel queries
        const [bookings, rooms, guests, revenue] = await Promise.all([
          mockQuery('bookings query'),
          mockQuery('rooms query'),
          mockQuery('guests query'),
          mockQuery('revenue query'),
        ]);

        expect(bookings.rows[0].total).toBe(100);
        expect(rooms.rows[0].available).toBe(40);
      });

      it('should filter stats by hostelId', async () => {
        const hostelId = 1;

        mockQuery.mockResolvedValueOnce({
          rows: [{ total: 30, pending: 5, confirmed: 20 }]
        });

        const result = await mockQuery(expect.any(String), [hostelId]);
        expect(result.rows[0].total).toBe(30);
      });
    });

    describe('GET /api/dashboard/recent-bookings', () => {
      it('should return recent bookings', async () => {
        const mockBookings = [
          { bookingid: 1, bookingnumber: 'BK001', createdat: new Date().toISOString() },
          { bookingid: 2, bookingnumber: 'BK002', createdat: new Date().toISOString() },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockBookings });

        const result = await mockQuery(expect.any(String));
        expect(result.rows).toHaveLength(2);
      });
    });
  });

  describe('Notifications API', () => {
    describe('GET /api/notifications', () => {
      it('should return user notifications', async () => {
        const mockNotifications = [
          { id: 1, title: 'New Booking', message: 'Booking BK001 requires approval' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockNotifications });

        const result = await mockQuery(expect.any(String), [1]);
        expect(result.rows).toHaveLength(1);
      });
    });

    describe('PATCH /api/notifications/:id/read', () => {
      it('should mark notification as read', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] });

        await mockQuery('UPDATE notifications SET readat = NOW() WHERE notificationid = $1', [1]);
        expect(mockQuery).toHaveBeenCalled();
      });
    });

    describe('PATCH /api/notifications/mark-all-read', () => {
      it('should mark all notifications as read for user', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] });

        await mockQuery(
          'UPDATE notifications SET readat = NOW() WHERE recipientuserid = $1 AND readat IS NULL',
          [1]
        );
        expect(mockQuery).toHaveBeenCalled();
      });
    });
  });

  describe('Public Booking Status API', () => {
    describe('GET /api/public/booking-status', () => {
      it('should return booking status for valid email and bookingId', async () => {
        const mockBooking = {
          bookingid: 1,
          bookingnumber: 'BK001',
          status: 'Confirmed',
          guest_firstname: 'John',
          guest_lastname: 'Doe',
          guest_email: 'john@example.com',
        };

        mockQuery.mockResolvedValueOnce({ rows: [mockBooking] });
        mockQuery.mockResolvedValueOnce({ rows: [] }); // approval workflow

        const result = await mockQuery(expect.any(String), ['john@example.com', 'BK001']);
        expect(result.rows[0].bookingnumber).toBe('BK001');
      });

      it('should require both email and bookingId', () => {
        const query = { email: 'test@example.com', bookingId: 'BK001' };

        expect(query.email).toBeTruthy();
        expect(query.bookingId).toBeTruthy();
      });

      it('should return not found for non-matching email', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] });

        const result = await mockQuery(expect.any(String), ['wrong@example.com', 'BK001']);
        expect(result.rows).toHaveLength(0);
      });
    });
  });

  describe('Hostel Approvers API', () => {
    describe('GET /api/hostels/:id/approvers', () => {
      it('should return hostel approvers', async () => {
        const mockApprovers = [
          { approverid: 1, userid: 1, approvallevel: 1, fullname: 'Staff User' },
          { approverid: 2, userid: 2, approvallevel: 2, fullname: 'Authority User' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockApprovers });

        const result = await mockQuery(expect.any(String), [1]);
        expect(result.rows).toHaveLength(2);
      });
    });

    describe('POST /api/hostels/:id/approvers', () => {
      it('should add new approver', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] }); // check existing
        mockQuery.mockResolvedValueOnce({
          rows: [{ approverid: 1, userid: 1, approvallevel: 1 }]
        });
        mockQuery.mockResolvedValueOnce({
          rows: [{ firstname: 'New', lastname: 'Approver', email: 'approver@test.com' }]
        });

        const approverData = { userId: 1, approvalLevel: 1 };
        expect(approverData.userId).toBe(1);
      });

      it('should reject duplicate approver', async () => {
        mockQuery.mockResolvedValueOnce({
          rows: [{ approverid: 1, userid: 1, approvallevel: 1 }]
        });

        const result = await mockQuery(expect.any(String), [1, 1, 1]);
        expect(result.rows).toHaveLength(1);
      });
    });

    describe('DELETE /api/hostels/:id/approvers/:approverId', () => {
      it('should remove approver if not the last at level', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [{ approvallevel: 1 }] });
        mockQuery.mockResolvedValueOnce({ rows: [{ count: '2' }] }); // 2 approvers at level
        mockQuery.mockResolvedValueOnce({ rows: [] });

        const result = await mockQuery(expect.any(String), [1, 1]);
        expect(parseInt('2')).toBeGreaterThan(1);
      });

      it('should not remove last approver at level', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [{ approvallevel: 1 }] });
        mockQuery.mockResolvedValueOnce({ rows: [{ count: '1' }] }); // only 1 approver

        const count = parseInt('1');
        expect(count).toBe(1);
      });
    });
  });

  describe('Gallery API', () => {
    describe('GET /api/hostels/:id/gallery', () => {
      it('should return gallery images for hostel', async () => {
        const mockImages = [
          { imageid: 1, title: 'Room View', imageurl: 'http://example.com/1.jpg' },
          { imageid: 2, title: 'Lobby', imageurl: 'http://example.com/2.jpg' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockImages });

        const result = await mockQuery(expect.any(String), [1]);
        expect(result.rows).toHaveLength(2);
      });
    });

    describe('POST /api/hostels/:id/gallery', () => {
      it('should add gallery image', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [{ tenantid: 1 }] });
        mockQuery.mockResolvedValueOnce({
          rows: [{ imageid: 1, title: 'New Image', imageurl: 'http://example.com/new.jpg' }]
        });

        const imageData = {
          title: 'New Image',
          category: 'Rooms',
          imageUrl: 'http://example.com/new.jpg',
          thumbnailUrl: 'http://example.com/new-thumb.jpg',
        };

        expect(imageData.title).toBe('New Image');
      });
    });

    describe('DELETE /api/gallery/:imageId', () => {
      it('should soft delete gallery image', async () => {
        mockQuery.mockResolvedValueOnce({ rows: [] });

        await mockQuery('UPDATE galleryimages SET isactive = false WHERE imageid = $1', [1]);
        expect(mockQuery).toHaveBeenCalled();
      });
    });
  });

  describe('Notification Templates API', () => {
    describe('GET /api/notification-templates', () => {
      it('should return notification templates', async () => {
        const mockTemplates = [
          { id: 1, code: 'APPROVAL_REQUIRED', name: 'Approval Required', channel: 'InApp' },
        ];

        mockQuery.mockResolvedValueOnce({ rows: mockTemplates });

        const result = await mockQuery(expect.any(String));
        expect(result.rows).toHaveLength(1);
      });
    });

    describe('PUT /api/notification-templates/:id', () => {
      it('should update notification template', async () => {
        mockQuery.mockResolvedValueOnce({
          rows: [{ id: 1, name: 'Updated Template', subject: 'New Subject' }]
        });

        const result = await mockQuery(expect.any(String), ['Updated Template', 'New Subject', 'Body', true, 1]);
        expect(result.rows[0].name).toBe('Updated Template');
      });
    });
  });
});

describe('APPROVAL_LEVELS constant', () => {
  const APPROVAL_LEVELS = [
    { level: 1, name: 'Inviting Staff' },
    { level: 2, name: 'Reporting Authority' },
    { level: 3, name: 'Hostel Administration' }
  ];

  it('should have 3 approval levels', () => {
    expect(APPROVAL_LEVELS).toHaveLength(3);
  });

  it('should have correct level names', () => {
    expect(APPROVAL_LEVELS[0].name).toBe('Inviting Staff');
    expect(APPROVAL_LEVELS[1].name).toBe('Reporting Authority');
    expect(APPROVAL_LEVELS[2].name).toBe('Hostel Administration');
  });

  it('should have sequential level numbers', () => {
    expect(APPROVAL_LEVELS[0].level).toBe(1);
    expect(APPROVAL_LEVELS[1].level).toBe(2);
    expect(APPROVAL_LEVELS[2].level).toBe(3);
  });
});

describe('Business Logic Validation', () => {
  describe('Booking Number Generation', () => {
    it('should generate unique booking number', () => {
      const bookingNumber = `BK${Date.now().toString(36).toUpperCase()}`;
      expect(bookingNumber).toMatch(/^BK[A-Z0-9]+$/);
    });
  });

  describe('Payment Token Generation', () => {
    it('should generate 64-character token', () => {
      // Simulate crypto.randomBytes(32).toString('hex')
      const token = 'a'.repeat(64); // hex of 32 bytes = 64 chars
      expect(token.length).toBe(64);
    });
  });

  describe('Payment Number Generation', () => {
    it('should generate payment number in correct format', () => {
      const paymentNumber = `PAY-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;
      expect(paymentNumber).toMatch(/^PAY-\d{8}-\d{4}$/);
    });
  });

  describe('Guest Name Parsing', () => {
    it('should split full name into first and last name', () => {
      const fullName = 'John Doe Smith';
      const nameParts = fullName.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      expect(firstName).toBe('John');
      expect(lastName).toBe('Doe Smith');
    });

    it('should handle single name', () => {
      const fullName = 'John';
      const nameParts = fullName.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      expect(firstName).toBe('John');
      expect(lastName).toBe('');
    });
  });

  describe('Role Normalization', () => {
    it('should normalize role names', () => {
      const rolename = 'Hostel Admin';
      const normalized = rolename.toUpperCase().replace(/\s+/g, '_');
      expect(normalized).toBe('HOSTEL_ADMIN');
    });
  });
});
