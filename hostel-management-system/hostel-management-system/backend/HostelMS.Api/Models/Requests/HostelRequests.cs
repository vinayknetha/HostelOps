using HostelMS.Api.Enums;

namespace HostelMS.Api.Models.Requests;

public record CreateHostelRequest(
    string Code,
    string Name,
    HostelType Type,
    string? Description,
    string? Address,
    string? ImageUrl,
    int TotalRooms,
    int TotalBeds,
    Guid? WardenId,
    Guid? CaretakerId,
    string? ContactPhone,
    string? ContactEmail,
    decimal? Latitude,
    decimal? Longitude
);

public record UpdateHostelRequest(
    string? Name,
    HostelType? Type,
    string? Description,
    string? Address,
    string? ImageUrl,
    int? TotalRooms,
    int? TotalBeds,
    Guid? WardenId,
    Guid? CaretakerId,
    string? ContactPhone,
    string? ContactEmail,
    decimal? Latitude,
    decimal? Longitude,
    bool? IsActive
);
