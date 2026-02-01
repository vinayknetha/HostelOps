using HostelMS.Api.Entities.Common;

namespace HostelMS.Api.Entities;

public class HostelNotice : TenantEntity
{
    public Guid HostelId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Type { get; set; } = "General"; // General, Important, Urgent
    public bool IsPinned { get; set; }
    public DateTime PublishDate { get; set; } = DateTime.UtcNow;
    public DateTime? ExpiryDate { get; set; }
    public string? ImageUrl { get; set; } // Base64 data URL for attachment
    public bool IsActive { get; set; } = true;

    // Navigation
    public virtual Hostel? Hostel { get; set; }
}
