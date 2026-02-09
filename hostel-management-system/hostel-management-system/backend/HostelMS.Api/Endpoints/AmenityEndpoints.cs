using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;

namespace HostelMS.Api.Endpoints;

public static class AmenityEndpoints
{
    public static void MapAmenityEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/amenities").WithTags("Amenities");

        // GET all amenities (grouped by category)
        group.MapGet("/", async (HostelDbContext db) =>
        {
            var amenities = await db.Amenities
                .Where(a => a.IsActive)
                .OrderBy(a => a.Category)
                .ThenBy(a => a.DisplayOrder)
                .ThenBy(a => a.Name)
                .ToListAsync();

            var grouped = amenities
                .GroupBy(a => a.Category)
                .Select(g => new
                {
                    Category = g.Key,
                    Amenities = g.Select(a => new
                    {
                        a.Id,
                        a.Code,
                        a.Name,
                        a.Description,
                        a.Icon,
                        a.DisplayOrder,
                        a.IsActive
                    }).ToList()
                })
                .ToList();

            return Results.Ok(new { success = true, data = grouped });
        }).AllowAnonymous();

        // GET flat list of all amenities
        group.MapGet("/all", async (HostelDbContext db) =>
        {
            var amenities = await db.Amenities
                .Where(a => a.IsActive)
                .OrderBy(a => a.Category)
                .ThenBy(a => a.DisplayOrder)
                .Select(a => new
                {
                    a.Id,
                    a.Category,
                    a.Code,
                    a.Name,
                    a.Description,
                    a.Icon,
                    a.DisplayOrder,
                    a.IsActive
                })
                .ToListAsync();

            return Results.Ok(new { success = true, data = amenities });
        }).AllowAnonymous();

        // GET amenities by category
        group.MapGet("/category/{category}", async (string category, HostelDbContext db) =>
        {
            var amenities = await db.Amenities
                .Where(a => a.Category.ToLower() == category.ToLower() && a.IsActive)
                .OrderBy(a => a.DisplayOrder)
                .Select(a => new
                {
                    a.Id,
                    a.Code,
                    a.Name,
                    a.Description,
                    a.Icon,
                    a.DisplayOrder
                })
                .ToListAsync();

            return Results.Ok(new { success = true, data = amenities });
        }).AllowAnonymous();

        // GET amenities for a specific hostel
        group.MapGet("/hostel/{hostelId:guid}", async (Guid hostelId, HostelDbContext db) =>
        {
            var hostelAmenities = await db.HostelAmenities
                .Where(ha => ha.HostelId == hostelId && ha.IsAvailable)
                .Include(ha => ha.Amenity)
                .Where(ha => ha.Amenity != null && ha.Amenity.IsActive)
                .Select(ha => new
                {
                    ha.Amenity!.Id,
                    ha.Amenity.Category,
                    ha.Amenity.Code,
                    ha.Amenity.Name,
                    ha.Amenity.Description,
                    ha.Amenity.Icon,
                    ha.Notes
                })
                .ToListAsync();

            var grouped = hostelAmenities
                .GroupBy(a => a.Category)
                .Select(g => new
                {
                    Category = g.Key,
                    Amenities = g.Select(a => new
                    {
                        a.Id,
                        a.Code,
                        a.Name,
                        a.Description,
                        a.Icon,
                        a.Notes
                    }).ToList()
                })
                .ToList();

            return Results.Ok(new { success = true, data = grouped });
        }).AllowAnonymous();

        // GET all categories
        group.MapGet("/categories", async (HostelDbContext db) =>
        {
            var categories = await db.Amenities
                .Where(a => a.IsActive)
                .Select(a => a.Category)
                .Distinct()
                .OrderBy(c => c)
                .ToListAsync();

            return Results.Ok(new { success = true, data = categories });
        }).AllowAnonymous();

        // GET single amenity by ID
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var amenity = await db.Amenities.FindAsync(id);
            if (amenity == null)
                return Results.NotFound(new { success = false, message = "Amenity not found" });

