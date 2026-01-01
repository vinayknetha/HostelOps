-- =====================================================
-- NITC Hostel Management System - Database Schema
-- Multi-tenant ready with TenantId discrimination
-- Database: MS SQL Server
-- =====================================================

-- =====================================================
-- SECTION 1: TENANT & CONFIGURATION TABLES
-- =====================================================

-- Tenant Master Table (for multi-tenancy)
CREATE TABLE Tenants (
    TenantId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantCode NVARCHAR(50) NOT NULL UNIQUE,
    TenantName NVARCHAR(200) NOT NULL,
    Subdomain NVARCHAR(100) UNIQUE,
    LogoUrl NVARCHAR(500),
    PrimaryColor NVARCHAR(20),
    ContactEmail NVARCHAR(200),
    ContactPhone NVARCHAR(20),
    Address NVARCHAR(500),
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT CK_Tenant_Code CHECK (LEN(TenantCode) >= 2)
);

-- System Configuration (tenant-specific settings)
CREATE TABLE SystemConfigurations (
    ConfigId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    ConfigKey NVARCHAR(100) NOT NULL,
    ConfigValue NVARCHAR(MAX),
    ConfigType NVARCHAR(50) NOT NULL, -- String, Integer, Boolean, JSON
    Description NVARCHAR(500),
    IsEncrypted BIT DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Config_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT UQ_Tenant_ConfigKey UNIQUE (TenantId, ConfigKey)
);

-- =====================================================
-- SECTION 2: USER & AUTHENTICATION TABLES
-- =====================================================

-- User Roles
CREATE TABLE Roles (
    RoleId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    RoleName NVARCHAR(50) NOT NULL,
    RoleCode NVARCHAR(50) NOT NULL,
    Description NVARCHAR(200),
    IsSystemRole BIT DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Role_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT UQ_Tenant_RoleCode UNIQUE (TenantId, RoleCode)
);

-- Users Table
CREATE TABLE Users (
    UserId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    Email NVARCHAR(200) NOT NULL,
    PasswordHash NVARCHAR(500) NOT NULL,
    FirstName NVARCHAR(100) NOT NULL,
    LastName NVARCHAR(100),
    Phone NVARCHAR(20),
    EmployeeId NVARCHAR(50), -- For staff members
    Department NVARCHAR(100),
    Designation NVARCHAR(100),
    ProfileImageUrl NVARCHAR(500),
    IsEmailVerified BIT DEFAULT 0,
    IsPhoneVerified BIT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    LastLoginAt DATETIME2,
    PasswordChangedAt DATETIME2,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CreatedBy UNIQUEIDENTIFIER,
    CONSTRAINT FK_User_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT UQ_Tenant_Email UNIQUE (TenantId, Email)
);

-- User-Role Mapping
CREATE TABLE UserRoles (
    UserRoleId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    UserId UNIQUEIDENTIFIER NOT NULL,
    RoleId UNIQUEIDENTIFIER NOT NULL,
    AssignedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    AssignedBy UNIQUEIDENTIFIER,
    CONSTRAINT FK_UserRole_User FOREIGN KEY (UserId) REFERENCES Users(UserId),
    CONSTRAINT FK_UserRole_Role FOREIGN KEY (RoleId) REFERENCES Roles(RoleId),
    CONSTRAINT UQ_User_Role UNIQUE (UserId, RoleId)
);

-- Refresh Tokens
CREATE TABLE RefreshTokens (
    TokenId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    UserId UNIQUEIDENTIFIER NOT NULL,
    Token NVARCHAR(500) NOT NULL,
    ExpiresAt DATETIME2 NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    RevokedAt DATETIME2,
    ReplacedByToken NVARCHAR(500),
    DeviceInfo NVARCHAR(500),
    IpAddress NVARCHAR(50),
    CONSTRAINT FK_RefreshToken_User FOREIGN KEY (UserId) REFERENCES Users(UserId)
);

