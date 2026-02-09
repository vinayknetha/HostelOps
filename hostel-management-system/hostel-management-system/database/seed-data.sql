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
-- Wardens (27 employees from Excel data)
(4, 1, 'chiefwarden@nitc.ac.in', 'CHIEFWARDEN@NITC.AC.IN', @PasswordHash, 'K.', 'Haribabu', 'Dr. K. Haribabu', '+91-9495224777', 'CHED', 'Chairperson, COW', 'NITCW003', 1, 1, GETUTCDATE(), 1),
(5, 1, 'warden_ahostel@nitc.ac.in', 'WARDEN_AHOSTEL@NITC.AC.IN', @PasswordHash, 'Subhasis', 'Mandal', 'Dr. Subhasis Mandal', '+91-9564000810', 'CHED', 'Warden', 'NITCW004', 1, 1, GETUTCDATE(), 1),
(6, 1, 'shareef@nitc.ac.in', 'SHAREEF@NITC.AC.IN', @PasswordHash, 'Shareef', 'M', 'Dr. Shareef M', '+91-9633919891', 'PHY', 'Co-Convenor', 'NITCW005', 1, 1, GETUTCDATE(), 1),
(7, 1, 'pranesh@nitc.ac.in', 'PRANESH@NITC.AC.IN', @PasswordHash, 'Pranesh', 'Das', 'Dr. Pranesh Das', '+91-8787897693', 'CSED', 'Warden', 'NITCW006', 1, 1, GETUTCDATE(), 1),
(8, 1, 'ashiq@nitc.ac.in', 'ASHIQ@NITC.AC.IN', @PasswordHash, 'Ashiq', 'Muhammed P E', 'Dr. Ashiq Muhammed P E', '+91-9483910501', 'EED', 'Warden', 'NITCW007', 1, 1, GETUTCDATE(), 1),
(9, 1, 'sankaralingam@nitc.ac.in', 'SANKARALINGAM@NITC.AC.IN', @PasswordHash, 'Muniyandi', 'Sankaralingam', 'Dr. Muniyandi Sankaralingam', '+91-9003586778', 'CHY', 'Warden', 'NITCW008', 1, 1, GETUTCDATE(), 1),
(10, 1, 'devesh@nitc.ac.in', 'DEVESH@NITC.AC.IN', @PasswordHash, 'Devesh', 'Shukla', 'Dr. Devesh Shukla', '+91-8009819147', 'EED', 'Warden', 'NITCW009', 1, 1, GETUTCDATE(), 1),
(11, 1, 'sudev@nitc.ac.in', 'SUDEV@NITC.AC.IN', @PasswordHash, 'Sudev', 'Das', 'Dr. Sudev Das', '+91-9402331995', 'CHED', 'Warden', 'NITCW010', 1, 1, GETUTCDATE(), 1),
(12, 1, 'lalit@nitc.ac.in', 'LALIT@NITC.AC.IN', @PasswordHash, 'Lalit', 'Kumar', 'Dr. Lalit Kumar', '+91-8590244396', 'ECED', 'Warden', 'NITCW011', 1, 1, GETUTCDATE(), 1),
(13, 1, 'kiruthiga@nitc.ac.in', 'KIRUTHIGA@NITC.AC.IN', @PasswordHash, 'Kiruthiga', 'K', 'Dr. Kiruthiga K', '+91-7708037240', 'DAP', 'Warden', 'NITCW012', 1, 1, GETUTCDATE(), 1),
(14, 1, 'samiksha@nitc.ac.in', 'SAMIKSHA@NITC.AC.IN', @PasswordHash, 'Samiksha', 'Srichandan', 'Dr. Samiksha Srichandan', '+91-8114685970', 'DAP', 'Warden', 'NITCW013', 1, 1, GETUTCDATE(), 1),
(15, 1, 'nehem@nitc.ac.in', 'NEHEM@NITC.AC.IN', @PasswordHash, 'Nehem', 'Tudu', 'Dr. Nehem Tudu', '+91-8137061940', 'MAT', 'Warden', 'NITCW014', 1, 1, GETUTCDATE(), 1),
(16, 1, 'basil@nitc.ac.in', 'BASIL@NITC.AC.IN', @PasswordHash, 'Basil', 'Kuriachen', 'Dr. Basil Kuriachen', '+91-9947187133', 'MED', 'Convenor', 'NITCW015', 1, 1, GETUTCDATE(), 1),
(17, 1, 'vijayakumar@nitc.ac.in', 'VIJAYAKUMAR@NITC.AC.IN', @PasswordHash, 'R.', 'Vijayakumar', 'Dr. R. Vijayakumar', '+91-9597321989', 'MAT', 'Warden', 'NITCW016', 1, 1, GETUTCDATE(), 1),
(18, 1, 'sudarshan@nitc.ac.in', 'SUDARSHAN@NITC.AC.IN', @PasswordHash, 'Sudarshan', 'Chakravarthy', 'Dr. Sudarshan Chakravarthy', '+91-9866103571', 'CSED', 'Warden', 'NITCW017', 1, 1, GETUTCDATE(), 1),
(19, 1, 'noel@nitc.ac.in', 'NOEL@NITC.AC.IN', @PasswordHash, 'Noel', 'Jacob Kaleekkal', 'Dr. Noel Jacob Kaleekkal', '+91-8754557380', 'CHED', 'Warden', 'NITCW018', 1, 1, GETUTCDATE(), 1),
(20, 1, 'srinivasa@nitc.ac.in', 'SRINIVASA@NITC.AC.IN', @PasswordHash, 'Srinivasa', 'T M', 'Mr. Srinivasa T M', '+91-9446810142', 'CSED', 'Warden', 'NITCW019', 1, 1, GETUTCDATE(), 1),
(21, 1, 'sureshkumar@nitc.ac.in', 'SURESHKUMAR@NITC.AC.IN', @PasswordHash, 'Suresh', 'Kumar Nadupuri', 'Dr. Suresh Kumar Nadupuri', '+91-9447053309', 'MAT', 'Convenor', 'NITCW020', 1, 1, GETUTCDATE(), 1),
(22, 1, 'ravindra@nitc.ac.in', 'RAVINDRA@NITC.AC.IN', @PasswordHash, 'Ravindra', 'Kumar', 'Dr. Ravindra Kumar', '+91-9556213211', 'SOBT', 'Co-Convenor', 'NITCW021', 1, 1, GETUTCDATE(), 1),
(23, 1, 'madhavan@nitc.ac.in', 'MADHAVAN@NITC.AC.IN', @PasswordHash, 'Madhavan', 'K', 'Dr. Madhavan K', '+91-9987105797', 'CED', 'Warden', 'NITCW022', 1, 1, GETUTCDATE(), 1),
(24, 1, 'sharu@nitc.ac.in', 'SHARU@NITC.AC.IN', @PasswordHash, 'Sharu', 'B K', 'Dr. Sharu B K', '+91-8286350004', 'MED', 'Warden', 'NITCW023', 1, 1, GETUTCDATE(), 1),
(25, 1, 'allen@nitc.ac.in', 'ALLEN@NITC.AC.IN', @PasswordHash, 'Allen', 'Anilkumar', 'Dr. Allen Anilkumar', '+91-7709790452', 'MED', 'Warden', 'NITCW024', 1, 1, GETUTCDATE(), 1),
(26, 1, 'lintu@nitc.ac.in', 'LINTU@NITC.AC.IN', @PasswordHash, 'Lintu', 'Rajan', 'Dr. Lintu Rajan', '+91-9495807919', 'ECED', 'Convenor', 'NITCW025', 1, 1, GETUTCDATE(), 1),
(27, 1, 'veni@nitc.ac.in', 'VENI@NITC.AC.IN', @PasswordHash, 'T.', 'Veni', 'Dr. T. Veni', '+91-9894613178', 'CSED', 'Warden', 'NITCW026', 1, 1, GETUTCDATE(), 1),
(28, 1, 'seethalakshmi@nitc.ac.in', 'SEETHALAKSHMI@NITC.AC.IN', @PasswordHash, 'Seethalakshmi', 'P', 'Dr. Seethalakshmi P', '+91-9442259922', 'CED', 'Warden', 'NITCW027', 1, 1, GETUTCDATE(), 1),
(29, 1, 'shreelakshmi@nitc.ac.in', 'SHREELAKSHMI@NITC.AC.IN', @PasswordHash, 'Shreelakshmi', 'M. P.', 'Dr. Shreelakshmi M. P.', '+91-9656586586', 'EED', 'Warden', 'NITCW028', 1, 1, GETUTCDATE(), 1),
(30, 1, 'manju@nitc.ac.in', 'MANJU@NITC.AC.IN', @PasswordHash, 'Manju', 'Mahipalan', 'Dr. Manju Mahipalan', '+91-9446142355', 'CED', 'Warden', 'NITCW029', 1, 1, GETUTCDATE(), 1),
-- Caretakers (9 employees from Excel data)
(31, 1, 'savitha@nitc.ac.in', 'SAVITHA@NITC.AC.IN', @PasswordHash, 'Savitha', 'P K', 'SAVITHA P K', '+91-9496891675', 'Hostel Office', 'Caretaker', 'NITCC003', 1, 1, GETUTCDATE(), 1),
(32, 1, 'sreelatha@nitc.ac.in', 'SREELATHA@NITC.AC.IN', @PasswordHash, 'Sreelatha', 'K', 'SREELATHA K', '+91-9539479000', 'Hostel Office', 'Caretaker', 'NITCC004', 1, 1, GETUTCDATE(), 1),
(33, 1, 'mujesh@nitc.ac.in', 'MUJESH@NITC.AC.IN', @PasswordHash, 'Mujesh', 'K M', 'MUJESH K M', '+91-8848036672', 'Hostel Office', 'Caretaker', 'NITCC005', 1, 1, GETUTCDATE(), 1),
(34, 1, 'vijin@nitc.ac.in', 'VIJIN@NITC.AC.IN', @PasswordHash, 'Vijin', 'P', 'VIJIN P', '+91-9645654992', 'Hostel Office', 'Caretaker', 'NITCC006', 1, 1, GETUTCDATE(), 1),
(35, 1, 'rajasree@nitc.ac.in', 'RAJASREE@NITC.AC.IN', @PasswordHash, 'Rajasree', 'Kalathil Thodikayil', 'RAJASREE KALATHIL THODIKAYIL', '+91-8589810218', 'Hostel Office', 'Caretaker', 'NITCC007', 1, 1, GETUTCDATE(), 1),
(36, 1, 'jubin@nitc.ac.in', 'JUBIN@NITC.AC.IN', @PasswordHash, 'Jubin', 'M', 'JUBIN M', '+91-8136910173', 'Hostel Office', 'Caretaker', 'NITCC008', 1, 1, GETUTCDATE(), 1),
(37, 1, 'prahul@nitc.ac.in', 'PRAHUL@NITC.AC.IN', @PasswordHash, 'Prahul', 'E', 'PRAHUL E', '+91-9400391189', 'Hostel Office', 'Caretaker', 'NITCC009', 1, 1, GETUTCDATE(), 1),
(38, 1, 'sreejisha@nitc.ac.in', 'SREEJISHA@NITC.AC.IN', @PasswordHash, 'Sreejisha', 'P T', 'SREEJISHA P T', '+91-8075102961', 'Hostel Office', 'Caretaker', 'NITCC010', 1, 1, GETUTCDATE(), 1),
(39, 1, 'sajin@nitc.ac.in', 'SAJIN@NITC.AC.IN', @PasswordHash, 'Sajin', 'Padikkottil', 'SAJIN PADIKKOTTIL', '+91-8848465005', 'Hostel Office', 'Caretaker', 'NITCC011', 1, 1, GETUTCDATE(), 1);
SET IDENTITY_INSERT Users OFF;
PRINT 'Users created: 39 (3 admins + 27 wardens + 9 caretakers)';
GO

