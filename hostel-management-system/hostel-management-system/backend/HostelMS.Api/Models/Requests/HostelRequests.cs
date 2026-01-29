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
/// <summary>
/// Request to upload a gallery image (Base64 encoded)
/// </summary>
public record UploadGalleryImageRequest(
    string ImageData,         // Base64 encoded image data (e.g., "data:image/jpeg;base64,/9j/...")
    string? Title,
    string? Description,
    string? MimeType,         // e.g., "image/jpeg", "image/png"
    string? FileName,
    bool? IsPrimary
);