-- =====================================================
-- SECTION 3: HOSTEL & ROOM MANAGEMENT TABLES
-- =====================================================

-- Hostels Master
CREATE TABLE Hostels (
    HostelId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    HostelCode NVARCHAR(20) NOT NULL,
    HostelName NVARCHAR(200) NOT NULL,
    HostelType NVARCHAR(50) NOT NULL, -- Boys, Girls, Guest, Mixed
    Description NVARCHAR(MAX),
    Address NVARCHAR(500),
    TotalRooms INT DEFAULT 0,
    TotalBeds INT DEFAULT 0,
    WardenId UNIQUEIDENTIFIER,
    CaretakerId UNIQUEIDENTIFIER,
    ContactPhone NVARCHAR(20),
    ContactEmail NVARCHAR(200),
    Latitude DECIMAL(10, 8),
    Longitude DECIMAL(11, 8),
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Hostel_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT FK_Hostel_Warden FOREIGN KEY (WardenId) REFERENCES Users(UserId),
    CONSTRAINT FK_Hostel_Caretaker FOREIGN KEY (CaretakerId) REFERENCES Users(UserId),
    CONSTRAINT UQ_Tenant_HostelCode UNIQUE (TenantId, HostelCode)
);

-- Room Types
CREATE TABLE RoomTypes (
    RoomTypeId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    TypeName NVARCHAR(100) NOT NULL, -- Single, Double, Dormitory, Suite
    TypeCode NVARCHAR(20) NOT NULL,
    Description NVARCHAR(500),
    MaxOccupancy INT NOT NULL DEFAULT 1,
    DefaultTariff DECIMAL(10, 2),
    Amenities NVARCHAR(MAX), -- JSON array of amenities
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_RoomType_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT UQ_Tenant_RoomTypeCode UNIQUE (TenantId, TypeCode)
);

-- Rooms Master
CREATE TABLE Rooms (
    RoomId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    HostelId UNIQUEIDENTIFIER NOT NULL,
    RoomTypeId UNIQUEIDENTIFIER NOT NULL,
    RoomNumber NVARCHAR(20) NOT NULL,
    FloorNumber INT,
    BlockName NVARCHAR(50),
    BedCount INT NOT NULL DEFAULT 1,
    CurrentOccupancy INT DEFAULT 0,
    Status NVARCHAR(20) NOT NULL DEFAULT 'Available', -- Available, Occupied, Maintenance, Blocked
    Amenities NVARCHAR(MAX), -- JSON array of room-specific amenities
    Notes NVARCHAR(500),
    IsReservedForWarden BIT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Room_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT FK_Room_Hostel FOREIGN KEY (HostelId) REFERENCES Hostels(HostelId),
    CONSTRAINT FK_Room_Type FOREIGN KEY (RoomTypeId) REFERENCES RoomTypes(RoomTypeId),
    CONSTRAINT UQ_Hostel_RoomNumber UNIQUE (HostelId, RoomNumber),
    CONSTRAINT CK_Room_Status CHECK (Status IN ('Available', 'Occupied', 'Maintenance', 'Blocked', 'Reserved'))
);

-- Room Tariffs (rate management)
CREATE TABLE RoomTariffs (
    TariffId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    RoomTypeId UNIQUEIDENTIFIER NOT NULL,
    TariffName NVARCHAR(100) NOT NULL,
    TariffType NVARCHAR(50) NOT NULL, -- Regular, Event, Seasonal, Special
    DailyRate DECIMAL(10, 2) NOT NULL,
    WeeklyRate DECIMAL(10, 2),
    MonthlyRate DECIMAL(10, 2),
    ValidFrom DATE NOT NULL,
    ValidTo DATE,
    ApplicableFor NVARCHAR(50), -- Guest, Faculty, Student, All
    IsDefault BIT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Tariff_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT FK_Tariff_RoomType FOREIGN KEY (RoomTypeId) REFERENCES RoomTypes(RoomTypeId)
);

