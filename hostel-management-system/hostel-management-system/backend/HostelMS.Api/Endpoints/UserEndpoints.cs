using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class UserEndpoints
{
    public static RouteGroupBuilder MapUserEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/users
        group.MapGet("/", async (HostelDbContext db, [AsParameters] PaginationParams p, bool? isActive) =>
        {
            var query = db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .AsQueryable();

            if (isActive.HasValue)
                query = query.Where(u => u.IsActive == isActive);

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(u => u.Email.Contains(p.Search) ||
                    u.FirstName.Contains(p.Search) ||
                    (u.LastName != null && u.LastName.Contains(p.Search)));

            query = query.OrderBy(u => u.FirstName);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(u => u.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/users/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Id == id);

            return user is null
                ? Results.NotFound(ApiResponse<object>.Error("User not found"))
                : Results.Ok(ApiResponse<object>.Ok(user.ToDto()));
        });

        // POST /api/v1/users
        group.MapPost("/", async (CreateUserRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            // Check for existing user
            var existing = await db.Users.FirstOrDefaultAsync(u => u.Email == req.Email);
            if (existing != null)
                return Results.BadRequest(ApiResponse<object>.Error("User with this email already exists"));

            var user = new User
            {
                TenantId = tenantId,
                Email = req.Email,
                PasswordHash = "dev-mode-no-password", // No real password in dev mode
                FirstName = req.FirstName,
                LastName = req.LastName,
                Phone = req.Phone,
                EmployeeId = req.EmployeeId,
                Department = req.Department,
                Designation = req.Designation,
                AssignedHostelId = req.AssignedHostelId,
                IsActive = true
            };

            db.Users.Add(user);
            await db.SaveChangesAsync();

            // Assign roles
            foreach (var roleCode in req.RoleCodes)
            {
                var role = await db.Roles.FirstOrDefaultAsync(r => r.Code == roleCode);
                if (role != null)
                {
                    db.UserRoles.Add(new UserRole
                    {
                        UserId = user.Id,
                        RoleId = role.Id,
                        AssignedAt = DateTime.UtcNow
                    });
                }
            }
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/users/{user.Id}", ApiResponse<object>.Ok(user.ToDto()));
        });

        // PUT /api/v1/users/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateUserRequest req, HostelDbContext db) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            if (req.FirstName != null) user.FirstName = req.FirstName;
            if (req.LastName != null) user.LastName = req.LastName;
            if (req.Phone != null) user.Phone = req.Phone;
            if (req.EmployeeId != null) user.EmployeeId = req.EmployeeId;
            if (req.Department != null) user.Department = req.Department;
            if (req.Designation != null) user.Designation = req.Designation;
            if (req.ProfileImageUrl != null) user.ProfileImageUrl = req.ProfileImageUrl;
            if (req.AssignedHostelId.HasValue) user.AssignedHostelId = req.AssignedHostelId;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(user.ToDto()));
        });

        // DELETE /api/v1/users/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            db.Users.Remove(user);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        // POST /api/v1/users/{id}/activate
        group.MapPost("/{id:guid}/activate", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            user.IsActive = true;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { id, isActive = true }));
        });

        // POST /api/v1/users/{id}/deactivate
        group.MapPost("/{id:guid}/deactivate", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            user.IsActive = false;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { id, isActive = false }));
        });

        // POST /api/v1/users/{id}/roles
        group.MapPost("/{id:guid}/roles", async (Guid id, AssignRolesRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            var userId = await auth.GetUserIdAsync();

            // Remove existing roles
            var existingRoles = await db.UserRoles.Where(ur => ur.UserId == id).ToListAsync();
            db.UserRoles.RemoveRange(existingRoles);

            // Assign new roles
            foreach (var roleCode in req.RoleCodes)
            {
                var role = await db.Roles.FirstOrDefaultAsync(r => r.Code == roleCode);
                if (role != null)
                {
                    db.UserRoles.Add(new UserRole
                    {
                        UserId = id,
                        RoleId = role.Id,
                        AssignedAt = DateTime.UtcNow,
                        AssignedBy = userId
                    });
                }
            }

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(new { id, roles = req.RoleCodes }));
        });

        // GET /api/v1/users/roles
        group.MapGet("/roles", async (HostelDbContext db) =>
        {
            var roles = await db.Roles.Where(r => r.IsSystemRole || true).ToListAsync();
            return Results.Ok(ApiResponse<object>.Ok(roles.Select(r => r.ToDto())));
        });

        return group;
    }
}
