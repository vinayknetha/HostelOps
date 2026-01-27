using HostelMS.Api.Entities.Common;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Entities;

public class Booking : TenantEntity, IAuditable
{
    public string BookingNumber { get; set; } = string.Empty;
    public BookingType BookingType { get; set; }
    public Guid? PrimaryGuestId { get; set; }
    public Guid? HostelId { get; set; }
    public Guid? RequestedById { get; set; }
    public Guid? InvitedByUserId { get; set; } // FK to User who invited the guest
    public string? Department { get; set; }
    public string? InvitedBy { get; set; }
    public DateTime CheckInDate { get; set; }
    public DateTime CheckOutDate { get; set; }
    public TimeSpan? ExpectedArrivalTime { get; set; }
    public string Purpose { get; set; } = string.Empty;
    public int NumberOfGuests { get; set; } = 1;
    public string? SpecialRequirements { get; set; }
    public string? InternalNotes { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.Pending;
    public int CurrentApprovalLevel { get; set; } = 1;
    public decimal? TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Pending;
    public string? EventName { get; set; }
    public string? EventDescription { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? PaymentCompletedAt { get; set; }
    public DateTime? CheckedInAt { get; set; }
    public DateTime? CheckedOutAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }

    public int NumberOfNights => (CheckOutDate - CheckInDate).Days;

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

    public virtual Booking? Booking { get; set; }
    public virtual Guest? Guest { get; set; }
    public virtual Room? Room { get; set; }
}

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

    public virtual Booking? Booking { get; set; }
    public virtual Room? Room { get; set; }
    public virtual Guest? Guest { get; set; }
}