-- Room Availability Calendar (for blocking dates)
CREATE TABLE RoomAvailability (
    AvailabilityId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    RoomId UNIQUEIDENTIFIER NOT NULL,
    Date DATE NOT NULL,
    Status NVARCHAR(20) NOT NULL DEFAULT 'Available', -- Available, Booked, Blocked, Maintenance
    BookingId UNIQUEIDENTIFIER, -- Reference to booking if booked
    BlockedReason NVARCHAR(200),
    BlockedBy UNIQUEIDENTIFIER,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Availability_Room FOREIGN KEY (RoomId) REFERENCES Rooms(RoomId),
    CONSTRAINT UQ_Room_Date UNIQUE (RoomId, Date)
);

-- =====================================================
-- SECTION 4: BOOKING & GUEST MANAGEMENT TABLES
-- =====================================================

-- Guests (external visitors)
CREATE TABLE Guests (
    GuestId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    FirstName NVARCHAR(100) NOT NULL,
    LastName NVARCHAR(100),
    Email NVARCHAR(200) NOT NULL,
    Phone NVARCHAR(20) NOT NULL,
    AlternatePhone NVARCHAR(20),
    Gender NVARCHAR(10),
    DateOfBirth DATE,
    IdProofType NVARCHAR(50), -- Aadhaar, Passport, DrivingLicense, VoterId
    IdProofNumber NVARCHAR(50),
    IdProofDocUrl NVARCHAR(500),
    Address NVARCHAR(500),
    City NVARCHAR(100),
    State NVARCHAR(100),
    Country NVARCHAR(100) DEFAULT 'India',
    PinCode NVARCHAR(20),
    Organization NVARCHAR(200),
    Designation NVARCHAR(100),
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Guest_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId)
);

-- Bookings Master
CREATE TABLE Bookings (
    BookingId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    BookingNumber NVARCHAR(50) NOT NULL, -- Auto-generated: BK-YYYYMMDD-XXXX
    BookingType NVARCHAR(50) NOT NULL, -- Individual, Bulk, Event
    GuestId UNIQUEIDENTIFIER, -- For individual bookings
    BookedByUserId UNIQUEIDENTIFIER NOT NULL, -- Staff who initiated
    InvitedByUserId UNIQUEIDENTIFIER NOT NULL, -- Faculty/Staff who invited
    InvitedByDepartment NVARCHAR(100),
    
    -- Stay Details
    CheckInDate DATE NOT NULL,
    CheckOutDate DATE NOT NULL,
    ExpectedArrivalTime TIME,
    Purpose NVARCHAR(500) NOT NULL,
    NumberOfGuests INT DEFAULT 1,
    SpecialRequests NVARCHAR(MAX),
    
    -- Status & Workflow
    Status NVARCHAR(50) NOT NULL DEFAULT 'Pending', 
    -- Pending, PendingApproval, Approved, PaymentPending, Confirmed, CheckedIn, CheckedOut, Cancelled, Rejected
    CurrentApprovalLevel INT DEFAULT 1,
    
    -- Financial
    TotalAmount DECIMAL(12, 2),
    PaidAmount DECIMAL(12, 2) DEFAULT 0,
    PaymentStatus NVARCHAR(50) DEFAULT 'Pending', -- Pending, Partial, Completed, Refunded
    
    -- Event/Program (for bulk bookings)
    EventName NVARCHAR(200),
    EventDescription NVARCHAR(MAX),
    
    -- Timestamps
    ApprovedAt DATETIME2,
    PaymentCompletedAt DATETIME2,
    CheckedInAt DATETIME2,
    CheckedOutAt DATETIME2,
    CancelledAt DATETIME2,
    CancellationReason NVARCHAR(500),
    
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    
    CONSTRAINT FK_Booking_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT FK_Booking_Guest FOREIGN KEY (GuestId) REFERENCES Guests(GuestId),
    CONSTRAINT FK_Booking_BookedBy FOREIGN KEY (BookedByUserId) REFERENCES Users(UserId),
    CONSTRAINT FK_Booking_InvitedBy FOREIGN KEY (InvitedByUserId) REFERENCES Users(UserId),
    CONSTRAINT UQ_BookingNumber UNIQUE (TenantId, BookingNumber),
    CONSTRAINT CK_Booking_Dates CHECK (CheckOutDate >= CheckInDate)
);

