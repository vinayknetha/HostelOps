using HostelMS.Api.Entities.Common;

namespace HostelMS.Api.Entities;

public class Tenant : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Subdomain { get; set; }
    public string? Domain { get; set; }
    public string? LogoUrl { get; set; }
    public string? PrimaryColor { get; set; }
    public string? SecondaryColor { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public string? Address { get; set; }
    public bool IsActive { get; set; } = true;

    // Navigation properties
    public virtual ICollection<User> Users { get; set; } = new List<User>();
    public virtual ICollection<Hostel> Hostels { get; set; } = new List<Hostel>();
    public virtual ICollection<SystemConfiguration> Configurations { get; set; } = new List<SystemConfiguration>();
}

public class SystemConfiguration : TenantEntity
{
    public string ConfigKey { get; set; } = string.Empty;
    public string? ConfigValue { get; set; }
    public string ConfigType { get; set; } = "String";
    public string? Category { get; set; }
    public string? Description { get; set; }
    public bool IsEncrypted { get; set; }

    public virtual Tenant? Tenant { get; set; }
}
