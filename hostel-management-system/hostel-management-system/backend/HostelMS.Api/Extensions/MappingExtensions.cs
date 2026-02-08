using HostelMS.Api.Entities;
using HostelMS.Api.Models.Requests;

namespace HostelMS.Api.Extensions;

public static class MappingExtensions
{
    // User mappings
    public static object ToDto(this User user, Tenant? tenant = null, string? hostelName = null) => new
    {
        user.Id,
        user.TenantId,
        user.Email,
        user.FirstName,
        user.LastName,
        user.FullName,
        user.Phone,
        user.EmployeeId,
        user.Department,
        user.Designation,
        user.ProfileImageUrl,
        user.IsEmailVerified,
        user.IsPhoneVerified,
        user.IsActive,
        user.LastLoginAt,
        user.AssignedHostelId,
        AssignedHostel = hostelName != null
            ? new { Name = hostelName }
            : user.AssignedHostel != null ? user.AssignedHostel.ToSimpleDto() : null,
        AssignedHostelName = hostelName,
        Roles = user.UserRoles.Select(ur => ur.Role?.ToDto()).Where(r => r != null),
        Tenant = tenant?.ToSimpleDto()
    };

    public static object ToSimpleDto(this User user) => new
    {
        user.Id,
        user.Email,
        user.FullName
    };

    // Role mappings
    public static object ToDto(this Role role) => new
    {
        role.Id,
        role.Code,
        role.Name,
        role.Description,
        role.IsSystemRole
    };

    // Tenant mappings
    public static object ToDto(this Tenant tenant) => new
    {
        tenant.Id,
        tenant.Code,
        tenant.Name,
        tenant.Subdomain,
        tenant.Domain,
        tenant.LogoUrl,
        tenant.PrimaryColor,
        tenant.SecondaryColor,
        tenant.ContactEmail,
        tenant.ContactPhone,
        tenant.Address,
        tenant.IsActive
    };

    public static object ToSimpleDto(this Tenant tenant) => new
    {
        tenant.Id,
        tenant.Code,
        tenant.Name
    };

    // Hostel mappings
    public static object ToDto(this Hostel hostel) => new
    {
        hostel.Id,
        hostel.TenantId,
        hostel.Code,
        hostel.Name,
        Type = hostel.Type.ToString(),
        Campus = hostel.Campus?.ToString(),
        hostel.Description,
        hostel.Address,
        hostel.ImageUrl,
        hostel.TotalRooms,
        hostel.TotalBeds,
        hostel.WardenId,
        hostel.CaretakerId,
        hostel.ConvenerId,
        hostel.ContactPhone,
        hostel.ContactEmail,
        hostel.Latitude,
        hostel.Longitude,
        hostel.IsActive,
        Warden = hostel.Warden?.ToSimpleDto(),
        Caretaker = hostel.Caretaker?.ToSimpleDto(),
        Convener = hostel.Convener?.ToSimpleDto(),
        Wardens = hostel.HostelWardens?.Where(hw => hw.User != null).Select(hw => new
        {
            hw.User!.Id,
            hw.User.Email,
            hw.User.FullName,
            hw.Role,
            hw.IsPrimary
        }).OrderByDescending(w => w.IsPrimary).ThenBy(w => w.Role).ToList()
    };

    public static object ToSimpleDto(this Hostel hostel) => new
    {
        hostel.Id,
        hostel.Code,
        hostel.Name,
        Type = hostel.Type.ToString(),
        Campus = hostel.Campus?.ToString()
    };

    // Room mappings
    public static object ToDto(this Room room)
    {
        List<string>? amenitiesList = null;
        if (!string.IsNullOrEmpty(room.Amenities))
        {
            try
            {
                amenitiesList = System.Text.Json.JsonSerializer.Deserialize<List<string>>(room.Amenities);
            }
            catch
            {
                // If it's not valid JSON, treat it as a comma-separated string
                amenitiesList = room.Amenities.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(a => a.Trim()).ToList();
            }
        }

        return new
        {
            room.Id,
            room.TenantId,
            room.HostelId,
            room.RoomTypeId,
            room.RoomNumber,
            room.Floor,
            room.Block,
            room.Description,
            room.ImageUrl,
            room.BedCount,
            room.DailyRate,
            room.CurrentOccupancy,
            AvailableBeds = room.BedCount - room.CurrentOccupancy,
            Status = room.Status.ToString(),
            Amenities = amenitiesList,
            room.Notes,
            room.IsReservedForWarden,
            room.IsActive,
            Hostel = room.Hostel?.ToSimpleDto(),
            RoomType = room.RoomType?.ToDto()
        };
    }

