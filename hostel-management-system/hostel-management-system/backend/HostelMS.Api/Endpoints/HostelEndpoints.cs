using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class HostelEndpoints
{
    public static RouteGroupBuilder MapHostelEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/hostels
        group.MapGet("/", async (HostelDbContext db, [AsParameters] PaginationParams p, string? type) =>
        {
            var query = db.Hostels
                .Include(h => h.Warden)
                .Include(h => h.Caretaker)
                .AsQueryable();

            if (!string.IsNullOrEmpty(type) && Enum.TryParse<HostelType>(type, true, out var typeEnum))
                query = query.Where(h => h.Type == typeEnum);

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(h => h.Name.Contains(p.Search) || h.Code.Contains(p.Search));

            query = query.OrderBy(h => h.Name);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(h => h.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/hostels/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels
                .Include(h => h.Warden)
                .Include(h => h.Caretaker)
                .Include(h => h.Rooms)
                .FirstOrDefaultAsync(h => h.Id == id);

            return hostel is null
                ? Results.NotFound(ApiResponse<object>.Error("Hostel not found"))
                : Results.Ok(ApiResponse<object>.Ok(hostel.ToDto()));
        });

        // POST /api/v1/hostels
        group.MapPost("/", async (CreateHostelRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            // Check for existing hostel with same code
            var existing = await db.Hostels.FirstOrDefaultAsync(h => h.Code == req.Code);
            if (existing != null)
                return Results.BadRequest(ApiResponse<object>.Error("Hostel with this code already exists"));

            var hostel = req.ToEntity(tenantId);
            db.Hostels.Add(hostel);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/hostels/{hostel.Id}", ApiResponse<object>.Ok(hostel.ToDto()));
        });

        // PUT /api/v1/hostels/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateHostelRequest req, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            if (req.Name != null) hostel.Name = req.Name;
            if (req.Type.HasValue) hostel.Type = req.Type.Value;
            if (req.Description != null) hostel.Description = req.Description;
            if (req.Address != null) hostel.Address = req.Address;
            if (req.ImageUrl != null) hostel.ImageUrl = req.ImageUrl;
            if (req.TotalRooms.HasValue) hostel.TotalRooms = req.TotalRooms.Value;
            if (req.TotalBeds.HasValue) hostel.TotalBeds = req.TotalBeds.Value;
            if (req.WardenId.HasValue) hostel.WardenId = req.WardenId;
            if (req.CaretakerId.HasValue) hostel.CaretakerId = req.CaretakerId;
            if (req.ContactPhone != null) hostel.ContactPhone = req.ContactPhone;
            if (req.ContactEmail != null) hostel.ContactEmail = req.ContactEmail;
            if (req.Latitude.HasValue) hostel.Latitude = req.Latitude;
            if (req.Longitude.HasValue) hostel.Longitude = req.Longitude;
            if (req.IsActive.HasValue) hostel.IsActive = req.IsActive.Value;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(hostel.ToDto()));
        });

        // DELETE /api/v1/hostels/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            db.Hostels.Remove(hostel);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        // GET /api/v1/hostels/{id}/statistics
        group.MapGet("/{id:guid}/statistics", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            var rooms = await db.Rooms.Where(r => r.HostelId == id).ToListAsync();
            var bookings = await db.Bookings.Where(b => b.HostelId == id).ToListAsync();

            var stats = new
            {
                hostelId = id,
                hostelName = hostel.Name,
                totalRooms = rooms.Count,
                availableRooms = rooms.Count(r => r.Status == RoomStatus.Available),
                occupiedRooms = rooms.Count(r => r.Status == RoomStatus.Occupied),
                maintenanceRooms = rooms.Count(r => r.Status == RoomStatus.Maintenance),
                totalBeds = rooms.Sum(r => r.BedCount),
                occupiedBeds = rooms.Sum(r => r.CurrentOccupancy),
                occupancyRate = rooms.Sum(r => r.BedCount) > 0
                    ? Math.Round((double)rooms.Sum(r => r.CurrentOccupancy) / rooms.Sum(r => r.BedCount) * 100, 2)
                    : 0,
                activeBookings = bookings.Count(b => b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.CheckedIn),
                pendingBookings = bookings.Count(b => b.Status == BookingStatus.Pending || b.Status == BookingStatus.PendingApproval)
            };

            return Results.Ok(ApiResponse<object>.Ok(stats));
        });

        return group;
    }
}