-- Booking Guests (for bulk bookings - multiple guests per booking)
CREATE TABLE BookingGuests (
    BookingGuestId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    BookingId UNIQUEIDENTIFIER NOT NULL,
    GuestId UNIQUEIDENTIFIER NOT NULL,
    RoomId UNIQUEIDENTIFIER,
    BedNumber INT,
    CheckInDate DATE,
    CheckOutDate DATE,
    ActualCheckInAt DATETIME2,
    ActualCheckOutAt DATETIME2,
    Status NVARCHAR(50) DEFAULT 'Pending', -- Pending, CheckedIn, CheckedOut, NoShow
    Notes NVARCHAR(500),
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_BookingGuest_Booking FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId),
    CONSTRAINT FK_BookingGuest_Guest FOREIGN KEY (GuestId) REFERENCES Guests(GuestId),
    CONSTRAINT FK_BookingGuest_Room FOREIGN KEY (RoomId) REFERENCES Rooms(RoomId)
);

-- Booking Rooms (room allocation for bookings)
CREATE TABLE BookingRooms (
    BookingRoomId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    BookingId UNIQUEIDENTIFIER NOT NULL,
    RoomId UNIQUEIDENTIFIER NOT NULL,
    CheckInDate DATE NOT NULL,
    CheckOutDate DATE NOT NULL,
    NumberOfBeds INT DEFAULT 1,
    DailyRate DECIMAL(10, 2) NOT NULL,
    TotalAmount DECIMAL(10, 2) NOT NULL,
    Status NVARCHAR(50) DEFAULT 'Reserved', -- Reserved, Occupied, Vacated, Cancelled
    AllocatedAt DATETIME2,
    AllocatedBy UNIQUEIDENTIFIER,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_BookingRoom_Booking FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId),
    CONSTRAINT FK_BookingRoom_Room FOREIGN KEY (RoomId) REFERENCES Rooms(RoomId)
);

-- =====================================================
-- SECTION 5: APPROVAL WORKFLOW TABLES
-- =====================================================

-- Approval Workflow Configuration
CREATE TABLE ApprovalWorkflows (
    WorkflowId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    WorkflowName NVARCHAR(100) NOT NULL,
    BookingType NVARCHAR(50) NOT NULL, -- Individual, Bulk, Event
    Description NVARCHAR(500),
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Workflow_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId)
);

-- Approval Levels (steps in workflow)
CREATE TABLE ApprovalLevels (
    LevelId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    WorkflowId UNIQUEIDENTIFIER NOT NULL,
    LevelOrder INT NOT NULL, -- 1, 2, 3...
    LevelName NVARCHAR(100) NOT NULL, -- e.g., "Inviting Staff", "Department Head", "Hostel Admin"
    ApproverRoleId UNIQUEIDENTIFIER, -- Role that can approve at this level
    ApproverUserId UNIQUEIDENTIFIER, -- Specific user (optional)
    EscalationHours INT DEFAULT 48, -- Hours before escalation
    IsRequired BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Level_Workflow FOREIGN KEY (WorkflowId) REFERENCES ApprovalWorkflows(WorkflowId),
    CONSTRAINT FK_Level_Role FOREIGN KEY (ApproverRoleId) REFERENCES Roles(RoleId),
    CONSTRAINT FK_Level_User FOREIGN KEY (ApproverUserId) REFERENCES Users(UserId)
);

