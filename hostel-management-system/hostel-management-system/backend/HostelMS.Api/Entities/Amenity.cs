using HostelMS.Api.Entities.Common;

namespace HostelMS.Api.Entities;

/// <summary>
/// Master list of all available amenities
/// </summary>
public class Amenity : TenantEntity
{
    public string Category { get; set; } = string.Empty;  // Room, Common, Sports, Food, Security, Technology, Health, Services, Outdoor
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;  // Unique code like ROOM_BED, SPORTS_GYM
    public string? Description { get; set; }
    public string? Icon { get; set; }  // Icon name for UI
    public int DisplayOrder { get; set; } = 0;
    public bool IsActive { get; set; } = true;

    public virtual Tenant? Tenant { get; set; }
    public virtual ICollection<HostelAmenity> HostelAmenities { get; set; } = new List<HostelAmenity>();
}

/// <summary>
/// Junction table linking Hostels to their Amenities
/// </summary>
public class HostelAmenity : BaseEntity
{
    public Guid HostelId { get; set; }
    public Guid AmenityId { get; set; }
    public bool IsAvailable { get; set; } = true;
    public string? Notes { get; set; }

    public virtual Hostel? Hostel { get; set; }
    public virtual Amenity? Amenity { get; set; }
}
