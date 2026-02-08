using HostelMS.Api.Entities.Common;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Entities;

public class Hostel : TenantEntity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public HostelType Type { get; set; }
    public string? Description { get; set; }
    public string? Address { get; set; }
    public string? ImageUrl { get; set; }
    public int TotalRooms { get; set; }
    public int TotalBeds { get; set; }
    public Guid? WardenId { get; set; }
    public Guid? CaretakerId { get; set; }
    public Guid? ConvenerId { get; set; }
    public Campus? Campus { get; set; }
    public string? ContactPhone { get; set; }
    public string? ContactEmail { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public bool IsActive { get; set; } = true;

    public virtual Tenant? Tenant { get; set; }
    public virtual User? Warden { get; set; }
    public virtual User? Caretaker { get; set; }
    public virtual User? Convener { get; set; }
    public virtual ICollection<Room> Rooms { get; set; } = new List<Room>();
    public virtual ICollection<Booking> Bookings { get; set; } = new List<Booking>();
    public virtual ICollection<HostelAmenity> HostelAmenities { get; set; } = new List<HostelAmenity>();
    public virtual ICollection<HostelFloor> Floors { get; set; } = new List<HostelFloor>();
    public virtual ICollection<HostelWarden> HostelWardens { get; set; } = new List<HostelWarden>();
}

public class RoomType : TenantEntity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int MaxOccupancy { get; set; } = 1;
    public decimal? BasePrice { get; set; }
    public string? Amenities { get; set; }
    public bool IsActive { get; set; } = true;

    public virtual Tenant? Tenant { get; set; }
    public virtual ICollection<Room> Rooms { get; set; } = new List<Room>();
    public virtual ICollection<RoomTariff> RoomTariffs { get; set; } = new List<RoomTariff>();
}

public class Room : TenantEntity
{
    public Guid HostelId { get; set; }
    public Guid RoomTypeId { get; set; }
    public string RoomNumber { get; set; } = string.Empty;
    public int? Floor { get; set; }  // DB column floornumber is integer
    public string? Block { get; set; }
    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public int BedCount { get; set; } = 1;
    public decimal? DailyRate { get; set; }
    public int CurrentOccupancy { get; set; }
    public RoomStatus Status { get; set; } = RoomStatus.Available;
    public string? Amenities { get; set; }
    public string? Notes { get; set; }
    public bool IsReservedForWarden { get; set; }
    public bool IsActive { get; set; } = true;

    public virtual Tenant? Tenant { get; set; }
    public virtual Hostel? Hostel { get; set; }
    public virtual RoomType? RoomType { get; set; }
    public virtual ICollection<RoomAvailability> Availabilities { get; set; } = new List<RoomAvailability>();
    public virtual ICollection<BookingRoom> BookingRooms { get; set; } = new List<BookingRoom>();
}

public class RoomTariff : TenantEntity
{
    public Guid RoomTypeId { get; set; }
    public string TariffName { get; set; } = string.Empty;
    public TariffType TariffType { get; set; }
    public decimal PricePerNight { get; set; }
    public decimal? WeeklyRate { get; set; }
    public decimal? MonthlyRate { get; set; }
    public DateTime ValidFrom { get; set; }
    public DateTime? ValidTo { get; set; }
    public string? Description { get; set; }
    public string? ApplicableFor { get; set; }
    public bool IsDefault { get; set; }
    public bool IsActive { get; set; } = true;

    public virtual Tenant? Tenant { get; set; }
    public virtual RoomType? RoomType { get; set; }
}

public class RoomAvailability : TenantEntity
{
    public Guid RoomId { get; set; }
    public DateTime Date { get; set; }
    public AvailabilityStatus Status { get; set; } = AvailabilityStatus.Available;
    public Guid? BookingId { get; set; }
    public string? BlockReason { get; set; }
    public Guid? BlockedBy { get; set; }

    public virtual Room? Room { get; set; }
    public virtual Booking? Booking { get; set; }
}