-- Approval History (audit trail)
CREATE TABLE ApprovalHistory (
    ApprovalId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    BookingId UNIQUEIDENTIFIER NOT NULL,
    LevelId UNIQUEIDENTIFIER NOT NULL,
    LevelOrder INT NOT NULL,
    ApproverUserId UNIQUEIDENTIFIER NOT NULL,
    Action NVARCHAR(50) NOT NULL, -- Approved, Rejected, Escalated, Returned
    Comments NVARCHAR(MAX),
    ActionAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    IpAddress NVARCHAR(50),
    CONSTRAINT FK_Approval_Booking FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId),
    CONSTRAINT FK_Approval_Level FOREIGN KEY (LevelId) REFERENCES ApprovalLevels(LevelId),
    CONSTRAINT FK_Approval_User FOREIGN KEY (ApproverUserId) REFERENCES Users(UserId)
);

-- =====================================================
-- SECTION 6: PAYMENT TABLES
-- =====================================================

-- Payments
CREATE TABLE Payments (
    PaymentId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    BookingId UNIQUEIDENTIFIER NOT NULL,
    PaymentNumber NVARCHAR(50) NOT NULL, -- Auto-generated: PAY-YYYYMMDD-XXXX
    Amount DECIMAL(12, 2) NOT NULL,
    Currency NVARCHAR(10) DEFAULT 'INR',
    PaymentMethod NVARCHAR(50), -- UPI, CreditCard, DebitCard, NetBanking, Cash, InternalSettlement
    PaymentType NVARCHAR(50) NOT NULL, -- Advance, Full, Partial, Refund
    
    -- Gateway Details
    GatewayName NVARCHAR(50), -- Razorpay, PayU, etc.
    GatewayOrderId NVARCHAR(100),
    GatewayPaymentId NVARCHAR(100),
    GatewaySignature NVARCHAR(500),
    GatewayResponse NVARCHAR(MAX), -- Full JSON response
    
    -- Status
    Status NVARCHAR(50) NOT NULL DEFAULT 'Initiated', 
    -- Initiated, Pending, Success, Failed, Cancelled, Refunded
    
    -- For Internal Settlement
    SettlementDepartment NVARCHAR(100),
    SettlementApprovedBy UNIQUEIDENTIFIER,
    SettlementReference NVARCHAR(100),
    
    -- Timestamps
    InitiatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CompletedAt DATETIME2,
    FailedAt DATETIME2,
    FailureReason NVARCHAR(500),
    
    -- Receipt
    ReceiptNumber NVARCHAR(50),
    ReceiptUrl NVARCHAR(500),
    
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    
    CONSTRAINT FK_Payment_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT FK_Payment_Booking FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId),
    CONSTRAINT UQ_PaymentNumber UNIQUE (TenantId, PaymentNumber)
);

-- Payment Links (for sending payment requests)
CREATE TABLE PaymentLinks (
    LinkId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    BookingId UNIQUEIDENTIFIER NOT NULL,
    LinkCode NVARCHAR(100) NOT NULL UNIQUE,
    Amount DECIMAL(12, 2) NOT NULL,
    ExpiresAt DATETIME2 NOT NULL,
    IsUsed BIT DEFAULT 0,
    UsedAt DATETIME2,
    PaymentId UNIQUEIDENTIFIER,
    SentVia NVARCHAR(50), -- Email, SMS, Both
    SentAt DATETIME2,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_PaymentLink_Booking FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId),
    CONSTRAINT FK_PaymentLink_Payment FOREIGN KEY (PaymentId) REFERENCES Payments(PaymentId)
);

-- =====================================================
-- SECTION 7: NOTIFICATION TABLES
-- =====================================================