-- ============================================================================
-- SECTION 4: USER-ROLE MAPPINGS
-- Role IDs: 1=SUPER_ADMIN, 2=TENANT_ADMIN, 3=HOSTEL_ADMIN, 4=WARDEN, 5=CARETAKER, 6=STAFF, 7=DEPT_HEAD, 8=GUEST
-- ============================================================================
SET IDENTITY_INSERT UserRoles ON;
INSERT INTO UserRoles (Id, UserId, RoleId, AssignedAt, AssignedBy, IsActive) VALUES
-- SuperAdmin (User 100) - SUPER_ADMIN role only
(100, 100, 1, GETUTCDATE(), 100, 1),
-- User 1 (admin@nitc.ac.in) - TENANT_ADMIN only
(1, 1, 2, GETUTCDATE(), 100, 1),
-- User 2 (hostel.admin) - TENANT_ADMIN + HOSTEL_ADMIN
(2, 2, 2, GETUTCDATE(), 1, 1), 
(3, 2, 3, GETUTCDATE(), 1, 1),
-- Wardens (Users 4-30) - WARDEN role
(4, 4, 4, GETUTCDATE(), 1, 1),
(5, 5, 4, GETUTCDATE(), 1, 1),
(6, 6, 4, GETUTCDATE(), 1, 1),
(7, 7, 4, GETUTCDATE(), 1, 1),
(8, 8, 4, GETUTCDATE(), 1, 1),
(9, 9, 4, GETUTCDATE(), 1, 1),
(10, 10, 4, GETUTCDATE(), 1, 1),
(11, 11, 4, GETUTCDATE(), 1, 1),
(12, 12, 4, GETUTCDATE(), 1, 1),
(13, 13, 4, GETUTCDATE(), 1, 1),
(14, 14, 4, GETUTCDATE(), 1, 1),
(15, 15, 4, GETUTCDATE(), 1, 1),
(16, 16, 4, GETUTCDATE(), 1, 1),
(17, 17, 4, GETUTCDATE(), 1, 1),
(18, 18, 4, GETUTCDATE(), 1, 1),
(19, 19, 4, GETUTCDATE(), 1, 1),
(20, 20, 4, GETUTCDATE(), 1, 1),
(21, 21, 4, GETUTCDATE(), 1, 1),
(22, 22, 4, GETUTCDATE(), 1, 1),
(23, 23, 4, GETUTCDATE(), 1, 1),
(24, 24, 4, GETUTCDATE(), 1, 1),
(25, 25, 4, GETUTCDATE(), 1, 1),
(26, 26, 4, GETUTCDATE(), 1, 1),
(27, 27, 4, GETUTCDATE(), 1, 1),
(28, 28, 4, GETUTCDATE(), 1, 1),
(29, 29, 4, GETUTCDATE(), 1, 1),
(30, 30, 4, GETUTCDATE(), 1, 1),
-- Caretakers (Users 31-39) - CARETAKER role
(31, 31, 5, GETUTCDATE(), 1, 1),
(32, 32, 5, GETUTCDATE(), 1, 1),
(33, 33, 5, GETUTCDATE(), 1, 1),
(34, 34, 5, GETUTCDATE(), 1, 1),
(35, 35, 5, GETUTCDATE(), 1, 1),
(36, 36, 5, GETUTCDATE(), 1, 1),
(37, 37, 5, GETUTCDATE(), 1, 1),
(38, 38, 5, GETUTCDATE(), 1, 1),
(39, 39, 5, GETUTCDATE(), 1, 1);
SET IDENTITY_INSERT UserRoles OFF;
PRINT 'User-Role mappings created: 39';
GO