    public static object ToDto(this RoomType roomType) => new
    {
        roomType.Id,
        roomType.Code,
        roomType.Name,
        roomType.Description,
        roomType.MaxOccupancy,
        roomType.BasePrice,
        roomType.Amenities,
        roomType.IsActive
    };

    // Guest mappings
    public static object ToDto(this Guest guest) => new
    {
        guest.Id,
        guest.TenantId,
        guest.FirstName,
        guest.LastName,
        guest.FullName,
        guest.Email,
        guest.Phone,
        guest.AlternatePhone,
        guest.Gender,
        guest.DateOfBirth,
        IdProofType = guest.IdProofType?.ToString(),
        guest.IdProofNumber,
        guest.IdProofImageUrl,
        guest.Address,
        guest.City,
        guest.State,
        guest.Country,
        guest.PinCode,
        guest.Organization,
        guest.Designation
    };

    public static object ToSimpleDto(this Guest guest) => new
    {
        guest.Id,
        guest.FullName,
        guest.Email,
        guest.Phone
    };

    // Booking mappings
    public static object ToDto(this Booking booking) => new
    {
        booking.Id,
        booking.TenantId,
        booking.BookingNumber,
        BookingType = booking.BookingType.ToString(),
        booking.PrimaryGuestId,
        booking.HostelId,
        booking.RequestedById,
        booking.Department,
        booking.InvitedBy,
        booking.CheckInDate,
        booking.CheckOutDate,
        booking.ExpectedArrivalTime,
        booking.Purpose,
        booking.NumberOfGuests,
        booking.NumberOfNights,
        booking.SpecialRequirements,
        booking.InternalNotes,
        Status = booking.Status.ToString(),
        booking.CurrentApprovalLevel,
        booking.TotalAmount,
        booking.PaidAmount,
        PaymentStatus = booking.PaymentStatus.ToString(),
        booking.EventName,
        booking.EventDescription,
        booking.ApprovedAt,
        booking.PaymentCompletedAt,
        booking.CheckedInAt,
        booking.CheckedOutAt,
        booking.CancelledAt,
        booking.CancellationReason,
        booking.CreatedAt,
        PrimaryGuest = booking.PrimaryGuest?.ToSimpleDto(),
        Hostel = booking.Hostel?.ToSimpleDto(),
        RequestedBy = booking.RequestedBy?.ToSimpleDto(),
        Rooms = booking.BookingRooms.Select(br => br.ToDto()),
        Guests = booking.BookingGuests.Select(bg => bg.ToDto())
    };

    public static object ToSimpleDto(this Booking booking) => new
    {
        booking.Id,
        booking.BookingNumber,
        Status = booking.Status.ToString(),
        booking.CheckInDate,
        booking.CheckOutDate,
        PrimaryGuest = booking.PrimaryGuest?.FullName,
        Hostel = booking.Hostel?.Name
    };

    public static object ToDto(this BookingRoom br) => new
    {
        br.Id,
        br.BookingId,
        br.RoomId,
        br.GuestId,
        br.CheckInDate,
        br.CheckOutDate,
        br.NumberOfBeds,
        br.RatePerNight,
        br.TotalAmount,
        Status = br.Status.ToString(),
        br.AllocatedAt,
        Room = br.Room?.ToDto()
    };

    public static object ToDto(this BookingGuest bg) => new
    {
        bg.Id,
        bg.BookingId,
        bg.GuestId,
        bg.RoomId,
        bg.BedNumber,
        bg.CheckInDate,
        bg.CheckOutDate,
        bg.ActualCheckInAt,
        bg.ActualCheckOutAt,
        Status = bg.Status.ToString(),
        bg.Notes,
        Guest = bg.Guest?.ToSimpleDto()
    };