-- Notification Templates
CREATE TABLE NotificationTemplates (
    TemplateId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    TemplateCode NVARCHAR(50) NOT NULL, -- BOOKING_CREATED, APPROVAL_PENDING, PAYMENT_SUCCESS, etc.
    TemplateName NVARCHAR(100) NOT NULL,
    Channel NVARCHAR(20) NOT NULL, -- Email, SMS, InApp
    Subject NVARCHAR(500), -- For email
    Body NVARCHAR(MAX) NOT NULL, -- Template with placeholders like {{GuestName}}, {{BookingNumber}}
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    CONSTRAINT FK_Template_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT UQ_Tenant_TemplateCode_Channel UNIQUE (TenantId, TemplateCode, Channel)
);

-- Notifications Log
CREATE TABLE Notifications (
    NotificationId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    TemplateId UNIQUEIDENTIFIER,
    Channel NVARCHAR(20) NOT NULL, -- Email, SMS, InApp
    RecipientUserId UNIQUEIDENTIFIER,
    RecipientEmail NVARCHAR(200),
    RecipientPhone NVARCHAR(20),
    Subject NVARCHAR(500),
    Body NVARCHAR(MAX) NOT NULL,
    ReferenceType NVARCHAR(50), -- Booking, Payment, Approval
    ReferenceId UNIQUEIDENTIFIER,
    Status NVARCHAR(50) NOT NULL DEFAULT 'Pending', -- Pending, Sent, Failed, Delivered, Read
    SentAt DATETIME2,
    DeliveredAt DATETIME2,
    ReadAt DATETIME2,
    FailureReason NVARCHAR(500),
    RetryCount INT DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Notification_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT FK_Notification_Template FOREIGN KEY (TemplateId) REFERENCES NotificationTemplates(TemplateId),
    CONSTRAINT FK_Notification_User FOREIGN KEY (RecipientUserId) REFERENCES Users(UserId)
);

-- =====================================================
-- SECTION 8: WEBSITE CONTENT TABLES
-- =====================================================

-- Website Sections (for static website content)
CREATE TABLE WebsiteSections (
    SectionId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    SectionCode NVARCHAR(50) NOT NULL, -- HOME, ABOUT, FACILITIES, GALLERY, CONTACT
    SectionTitle NVARCHAR(200),
    Content NVARCHAR(MAX), -- HTML or Markdown content
    DisplayOrder INT DEFAULT 0,
    IsVisible BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    UpdatedAt DATETIME2 NULL,
    UpdatedBy UNIQUEIDENTIFIER,
    CONSTRAINT FK_Section_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT UQ_Tenant_SectionCode UNIQUE (TenantId, SectionCode)
);

-- Gallery Images
CREATE TABLE GalleryImages (
    ImageId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    Category NVARCHAR(50), -- Buildings, Rooms, Dining, Events, Campus
    Title NVARCHAR(200),
    Description NVARCHAR(500),
    ImageUrl NVARCHAR(500) NOT NULL,
    ThumbnailUrl NVARCHAR(500),
    DisplayOrder INT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    UploadedBy UNIQUEIDENTIFIER,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Gallery_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId)
);

-- Banners/Sliders
CREATE TABLE Banners (
    BannerId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    Title NVARCHAR(200),
    Subtitle NVARCHAR(500),
    ImageUrl NVARCHAR(500) NOT NULL,
    LinkUrl NVARCHAR(500),
    DisplayOrder INT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    StartDate DATE,
    EndDate DATE,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Banner_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId)
);

-- Facilities
CREATE TABLE Facilities (
    FacilityId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    FacilityName NVARCHAR(100) NOT NULL,
    Description NVARCHAR(MAX),
    IconClass NVARCHAR(50), -- CSS icon class
    IconUrl NVARCHAR(500),
    DisplayOrder INT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Facility_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId)
);

