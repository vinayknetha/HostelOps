using HostelMS.Api.Entities.Common;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Entities;

public class Guest : TenantEntity
{
    public string FirstName { get; set; } = string.Empty;
    public string? LastName { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? AlternatePhone { get; set; }
    public string? Gender { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public string? IdProofType { get; set; }  // Store as string since DB values don't match enum names
    public string? IdProofNumber { get; set; }
    public string? IdProofImageUrl { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? State { get; set; }
    public string Country { get; set; } = "India";
    public string? PinCode { get; set; }
    public string? Organization { get; set; }
    public string? Designation { get; set; }

    public string FullName => $"{FirstName} {LastName}".Trim();

    public virtual Tenant? Tenant { get; set; }
    public virtual ICollection<Booking> PrimaryBookings { get; set; } = new List<Booking>();
    public virtual ICollection<BookingGuest> BookingGuests { get; set; } = new List<BookingGuest>();
}
