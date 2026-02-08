using HostelMS.Api.Enums;

namespace HostelMS.Api.Models.Requests;

public record CreateHostelRequest(
    string Code,
    string Name,
    HostelType Type,
    Campus? Campus,
    string? Description,
    string? Address,
    string? ImageUrl,
    int TotalRooms,
    int TotalBeds,
    Guid? WardenId,
    Guid? CaretakerId,
    Guid? ConvenerId,
    string? ContactPhone,
    string? ContactEmail,
    decimal? Latitude,
    decimal? Longitude
);

public record UpdateHostelRequest(
    string? Name,
    HostelType? Type,
    Campus? Campus,
    string? Description,
    string? Address,
    string? ImageUrl,
    int? TotalRooms,
    int? TotalBeds,
    Guid? WardenId,
    Guid? CaretakerId,
    Guid? ConvenerId,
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

public record CreateNoticeRequest(
    string Title,
    string Content,
    string? Type,        // General, Important, Urgent
    bool? IsPinned,
    string? PublishDate,
    string? ExpiryDate,
    string? ImageUrl     // Base64 data URL for attachment
);

public record UpdateNoticeRequest(
    string? Title,
    string? Content,
    string? Type,
    bool? IsPinned,
    string? PublishDate,
    string? ExpiryDate,
    string? ImageUrl
);

public record SaveFloorsRequest(
    bool StartFromZero,
    List<FloorItem> Floors
);

public record FloorItem(
    Guid? Id,
    int FloorNumber,
    string FloorName
);