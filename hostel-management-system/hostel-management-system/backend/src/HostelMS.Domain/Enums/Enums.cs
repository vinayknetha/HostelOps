// =====================================================
// Domain Layer - Enumerations
// =====================================================

namespace HostelMS.Domain.Enums
{
    /// <summary>
    /// Type of hostel
    /// </summary>
    public enum HostelType
    {
        Boys = 1,
        Girls = 2,
        Guest = 3,
        Mixed = 4,
        Faculty = 5
    }

    /// <summary>
    /// Campus grouping for hostels
    /// </summary>
    public enum Campus
    {
        Central = 1,
        West = 2,
        WestLadies = 3
    }

    /// <summary>
    /// Room availability status
    /// </summary>
    public enum RoomStatus
    {
        Available = 1,
        Occupied = 2,
        Maintenance = 3,
        Blocked = 4,
        Reserved = 5
    }

    /// <summary>
    /// Room availability calendar status
    /// </summary>
    public enum AvailabilityStatus
    {
        Available = 1,
        Booked = 2,
        Blocked = 3,
        Maintenance = 4
    }

    /// <summary>
    /// Type of tariff
    /// </summary>
    public enum TariffType
    {
        Regular = 1,
        Event = 2,
        Seasonal = 3,
        Special = 4,
        Discounted = 5
    }

    /// <summary>
    /// Type of booking
    /// </summary>
    public enum BookingType
    {
        Individual = 1,
        Bulk = 2,
        Event = 3,
        Conference = 4,
        Workshop = 5
    }

    /// <summary>
    /// Booking status
    /// </summary>
    public enum BookingStatus
    {
        Draft = 0,
        Pending = 1,
        PendingApproval = 2,
        Approved = 3,
        PaymentPending = 4,
        Confirmed = 5,
        CheckedIn = 6,
        CheckedOut = 7,
        Cancelled = 8,
        Rejected = 9,
        Expired = 10,
        NoShow = 11
    }

    /// <summary>
    /// Payment status for booking
    /// </summary>
    public enum PaymentStatus
    {
        Pending = 1,
        Partial = 2,
        Completed = 3,
        Refunded = 4,
        Failed = 5
    }

    /// <summary>
    /// Guest check-in status
    /// </summary>
    public enum GuestStatus
    {
        Pending = 1,
        CheckedIn = 2,
        CheckedOut = 3,
        NoShow = 4,
        Cancelled = 5
    }

    /// <summary>
    /// Booking room allocation status
    /// </summary>
    public enum BookingRoomStatus
    {
        Reserved = 1,
        Occupied = 2,
        Vacated = 3,
        Cancelled = 4
    }

    /// <summary>
    /// ID proof types for guests
    /// </summary>
    public enum IdProofType
    {
        Aadhaar = 1,
        Passport = 2,
        DrivingLicense = 3,
        VoterId = 4,
        PanCard = 5,
        GovernmentId = 6,
        StudentId = 7,
        EmployeeId = 8
    }

    /// <summary>
    /// Approval workflow actions
    /// </summary>
    public enum ApprovalAction
    {
        Approved = 1,
        Rejected = 2,
        Escalated = 3,
        Returned = 4,
        Delegated = 5
    }

    /// <summary>
    /// Payment method types
    /// </summary>
    public enum PaymentMethod
    {
        UPI = 1,
        CreditCard = 2,
        DebitCard = 3,
        NetBanking = 4,
        Cash = 5,
        InternalSettlement = 6,
        BankTransfer = 7,
        Wallet = 8
    }

    /// <summary>
    /// Payment type
    /// </summary>
    public enum PaymentType
    {
        Advance = 1,
        Full = 2,
        Partial = 3,
        Refund = 4,
        Settlement = 5
    }

    /// <summary>
    /// Transaction status
    /// </summary>
    public enum TransactionStatus
    {
        Initiated = 1,
        Pending = 2,
        Success = 3,
        Failed = 4,
        Cancelled = 5,
        Refunded = 6,
        Processing = 7
    }

    /// <summary>
    /// Notification channels
    /// </summary>
    public enum NotificationChannel
    {
        Email = 1,
        SMS = 2,
        InApp = 3,
        Push = 4,
        WhatsApp = 5
    }

    /// <summary>
    /// Notification status
    /// </summary>
    public enum NotificationStatus
    {
        Pending = 1,
        Queued = 2,
        Sent = 3,
        Delivered = 4,
        Read = 5,
        Failed = 6,
        Bounced = 7
    }

    /// <summary>
    /// Impersonation mode for SuperAdmin user impersonation
    /// </summary>
    public enum ImpersonationMode
    {
        /// <summary>
        /// View-only mode - all write operations are blocked
        /// </summary>
        ViewOnly = 0,

        /// <summary>
        /// Full access mode - can perform all actions as the impersonated user
        /// </summary>
        FullAccess = 1
    }

    /// <summary>
    /// User roles (predefined) - Aligned with NITC requirements
    /// </summary>
    public static class RoleCodes
    {
        // System roles
        public const string SuperAdmin = "SUPER_ADMIN";
        public const string TenantAdmin = "TENANT_ADMIN";

        // NITC-specific roles (as per role matrix)
        public const string HostelAdmin = "HOSTEL_ADMIN";    // Full admin access
        public const string Warden = "WARDEN";               // Hostel-specific management
        public const string Convener = "CONVENER";           // Campus-level convener (above wardens)
        public const string Caretaker = "CARETAKER";         // Operational staff
        public const string Faculty = "FACULTY";             // Centres/Faculties - bulk bookings
        public const string Student = "STUDENT";             // NITC Students
        public const string Guest = "GUEST";                 // External guests (non-NITC)