-- ============================================================================
-- SECTION 5: HOSTELS
-- ============================================================================
SET IDENTITY_INSERT Hostels ON;
INSERT INTO Hostels (Id, TenantId, Name, Code, Type, Description, Address, ContactPhone, ContactEmail, TotalRooms, TotalBeds, WardenId, CaretakerId, Amenities, CheckInTime, CheckOutTime, IsActive, DisplayOrder, CreatedAt, CreatedBy) VALUES
(1, 1, 'Mega Hostel', 'MEGA', 'Student', 'Main student hostel', 'Block A, NIT Campus', '+91-495-2286110', 'mega.hostel@nitc.ac.in', 400, 1200, 5, 31, '["WiFi","Hot Water","Mess","Laundry"]', '14:00', '11:00', 1, 1, GETUTCDATE(), 1),
(2, 1, 'Ladies Hostel A', 'LHOSTELA', 'Student', 'Primary ladies hostel', 'Block B, NIT Campus', '+91-495-2286111', 'ladies.hostel@nitc.ac.in', 150, 300, 26, 35, '["WiFi","Hot Water","Mess","Security"]', '14:00', '11:00', 1, 2, GETUTCDATE(), 1),
(3, 1, 'NITC Guest House', 'GUESTHOUSE', 'Guest', 'Premium guest accommodation', 'Main Gate, NIT Campus', '+91-495-2286115', 'guesthouse@nitc.ac.in', 30, 50, 14, 32, '["WiFi","AC","Room Service","Parking"]', '12:00', '10:00', 1, 3, GETUTCDATE(), 1),
(4, 1, 'VIP Suite', 'VIPSUITE', 'Guest', 'Exclusive VIP accommodation', 'Director Bungalow', '+91-495-2286116', 'vip@nitc.ac.in', 5, 10, 4, 32, '["WiFi","AC","Mini Bar","Butler"]', '12:00', '10:00', 1, 4, GETUTCDATE(), 1);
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
(1, 1, 'BK-20241201-0001', 'Individual', 'CheckedIn', 1, 1, 3, DATEADD(DAY, -2, GETDATE()), DATEADD(DAY, 3, GETDATE()), 1, 'Tech Symposium', 6000.00, 1080.00, 7080.00, 'Paid', 1, 3, DATEADD(DAY, -10, GETUTCDATE()), 1),
(2, 1, 'BK-20241201-0002', 'Individual', 'CheckedIn', 2, 1, 3, DATEADD(DAY, -1, GETDATE()), DATEADD(DAY, 5, GETDATE()), 1, 'Research', 9000.00, 1620.00, 10620.00, 'Paid', 1, 3, DATEADD(DAY, -15, GETUTCDATE()), 1),
(3, 1, 'BK-20241201-0003', 'Individual', 'Confirmed', 3, 2, 3, DATEADD(DAY, 5, GETDATE()), DATEADD(DAY, 7, GETDATE()), 1, 'Recruitment', 2400.00, 432.00, 2832.00, 'Paid', 1, 3, DATEADD(DAY, -7, GETUTCDATE()), 2),
(4, 1, 'BK-20241201-0004', 'Individual', 'Confirmed', 5, 2, 4, DATEADD(DAY, 10, GETDATE()), DATEADD(DAY, 14, GETDATE()), 1, 'Lecture', 20000.00, 3600.00, 23600.00, 'Paid', 3, 1, DATEADD(DAY, -20, GETUTCDATE()), 2),
(5, 1, 'BK-20241205-0001', 'Individual', 'PendingApproval', 4, 1, 3, DATEADD(DAY, 15, GETDATE()), DATEADD(DAY, 17, GETDATE()), 1, 'Family Visit', 2400.00, 432.00, 2832.00, 'Pending', 1, 2, DATEADD(DAY, -2, GETUTCDATE()), 1);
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
PRINT 'Tenant: 1 | Roles: 8 | Users: 39';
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
PRINT '';
PRINT 'Hostel Admin Credentials:';
PRINT '  Email: hostel.admin@nitc.ac.in';
PRINT '  Password: Admin@123';
PRINT '';
PRINT 'Employee Credentials:';
PRINT '  27 Wardens + 9 Caretakers';
PRINT '  All employees: Password = Admin@123';
PRINT '  Username format: firstname@nitc.ac.in';
PRINT '============================================';
GO
