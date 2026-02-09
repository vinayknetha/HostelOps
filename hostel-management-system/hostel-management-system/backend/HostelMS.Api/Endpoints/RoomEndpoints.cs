using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;
using HostelMS.Api.Services;

namespace HostelMS.Api.Endpoints;

public static class RoomEndpoints
{
    public static RouteGroupBuilder MapRoomEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/rooms
        group.MapGet("/", async (HostelDbContext db, HostelAuthorizationService hostelAuth, [AsParameters] PaginationParams p, Guid? hostelId, string? status) =>
        {
            var query = db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .AsQueryable();

            // Apply hostel-scoped filtering (Warden/Caretaker see only their hostels)
            query = await hostelAuth.ApplyHostelScopeAsync(query);

            if (hostelId.HasValue)
                query = query.Where(r => r.HostelId == hostelId);

            if (!string.IsNullOrEmpty(status) && Enum.TryParse<RoomStatus>(status, true, out var statusEnum))
                query = query.Where(r => r.Status == statusEnum);

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(r => r.RoomNumber.Contains(p.Search) ||
                    (r.Block != null && r.Block.Contains(p.Search)));

            query = query.OrderBy(r => r.RoomNumber);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(r => r.ToDto()), pagination = result.Pagination });
        }).AllowAnonymous();

        // GET /api/v1/rooms/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .FirstOrDefaultAsync(r => r.Id == id);

            return room is null
                ? Results.NotFound(ApiResponse<object>.Error("Room not found"))
                : Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        }).AllowAnonymous();

        // POST /api/v1/rooms
        group.MapPost("/", async (CreateRoomRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var room = req.ToEntity(tenantId);

            db.Rooms.Add(room);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/rooms/{room.Id}", ApiResponse<object>.Ok(room.ToDto()));
        });

        // PUT /api/v1/rooms/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateRoomRequest req, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            if (req.RoomTypeId.HasValue) room.RoomTypeId = req.RoomTypeId.Value;
            if (req.RoomNumber != null) room.RoomNumber = req.RoomNumber;
            if (req.Floor != null) room.Floor = req.Floor;
            if (req.Block != null) room.Block = req.Block;
            if (req.Description != null) room.Description = req.Description;
            if (req.ImageUrl != null) room.ImageUrl = req.ImageUrl;
            if (req.BedCount.HasValue) room.BedCount = req.BedCount.Value;
            if (req.DailyRate.HasValue) room.DailyRate = req.DailyRate.Value;
            if (req.Amenities != null) room.Amenities = req.Amenities;
            if (req.Notes != null) room.Notes = req.Notes;
            if (req.IsReservedForWarden.HasValue) room.IsReservedForWarden = req.IsReservedForWarden.Value;
            if (req.IsActive.HasValue) room.IsActive = req.IsActive.Value;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        });

        // DELETE /api/v1/rooms/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            db.Rooms.Remove(room);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        // POST /api/v1/rooms/availability/check
        group.MapPost("/availability/check", async (CheckAvailabilityRequest req, HostelDbContext db) =>
        {
            var query = db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .Where(r => r.IsActive && r.Status == RoomStatus.Available);

            if (req.HostelId.HasValue)
                query = query.Where(r => r.HostelId == req.HostelId);

            query = query.Where(r => (r.BedCount - r.CurrentOccupancy) >= req.NumberOfBeds);

            var availableRooms = await query.ToListAsync();

            // Check for date conflicts in booking rooms
            var conflictingRoomIds = await db.BookingRooms
                .Where(br => br.Status != BookingRoomStatus.Cancelled && br.Status != BookingRoomStatus.Vacated)
                .Where(br => br.CheckInDate < req.CheckOutDate && br.CheckOutDate > req.CheckInDate)
                .Select(br => br.RoomId)
                .Distinct()
                .ToListAsync();

            var result = availableRooms
                .Where(r => !conflictingRoomIds.Contains(r.Id))
                .Select(r => r.ToDto());

            return Results.Ok(ApiResponse<object>.Ok(result));
        }).AllowAnonymous();

        // POST /api/v1/rooms/{id}/block
        group.MapPost("/{id:guid}/block", async (Guid id, BlockRoomRequest req, HostelDbContext db, DevAuthContext auth, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            var userId = await auth.GetUserIdAsync();
            var tenantId = await auth.GetTenantIdAsync();

            room.Status = RoomStatus.Blocked;
            room.Notes = req.Reason;

            // Create availability records for the blocked period
            for (var date = req.StartDate.Date; date <= req.EndDate.Date; date = date.AddDays(1))
            {
                var availability = new RoomAvailability
                {
                    TenantId = tenantId,
                    RoomId = id,
                    Date = date,
                    Status = AvailabilityStatus.Blocked,
                    BlockReason = req.Reason,
                    BlockedBy = userId
                };
                db.RoomAvailabilities.Add(availability);
            }

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        })
        .RequireAuthorization("CanUpdateRoomStatus");

        // POST /api/v1/rooms/{id}/unblock
        group.MapPost("/{id:guid}/unblock", async (Guid id, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            room.Status = RoomStatus.Available;
            room.Notes = null;

            // Remove future blocked availability records
            var blockedRecords = await db.RoomAvailabilities
                .Where(ra => ra.RoomId == id && ra.Status == AvailabilityStatus.Blocked && ra.Date >= DateTime.UtcNow.Date)
                .ToListAsync();

            db.RoomAvailabilities.RemoveRange(blockedRecords);
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        })
        .RequireAuthorization("CanUpdateRoomStatus");

        // PUT /api/v1/rooms/{id}/amenities
        group.MapPut("/{id:guid}/amenities", async (Guid id, UpdateRoomAmenitiesRequest req, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .FirstOrDefaultAsync(r => r.Id == id);
            
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            // Convert array to JSON string for storage
            room.Amenities = req.Amenities != null && req.Amenities.Count > 0 
                ? System.Text.Json.JsonSerializer.Serialize(req.Amenities) 
                : null;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        });

        // GET /api/v1/rooms/types
        group.MapGet("/types", async (HostelDbContext db) =>
        {
            var types = await db.RoomTypes.Where(rt => rt.IsActive).ToListAsync();
            return Results.Ok(ApiResponse<object>.Ok(types.Select(rt => rt.ToDto())));
        }).AllowAnonymous();

        // POST /api/v1/rooms/types
        group.MapPost("/types", async (CreateRoomTypeRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var roomType = req.ToEntity(tenantId);

            db.RoomTypes.Add(roomType);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/rooms/types/{roomType.Id}", ApiResponse<object>.Ok(roomType.ToDto()));
        });

        return group;
    }
}
