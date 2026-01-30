using HostelMS.Api.Enums;

namespace HostelMS.Api.Models.Requests;

public record CreateRoomRequest(
    Guid HostelId,
    Guid RoomTypeId,
    string RoomNumber,
    int? Floor,  // DB column floornumber is integer
    string? Block,
    string? Description,
    string? ImageUrl,
    int BedCount,
    decimal? DailyRate,
    string? Amenities,
    bool IsReservedForWarden
);

public record UpdateRoomRequest(
    Guid? RoomTypeId,
    string? RoomNumber,
    int? Floor,  // DB column floornumber is integer
    string? Block,
    string? Description,
    string? ImageUrl,
    int? BedCount,
    decimal? DailyRate,
    string? Amenities,
    string? Notes,
    bool? IsReservedForWarden,
    bool? IsActive
);

public record BlockRoomRequest(
    DateTime StartDate,
    DateTime EndDate,
    string Reason
);

public record UpdateRoomAmenitiesRequest(
    List<string> Amenities
);

public record CheckAvailabilityRequest(
    Guid? HostelId,
    DateTime CheckInDate,
    DateTime CheckOutDate,
    int NumberOfBeds
);

public record CreateRoomTypeRequest(
    string Code,
    string Name,
    string? Description,
    int MaxOccupancy,
    decimal? BasePrice,
    string? Amenities
);