            return Results.Ok(new { success = true, data = amenity });
        }).AllowAnonymous();

        // POST - create new amenity
        group.MapPost("/", async (CreateAmenityRequest request, HostelDbContext db) =>
        {
            // Get tenant ID
            var tenantId = await db.Tenants.Select(t => t.Id).FirstOrDefaultAsync();
            if (tenantId == Guid.Empty)
                return Results.BadRequest(new { success = false, message = "No tenant found" });

            // Check if code already exists
            var existingCode = await db.Amenities.AnyAsync(a => a.Code == request.Code);
            if (existingCode)
                return Results.BadRequest(new { success = false, message = "Amenity code already exists" });

            var amenity = new Amenity
            {
                TenantId = tenantId,
                Category = request.Category,
                Name = request.Name,
                Code = request.Code,
                Description = request.Description,
                Icon = request.Icon,
                DisplayOrder = request.DisplayOrder,
                IsActive = request.IsActive
            };

            db.Amenities.Add(amenity);
            await db.SaveChangesAsync();

            return Results.Ok(new { success = true, data = amenity, message = "Amenity created successfully" });
        });

        // PUT - update amenity
        group.MapPut("/{id:guid}", async (Guid id, UpdateAmenityRequest request, HostelDbContext db) =>
        {
            var amenity = await db.Amenities.FindAsync(id);
            if (amenity == null)
                return Results.NotFound(new { success = false, message = "Amenity not found" });

            // Check if code already exists (excluding current amenity)
            if (!string.IsNullOrEmpty(request.Code))
            {
                var existingCode = await db.Amenities.AnyAsync(a => a.Code == request.Code && a.Id != id);
                if (existingCode)
                    return Results.BadRequest(new { success = false, message = "Amenity code already exists" });
            }

            amenity.Category = request.Category ?? amenity.Category;
            amenity.Name = request.Name ?? amenity.Name;
            amenity.Code = request.Code ?? amenity.Code;
            amenity.Description = request.Description;
            amenity.Icon = request.Icon;
            amenity.DisplayOrder = request.DisplayOrder;
            amenity.IsActive = request.IsActive;
            amenity.UpdatedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();

            return Results.Ok(new { success = true, data = amenity, message = "Amenity updated successfully" });
        });

        // DELETE - delete amenity
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var amenity = await db.Amenities.FindAsync(id);
            if (amenity == null)
                return Results.NotFound(new { success = false, message = "Amenity not found" });

            // Remove from hostel assignments first
            var hostelAmenities = await db.HostelAmenities.Where(ha => ha.AmenityId == id).ToListAsync();
            db.HostelAmenities.RemoveRange(hostelAmenities);

            db.Amenities.Remove(amenity);
            await db.SaveChangesAsync();

            return Results.Ok(new { success = true, message = "Amenity deleted successfully" });
        });

        // POST - assign amenities to a hostel
        group.MapPost("/hostel/{hostelId:guid}", async (Guid hostelId, AssignAmenitiesRequest request, HostelDbContext db) =>
        {
            var hostel = await db.Hostels.FindAsync(hostelId);
            if (hostel == null)
                return Results.NotFound(new { success = false, message = "Hostel not found" });

            // Remove existing assignments
            var existing = await db.HostelAmenities.Where(ha => ha.HostelId == hostelId).ToListAsync();
            db.HostelAmenities.RemoveRange(existing);

            // Add new assignments
            foreach (var amenityId in request.AmenityIds)
            {
                db.HostelAmenities.Add(new HostelAmenity
                {
                    HostelId = hostelId,
                    AmenityId = amenityId,
                    IsAvailable = true
                });
            }

            await db.SaveChangesAsync();
            return Results.Ok(new { success = true, message = "Amenities assigned successfully" });
        });
    }

    public record CreateAmenityRequest(
        string Category,
        string Name,
        string Code,
        string? Description,
        string? Icon,
        int DisplayOrder = 0,
        bool IsActive = true
    );

    public record UpdateAmenityRequest(
        string? Category,
        string? Name,
        string? Code,
        string? Description,
        string? Icon,
        int DisplayOrder = 0,
        bool IsActive = true
    );

    public record AssignAmenitiesRequest(List<Guid> AmenityIds);
}
