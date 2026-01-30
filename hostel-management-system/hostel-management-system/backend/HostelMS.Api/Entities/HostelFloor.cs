using HostelMS.Api.Entities.Common;

namespace HostelMS.Api.Entities;

public class HostelFloor : TenantEntity
{
    public Guid HostelId { get; set; }
    public int FloorNumber { get; set; }
    public string FloorName { get; set; } = string.Empty;
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;

    // Navigation
    public virtual Hostel? Hostel { get; set; }
}
