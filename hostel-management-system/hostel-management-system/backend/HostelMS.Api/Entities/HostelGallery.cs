using HostelMS.Api.Entities.Common;

namespace HostelMS.Api.Entities;

/// <summary>
/// Hostel gallery image - stores images as Base64 in the database
/// </summary>
public class HostelGallery : TenantEntity
{
    public Guid HostelId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    
    /// <summary>
    /// Base64 encoded image data (e.g., "data:image/jpeg;base64,/9j/4AAQ...")
    /// </summary>
    public string ImageData { get; set; } = string.Empty;
    
    /// <summary>
    /// MIME type of the image (e.g., "image/jpeg", "image/png")
    /// </summary>
    public string MimeType { get; set; } = "image/jpeg";
    
    /// <summary>
    /// Original filename
    /// </summary>
    public string? FileName { get; set; }
    
    /// <summary>
    /// File size in bytes
    /// </summary>
    public long FileSize { get; set; }
    
    public int DisplayOrder { get; set; }
    public bool IsPrimary { get; set; }
    public bool IsActive { get; set; } = true;

    // Navigation
    public virtual Hostel? Hostel { get; set; }
}