        // Legacy roles (kept for compatibility)
        public const string Staff = "STAFF";
        public const string DepartmentHead = "DEPT_HEAD";
    }

    /// <summary>
    /// Notification template codes
    /// </summary>
    public static class NotificationTemplateCodes
    {
        // Booking notifications
        public const string BookingCreated = "BOOKING_CREATED";
        public const string BookingConfirmed = "BOOKING_CONFIRMED";
        public const string BookingCancelled = "BOOKING_CANCELLED";
        public const string BookingRejected = "BOOKING_REJECTED";
        public const string BookingReminder = "BOOKING_REMINDER";

        // Approval notifications
        public const string ApprovalPending = "APPROVAL_PENDING";
        public const string ApprovalApproved = "APPROVAL_APPROVED";
        public const string ApprovalRejected = "APPROVAL_REJECTED";
        public const string ApprovalEscalated = "APPROVAL_ESCALATED";

        // Payment notifications
        public const string PaymentLinkSent = "PAYMENT_LINK_SENT";
        public const string PaymentSuccess = "PAYMENT_SUCCESS";
        public const string PaymentFailed = "PAYMENT_FAILED";
        public const string PaymentRefund = "PAYMENT_REFUND";
        public const string PaymentReminder = "PAYMENT_REMINDER";

        // Check-in/out notifications
        public const string CheckInReminder = "CHECKIN_REMINDER";
        public const string CheckedIn = "CHECKED_IN";
        public const string CheckedOut = "CHECKED_OUT";
        public const string CheckOutReminder = "CHECKOUT_REMINDER";

        // Account notifications
        public const string WelcomeEmail = "WELCOME_EMAIL";
        public const string PasswordReset = "PASSWORD_RESET";
        public const string EmailVerification = "EMAIL_VERIFICATION";
    }

    /// <summary>
    /// System configuration keys
    /// </summary>
    public static class ConfigKeys
    {
        // General settings
        public const string TimeZone = "TIMEZONE";
        public const string DateFormat = "DATE_FORMAT";
        public const string Currency = "CURRENCY";

        // Booking settings
        public const string MaxAdvanceBookingDays = "MAX_ADVANCE_BOOKING_DAYS";
        public const string MinAdvanceBookingHours = "MIN_ADVANCE_BOOKING_HOURS";
        public const string MaxStayDays = "MAX_STAY_DAYS";
        public const string CancellationPolicyHours = "CANCELLATION_POLICY_HOURS";
        public const string AutoCancelUnpaidHours = "AUTO_CANCEL_UNPAID_HOURS";

        // Payment settings
        public const string PaymentGateway = "PAYMENT_GATEWAY";
        public const string PaymentGatewayKey = "PAYMENT_GATEWAY_KEY";
        public const string PaymentGatewaySecret = "PAYMENT_GATEWAY_SECRET";
        public const string PaymentLinkExpiryHours = "PAYMENT_LINK_EXPIRY_HOURS";

        // Notification settings
        public const string SMTPHost = "SMTP_HOST";
        public const string SMTPPort = "SMTP_PORT";
        public const string SMTPUser = "SMTP_USER";
        public const string SMTPPassword = "SMTP_PASSWORD";
        public const string SMSProvider = "SMS_PROVIDER";
        public const string SMSApiKey = "SMS_API_KEY";

        // Approval settings
        public const string ApprovalEscalationHours = "APPROVAL_ESCALATION_HOURS";
        public const string AutoApproveForFaculty = "AUTO_APPROVE_FOR_FACULTY";

        // NITC-specific notification recipients (as per NITC requirements)
        public const string HostelAccountsEmail = "HOSTEL_ACCOUNTS_EMAIL";    // hostelaccounts@nitc.ac.in
        public const string HostelEnquiryEmail = "HOSTEL_ENQUIRY_EMAIL";      // hostelenquiry@nitc.ac.in
        public const string HostelDuesEmail = "HOSTEL_DUES_EMAIL";            // hosteldues@nitc.ac.in
        public const string HostelSupportEmail = "HOSTEL_SUPPORT_EMAIL";      // Supporthostels@nitc.ac.in
        public const string SuperintendentEmail = "SUPERINTENDENT_EMAIL";     // superintendent.hostels@nitc.ac.in
        public const string ARHostelsEmail = "AR_HOSTELS_EMAIL";              // arhostels@nitc.ac.in
        public const string ChairpersonEmail = "CHAIRPERSON_EMAIL";           // chairperson.cow@nitc.ac.in
    }

    /// <summary>
    /// NITC-specific notification recipient groups
    /// Based on NITC booking flow requirements
    /// </summary>
    public static class NotificationRecipientGroups
    {
        // Payment completion notification recipients
        public static readonly string[] PaymentCompleted = new[]
        {
            "ADMIN",           // Admin receives all notifications
            "CARETAKER",       // Caretaker arranges check-in after payment
            "HOSTEL_ACCOUNTS"  // hostelaccounts@nitc.ac.in
        };

        // Booking approval notification recipients
        public static readonly string[] BookingApproved = new[]
        {
            "GUEST",           // Guest receives confirmation
            "ADMIN",           // Admin copy
            "CARETAKER"        // For preparation
        };

        // Check-in notification recipients
        public static readonly string[] CheckInConfirmed = new[]
        {
            "GUEST",
            "ADMIN",
            "CARETAKER",
            "WARDEN"
        };

        // Check-out notification recipients
        public static readonly string[] CheckOutConfirmed = new[]
        {
            "GUEST",
            "ADMIN",
            "CARETAKER",
            "HOSTEL_ACCOUNTS"  // For billing/settlement
        };
    }
}
