using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Services;

/// <summary>
/// Service for hostel-scoped authorization logic.
/// Ensures Wardens and Caretakers can only access their assigned hostels.
/// </summary>
public class HostelAuthorizationService
{
    private readonly HostelDbContext _db;
    private readonly DevAuthContext _authContext;

    public HostelAuthorizationService(HostelDbContext db, DevAuthContext authContext)
    {
        _db = db;
        _authContext = authContext;
    }

    /// <summary>
    /// Check if current user has access to a specific hostel.
    /// - HostelAdmin: Access to ALL hostels
    /// - Warden: Access only to assigned hostel(s) where they are listed as Warden or in HostelWardens
    /// - Caretaker: Access only to assigned hostel where they are listed as Caretaker
    /// </summary>
    public async Task<bool> CanAccessHostelAsync(Guid hostelId)
    {
        var user = await _authContext.GetCurrentUserAsync();
        
        // Admin has access to all hostels
        if (await IsAdminAsync(user))
            return true;

        // Check if user is Warden or Caretaker for this hostel
        var hastel = await _db.Hostels
            .Where(h => h.Id == hostelId)
            .FirstOrDefaultAsync();

        if (hastel == null)
            return false;

        // Check direct Warden assignment
        if (hastel.WardenId == user.Id)
            return true;

        // Check direct Caretaker assignment
        if (hastel.CaretakerId == user.Id)
            return true;

        // Check HostelWardens many-to-many table
        var isHostelWarden = await _db.Set<HostelWarden>()
            .AnyAsync(hw => hw.HostelId == hostelId && hw.UserId == user.Id);

        return isHostelWarden;
    }

    /// <summary>
    /// Get list of hostel IDs that the current user can access.
    /// </summary>
    public async Task<List<Guid>> GetAccessibleHostelIdsAsync()
    {
        var user = await _authContext.GetCurrentUserAsync();
        
        // Admin can access all hostels
        if (await IsAdminAsync(user))
        {
            return await _db.Hostels.Select(h => h.Id).ToListAsync();
        }

        // Get hostels where user is Warden or Caretaker
        var hostelIds = await _db.Hostels
            .Where(h => h.WardenId == user.Id || h.CaretakerId == user.Id)
            .Select(h => h.Id)
            .ToListAsync();

        // Also check HostelWardens junction table
        var additionalHostelIds = await _db.Set<HostelWarden>()
            .Where(hw => hw.UserId == user.Id)
            .Select(hw => hw.HostelId)
            .ToListAsync();

        return hostelIds.Union(additionalHostelIds).Distinct().ToList();
    }

    /// <summary>
    /// Apply hostel-scoped filtering to a booking query.
    /// </summary>
    public async Task<IQueryable<Booking>> ApplyHostelScopeAsync(IQueryable<Booking> query)
    {
        var user = await _authContext.GetCurrentUserAsync();
        
        // Admin sees all bookings
        if (await IsAdminAsync(user))
            return query;

        // Filter by accessible hostels
        var hostelIds = await GetAccessibleHostelIdsAsync();
        return query.Where(b => b.HostelId.HasValue && hostelIds.Contains(b.HostelId.Value));
    }

    /// <summary>
    /// Apply hostel-scoped filtering to a room query.
    /// </summary>
    public async Task<IQueryable<Room>> ApplyHostelScopeAsync(IQueryable<Room> query)
    {
        var user = await _authContext.GetCurrentUserAsync();
        
        // Admin sees all rooms
        if (await IsAdminAsync(user))
            return query;

        // Filter by accessible hostels
        var hostelIds = await GetAccessibleHostelIdsAsync();
        return query.Where(r => hostelIds.Contains(r.HostelId));
    }

    /// <summary>
    /// Check if booking belongs to a hostel the user can access.
    /// Throws UnauthorizedAccessException if not.
    /// </summary>
    public async Task EnsureCanAccessBookingAsync(Guid bookingId)
    {
        var booking = await _db.Bookings
            .Where(b => b.Id == bookingId)
            .Select(b => new { b.HostelId })
            .FirstOrDefaultAsync();

        if (booking == null)
            throw new KeyNotFoundException($"Booking {bookingId} not found");

        if (!booking.HostelId.HasValue || !await CanAccessHostelAsync(booking.HostelId.Value))
            throw new UnauthorizedAccessException($"You do not have access to this booking's hostel");
    }

    /// <summary>
    /// Check if room belongs to a hostel the user can access.
    /// Throws UnauthorizedAccessException if not.
    /// </summary>
    public async Task EnsureCanAccessRoomAsync(Guid roomId)
    {
        var room = await _db.Rooms
            .Where(r => r.Id == roomId)
            .Select(r => new { r.HostelId })
            .FirstOrDefaultAsync();

        if (room == null)
            throw new KeyNotFoundException($"Room {roomId} not found");

        if (!await CanAccessHostelAsync(room.HostelId))
            throw new UnauthorizedAccessException($"You do not have access to this room's hostel");
    }

    /// <summary>
    /// Check if user has HostelAdmin role (or SuperAdmin/TenantAdmin)
    /// </summary>
    private async Task<bool> IsAdminAsync(User user)
    {
        var roles = await _db.UserRoles
            .Where(ur => ur.UserId == user.Id)
            .Include(ur => ur.Role)
            .Select(ur => ur.Role!.Code)
            .ToListAsync();

        return roles.Any(r => r == RoleCodes.HostelAdmin || 
                              r == RoleCodes.SuperAdmin || 
                              r == RoleCodes.TenantAdmin);
    }
}
