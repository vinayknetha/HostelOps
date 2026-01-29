using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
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
            // Always update ImageUrl - allow setting to empty string to clear it
            hostel.ImageUrl = req.ImageUrl;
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

        // GET /api/v1/hostels/{id}/floors
        group.MapGet("/{id:guid}/floors", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            // Get rooms grouped by floor to derive floor information
            var rooms = await db.Rooms
                .Include(r => r.RoomType)
                .Where(r => r.HostelId == id && r.IsActive)
                .ToListAsync();

            // Helper function to determine room type category
            int GetRoomCategory(HostelMS.Api.Entities.Room r) {
                // First check RoomType name for explicit classification
                var typeName = r.RoomType?.Name?.ToLower() ?? "";
                if (typeName.Contains("single")) return 1;
                if (typeName.Contains("double")) return 2;
                if (typeName.Contains("triple") || typeName.Contains("quad") || typeName.Contains("dorm")) return 3;
                
                // Fall back to MaxOccupancy or BedCount
                return r.RoomType?.MaxOccupancy ?? r.BedCount;
            }

            var floorGroups = rooms
                .GroupBy(r => r.Floor ?? 0)
                .OrderBy(g => g.Key)
                .Select((g, idx) => new
                {
                    id = $"{id}-floor-{g.Key}",
                    floorNumber = g.Key,
                    floorName = g.Key == 0 ? "Ground Floor" : $"Floor {g.Key}",
                    totalRooms = g.Count(),
                    singleRooms = g.Count(r => GetRoomCategory(r) == 1),
                    doubleRooms = g.Count(r => GetRoomCategory(r) == 2),
                    tripleRooms = g.Count(r => GetRoomCategory(r) >= 3),
                    specialRooms = new
                    {
                        wardenRoom = g.Any(r => r.IsReservedForWarden),
                        rtRoom = false,
                        sickRoom = false,
                        guestRoom = false,
                        readingRoom = false,
                        commonRoom = false
                    }
                })
                .ToList();

            return Results.Ok(ApiResponse<object>.Ok(floorGroups));
        });

        // GET /api/v1/hostels/{id}/gallery - Get gallery images for a hostel
        group.MapGet("/{id}/gallery", async (string id, HostelDbContext db) =>
        {
            // Try parsing as GUID
            if (!Guid.TryParse(id, out var guidId))
            {
                // Not a valid GUID (demo data uses integer IDs)
                return Results.Ok(ApiResponse<object>.Ok(new List<object>()));
            }

            var hostel = await db.Hostels.FindAsync(guidId);
            if (hostel is null)
            {
                return Results.Ok(ApiResponse<object>.Ok(new List<object>()));
            }

            // Fetch gallery images from HostelGallery table
            var galleryImages = await db.HostelGalleries
                .Where(g => g.HostelId == guidId && g.IsActive)
                .OrderBy(g => g.DisplayOrder)
                .Select(g => new
                {
                    id = g.Id,
                    hostelId = g.HostelId,
                    title = g.Title,
                    description = g.Description,
                    imageUrl = g.ImageData, // Base64 data URL
                    mimeType = g.MimeType,
                    fileName = g.FileName,
                    isPrimary = g.IsPrimary,
                    displayOrder = g.DisplayOrder,
                    caption = g.Title
                })
                .ToListAsync();

            // If no gallery images, include hostel's main image if exists
            if (galleryImages.Count == 0 && !string.IsNullOrEmpty(hostel.ImageUrl))
            {
                return Results.Ok(ApiResponse<object>.Ok(new List<object>
                {
                    new
                    {
                        id = Guid.NewGuid(),
                        hostelId = hostel.Id,
                        title = hostel.Name,
                        description = (string?)null,
                        imageUrl = hostel.ImageUrl,
                        mimeType = "image/jpeg",
                        fileName = (string?)null,
                        isPrimary = true,
                        displayOrder = 0,
                        caption = hostel.Name
                    }
                }));
            }

            return Results.Ok(ApiResponse<object>.Ok(galleryImages));
        });

        // POST /api/v1/hostels/{id}/gallery - Upload gallery image
        group.MapPost("/{id:guid}/gallery", async (Guid id, UploadGalleryImageRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null)
                return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            var tenantId = await auth.GetTenantIdAsync();

            // Validate image data
            if (string.IsNullOrEmpty(req.ImageData))
                return Results.BadRequest(ApiResponse<object>.Error("Image data is required"));

            // Parse base64 to get size (rough estimate)
            var base64Data = req.ImageData.Contains(",") 
                ? req.ImageData.Split(',')[1] 
                : req.ImageData;
            var fileSize = (long)(base64Data.Length * 0.75); // Base64 is ~33% larger than binary

            // Get current max display order
            var maxOrder = await db.HostelGalleries
                .Where(g => g.HostelId == id)
                .MaxAsync(g => (int?)g.DisplayOrder) ?? 0;

            var galleryImage = new HostelGallery
            {
                TenantId = tenantId,
                HostelId = id,
                Title = req.Title ?? "Gallery Image",
                Description = req.Description,
                ImageData = req.ImageData,
                MimeType = req.MimeType ?? "image/jpeg",
                FileName = req.FileName,
                FileSize = fileSize,
                DisplayOrder = maxOrder + 1,
                IsPrimary = req.IsPrimary ?? false,
                IsActive = true
            };

            db.HostelGalleries.Add(galleryImage);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/hostels/{id}/gallery/{galleryImage.Id}", ApiResponse<object>.Ok(new
            {
                id = galleryImage.Id,
                hostelId = galleryImage.HostelId,
                title = galleryImage.Title,
                description = galleryImage.Description,
                imageUrl = galleryImage.ImageData,
                mimeType = galleryImage.MimeType,
                fileName = galleryImage.FileName,
                isPrimary = galleryImage.IsPrimary,
                displayOrder = galleryImage.DisplayOrder
            }));
        });

        // DELETE /api/v1/hostels/{hostelId}/gallery/{imageId} - Delete gallery image
        group.MapDelete("/{hostelId:guid}/gallery/{imageId:guid}", async (Guid hostelId, Guid imageId, HostelDbContext db) =>
        {
            var image = await db.HostelGalleries
                .FirstOrDefaultAsync(g => g.Id == imageId && g.HostelId == hostelId);

            if (image is null)
                return Results.NotFound(ApiResponse<object>.Error("Image not found"));

            db.HostelGalleries.Remove(image);
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok("Image deleted"));
        });

        // GET /api/v1/hostels/{id}/approvers
        group.MapGet("/{id:guid}/approvers", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            // Get approvers from the approval workflow levels
            // First, find an active workflow, then get its levels with approver users
            var approvers = await db.ApprovalLevels
                .Include(al => al.ApproverUser)
                .Include(al => al.Workflow)
                .Where(al => al.Workflow != null && al.Workflow.IsActive && al.ApproverUserId != null)
                .OrderBy(al => al.LevelOrder)
                .Select(al => new
                {
                    approverId = al.ApproverUserId,
                    approvalLevel = al.LevelOrder,
                    levelName = al.LevelName,
                    email = al.ApproverUser != null ? al.ApproverUser.Email : null,
                    firstName = al.ApproverUser != null ? al.ApproverUser.FirstName : null,
                    lastName = al.ApproverUser != null ? al.ApproverUser.LastName : null,
                    fullName = al.ApproverUser != null ? $"{al.ApproverUser.FirstName} {al.ApproverUser.LastName}" : "Unknown",
                    roleCode = al.ApproverRoleCode,
                    isRequired = al.IsRequired
                })
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(approvers));
        });

        return group;
    }
}
