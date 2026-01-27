using HostelMS.Api.Entities.Common;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Entities;

public class NotificationTemplate : TenantEntity
{
    public string TemplateCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public NotificationChannel Channel { get; set; }
    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public virtual Tenant? Tenant { get; set; }
}

public class Notification : TenantEntity
{
    public Guid? TemplateId { get; set; }
    public NotificationChannel Channel { get; set; }
    public Guid? UserId { get; set; }
    public Guid? BookingId { get; set; }
    public string Recipient { get; set; } = string.Empty;
    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;
    public string? ReferenceType { get; set; }
    public Guid? ReferenceId { get; set; }
    public NotificationStatus Status { get; set; } = NotificationStatus.Pending;
    public string? ErrorMessage { get; set; }
    public string? ExternalId { get; set; }
    public DateTime? SentAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime? ReadAt { get; set; }
    public string? FailureReason { get; set; }
    public int RetryCount { get; set; }

    public virtual Tenant? Tenant { get; set; }
    public virtual NotificationTemplate? Template { get; set; }
    public virtual User? User { get; set; }
    public virtual Booking? Booking { get; set; }
}
