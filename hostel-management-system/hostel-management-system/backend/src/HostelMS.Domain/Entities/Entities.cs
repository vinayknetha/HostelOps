// =====================================================
// Domain Layer - Core Entities
// =====================================================

namespace HostelMS.Domain.Entities.Common
{
    /// <summary>
    /// Base entity with common audit properties
    /// </summary>
    public abstract class BaseEntity
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? UpdatedAt { get; set; }
        public Guid? CreatedBy { get; set; }
        public Guid? UpdatedBy { get; set; }
    }

    /// <summary>
    /// Base entity with tenant isolation
    /// </summary>
    public abstract class TenantEntity : BaseEntity
    {
        public Guid TenantId { get; set; }
    }

    /// <summary>
    /// Interface for soft delete
    /// </summary>
    public interface ISoftDeletable
    {
        bool IsDeleted { get; set; }
        DateTime? DeletedAt { get; set; }
        Guid? DeletedBy { get; set; }
    }

    /// <summary>
    /// Interface for auditable entities
    /// </summary>
    public interface IAuditable
    {
        Guid? CreatedBy { get; set; }
        Guid? UpdatedBy { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;

    /// <summary>
    /// Tenant entity for multi-tenancy support
    /// </summary>
    public class Tenant : BaseEntity
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Subdomain { get; set; }
        public string? Domain { get; set; }
        public string? LogoUrl { get; set; }
        public string? PrimaryColor { get; set; }
        public string? SecondaryColor { get; set; }
        public string? ContactEmail { get; set; }
        public string? ContactPhone { get; set; }
        public string? Address { get; set; }
        public bool IsActive { get; set; } = true;

        // Navigation properties
        public virtual ICollection<User> Users { get; set; } = new List<User>();
        public virtual ICollection<Hostel> Hostels { get; set; } = new List<Hostel>();
        public virtual ICollection<SystemConfiguration> Configurations { get; set; } = new List<SystemConfiguration>();
    }

    /// <summary>
    /// System configuration for tenant-specific settings
    /// </summary>
    public class SystemConfiguration : TenantEntity
    {
        public string ConfigKey { get; set; } = string.Empty;
        public string? ConfigValue { get; set; }
        public string ConfigType { get; set; } = "String"; // String, Integer, Boolean, JSON
        public string? Category { get; set; }
        public string? Description { get; set; }
        public bool IsEncrypted { get; set; }

        // Navigation
        public virtual Tenant? Tenant { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// User entity
    /// </summary>
    public class User : TenantEntity, IAuditable
    {
        public string Email { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string? LastName { get; set; }
        public string? Phone { get; set; }
        public string? EmployeeId { get; set; }
        public string? Department { get; set; }
        public string? Designation { get; set; }
        public string? ProfileImageUrl { get; set; }
        public bool IsEmailVerified { get; set; }
        public bool IsPhoneVerified { get; set; }
        public bool IsActive { get; set; } = true;

        // Whether the user can login. FALSE for external staff who only appear in faculty lookups.
        public bool CanLogin { get; set; } = true;
        public DateTime? LastLoginAt { get; set; }
        public DateTime? PasswordChangedAt { get; set; }

        // Hostel assignment for Warden/Caretaker roles (NITC requirement)
        // When set, this user can only view/manage bookings for this hostel
        public Guid? AssignedHostelId { get; set; }

        // Email verification and password reset
        public string? EmailVerificationToken { get; set; }
        public DateTime? EmailVerifiedAt { get; set; }
        public string? PasswordResetToken { get; set; }
        public DateTime? PasswordResetTokenExpiry { get; set; }

        // Computed property
        public string FullName => $"{FirstName} {LastName}".Trim();

        // Navigation properties
        public virtual Tenant? Tenant { get; set; }
        public virtual Hostel? AssignedHostel { get; set; }
        public virtual ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
        public virtual ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
    }

    /// <summary>
    /// Role entity
    /// </summary>
    public class Role : TenantEntity
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? Permissions { get; set; } // JSON permissions
        public bool IsSystemRole { get; set; }

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
    }

    /// <summary>
    /// User-Role mapping
    /// </summary>
    public class UserRole : BaseEntity
    {
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public DateTime AssignedAt { get; set; } = DateTime.UtcNow;
        public Guid? AssignedBy { get; set; }

        // Navigation
        public virtual User? User { get; set; }
        public virtual Role? Role { get; set; }
    }

    /// <summary>
    /// Refresh token for JWT authentication
    /// </summary>
    public class RefreshToken : BaseEntity
    {
        public Guid UserId { get; set; }
        public string Token { get; set; } = string.Empty;
        public DateTime ExpiresAt { get; set; }
        public DateTime? RevokedAt { get; set; }
        public string? ReplacedByToken { get; set; }
        public string? DeviceInfo { get; set; }
        public string? IpAddress { get; set; }
        public string? UserAgent { get; set; }

        public bool IsExpired => DateTime.UtcNow >= ExpiresAt;
        public bool IsRevoked => RevokedAt != null;
        public bool IsActive => !IsRevoked && !IsExpired;

        // Navigation
        public virtual User? User { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// Hostel entity
    /// </summary>
    public class Hostel : TenantEntity
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public HostelType Type { get; set; }
        public string? Description { get; set; }
        public string? Address { get; set; }
        public string? ImageUrl { get; set; }
        public int TotalRooms { get; set; }
        public int TotalBeds { get; set; }
        public Guid? WardenId { get; set; }
        public Guid? CaretakerId { get; set; }
        public string? ContactPhone { get; set; }
        public string? ContactEmail { get; set; }
        public decimal? Latitude { get; set; }
        public decimal? Longitude { get; set; }
        public bool IsActive { get; set; } = true;

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual User? Warden { get; set; }
        public virtual User? Caretaker { get; set; }
        public virtual ICollection<Room> Rooms { get; set; } = new List<Room>();
        public virtual ICollection<Booking> Bookings { get; set; } = new List<Booking>();
    }

    /// <summary>
    /// Room Type entity
    /// </summary>
    public class RoomType : TenantEntity
    {
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int MaxOccupancy { get; set; } = 1;
        public decimal? BasePrice { get; set; }
        public string? Amenities { get; set; } // JSON
        public bool IsActive { get; set; } = true;

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual ICollection<Room> Rooms { get; set; } = new List<Room>();
        public virtual ICollection<RoomTariff> RoomTariffs { get; set; } = new List<RoomTariff>();
    }

    /// <summary>
    /// Room entity
    /// </summary>
    public class Room : TenantEntity
    {
        public Guid HostelId { get; set; }
        public Guid RoomTypeId { get; set; }
        public string RoomNumber { get; set; } = string.Empty;
        public string? Floor { get; set; }
        public string? Block { get; set; }
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public int BedCount { get; set; } = 1;
        public int CurrentOccupancy { get; set; }
        public RoomStatus Status { get; set; } = RoomStatus.Available;
        public string? Amenities { get; set; } // JSON
        public string? Notes { get; set; }
        public bool IsReservedForWarden { get; set; }
        public bool IsActive { get; set; } = true;

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual Hostel? Hostel { get; set; }
        public virtual RoomType? RoomType { get; set; }
        public virtual ICollection<RoomAvailability> Availabilities { get; set; } = new List<RoomAvailability>();
        public virtual ICollection<BookingRoom> BookingRooms { get; set; } = new List<BookingRoom>();
    }

    /// <summary>
    /// Room Tariff entity
    /// </summary>
    public class RoomTariff : TenantEntity
    {
        public Guid RoomTypeId { get; set; }
        public string TariffName { get; set; } = string.Empty;
        public TariffType TariffType { get; set; }
        public decimal PricePerNight { get; set; }
        public decimal? WeeklyRate { get; set; }
        public decimal? MonthlyRate { get; set; }
        public DateTime ValidFrom { get; set; }
        public DateTime? ValidTo { get; set; }
        public string? Description { get; set; }
        public string? ApplicableFor { get; set; }
        public bool IsDefault { get; set; }
        public bool IsActive { get; set; } = true;

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual RoomType? RoomType { get; set; }
    }

    /// <summary>
    /// Room Availability calendar
    /// </summary>
    public class RoomAvailability : TenantEntity
    {
        public Guid RoomId { get; set; }
        public DateTime Date { get; set; }
        public AvailabilityStatus Status { get; set; } = AvailabilityStatus.Available;
        public Guid? BookingId { get; set; }
        public string? BlockReason { get; set; }
        public Guid? BlockedBy { get; set; }

        // Navigation
        public virtual Room? Room { get; set; }
        public virtual Booking? Booking { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// Guest entity (external visitors)
    /// </summary>
    public class Guest : TenantEntity
    {
        public string FirstName { get; set; } = string.Empty;
        public string? LastName { get; set; }
        public string Email { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public string? AlternatePhone { get; set; }
        public string? Gender { get; set; }
        public DateTime? DateOfBirth { get; set; }
        public IdProofType? IdProofType { get; set; }
        public string? IdProofNumber { get; set; }
        public string? IdProofImageUrl { get; set; }
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string Country { get; set; } = "India";
        public string? PinCode { get; set; }
        public string? Organization { get; set; }
        public string? Designation { get; set; }

        // Computed
        public string FullName => $"{FirstName} {LastName}".Trim();

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual ICollection<Booking> PrimaryBookings { get; set; } = new List<Booking>();
        public virtual ICollection<BookingGuest> BookingGuests { get; set; } = new List<BookingGuest>();
    }

    /// <summary>
    /// Booking entity
    /// </summary>
    public class Booking : TenantEntity, IAuditable
    {
        public string BookingNumber { get; set; } = string.Empty;
        public BookingType BookingType { get; set; }
        public Guid? PrimaryGuestId { get; set; }
        public Guid? HostelId { get; set; }
        public Guid? RequestedById { get; set; }
        public string? Department { get; set; }
        public string? InvitedBy { get; set; }

        // Stay Details
        public DateTime CheckInDate { get; set; }
        public DateTime CheckOutDate { get; set; }
        public TimeSpan? ExpectedArrivalTime { get; set; }
        public string Purpose { get; set; } = string.Empty;
        public int NumberOfGuests { get; set; } = 1;
        public string? SpecialRequirements { get; set; }
        public string? InternalNotes { get; set; }

        // Status & Workflow
        public BookingStatus Status { get; set; } = BookingStatus.Pending;
        public int CurrentApprovalLevel { get; set; } = 1;

        // Financial
        public decimal? TotalAmount { get; set; }
        public decimal PaidAmount { get; set; }
        public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Pending;

        // Event/Program (for bulk bookings)
        public string? EventName { get; set; }
        public string? EventDescription { get; set; }

        // Timestamps
        public DateTime? ApprovedAt { get; set; }
        public DateTime? PaymentCompletedAt { get; set; }
        public DateTime? CheckedInAt { get; set; }
        public DateTime? CheckedOutAt { get; set; }
        public DateTime? CancelledAt { get; set; }
        public string? CancellationReason { get; set; }

        // Computed
        public int NumberOfNights => (CheckOutDate - CheckInDate).Days;

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual Guest? PrimaryGuest { get; set; }
        public virtual Hostel? Hostel { get; set; }
        public virtual User? RequestedBy { get; set; }
        public virtual ICollection<BookingGuest> BookingGuests { get; set; } = new List<BookingGuest>();
        public virtual ICollection<BookingRoom> BookingRooms { get; set; } = new List<BookingRoom>();
        public virtual ICollection<Payment> Payments { get; set; } = new List<Payment>();
        public virtual ICollection<ApprovalHistory> ApprovalHistory { get; set; } = new List<ApprovalHistory>();
        public virtual ICollection<PaymentLink> PaymentLinks { get; set; } = new List<PaymentLink>();
    }

    /// <summary>
    /// Booking Guest (for bulk bookings)
    /// </summary>
    public class BookingGuest : BaseEntity
    {
        public Guid BookingId { get; set; }
        public Guid GuestId { get; set; }
        public Guid? RoomId { get; set; }
        public int? BedNumber { get; set; }
        public DateTime? CheckInDate { get; set; }
        public DateTime? CheckOutDate { get; set; }
        public DateTime? ActualCheckInAt { get; set; }
        public DateTime? ActualCheckOutAt { get; set; }
        public GuestStatus Status { get; set; } = GuestStatus.Pending;
        public string? Notes { get; set; }

        // Navigation
        public virtual Booking? Booking { get; set; }
        public virtual Guest? Guest { get; set; }
        public virtual Room? Room { get; set; }
    }

    /// <summary>
    /// Booking Room allocation
    /// </summary>
    public class BookingRoom : TenantEntity
    {
        public Guid BookingId { get; set; }
        public Guid RoomId { get; set; }
        public Guid? GuestId { get; set; }
        public DateTime CheckInDate { get; set; }
        public DateTime CheckOutDate { get; set; }
        public int NumberOfBeds { get; set; } = 1;
        public decimal RatePerNight { get; set; }
        public decimal TotalAmount { get; set; }
        public BookingRoomStatus Status { get; set; } = BookingRoomStatus.Reserved;
        public DateTime? AllocatedAt { get; set; }
        public Guid? AllocatedBy { get; set; }

        // Navigation
        public virtual Booking? Booking { get; set; }
        public virtual Room? Room { get; set; }
        public virtual Guest? Guest { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// Approval Workflow Configuration
    /// </summary>
    public class ApprovalWorkflow : TenantEntity
    {
        public string Name { get; set; } = string.Empty;
        public BookingType BookingType { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; } = true;

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual ICollection<ApprovalLevel> Levels { get; set; } = new List<ApprovalLevel>();
    }

    /// <summary>
    /// Approval Level (step in workflow)
    /// </summary>
    public class ApprovalLevel : TenantEntity
    {
        public Guid WorkflowId { get; set; }
        public int LevelOrder { get; set; }
        public string LevelName { get; set; } = string.Empty;
        public string? ApproverRoleCode { get; set; }
        public Guid? ApproverUserId { get; set; }
        public int EscalationHours { get; set; } = 48;
        public bool IsRequired { get; set; } = true;

        // Navigation
        public virtual ApprovalWorkflow? Workflow { get; set; }
        public virtual User? ApproverUser { get; set; }
    }

    /// <summary>
    /// Approval History (audit trail)
    /// </summary>
    public class ApprovalHistory : TenantEntity
    {
        public Guid BookingId { get; set; }
        public Guid? ApprovalLevelId { get; set; }
        public int LevelOrder { get; set; }
        public Guid? ApprovedById { get; set; }
        public ApprovalAction Action { get; set; }
        public string? Comments { get; set; }
        public DateTime ActionAt { get; set; } = DateTime.UtcNow;
        public string? IpAddress { get; set; }

        // Navigation
        public virtual Booking? Booking { get; set; }
        public virtual ApprovalLevel? ApprovalLevel { get; set; }
        public virtual User? ApprovedBy { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// Payment entity
    /// </summary>
    public class Payment : TenantEntity
    {
        public Guid BookingId { get; set; }
        public string PaymentNumber { get; set; } = string.Empty;
        public decimal Amount { get; set; }
        public string Currency { get; set; } = "INR";
        public PaymentMethod? PaymentMethod { get; set; }
        public PaymentType PaymentType { get; set; }

        // Gateway Details
        public string? GatewayName { get; set; }
        public string? GatewayOrderId { get; set; }
        public string? GatewayTransactionId { get; set; }
        public string? GatewaySignature { get; set; }
        public string? GatewayResponse { get; set; } // JSON

        // Status
        public TransactionStatus TransactionStatus { get; set; } = TransactionStatus.Initiated;

        // Internal Settlement
        public string? SettlementDepartment { get; set; }
        public Guid? SettlementApprovedBy { get; set; }
        public string? SettlementReference { get; set; }

        // Timestamps
        public DateTime InitiatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? CompletedAt { get; set; }
        public DateTime? FailedAt { get; set; }
        public string? FailureReason { get; set; }

        // Refund
        public decimal? RefundAmount { get; set; }
        public string? RefundReason { get; set; }

        // Receipt
        public string? ReceiptNumber { get; set; }
        public string? ReceiptUrl { get; set; }

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual Booking? Booking { get; set; }
    }

    /// <summary>
    /// Payment Link for sending payment requests
    /// </summary>
    public class PaymentLink : TenantEntity
    {
        public Guid BookingId { get; set; }
        public string LinkToken { get; set; } = string.Empty;
        public decimal Amount { get; set; }
        public string? Description { get; set; }
        public string? RecipientEmail { get; set; }
        public string? RecipientPhone { get; set; }
        public DateTime ExpiresAt { get; set; }
        public bool IsUsed { get; set; }
        public DateTime? UsedAt { get; set; }
        public Guid? PaymentId { get; set; }
        public string? SentVia { get; set; }
        public DateTime? SentAt { get; set; }

        public bool IsExpired => DateTime.UtcNow >= ExpiresAt;
        public bool IsValid => !IsUsed && !IsExpired;

        // Navigation
        public virtual Booking? Booking { get; set; }
        public virtual Payment? Payment { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// Notification Template
    /// </summary>
    public class NotificationTemplate : TenantEntity
    {
        public string TemplateCode { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public NotificationChannel Channel { get; set; }
        public string? Subject { get; set; }
        public string Body { get; set; } = string.Empty;
        public bool IsActive { get; set; } = true;

        // Navigation
        public virtual Tenant? Tenant { get; set; }
    }

    /// <summary>
    /// Notification Log
    /// </summary>
    public class Notification : TenantEntity
    {
        public Guid? TemplateId { get; set; }
        public NotificationChannel Channel { get; set; }
        public Guid? UserId { get; set; }
        public Guid? BookingId { get; set; }
        public string Recipient { get; set; } = string.Empty;
        public string? Subject { get; set; }
        public string Body { get; set; } = string.Empty;
        public string? ReferenceType { get; set; }
        public Guid? ReferenceId { get; set; }
        public NotificationStatus Status { get; set; } = NotificationStatus.Pending;
        public string? ErrorMessage { get; set; }
        public string? ExternalId { get; set; }
        public DateTime? SentAt { get; set; }
        public DateTime? DeliveredAt { get; set; }
        public DateTime? ReadAt { get; set; }
        public string? FailureReason { get; set; }
        public int RetryCount { get; set; }

        // Navigation
        public virtual Tenant? Tenant { get; set; }
        public virtual NotificationTemplate? Template { get; set; }
        public virtual User? User { get; set; }
        public virtual Booking? Booking { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// Impersonation session for SuperAdmin user impersonation feature
    /// Tracks when a SuperAdmin impersonates another user for support purposes
    /// </summary>
    public class ImpersonationSession : BaseEntity
    {
        /// <summary>
        /// The SuperAdmin user who is impersonating
        /// </summary>
        public Guid AdminUserId { get; set; }

        /// <summary>
        /// The user being impersonated
        /// </summary>
        public Guid TargetUserId { get; set; }

        /// <summary>
        /// The tenant of the target user (for cross-tenant visibility)
        /// </summary>
        public Guid? TargetTenantId { get; set; }

        /// <summary>
        /// Impersonation mode: ViewOnly or FullAccess
        /// </summary>
        public ImpersonationMode Mode { get; set; }

        /// <summary>
        /// When the impersonation session started
        /// </summary>
        public DateTime StartedAt { get; set; } = DateTime.UtcNow;

        /// <summary>
        /// When the session expires (default 1 hour from start)
        /// </summary>
        public DateTime ExpiresAt { get; set; }

        /// <summary>
        /// When the session was ended (null if still active or expired naturally)
        /// </summary>
        public DateTime? EndedAt { get; set; }

        /// <summary>
        /// Reason for ending the session: "manual", "expired", "new_session"
        /// </summary>
        public string? EndReason { get; set; }

        /// <summary>
        /// IP address from which impersonation was initiated
        /// </summary>
        public string? IpAddress { get; set; }

        /// <summary>
        /// User agent of the browser/client
        /// </summary>
        public string? UserAgent { get; set; }

        /// <summary>
        /// Whether the session is currently active
        /// </summary>
        public bool IsActive => EndedAt == null && ExpiresAt > DateTime.UtcNow;

        // Navigation properties
        public virtual User? AdminUser { get; set; }
        public virtual User? TargetUser { get; set; }
        public virtual Tenant? TargetTenant { get; set; }
    }
}

namespace HostelMS.Domain.Entities
{
    using HostelMS.Domain.Entities.Common;

    /// <summary>
    /// Audit Log
    /// </summary>
    public class AuditLog
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid? TenantId { get; set; }
        public Guid? UserId { get; set; }
        public string Action { get; set; } = string.Empty;
        public string EntityName { get; set; } = string.Empty;
        public string EntityId { get; set; } = string.Empty;
        public string? OldValues { get; set; }
        public string? NewValues { get; set; }
        public string? IpAddress { get; set; }
        public string? UserAgent { get; set; }
        public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    }

    /// <summary>
    /// Website section content
    /// </summary>
    public class WebsiteSection : TenantEntity
    {
        public string SectionKey { get; set; } = string.Empty;
        public string? Title { get; set; }
        public string? Content { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsVisible { get; set; } = true;
    }

    /// <summary>
    /// Gallery image for website
    /// </summary>
    public class GalleryImage : TenantEntity
    {
        public string? Category { get; set; }
        public string? Title { get; set; }
        public string? Description { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string? ThumbnailUrl { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; } = true;
    }

    /// <summary>
    /// Banner for website homepage
    /// </summary>
    public class Banner : TenantEntity
    {
        public string? Title { get; set; }
        public string? Subtitle { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string? ButtonText { get; set; }
        public string? ButtonUrl { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; } = true;
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
    }

    /// <summary>
    /// Facility offered by hostel
    /// </summary>
    public class Facility : TenantEntity
    {
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? IconClass { get; set; }
        public string? ImageUrl { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; } = true;
    }

    /// <summary>
    /// Contact point for hostel
    /// </summary>
    public class ContactPoint : TenantEntity
    {
        public string Title { get; set; } = string.Empty;
        public string? Name { get; set; }
        public string? Designation { get; set; }
        public string? Email { get; set; }
        public string? Phone { get; set; }
        public string? Address { get; set; }
        public string? ImageUrl { get; set; }
        public Guid? HostelId { get; set; }
        public string? OfficeLocation { get; set; }
        public string? OfficeHours { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; } = true;

        // Navigation
        public Hostel? Hostel { get; set; }
    }
}