    // Payment mappings
    public static object ToDto(this Payment payment) => new
    {
        payment.Id,
        payment.BookingId,
        payment.PaymentNumber,
        payment.Amount,
        payment.Currency,
        PaymentMethod = payment.PaymentMethod?.ToString(),
        PaymentType = payment.PaymentType.ToString(),
        payment.GatewayName,
        payment.GatewayOrderId,
        payment.GatewayTransactionId,
        TransactionStatus = payment.TransactionStatus.ToString(),
        payment.InitiatedAt,
        payment.CompletedAt,
        payment.FailedAt,
        payment.FailureReason,
        payment.RefundAmount,
        payment.RefundReason,
        payment.ReceiptNumber,
        payment.ReceiptUrl
    };

    // Approval mappings
    public static object ToDto(this ApprovalHistory ah) => new
    {
        ah.Id,
        ah.BookingId,
        ah.ApprovalLevelId,
        ah.LevelOrder,
        ah.ApprovedById,
        Action = ah.Action.ToString(),
        ah.Comments,
        ah.ActionAt,
        ApprovedBy = ah.ApprovedBy?.ToSimpleDto()
    };

    // Notification mappings
    public static object ToDto(this Notification n) => new
    {
        n.Id,
        Channel = n.Channel.ToString(),
        n.UserId,
        n.BookingId,
        n.Recipient,
        n.Subject,
        n.Body,
        Status = n.Status.ToString(),
        n.SentAt,
        n.DeliveredAt,
        n.ReadAt,
        n.CreatedAt
    };

    // Entity creation from requests
    public static Booking ToEntity(this CreateBookingRequest req, Guid tenantId) => new()
    {
        TenantId = tenantId,
        BookingType = req.BookingType,
        PrimaryGuestId = req.PrimaryGuestId,
        HostelId = req.HostelId,
        Department = req.Department,
        InvitedBy = req.InvitedBy,
        CheckInDate = req.CheckInDate,
        CheckOutDate = req.CheckOutDate,
        ExpectedArrivalTime = req.ExpectedArrivalTime,
        Purpose = req.Purpose,
        NumberOfGuests = req.NumberOfGuests,
        SpecialRequirements = req.SpecialRequirements,
        EventName = req.EventName,
        EventDescription = req.EventDescription
    };

    public static Guest ToEntity(this CreateGuestRequest req, Guid tenantId) => new()
    {
        TenantId = tenantId,
        FirstName = req.FirstName,
        LastName = req.LastName,
        Email = req.Email,
        Phone = req.Phone,
        AlternatePhone = req.AlternatePhone,
        Gender = req.Gender,
        DateOfBirth = req.DateOfBirth,
        IdProofType = req.IdProofType,
        IdProofNumber = req.IdProofNumber,
        IdProofImageUrl = req.IdProofImageUrl,
        Address = req.Address,
        City = req.City,
        State = req.State,
        Country = req.Country ?? "India",
        PinCode = req.PinCode,
        Organization = req.Organization,
        Designation = req.Designation
    };

    public static Room ToEntity(this CreateRoomRequest req, Guid tenantId) => new()
    {
        TenantId = tenantId,
        HostelId = req.HostelId,
        RoomTypeId = req.RoomTypeId,
        RoomNumber = req.RoomNumber,
        Floor = req.Floor,
        Block = req.Block,
        Description = req.Description,
        ImageUrl = req.ImageUrl,
        BedCount = req.BedCount,
        DailyRate = req.DailyRate,
        Amenities = req.Amenities,
        IsReservedForWarden = req.IsReservedForWarden
    };

    public static Hostel ToEntity(this CreateHostelRequest req, Guid tenantId) => new()
    {
        TenantId = tenantId,
        Code = req.Code,
        Name = req.Name,
        Type = req.Type,
        Campus = req.Campus,
        Description = req.Description,
        Address = req.Address,
        ImageUrl = req.ImageUrl,
        TotalRooms = req.TotalRooms,
        TotalBeds = req.TotalBeds,
        WardenId = req.WardenId,
        CaretakerId = req.CaretakerId,
        ConvenerId = req.ConvenerId,
        ContactPhone = req.ContactPhone,
        ContactEmail = req.ContactEmail,
        Latitude = req.Latitude,
        Longitude = req.Longitude
    };

    public static RoomType ToEntity(this CreateRoomTypeRequest req, Guid tenantId) => new()
    {
        TenantId = tenantId,
        Code = req.Code,
        Name = req.Name,
        Description = req.Description,
        MaxOccupancy = req.MaxOccupancy,
        BasePrice = req.BasePrice,
        Amenities = req.Amenities
    };
}
