using HostelMS.Api.Entities.Common;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Entities;

public class ApprovalWorkflow : TenantEntity
{
    public string Name { get; set; } = string.Empty;
    public BookingType BookingType { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;

    public virtual Tenant? Tenant { get; set; }
    public virtual ICollection<ApprovalLevel> Levels { get; set; } = new List<ApprovalLevel>();
}

public class ApprovalLevel : TenantEntity
{
    public Guid WorkflowId { get; set; }
    public int LevelOrder { get; set; }
    public string LevelName { get; set; } = string.Empty;
    public string? ApproverRoleCode { get; set; }
    public Guid? ApproverUserId { get; set; }
    public int EscalationHours { get; set; } = 48;
    public bool IsRequired { get; set; } = true;

    public virtual ApprovalWorkflow? Workflow { get; set; }
    public virtual User? ApproverUser { get; set; }
}

public class ApprovalHistory : TenantEntity
{
    public Guid BookingId { get; set; }
    public Guid? ApprovalLevelId { get; set; }
    public int LevelOrder { get; set; }
    public Guid? ApprovedById { get; set; }
    public ApprovalAction Action { get; set; }
    public string? Comments { get; set; }
    public DateTime ActionAt { get; set; } = DateTime.UtcNow;
    public string? IpAddress { get; set; }

    public virtual Booking? Booking { get; set; }
    public virtual ApprovalLevel? ApprovalLevel { get; set; }
    public virtual User? ApprovedBy { get; set; }
}