-- Contact Points
CREATE TABLE ContactPoints (
    ContactId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    ContactType NVARCHAR(50) NOT NULL, -- HostelOffice, Warden, Caretaker, Section
    Name NVARCHAR(200) NOT NULL,
    Designation NVARCHAR(100),
    Email NVARCHAR(200),
    Phone NVARCHAR(50),
    HostelId UNIQUEIDENTIFIER,
    OfficeLocation NVARCHAR(200),
    OfficeHours NVARCHAR(100),
    DisplayOrder INT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_Contact_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId),
    CONSTRAINT FK_Contact_Hostel FOREIGN KEY (HostelId) REFERENCES Hostels(HostelId)
);

-- =====================================================
-- SECTION 9: AUDIT & LOGGING TABLES
-- =====================================================

-- Audit Log
CREATE TABLE AuditLogs (
    LogId UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    TenantId UNIQUEIDENTIFIER NOT NULL,
    UserId UNIQUEIDENTIFIER,
    Action NVARCHAR(50) NOT NULL, -- Create, Update, Delete, Login, Logout, etc.
    EntityType NVARCHAR(100) NOT NULL, -- Table/Entity name
    EntityId NVARCHAR(100),
    OldValues NVARCHAR(MAX), -- JSON of previous values
    NewValues NVARCHAR(MAX), -- JSON of new values
    IpAddress NVARCHAR(50),
    UserAgent NVARCHAR(500),
    Timestamp DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    CONSTRAINT FK_AuditLog_Tenant FOREIGN KEY (TenantId) REFERENCES Tenants(TenantId)
);

-- =====================================================
-- SECTION 10: INDEXES FOR PERFORMANCE
-- =====================================================

-- User indexes
CREATE INDEX IX_Users_TenantId ON Users(TenantId);
CREATE INDEX IX_Users_Email ON Users(Email);

-- Booking indexes
CREATE INDEX IX_Bookings_TenantId ON Bookings(TenantId);
CREATE INDEX IX_Bookings_Status ON Bookings(Status);
CREATE INDEX IX_Bookings_CheckInDate ON Bookings(CheckInDate);
CREATE INDEX IX_Bookings_GuestId ON Bookings(GuestId);
CREATE INDEX IX_Bookings_InvitedByUserId ON Bookings(InvitedByUserId);

-- Room indexes
CREATE INDEX IX_Rooms_TenantId ON Rooms(TenantId);
CREATE INDEX IX_Rooms_HostelId ON Rooms(HostelId);
CREATE INDEX IX_Rooms_Status ON Rooms(Status);

-- Room Availability indexes
CREATE INDEX IX_RoomAvailability_RoomId_Date ON RoomAvailability(RoomId, Date);
CREATE INDEX IX_RoomAvailability_Status ON RoomAvailability(Status);

-- Payment indexes
CREATE INDEX IX_Payments_TenantId ON Payments(TenantId);
CREATE INDEX IX_Payments_BookingId ON Payments(BookingId);
CREATE INDEX IX_Payments_Status ON Payments(Status);

-- Notification indexes
CREATE INDEX IX_Notifications_TenantId ON Notifications(TenantId);
CREATE INDEX IX_Notifications_Status ON Notifications(Status);
CREATE INDEX IX_Notifications_RecipientUserId ON Notifications(RecipientUserId);

-- Audit Log indexes
CREATE INDEX IX_AuditLogs_TenantId ON AuditLogs(TenantId);
CREATE INDEX IX_AuditLogs_UserId ON AuditLogs(UserId);
CREATE INDEX IX_AuditLogs_Timestamp ON AuditLogs(Timestamp);
CREATE INDEX IX_AuditLogs_EntityType_EntityId ON AuditLogs(EntityType, EntityId);

-- =====================================================
-- SECTION 11: SEED DATA
-- =====================================================

-- Insert default roles (will need TenantId after tenant creation)
-- These will be inserted per tenant during tenant onboarding

