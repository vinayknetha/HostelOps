using HostelMS.Api.Entities.Common;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Entities;

public class AuditLog
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? TenantId { get; set; }
    public Guid? UserId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public string? OldValues { get; set; }
    public string? NewValues { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}

public class WebsiteSection : TenantEntity
{
    public string SectionKey { get; set; } = string.Empty;
    public string? Title { get; set; }
    public string? Content { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsVisible { get; set; } = true;
}

public class GalleryImage : TenantEntity
{
    public string? Category { get; set; }
    public string? Title { get; set; }
    public string? Description { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public string? ThumbnailUrl { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Banner : TenantEntity
{
    public string? Title { get; set; }
    public string? Subtitle { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public string? ButtonText { get; set; }
    public string? ButtonUrl { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
}

public class Facility : TenantEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconClass { get; set; }
    public string? ImageUrl { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class ContactPoint : TenantEntity
{
    public string Title { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Designation { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? ImageUrl { get; set; }
    public Guid? HostelId { get; set; }
    public string? OfficeLocation { get; set; }
    public string? OfficeHours { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public Hostel? Hostel { get; set; }
}

public class ImpersonationSession : BaseEntity
{
    public Guid AdminUserId { get; set; }
    public Guid TargetUserId { get; set; }
    public Guid? TargetTenantId { get; set; }
    public ImpersonationMode Mode { get; set; }
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public string? EndReason { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }

    public bool IsActive => EndedAt == null && ExpiresAt > DateTime.UtcNow;

    public virtual User? AdminUser { get; set; }
    public virtual User? TargetUser { get; set; }
    public virtual Tenant? TargetTenant { get; set; }
}
