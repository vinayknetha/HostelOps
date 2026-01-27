using HostelMS.Api.Enums;

namespace HostelMS.Api.Models.Requests;

public record CreateBookingRequest(
    BookingType BookingType,
    Guid? PrimaryGuestId,
    Guid? HostelId,
    string? Department,
    string? InvitedBy,
    DateTime CheckInDate,
    DateTime CheckOutDate,
    TimeSpan? ExpectedArrivalTime,
    string Purpose,
    int NumberOfGuests,
    string? SpecialRequirements,
    string? EventName,
    string? EventDescription
);

public record UpdateBookingRequest(
    Guid? HostelId,
    DateTime? CheckInDate,
    DateTime? CheckOutDate,
    TimeSpan? ExpectedArrivalTime,
    string? Purpose,
    int? NumberOfGuests,
    string? SpecialRequirements,
    string? InternalNotes
);

public record AllocateRoomRequest(
    Guid RoomId,
    Guid? GuestId,
    int NumberOfBeds,
    decimal RatePerNight
);

public record CancelBookingRequest(string Reason);

// Public booking request from guest portal
public record PublicBookingRequest(
    Guid? HostelId,
    Guid? RoomTypeId,
    string CheckInDate,
    string CheckOutDate,
    PublicGuestDetails GuestDetails,
    PublicBookingDetails BookingDetails,
    decimal TotalAmount,
    int Nights
);

public record PublicGuestDetails(
    string FullName,
    string Email,
    string PhoneCountryCode,
    string PhoneNumber,
    string IdProofType,
    string IdProofNumber,
    string? Address,
    string? Organization,
    string? Designation
);

public record PublicBookingDetails(
    string Purpose,
    string? Department,
    string InvitedBy,
    string? InvitedByDesignation,
    string? InvitedByContact,
    string? SpecialRequests,
    int NumberOfGuests
);
