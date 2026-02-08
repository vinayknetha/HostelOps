using HostelMS.Api.Entities.Common;

namespace HostelMS.Api.Entities;

/// <summary>
/// Junction table for many-to-many Hostel ↔ User (Warden) relationship.
/// Supports multiple wardens per hostel (e.g., MBH-2 block wardens).
/// </summary>
public class HostelWarden : BaseEntity
{
    public Guid HostelId { get; set; }
    public Guid UserId { get; set; }

    /// <summary>
    /// Role label: "Warden", "Block A", "Block B", "Block C&amp;F", "Block D&amp;E", "Block G", etc.
    /// </summary>
    public string Role { get; set; } = "Warden";

    /// <summary>
    /// Marks the primary/senior warden for a hostel.
    /// </summary>
    public bool IsPrimary { get; set; }

    public virtual Hostel? Hostel { get; set; }
    public virtual User? User { get; set; }
}
