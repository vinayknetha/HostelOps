namespace HostelMS.Api.Enums;

public enum HostelType
{
    Boys = 1,
    Girls = 2,
    Guest = 3,
    Mixed = 4,
    Faculty = 5
}

public enum Campus
{
    Central = 1,
    West = 2,
    WestLadies = 3
}

public enum RoomStatus
{
    Available = 1,
    Occupied = 2,
    Maintenance = 3,
    Blocked = 4,
    Reserved = 5
}

public enum AvailabilityStatus
{
    Available = 1,
    Booked = 2,
    Blocked = 3,
    Maintenance = 4
}

public enum TariffType
{
    Regular = 1,
    Event = 2,
    Seasonal = 3,
    Special = 4,
    Discounted = 5
}

public enum BookingType
{
    Individual = 1,
    Bulk = 2,
    Event = 3,
    Conference = 4,
    Workshop = 5,
    Guest = 6,
    Regular = 7
}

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

public enum PaymentStatus
{
    Pending = 1,
    Partial = 2,
    Completed = 3,
    Refunded = 4,
    Failed = 5
}

public enum GuestStatus
{
    Pending = 1,
    CheckedIn = 2,
    CheckedOut = 3,
    NoShow = 4,
    Cancelled = 5
}

public enum BookingRoomStatus
{
    Reserved = 1,
    Occupied = 2,
    Vacated = 3,
    Cancelled = 4
}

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

public enum ApprovalAction
{
    Approved = 1,
    Rejected = 2,
    Escalated = 3,
    Returned = 4,
    Delegated = 5
}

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

public enum PaymentType
{
    Advance = 1,
    Full = 2,
    Partial = 3,
    Refund = 4,
    Settlement = 5
}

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

public enum NotificationChannel
{
    Email = 1,
    SMS = 2,
    InApp = 3,
    Push = 4,
    WhatsApp = 5
}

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

public enum ImpersonationMode
{
    ViewOnly = 0,
    FullAccess = 1
}

public static class RoleCodes
{
    public const string SuperAdmin = "SUPER_ADMIN";
    public const string TenantAdmin = "TENANT_ADMIN";
    public const string HostelAdmin = "HOSTEL_ADMIN";
    public const string Warden = "WARDEN";
    public const string Convener = "CONVENER";
    public const string Caretaker = "CARETAKER";
    public const string Faculty = "FACULTY";
    public const string Student = "STUDENT";
    public const string Guest = "GUEST";
    public const string Staff = "STAFF";
    public const string DepartmentHead = "DEPT_HEAD";
}
