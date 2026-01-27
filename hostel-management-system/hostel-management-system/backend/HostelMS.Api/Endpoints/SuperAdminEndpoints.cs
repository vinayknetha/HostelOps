using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class SuperAdminEndpoints
{
    public static RouteGroupBuilder MapSuperAdminEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/superadmin/tenants
        group.MapGet("/tenants", async (HostelDbContext db, [AsParameters] PaginationParams p) =>
        {
            var query = db.Tenants.OrderBy(t => t.Name);
            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(t => t.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/superadmin/tenants/{id}
        group.MapGet("/tenants/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var tenant = await db.Tenants.FindAsync(id);
            return tenant is null
                ? Results.NotFound(ApiResponse<object>.Error("Tenant not found"))
                : Results.Ok(ApiResponse<object>.Ok(tenant.ToDto()));
        });

        // POST /api/v1/superadmin/tenants
        group.MapPost("/tenants", async (CreateTenantRequest req, HostelDbContext db) =>
        {
            var existing = await db.Tenants.FirstOrDefaultAsync(t => t.Code == req.Code);
            if (existing != null)
                return Results.BadRequest(ApiResponse<object>.Error("Tenant with this code already exists"));

            var tenant = new Tenant
            {
                Code = req.Code,
                Name = req.Name,
                Subdomain = req.Subdomain,
                Domain = req.Domain,
                ContactEmail = req.ContactEmail,
                ContactPhone = req.ContactPhone,
                Address = req.Address,
                IsActive = true
            };

            db.Tenants.Add(tenant);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/superadmin/tenants/{tenant.Id}", ApiResponse<object>.Ok(tenant.ToDto()));
        });

        // PUT /api/v1/superadmin/tenants/{id}
        group.MapPut("/tenants/{id:guid}", async (Guid id, UpdateTenantRequest req, HostelDbContext db) =>
        {
            var tenant = await db.Tenants.FindAsync(id);
            if (tenant is null) return Results.NotFound(ApiResponse<object>.Error("Tenant not found"));

            if (req.Name != null) tenant.Name = req.Name;
            if (req.Subdomain != null) tenant.Subdomain = req.Subdomain;
            if (req.Domain != null) tenant.Domain = req.Domain;
            if (req.LogoUrl != null) tenant.LogoUrl = req.LogoUrl;
            if (req.PrimaryColor != null) tenant.PrimaryColor = req.PrimaryColor;
            if (req.SecondaryColor != null) tenant.SecondaryColor = req.SecondaryColor;
            if (req.ContactEmail != null) tenant.ContactEmail = req.ContactEmail;
            if (req.ContactPhone != null) tenant.ContactPhone = req.ContactPhone;
            if (req.Address != null) tenant.Address = req.Address;
            if (req.IsActive.HasValue) tenant.IsActive = req.IsActive.Value;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(tenant.ToDto()));
        });

        // GET /api/v1/superadmin/users
        group.MapGet("/users", async (HostelDbContext db, [AsParameters] PaginationParams p, Guid? tenantId) =>
        {
            var query = db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .AsQueryable();

            if (tenantId.HasValue)
                query = query.Where(u => u.TenantId == tenantId);

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(u => u.Email.Contains(p.Search) || u.FirstName.Contains(p.Search));

            query = query.OrderBy(u => u.Email);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(u => u.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/superadmin/analytics
        group.MapGet("/analytics", async (HostelDbContext db) =>
        {
            var tenants = await db.Tenants.CountAsync();
            var users = await db.Users.CountAsync();
            var hostels = await db.Hostels.CountAsync();
            var bookings = await db.Bookings.CountAsync();
            var rooms = await db.Rooms.CountAsync();
            var guests = await db.Guests.CountAsync();

            var recentBookings = await db.Bookings
                .Where(b => b.CreatedAt >= DateTime.UtcNow.AddDays(-30))
                .CountAsync();

            var activeBookings = await db.Bookings
                .Where(b => b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.CheckedIn)
                .CountAsync();

            var analytics = new
            {
                totals = new
                {
                    tenants,
                    users,
                    hostels,
                    rooms,
                    bookings,
                    guests
                },
                activity = new
                {
                    bookingsLast30Days = recentBookings,
                    activeBookings
                },
                tenantStats = await db.Tenants
                    .Select(t => new
                    {
                        t.Id,
                        t.Name,
                        t.Code,
                        t.IsActive,
                        userCount = db.Users.Count(u => u.TenantId == t.Id),
                        hostelCount = db.Hostels.Count(h => h.TenantId == t.Id),
                        bookingCount = db.Bookings.Count(b => b.TenantId == t.Id)
                    })
                    .ToListAsync()
            };

            return Results.Ok(ApiResponse<object>.Ok(analytics));
        });

        // GET /api/v1/superadmin/audit-logs
        group.MapGet("/audit-logs", async (HostelDbContext db, [AsParameters] PaginationParams p, Guid? userId, string? action) =>
        {
            var query = db.AuditLogs.AsQueryable();

            if (userId.HasValue)
                query = query.Where(a => a.UserId == userId);

            if (!string.IsNullOrEmpty(action))
                query = query.Where(a => a.Action.Contains(action));

            query = query.OrderByDescending(a => a.Timestamp);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new
            {
                success = true,
                data = result.Data.Select(a => new
                {
                    a.Id,
                    a.TenantId,
                    a.UserId,
                    a.Action,
                    a.EntityName,
                    a.EntityId,
                    a.IpAddress,
                    a.Timestamp
                }),
                pagination = result.Pagination
            });
        });

        return group;
    }
}

// Request DTOs for SuperAdmin
public record CreateTenantRequest(
    string Code,
    string Name,
    string? Subdomain,
    string? Domain,
    string? ContactEmail,
    string? ContactPhone,
    string? Address
);

public record UpdateTenantRequest(
    string? Name,
    string? Subdomain,
    string? Domain,
    string? LogoUrl,
    string? PrimaryColor,
    string? SecondaryColor,
    string? ContactEmail,
    string? ContactPhone,
    string? Address,
    bool? IsActive
);