/*
Default Roles:
1. SuperAdmin - System-wide administrator
2. TenantAdmin - Tenant administrator
3. HostelAdmin - Hostel administration
4. Warden - Hostel warden
5. Caretaker - Hostel caretaker
6. Staff - Regular staff
7. DepartmentHead - Department head (approver)
8. Guest - External guest
*/

-- =====================================================
-- SECTION 12: STORED PROCEDURES
-- =====================================================

-- Generate Booking Number
GO
CREATE OR ALTER PROCEDURE sp_GenerateBookingNumber
    @TenantId UNIQUEIDENTIFIER,
    @BookingNumber NVARCHAR(50) OUTPUT
AS
BEGIN
    DECLARE @DatePart NVARCHAR(8) = FORMAT(GETDATE(), 'yyyyMMdd');
    DECLARE @Sequence INT;
    
    SELECT @Sequence = ISNULL(MAX(CAST(RIGHT(BookingNumber, 4) AS INT)), 0) + 1
    FROM Bookings
    WHERE TenantId = @TenantId 
    AND BookingNumber LIKE 'BK-' + @DatePart + '-%';
    
    SET @BookingNumber = 'BK-' + @DatePart + '-' + RIGHT('0000' + CAST(@Sequence AS NVARCHAR), 4);
END
GO

-- Generate Payment Number
CREATE OR ALTER PROCEDURE sp_GeneratePaymentNumber
    @TenantId UNIQUEIDENTIFIER,
    @PaymentNumber NVARCHAR(50) OUTPUT
AS
BEGIN
    DECLARE @DatePart NVARCHAR(8) = FORMAT(GETDATE(), 'yyyyMMdd');
    DECLARE @Sequence INT;
    
    SELECT @Sequence = ISNULL(MAX(CAST(RIGHT(PaymentNumber, 4) AS INT)), 0) + 1
    FROM Payments
    WHERE TenantId = @TenantId 
    AND PaymentNumber LIKE 'PAY-' + @DatePart + '-%';
    
    SET @PaymentNumber = 'PAY-' + @DatePart + '-' + RIGHT('0000' + CAST(@Sequence AS NVARCHAR), 4);
END
GO

-- Check Room Availability
CREATE OR ALTER PROCEDURE sp_CheckRoomAvailability
    @TenantId UNIQUEIDENTIFIER,
    @HostelId UNIQUEIDENTIFIER = NULL,
    @CheckInDate DATE,
    @CheckOutDate DATE,
    @RoomTypeId UNIQUEIDENTIFIER = NULL
AS
BEGIN
    SELECT r.RoomId, r.RoomNumber, r.FloorNumber, r.BlockName, r.BedCount,
           h.HostelName, rt.TypeName, rt.MaxOccupancy,
           t.DailyRate, t.TariffName
    FROM Rooms r
    INNER JOIN Hostels h ON r.HostelId = h.HostelId
    INNER JOIN RoomTypes rt ON r.RoomTypeId = rt.RoomTypeId
    LEFT JOIN RoomTariffs t ON rt.RoomTypeId = t.RoomTypeId 
        AND t.IsDefault = 1 AND t.IsActive = 1
        AND @CheckInDate BETWEEN t.ValidFrom AND ISNULL(t.ValidTo, '9999-12-31')
    WHERE r.TenantId = @TenantId
    AND r.IsActive = 1
    AND r.Status = 'Available'
    AND (@HostelId IS NULL OR r.HostelId = @HostelId)
    AND (@RoomTypeId IS NULL OR r.RoomTypeId = @RoomTypeId)
    AND NOT EXISTS (
        SELECT 1 FROM RoomAvailability ra
        WHERE ra.RoomId = r.RoomId
        AND ra.Date >= @CheckInDate AND ra.Date < @CheckOutDate
        AND ra.Status IN ('Booked', 'Blocked', 'Maintenance')
    )
    ORDER BY h.HostelName, r.FloorNumber, r.RoomNumber;
END
GO
