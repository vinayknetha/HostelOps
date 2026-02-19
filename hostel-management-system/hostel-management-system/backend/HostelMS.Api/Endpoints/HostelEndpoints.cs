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
                .Include(h => h.Convener)
                .Include(h => h.HostelWardens).ThenInclude(hw => hw.User)
                .AsQueryable();

            if (!string.IsNullOrEmpty(type) && Enum.TryParse<HostelType>(type, true, out var typeEnum))
                query = query.Where(h => h.Type == typeEnum);

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(h => h.Name.Contains(p.Search) || h.Code.Contains(p.Search));

            query = query.OrderBy(h => h.Name);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(h => h.ToDto()), pagination = result.Pagination });
        }).AllowAnonymous();

        // GET /api/v1/hostels/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels
                .Include(h => h.Warden)
                .Include(h => h.Caretaker)
                .Include(h => h.Convener)
                .Include(h => h.HostelWardens).ThenInclude(hw => hw.User)
                .Include(h => h.Rooms)
                .FirstOrDefaultAsync(h => h.Id == id);

            return hostel is null
                ? Results.NotFound(ApiResponse<object>.Error("Hostel not found"))
                : Results.Ok(ApiResponse<object>.Ok(hostel.ToDto()));
        }).AllowAnonymous();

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
        })
        .RequireAuthorization("CanManageHostels");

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
            if (req.ConvenerId.HasValue) hostel.ConvenerId = req.ConvenerId;
            if (req.Campus.HasValue) hostel.Campus = req.Campus;
            if (req.ContactPhone != null) hostel.ContactPhone = req.ContactPhone;
            if (req.ContactEmail != null) hostel.ContactEmail = req.ContactEmail;
            if (req.Latitude.HasValue) hostel.Latitude = req.Latitude;
            if (req.Longitude.HasValue) hostel.Longitude = req.Longitude;
            if (req.IsActive.HasValue) hostel.IsActive = req.IsActive.Value;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(hostel.ToDto()));
        })
        .RequireAuthorization("CanManageHostels");

        // DELETE /api/v1/hostels/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            db.Hostels.Remove(hostel);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        })
        .RequireAuthorization("CanManageHostels");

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
        }).AllowAnonymous();

        // GET /api/v1/hostels/{id}/floors
        group.MapGet("/{id:guid}/floors", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            var floors = await db.HostelFloors
                .Where(f => f.HostelId == id && f.IsActive)
                .OrderBy(f => f.DisplayOrder)
                .ThenBy(f => f.FloorNumber)
                .Select(f => new
                {
                    id = f.Id,
                    hostelId = f.HostelId,
                    floorNumber = f.FloorNumber,
                    floorName = f.FloorName,
                    displayOrder = f.DisplayOrder,
                    isActive = f.IsActive
                })
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(floors));
        }).AllowAnonymous();

        // POST /api/v1/hostels/{id}/floors - Bulk save floors
        group.MapPost("/{id:guid}/floors", async (Guid id, SaveFloorsRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            var tenantId = await auth.GetTenantIdAsync();

            // Get existing floors for this hostel
            var existingFloors = await db.HostelFloors
                .Where(f => f.HostelId == id)
                .ToListAsync();

            var incomingIds = req.Floors
                .Where(f => f.Id.HasValue && f.Id.Value != Guid.Empty)
                .Select(f => f.Id!.Value)
                .ToHashSet();

            // Delete floors that are no longer in the request
            var toDelete = existingFloors.Where(f => !incomingIds.Contains(f.Id)).ToList();
            db.HostelFloors.RemoveRange(toDelete);

            // Add or update floors
            for (int i = 0; i < req.Floors.Count; i++)
            {
                var item = req.Floors[i];
                var existing = item.Id.HasValue && item.Id.Value != Guid.Empty
                    ? existingFloors.FirstOrDefault(f => f.Id == item.Id.Value)
                    : null;

                if (existing != null)
                {
                    // Update
                    existing.FloorNumber = item.FloorNumber;
                    existing.FloorName = item.FloorName;
                    existing.DisplayOrder = i;
                }
                else
                {
                    // Add new
                    db.HostelFloors.Add(new HostelFloor
                    {
                        TenantId = tenantId,
                        HostelId = id,
                        FloorNumber = item.FloorNumber,
                        FloorName = item.FloorName,
                        DisplayOrder = i,
                        IsActive = true
                    });
                }
            }

            await db.SaveChangesAsync();

            // Return the saved floors
            var savedFloors = await db.HostelFloors
                .Where(f => f.HostelId == id && f.IsActive)
                .OrderBy(f => f.DisplayOrder)
                .Select(f => new
                {
                    id = f.Id,
                    hostelId = f.HostelId,
                    floorNumber = f.FloorNumber,
                    floorName = f.FloorName,
                    displayOrder = f.DisplayOrder,
                    isActive = f.IsActive
                })
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(savedFloors));
        });

        // DELETE /api/v1/hostels/{hostelId}/floors/{floorId}
        group.MapDelete("/{hostelId:guid}/floors/{floorId:guid}", async (Guid hostelId, Guid floorId, HostelDbContext db) =>
        {
            var floor = await db.HostelFloors
                .FirstOrDefaultAsync(f => f.Id == floorId && f.HostelId == hostelId);

            if (floor is null)
                return Results.NotFound(ApiResponse<object>.Error("Floor not found"));

            db.HostelFloors.Remove(floor);
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok("Floor deleted"));
        });

        // GET /api/v1/hostels/{id}/buildings-with-floors — Buildings + nested floors
        group.MapGet("/{id:guid}/buildings-with-floors", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null) return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            using var conn = db.Database.GetDbConnection();
            await conn.OpenAsync();

            // Query buildings
            var buildings = new List<Dictionary<string, object?>>();
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = @"
                    SELECT b.*,
                        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalrooms,
                        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalbeds
                    FROM buildings b
                    WHERE b.hostelid = @hostelId AND b.isactive = true
                    ORDER BY b.displayorder, b.buildingname";
                var p1 = cmd.CreateParameter(); p1.ParameterName = "@hostelId"; p1.Value = id; cmd.Parameters.Add(p1);

                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    var row = new Dictionary<string, object?>();
                    for (int i = 0; i < reader.FieldCount; i++)
                        row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
                    buildings.Add(row);
                }
            }

            // Query floors
            var floorsByBuilding = new Dictionary<string, List<object>>();
            using (var cmd = conn.CreateCommand())
            {
                cmd.CommandText = @"
                    SELECT f.*,
                        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = f.buildingid AND r.floornumber = f.floornumber AND r.isactive = true), 0) AS actual_roomcount,
                        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = f.buildingid AND r.floornumber = f.floornumber AND r.isactive = true), 0) AS actual_bedcount
                    FROM hostelfloors f
                    JOIN buildings b ON f.buildingid = b.buildingid
                    WHERE f.hostelid = @hostelId AND f.isactive = true
                    ORDER BY f.displayorder, f.floornumber";
                var p1 = cmd.CreateParameter(); p1.ParameterName = "@hostelId"; p1.Value = id; cmd.Parameters.Add(p1);

                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    var bid = reader["buildingid"]?.ToString() ?? "";
                    if (!floorsByBuilding.ContainsKey(bid))
                        floorsByBuilding[bid] = new List<object>();
                    floorsByBuilding[bid].Add(new
                    {
                        id = reader["id"],
                        buildingId = reader["buildingid"],
                        floorNumber = Convert.ToInt32(reader["floornumber"]),
                        floorName = reader["floorname"]?.ToString() ?? "",
                        roomCount = Convert.ToInt32(reader["actual_roomcount"]),
                        bedCount = Convert.ToInt32(reader["actual_bedcount"]),
                        displayOrder = Convert.ToInt32(reader["displayorder"]),
                        isActive = Convert.ToBoolean(reader["isactive"])
                    });
                }
            }

            var result = buildings.Select(b =>
            {
                var bid = b.GetValueOrDefault("buildingid")?.ToString() ?? "";
                var floors = floorsByBuilding.GetValueOrDefault(bid, new List<object>());
                return new
                {
                    id = b.GetValueOrDefault("buildingid"),
                    hostelId = b.GetValueOrDefault("hostelid"),
                    buildingName = b.GetValueOrDefault("buildingname")?.ToString() ?? "",
                    buildingCode = b.GetValueOrDefault("buildingcode")?.ToString() ?? "",
                    description = b.GetValueOrDefault("description")?.ToString(),
                    buildingType = b.GetValueOrDefault("buildingtype")?.ToString(),
                    yearEstablished = b.GetValueOrDefault("yearestablished"),
                    totalRooms = Convert.ToInt32(b.GetValueOrDefault("totalrooms") ?? 0),
                    totalBeds = Convert.ToInt32(b.GetValueOrDefault("totalbeds") ?? 0),
                    roomTypeInfo = b.GetValueOrDefault("roomtypeinfo")?.ToString() ?? "",
                    floorCount = floors.Count,
                    displayOrder = Convert.ToInt32(b.GetValueOrDefault("displayorder") ?? 0),
                    isActive = Convert.ToBoolean(b.GetValueOrDefault("isactive") ?? true),
                    floors
                };
            }).ToList();

            return Results.Ok(ApiResponse<object>.Ok(result));
        }).AllowAnonymous();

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
        }).AllowAnonymous();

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

        // === NOTICES ENDPOINTS ===

        // GET /api/v1/hostels/{id}/notices
        group.MapGet("/{id:guid}/notices", async (Guid id, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null)
                return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            var notices = await db.HostelNotices
                .Where(n => n.HostelId == id && n.IsActive)
                .OrderByDescending(n => n.IsPinned)
                .ThenByDescending(n => n.PublishDate)
                .Select(n => new
                {
                    n.Id,
                    n.HostelId,
                    n.Title,
                    n.Content,
                    n.Type,
                    n.IsPinned,
                    PublishDate = n.PublishDate.ToString("yyyy-MM-dd"),
                    ExpiryDate = n.ExpiryDate.HasValue ? n.ExpiryDate.Value.ToString("yyyy-MM-dd") : null,
                    n.ImageUrl,
                    n.CreatedAt
                })
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(notices));
        }).AllowAnonymous();

        // POST /api/v1/hostels/{id}/notices
        group.MapPost("/{id:guid}/notices", async (Guid id, CreateNoticeRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var hostel = await db.Hostels.FindAsync(id);
            if (hostel is null)
                return Results.NotFound(ApiResponse<object>.Error("Hostel not found"));

            var tenantId = await auth.GetTenantIdAsync();

            DateTime publishDate = DateTime.UtcNow;
            if (!string.IsNullOrEmpty(req.PublishDate) && DateTime.TryParse(req.PublishDate, out var parsed))
                publishDate = DateTime.SpecifyKind(parsed, DateTimeKind.Utc);

            DateTime? expiryDate = null;
            if (!string.IsNullOrEmpty(req.ExpiryDate) && DateTime.TryParse(req.ExpiryDate, out var expParsed))
                expiryDate = DateTime.SpecifyKind(expParsed, DateTimeKind.Utc);

            var notice = new HostelNotice
            {
                TenantId = tenantId,
                HostelId = id,
                Title = req.Title,
                Content = req.Content,
                Type = req.Type ?? "General",
                IsPinned = req.IsPinned ?? false,
                PublishDate = publishDate,
                ExpiryDate = expiryDate,
                ImageUrl = req.ImageUrl,
                IsActive = true
            };

            db.HostelNotices.Add(notice);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/hostels/{id}/notices/{notice.Id}", ApiResponse<object>.Ok(new
            {
                notice.Id,
                notice.HostelId,
                notice.Title,
                notice.Content,
                notice.Type,
                notice.IsPinned,
                PublishDate = notice.PublishDate.ToString("yyyy-MM-dd"),
                ExpiryDate = notice.ExpiryDate?.ToString("yyyy-MM-dd"),
                notice.ImageUrl,
                notice.CreatedAt
            }));
        });

        // PUT /api/v1/hostels/{hostelId}/notices/{noticeId}
        group.MapPut("/{hostelId:guid}/notices/{noticeId:guid}", async (Guid hostelId, Guid noticeId, UpdateNoticeRequest req, HostelDbContext db) =>
        {
            var notice = await db.HostelNotices
                .FirstOrDefaultAsync(n => n.Id == noticeId && n.HostelId == hostelId);

            if (notice is null)
                return Results.NotFound(ApiResponse<object>.Error("Notice not found"));

            if (req.Title != null) notice.Title = req.Title;
            if (req.Content != null) notice.Content = req.Content;
            if (req.Type != null) notice.Type = req.Type;
            if (req.IsPinned.HasValue) notice.IsPinned = req.IsPinned.Value;
            if (req.ImageUrl != null) notice.ImageUrl = req.ImageUrl.Length > 0 ? req.ImageUrl : null;

            if (!string.IsNullOrEmpty(req.PublishDate) && DateTime.TryParse(req.PublishDate, out var parsed))
                notice.PublishDate = DateTime.SpecifyKind(parsed, DateTimeKind.Utc);

            if (req.ExpiryDate != null)
            {
                if (req.ExpiryDate.Length > 0 && DateTime.TryParse(req.ExpiryDate, out var expParsed))
                    notice.ExpiryDate = DateTime.SpecifyKind(expParsed, DateTimeKind.Utc);
                else
                    notice.ExpiryDate = null;
            }

            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                notice.Id,
                notice.HostelId,
                notice.Title,
                notice.Content,
                notice.Type,
                notice.IsPinned,
                PublishDate = notice.PublishDate.ToString("yyyy-MM-dd"),
                ExpiryDate = notice.ExpiryDate?.ToString("yyyy-MM-dd"),
                notice.ImageUrl,
                notice.CreatedAt
            }));
        });

        // DELETE /api/v1/hostels/{hostelId}/notices/{noticeId}
        group.MapDelete("/{hostelId:guid}/notices/{noticeId:guid}", async (Guid hostelId, Guid noticeId, HostelDbContext db) =>
        {
            var notice = await db.HostelNotices
                .FirstOrDefaultAsync(n => n.Id == noticeId && n.HostelId == hostelId);

            if (notice is null)
                return Results.NotFound(ApiResponse<object>.Error("Notice not found"));

            db.HostelNotices.Remove(notice);
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok("Notice deleted"));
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
        }).AllowAnonymous();

        return group;
    }
}
