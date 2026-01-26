-- ============================================================================
-- NITC Hostel Management System - Seed Data
-- Version: 1.0.0
-- Description: Comprehensive seed data for development and demo environments
-- ============================================================================

SET NOCOUNT ON;
GO

PRINT 'Starting Seed Data Population...';
GO

-- ============================================================================
-- SECTION 1: TENANT
-- ============================================================================
SET IDENTITY_INSERT Tenants ON;
INSERT INTO Tenants (Id, Code, Name, DisplayName, Subdomain, ContactEmail, ContactPhone, Address, City, State, Country, PostalCode, IsActive, CreatedAt, CreatedBy)
VALUES (1, 'NITC', 'National Institute of Technology Calicut', 'NIT Calicut', 'nitc', 'hostel@nitc.ac.in', '+91-495-2286100', 'NIT Campus, Chathamangalam', 'Kozhikode', 'Kerala', 'India', '673601', 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT Tenants OFF;
PRINT 'Tenant created: NIT Calicut';
GO

-- ============================================================================
-- SECTION 2: ROLES
-- ============================================================================
SET IDENTITY_INSERT Roles ON;
INSERT INTO Roles (Id, TenantId, Code, Name, Description, IsSystemRole, IsActive, CreatedAt, CreatedBy) VALUES
(1, 1, 'SUPER_ADMIN', 'Super Administrator', 'Full system access', 1, 1, GETUTCDATE(), 1),
(2, 1, 'TENANT_ADMIN', 'Tenant Administrator', 'Tenant-level admin', 1, 1, GETUTCDATE(), 1),
(3, 1, 'HOSTEL_ADMIN', 'Hostel Administrator', 'Hostel operations manager', 1, 1, GETUTCDATE(), 1),
(4, 1, 'WARDEN', 'Warden', 'Room allocation and check-in/out', 1, 1, GETUTCDATE(), 1),
(5, 1, 'CARETAKER', 'Caretaker', 'Day-to-day operations', 1, 1, GETUTCDATE(), 1),
(6, 1, 'STAFF', 'Staff', 'Can invite guests', 1, 1, GETUTCDATE(), 1),
(7, 1, 'DEPT_HEAD', 'Department Head', 'Level 2 approval', 1, 1, GETUTCDATE(), 1),
(8, 1, 'GUEST', 'Guest', 'External guest', 1, 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT Roles OFF;
PRINT 'Roles created: 8';
GO

-- ============================================================================
-- SECTION 3: USERS
-- Regular users password: Admin@123
-- SuperAdmin password: SuperAdmin@123
-- ============================================================================
DECLARE @PasswordHash NVARCHAR(500) = '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.V0QrLBpGZ7i/Ey';
DECLARE @SuperAdminPasswordHash NVARCHAR(500) = '$2a$10$x8R.fofYjAb5xbYg0zfwnuhiaDAMCBL/BbI14a624M89hhJagavZe';

SET IDENTITY_INSERT Users ON;
INSERT INTO Users (Id, TenantId, Email, NormalizedEmail, PasswordHash, FirstName, LastName, DisplayName, Phone, Department, Designation, EmployeeId, EmailConfirmed, IsActive, CreatedAt, CreatedBy) VALUES
-- SuperAdmin (cross-tenant, TenantId is NULL for system-wide access)
(100, NULL, 'superadmin@hostelops.in', 'SUPERADMIN@HOSTELOPS.IN', @SuperAdminPasswordHash, 'Super', 'Admin', 'Super Admin', '+91-9000000000', 'System', 'Super Administrator', 'SA001', 1, 1, GETUTCDATE(), 100),
-- Tenant users
(1, 1, 'admin@nitc.ac.in', 'ADMIN@NITC.AC.IN', @PasswordHash, 'System', 'Admin', 'System Admin', '+91-9876543210', 'IT', 'System Administrator', 'NITC001', 1, 1, GETUTCDATE(), 1),
(2, 1, 'hostel.admin@nitc.ac.in', 'HOSTEL.ADMIN@NITC.AC.IN', @PasswordHash, 'Rajesh', 'Kumar', 'Rajesh Kumar', '+91-9876543211', 'Hostel Office', 'Chief Warden', 'NITC002', 1, 1, GETUTCDATE(), 1),
(3, 1, 'warden.mega@nitc.ac.in', 'WARDEN.MEGA@NITC.AC.IN', @PasswordHash, 'Suresh', 'Menon', 'Suresh Menon', '+91-9876543212', 'Hostel Office', 'Warden', 'NITC003', 1, 1, GETUTCDATE(), 1),
(4, 1, 'warden.ladies@nitc.ac.in', 'WARDEN.LADIES@NITC.AC.IN', @PasswordHash, 'Lakshmi', 'Nair', 'Lakshmi Nair', '+91-9876543213', 'Hostel Office', 'Warden', 'NITC004', 1, 1, GETUTCDATE(), 1),
(5, 1, 'warden.guesthouse@nitc.ac.in', 'WARDEN.GUESTHOUSE@NITC.AC.IN', @PasswordHash, 'Priya', 'Sharma', 'Priya Sharma', '+91-9876543214', 'Hostel Office', 'Warden', 'NITC005', 1, 1, GETUTCDATE(), 1),
(6, 1, 'caretaker@nitc.ac.in', 'CARETAKER@NITC.AC.IN', @PasswordHash, 'Ravi', 'Krishnan', 'Ravi Krishnan', '+91-9876543215', 'Hostel Office', 'Caretaker', 'NITC006', 1, 1, GETUTCDATE(), 1),
(7, 1, 'hod.cse@nitc.ac.in', 'HOD.CSE@NITC.AC.IN', @PasswordHash, 'Dr. Vijay', 'Raman', 'Dr. Vijay Raman', '+91-9876543216', 'Computer Science', 'HOD', 'NITC007', 1, 1, GETUTCDATE(), 1),
(8, 1, 'hod.ece@nitc.ac.in', 'HOD.ECE@NITC.AC.IN', @PasswordHash, 'Dr. Meera', 'Iyer', 'Dr. Meera Iyer', '+91-9876543217', 'ECE', 'HOD', 'NITC008', 1, 1, GETUTCDATE(), 1),
(9, 1, 'prof.sanjay@nitc.ac.in', 'PROF.SANJAY@NITC.AC.IN', @PasswordHash, 'Prof. Sanjay', 'Gupta', 'Prof. Sanjay Gupta', '+91-9876543218', 'CSE', 'Professor', 'NITC009', 1, 1, GETUTCDATE(), 1),
(10, 1, 'placement@nitc.ac.in', 'PLACEMENT@NITC.AC.IN', @PasswordHash, 'Manoj', 'K', 'Manoj K', '+91-9876543219', 'T&P', 'Placement Officer', 'NITC010', 1, 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT Users OFF;
PRINT 'Users created: 11 (including SuperAdmin)';
GO

-- ============================================================================
-- SECTION 4: USER-ROLE MAPPINGS
-- Role IDs: 1=SUPER_ADMIN, 2=TENANT_ADMIN, 3=HOSTEL_ADMIN, 4=WARDEN, 5=CARETAKER, 6=STAFF, 7=DEPT_HEAD, 8=GUEST
-- ============================================================================
SET IDENTITY_INSERT UserRoles ON;
INSERT INTO UserRoles (Id, UserId, RoleId, AssignedAt, AssignedBy, IsActive) VALUES
-- SuperAdmin (User 100) - SUPER_ADMIN role only
(100, 100, 1, GETUTCDATE(), 100, 1),
-- User 1 (admin@nitc.ac.in) - TENANT_ADMIN only (no SUPER_ADMIN)
(1, 1, 2, GETUTCDATE(), 100, 1),
-- User 2 (hostel.admin) - TENANT_ADMIN + HOSTEL_ADMIN
(2, 2, 2, GETUTCDATE(), 1, 1), (3, 2, 3, GETUTCDATE(), 1, 1),
-- Wardens (Users 3,4,5) - WARDEN role
(4, 3, 4, GETUTCDATE(), 1, 1), (5, 4, 4, GETUTCDATE(), 1, 1), (6, 5, 4, GETUTCDATE(), 1, 1),
-- Caretaker (User 6) - CARETAKER role
(7, 6, 5, GETUTCDATE(), 1, 1),
-- HODs (Users 7,8) - DEPT_HEAD + STAFF roles
(8, 7, 7, GETUTCDATE(), 1, 1), (9, 7, 6, GETUTCDATE(), 1, 1),
(10, 8, 7, GETUTCDATE(), 1, 1), (11, 8, 6, GETUTCDATE(), 1, 1),
-- Staff (Users 9,10) - STAFF role
(12, 9, 6, GETUTCDATE(), 1, 1), (13, 10, 6, GETUTCDATE(), 1, 1);
SET IDENTITY_INSERT UserRoles OFF;
PRINT 'User-Role mappings created: 13';
GO

-- ============================================================================
-- SECTION 5: HOSTELS
-- ============================================================================
SET IDENTITY_INSERT Hostels ON;
INSERT INTO Hostels (Id, TenantId, Name, Code, Type, Description, Address, ContactPhone, ContactEmail, TotalRooms, TotalBeds, WardenId, CaretakerId, Amenities, CheckInTime, CheckOutTime, IsActive, DisplayOrder, CreatedAt, CreatedBy) VALUES
(1, 1, 'Mega Hostel', 'MEGA', 'Student', 'Main student hostel', 'Block A, NIT Campus', '+91-495-2286110', 'mega.hostel@nitc.ac.in', 400, 1200, 3, 6, '["WiFi","Hot Water","Mess","Laundry"]', '14:00', '11:00', 1, 1, GETUTCDATE(), 1),
(2, 1, 'Ladies Hostel A', 'LHOSTELA', 'Student', 'Primary ladies hostel', 'Block B, NIT Campus', '+91-495-2286111', 'ladies.hostel@nitc.ac.in', 150, 300, 4, 6, '["WiFi","Hot Water","Mess","Security"]', '14:00', '11:00', 1, 2, GETUTCDATE(), 1),
(3, 1, 'NITC Guest House', 'GUESTHOUSE', 'Guest', 'Premium guest accommodation', 'Main Gate, NIT Campus', '+91-495-2286115', 'guesthouse@nitc.ac.in', 30, 50, 5, 6, '["WiFi","AC","Room Service","Parking"]', '12:00', '10:00', 1, 3, GETUTCDATE(), 1),
(4, 1, 'VIP Suite', 'VIPSUITE', 'Guest', 'Exclusive VIP accommodation', 'Director Bungalow', '+91-495-2286116', 'vip@nitc.ac.in', 5, 10, 5, 6, '["WiFi","AC","Mini Bar","Butler"]', '12:00', '10:00', 1, 4, GETUTCDATE(), 1);
SET IDENTITY_INSERT Hostels OFF;
PRINT 'Hostels created: 4';
GO

-- ============================================================================
-- SECTION 6: ROOM TYPES
-- ============================================================================
SET IDENTITY_INSERT RoomTypes ON;
INSERT INTO RoomTypes (Id, TenantId, HostelId, Name, Code, Description, BaseCapacity, MaxCapacity, BasePrice, Amenities, IsActive, DisplayOrder, CreatedAt, CreatedBy) VALUES
(1, 1, 3, 'Standard Single', 'GH-STD-S', 'Standard single room', 1, 1, 800.00, '["WiFi","AC","TV","Bathroom"]', 1, 1, GETUTCDATE(), 1),
(2, 1, 3, 'Standard Double', 'GH-STD-D', 'Standard double room', 2, 2, 1200.00, '["WiFi","AC","TV","Bathroom","Fridge"]', 1, 2, GETUTCDATE(), 1),
(3, 1, 3, 'Deluxe Single', 'GH-DLX-S', 'Deluxe single room', 1, 1, 1500.00, '["WiFi","AC","TV","Bathroom","Fridge","Tea Maker"]', 1, 3, GETUTCDATE(), 1),
(4, 1, 3, 'Deluxe Double', 'GH-DLX-D', 'Deluxe double room', 2, 2, 2000.00, '["WiFi","AC","TV","Bathroom","Fridge","Tea Maker","Sofa"]', 1, 4, GETUTCDATE(), 1),
(5, 1, 3, 'Suite', 'GH-SUITE', 'Spacious suite', 2, 4, 3500.00, '["WiFi","AC","TV","Bathroom","Fridge","Living Room","Balcony"]', 1, 5, GETUTCDATE(), 1),
(6, 1, 4, 'Executive Suite', 'VIP-EXEC', 'Executive suite', 2, 2, 5000.00, '["WiFi","AC","TV","Mini Bar","Living Room","Private Parking"]', 1, 1, GETUTCDATE(), 1),
(7, 1, 4, 'Presidential Suite', 'VIP-PRES', 'Presidential suite', 2, 4, 8000.00, '["WiFi","AC","TV","Mini Bar","Kitchen","Dining","Butler"]', 1, 2, GETUTCDATE(), 1);
SET IDENTITY_INSERT RoomTypes OFF;
PRINT 'Room Types created: 7';
GO

-- ============================================================================
-- SECTION 7: ROOMS
-- ============================================================================
SET IDENTITY_INSERT Rooms ON;
-- Guest House Rooms
DECLARE @i INT = 1;
WHILE @i <= 10 BEGIN
    INSERT INTO Rooms (Id, TenantId, HostelId, RoomTypeId, RoomNumber, FloorNumber, Capacity, Status, IsActive, CreatedAt, CreatedBy)
    VALUES (@i, 1, 3, 1, 'GH-' + RIGHT('000' + CAST(100+@i AS VARCHAR), 3), 1, 1, 'Available', 1, GETUTCDATE(), 1);
    SET @i = @i + 1;
END;
WHILE @i <= 18 BEGIN
    INSERT INTO Rooms (Id, TenantId, HostelId, RoomTypeId, RoomNumber, FloorNumber, Capacity, Status, IsActive, CreatedAt, CreatedBy)
    VALUES (@i, 1, 3, 2, 'GH-' + RIGHT('000' + CAST(200+@i-10 AS VARCHAR), 3), 2, 2, 'Available', 1, GETUTCDATE(), 1);
    SET @i = @i + 1;
END;
WHILE @i <= 23 BEGIN
    INSERT INTO Rooms (Id, TenantId, HostelId, RoomTypeId, RoomNumber, FloorNumber, Capacity, Status, IsActive, CreatedAt, CreatedBy)
    VALUES (@i, 1, 3, 3, 'GH-' + RIGHT('000' + CAST(300+@i-18 AS VARCHAR), 3), 3, 1, 'Available', 1, GETUTCDATE(), 1);
    SET @i = @i + 1;
END;
WHILE @i <= 28 BEGIN
    INSERT INTO Rooms (Id, TenantId, HostelId, RoomTypeId, RoomNumber, FloorNumber, Capacity, Status, IsActive, CreatedAt, CreatedBy)
    VALUES (@i, 1, 3, 4, 'GH-' + RIGHT('000' + CAST(305+@i-23 AS VARCHAR), 3), 3, 2, 'Available', 1, GETUTCDATE(), 1);
    SET @i = @i + 1;
END;
INSERT INTO Rooms (Id, TenantId, HostelId, RoomTypeId, RoomNumber, FloorNumber, Capacity, Status, IsActive, CreatedAt, CreatedBy) VALUES
(29, 1, 3, 5, 'GH-401', 4, 4, 'Available', 1, GETUTCDATE(), 1),
(30, 1, 3, 5, 'GH-402', 4, 4, 'Available', 1, GETUTCDATE(), 1);
-- VIP Rooms
INSERT INTO Rooms (Id, TenantId, HostelId, RoomTypeId, RoomNumber, FloorNumber, Capacity, Status, IsActive, CreatedAt, CreatedBy) VALUES
(31, 1, 4, 6, 'VIP-01', 1, 2, 'Available', 1, GETUTCDATE(), 1),
(32, 1, 4, 6, 'VIP-02', 1, 2, 'Available', 1, GETUTCDATE(), 1),
(33, 1, 4, 6, 'VIP-03', 1, 2, 'Available', 1, GETUTCDATE(), 1),
(34, 1, 4, 7, 'VIP-P1', 1, 4, 'Available', 1, GETUTCDATE(), 1),
(35, 1, 4, 7, 'VIP-P2', 1, 4, 'Available', 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT Rooms OFF;
PRINT 'Rooms created: 35';
GO

-- ============================================================================
-- SECTION 8: ROOM TARIFFS
-- ============================================================================
SET IDENTITY_INSERT RoomTariffs ON;
INSERT INTO RoomTariffs (Id, TenantId, RoomTypeId, TariffType, PricePerNight, GuestCategory, DiscountPercentage, Description, IsActive, CreatedAt, CreatedBy) VALUES
(1, 1, 1, 'Regular', 800.00, NULL, NULL, 'Regular tariff', 1, GETUTCDATE(), 1),
(2, 1, 1, 'Regular', 600.00, 'Faculty', 25.00, 'Faculty rate', 1, GETUTCDATE(), 1),
(3, 1, 2, 'Regular', 1200.00, NULL, NULL, 'Regular tariff', 1, GETUTCDATE(), 1),
(4, 1, 2, 'Regular', 900.00, 'Faculty', 25.00, 'Faculty rate', 1, GETUTCDATE(), 1),
(5, 1, 3, 'Regular', 1500.00, NULL, NULL, 'Regular tariff', 1, GETUTCDATE(), 1),
(6, 1, 4, 'Regular', 2000.00, NULL, NULL, 'Regular tariff', 1, GETUTCDATE(), 1),
(7, 1, 5, 'Regular', 3500.00, NULL, NULL, 'Regular tariff', 1, GETUTCDATE(), 1),
(8, 1, 6, 'Regular', 5000.00, NULL, NULL, 'Regular tariff', 1, GETUTCDATE(), 1),
(9, 1, 7, 'Regular', 8000.00, NULL, NULL, 'Regular tariff', 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT RoomTariffs OFF;
PRINT 'Room Tariffs created: 9';
GO

-- ============================================================================
-- SECTION 9: GUESTS
-- ============================================================================
SET IDENTITY_INSERT Guests ON;
INSERT INTO Guests (Id, TenantId, FirstName, LastName, Email, Phone, Gender, Nationality, IdProofType, IdProofNumber, Organization, Designation, Purpose, IsBlacklisted, CreatedAt, CreatedBy) VALUES
(1, 1, 'Dr. Amit', 'Patel', 'amit.patel@iitb.ac.in', '+91-9898989801', 'Male', 'Indian', 'Aadhaar', '1234-5678-9012', 'IIT Bombay', 'Professor', 'Conference', 0, GETUTCDATE(), 1),
(2, 1, 'Dr. Sarah', 'Johnson', 'sarah.j@mit.edu', '+1-6175551234', 'Female', 'American', 'Passport', 'US12345678', 'MIT', 'Research Scientist', 'Collaboration', 0, GETUTCDATE(), 1),
(3, 1, 'Mr. Rahul', 'Verma', 'rahul.v@infosys.com', '+91-9876512345', 'Male', 'Indian', 'PAN', 'ABCDE1234F', 'Infosys', 'HR Manager', 'Recruitment', 0, GETUTCDATE(), 1),
(4, 1, 'Mrs. Anjali', 'Sharma', 'anjali.s@gmail.com', '+91-9456789012', 'Female', 'Indian', 'Aadhaar', '9876-5432-1098', 'Homemaker', NULL, 'Family Visit', 0, GETUTCDATE(), 1),
(5, 1, 'Prof. Kenji', 'Tanaka', 'kenji.t@u-tokyo.ac.jp', '+81-3-5841-1234', 'Male', 'Japanese', 'Passport', 'JP98765432', 'University of Tokyo', 'Professor', 'Lecture Series', 0, GETUTCDATE(), 1);
SET IDENTITY_INSERT Guests OFF;
PRINT 'Guests created: 5';
GO

-- ============================================================================
-- SECTION 10: APPROVAL WORKFLOWS
-- ============================================================================
SET IDENTITY_INSERT ApprovalWorkflows ON;
INSERT INTO ApprovalWorkflows (Id, TenantId, Name, Description, BookingType, IsActive, CreatedAt, CreatedBy) VALUES
(1, 1, 'Standard Guest Booking', '3-level approval for guests', 'Individual', 1, GETUTCDATE(), 1),
(2, 1, 'Bulk Event Booking', 'Approval for events', 'Bulk', 1, GETUTCDATE(), 1),
(3, 1, 'VIP Booking', 'Fast-track VIP approval', 'Individual', 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT ApprovalWorkflows OFF;

SET IDENTITY_INSERT ApprovalLevels ON;
INSERT INTO ApprovalLevels (Id, TenantId, WorkflowId, LevelNumber, Name, Description, ApproverRoleId, EscalationHours, IsActive, CreatedAt, CreatedBy) VALUES
(1, 1, 1, 1, 'Staff Verification', 'Staff verifies guest', 6, 24, 1, GETUTCDATE(), 1),
(2, 1, 1, 2, 'Department Approval', 'HOD approval', 7, 48, 1, GETUTCDATE(), 1),
(3, 1, 1, 3, 'Hostel Admin Approval', 'Final approval', 3, 24, 1, GETUTCDATE(), 1),
(4, 1, 3, 1, 'Direct Approval', 'VIP fast-track', 3, 12, 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT ApprovalLevels OFF;
PRINT 'Approval Workflows and Levels created';
GO

-- ============================================================================
-- SECTION 11: BOOKINGS
-- ============================================================================
SET IDENTITY_INSERT Bookings ON;
INSERT INTO Bookings (Id, TenantId, BookingNumber, BookingType, Status, GuestId, InvitedByUserId, HostelId, CheckInDate, CheckOutDate, NumberOfGuests, Purpose, TotalAmount, TaxAmount, FinalAmount, PaymentStatus, ApprovalWorkflowId, CurrentApprovalLevel, CreatedAt, CreatedBy) VALUES
(1, 1, 'BK-20241201-0001', 'Individual', 'CheckedIn', 1, 9, 3, DATEADD(DAY, -2, GETDATE()), DATEADD(DAY, 3, GETDATE()), 1, 'Tech Symposium', 6000.00, 1080.00, 7080.00, 'Paid', 1, 3, DATEADD(DAY, -10, GETUTCDATE()), 9),
(2, 1, 'BK-20241201-0002', 'Individual', 'CheckedIn', 2, 7, 3, DATEADD(DAY, -1, GETDATE()), DATEADD(DAY, 5, GETDATE()), 1, 'Research', 9000.00, 1620.00, 10620.00, 'Paid', 1, 3, DATEADD(DAY, -15, GETUTCDATE()), 7),
(3, 1, 'BK-20241201-0003', 'Individual', 'Confirmed', 3, 10, 3, DATEADD(DAY, 5, GETDATE()), DATEADD(DAY, 7, GETDATE()), 1, 'Recruitment', 2400.00, 432.00, 2832.00, 'Paid', 1, 3, DATEADD(DAY, -7, GETUTCDATE()), 10),
(4, 1, 'BK-20241201-0004', 'Individual', 'Confirmed', 5, 8, 4, DATEADD(DAY, 10, GETDATE()), DATEADD(DAY, 14, GETDATE()), 1, 'Lecture', 20000.00, 3600.00, 23600.00, 'Paid', 3, 1, DATEADD(DAY, -20, GETUTCDATE()), 8),
(5, 1, 'BK-20241205-0001', 'Individual', 'PendingApproval', 4, 9, 3, DATEADD(DAY, 15, GETDATE()), DATEADD(DAY, 17, GETDATE()), 1, 'Family Visit', 2400.00, 432.00, 2832.00, 'Pending', 1, 2, DATEADD(DAY, -2, GETUTCDATE()), 9);
SET IDENTITY_INSERT Bookings OFF;
PRINT 'Bookings created: 5';
GO

-- ============================================================================
-- SECTION 12: BOOKING ROOMS
-- ============================================================================
SET IDENTITY_INSERT BookingRooms ON;
INSERT INTO BookingRooms (Id, TenantId, BookingId, RoomId, CheckInDate, CheckOutDate, ActualCheckIn, PricePerNight, TotalPrice, Status, CreatedAt, CreatedBy) VALUES
(1, 1, 1, 19, DATEADD(DAY, -2, GETDATE()), DATEADD(DAY, 3, GETDATE()), DATEADD(DAY, -2, GETDATE()), 1500.00, 7500.00, 'Occupied', DATEADD(DAY, -2, GETUTCDATE()), 1),
(2, 1, 2, 20, DATEADD(DAY, -1, GETDATE()), DATEADD(DAY, 5, GETDATE()), DATEADD(DAY, -1, GETDATE()), 1500.00, 9000.00, 'Occupied', DATEADD(DAY, -1, GETUTCDATE()), 1),
(3, 1, 3, 1, DATEADD(DAY, 5, GETDATE()), DATEADD(DAY, 7, GETDATE()), NULL, 800.00, 1600.00, 'Assigned', DATEADD(DAY, -7, GETUTCDATE()), 1),
(4, 1, 4, 34, DATEADD(DAY, 10, GETDATE()), DATEADD(DAY, 14, GETDATE()), NULL, 8000.00, 32000.00, 'Assigned', DATEADD(DAY, -20, GETUTCDATE()), 1);
SET IDENTITY_INSERT BookingRooms OFF;
PRINT 'Booking Rooms assigned: 4';
GO

-- ============================================================================
-- SECTION 13: PAYMENTS
-- ============================================================================
SET IDENTITY_INSERT Payments ON;
INSERT INTO Payments (Id, TenantId, PaymentNumber, BookingId, Amount, Currency, Status, PaymentMethod, TransactionId, PaymentDate, PayerName, PayerEmail, CreatedAt, CreatedBy) VALUES
(1, 1, 'PAY-20241201-0001', 1, 7080.00, 'INR', 'Completed', 'UPI', 'TXN123456', DATEADD(DAY, -7, GETUTCDATE()), 'Dr. Amit Patel', 'amit.patel@iitb.ac.in', DATEADD(DAY, -7, GETUTCDATE()), 1),
(2, 1, 'PAY-20241201-0002', 2, 10620.00, 'INR', 'Completed', 'Card', 'TXN234567', DATEADD(DAY, -12, GETUTCDATE()), 'Sarah Johnson', 'sarah.j@mit.edu', DATEADD(DAY, -12, GETUTCDATE()), 1),
(3, 1, 'PAY-20241201-0003', 3, 2832.00, 'INR', 'Completed', 'NetBanking', 'TXN345678', DATEADD(DAY, -4, GETUTCDATE()), 'Infosys Ltd', 'payments@infosys.com', DATEADD(DAY, -4, GETUTCDATE()), 1),
(4, 1, 'PAY-20241201-0004', 4, 23600.00, 'INR', 'Completed', 'BankTransfer', 'NEFT123456', DATEADD(DAY, -18, GETUTCDATE()), 'University of Tokyo', 'accounts@u-tokyo.ac.jp', DATEADD(DAY, -18, GETUTCDATE()), 1);
SET IDENTITY_INSERT Payments OFF;
PRINT 'Payments created: 4';
GO

-- ============================================================================
-- SECTION 14: NOTIFICATION TEMPLATES
-- ============================================================================
SET IDENTITY_INSERT NotificationTemplates ON;
INSERT INTO NotificationTemplates (Id, TenantId, Code, Name, Channel, Category, Subject, Body, IsHtml, IsActive, IsSystem, CreatedAt, CreatedBy) VALUES
(1, 1, 'BOOKING_CREATED', 'Booking Created', 'Email', 'Booking', 'Booking Confirmation - {{BookingNumber}}', '<h2>Booking Created</h2><p>Dear {{GuestName}}, your booking {{BookingNumber}} has been created.</p>', 1, 1, 1, GETUTCDATE(), 1),
(2, 1, 'BOOKING_APPROVED', 'Booking Approved', 'Email', 'Booking', 'Booking Approved - {{BookingNumber}}', '<h2>Booking Approved</h2><p>Dear {{GuestName}}, your booking {{BookingNumber}} has been approved.</p>', 1, 1, 1, GETUTCDATE(), 1),
(3, 1, 'PAYMENT_RECEIVED', 'Payment Received', 'Email', 'Payment', 'Payment Confirmation - {{PaymentNumber}}', '<h2>Payment Received</h2><p>We received ₹{{Amount}} for booking {{BookingNumber}}.</p>', 1, 1, 1, GETUTCDATE(), 1),
(4, 1, 'BOOKING_SMS', 'Booking SMS', 'SMS', 'Booking', NULL, 'Your booking {{BookingNumber}} at NITC Guest House is confirmed.', 0, 1, 1, GETUTCDATE(), 1),
(5, 1, 'APPROVAL_PENDING', 'Approval Pending', 'InApp', 'Approval', 'Approval Required', 'Booking {{BookingNumber}} requires your approval.', 0, 1, 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT NotificationTemplates OFF;
PRINT 'Notification Templates created: 5';
GO

-- ============================================================================
-- SECTION 15: SYSTEM CONFIGURATIONS
-- ============================================================================
SET IDENTITY_INSERT SystemConfigurations ON;
INSERT INTO SystemConfigurations (Id, TenantId, ConfigKey, ConfigValue, Description, IsEncrypted, LastModifiedAt, ModifiedBy) VALUES
(1, 1, 'INSTITUTION_NAME', 'National Institute of Technology Calicut', 'Institution name', 0, GETUTCDATE(), 1),
(2, 1, 'DEFAULT_CURRENCY', 'INR', 'Default currency', 0, GETUTCDATE(), 1),
(3, 1, 'DEFAULT_TIMEZONE', 'Asia/Kolkata', 'Default timezone', 0, GETUTCDATE(), 1),
(4, 1, 'TAX_RATE_PERCENTAGE', '18', 'GST rate', 0, GETUTCDATE(), 1),
(5, 1, 'MAX_ADVANCE_BOOKING_DAYS', '90', 'Max advance booking', 0, GETUTCDATE(), 1),
(6, 1, 'CANCELLATION_POLICY_HOURS', '48', 'Free cancellation hours', 0, GETUTCDATE(), 1),
(7, 1, 'PAYMENT_GATEWAY', 'Razorpay', 'Active gateway', 0, GETUTCDATE(), 1),
(8, 1, 'SMTP_FROM_EMAIL', 'hostel@nitc.ac.in', 'From email', 0, GETUTCDATE(), 1);
SET IDENTITY_INSERT SystemConfigurations OFF;
PRINT 'System Configurations created: 8';
GO

-- ============================================================================
-- SUMMARY
-- ============================================================================
PRINT '';
PRINT '============================================';
PRINT 'Seed Data Population Complete!';
PRINT '============================================';
PRINT 'Tenant: 1 | Roles: 8 | Users: 11';
PRINT 'Hostels: 4 | Room Types: 7 | Rooms: 35';
PRINT 'Guests: 5 | Bookings: 5 | Payments: 4';
PRINT '============================================';
PRINT '';
PRINT 'SuperAdmin Credentials:';
PRINT '  Email: superadmin@hostelops.in';
PRINT '  Password: SuperAdmin@123';
PRINT '';
PRINT 'Tenant Admin Credentials:';
PRINT '  Email: admin@nitc.ac.in';
PRINT '  Password: Admin@123';
PRINT '============================================';
GO
