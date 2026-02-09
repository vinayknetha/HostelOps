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
        group.MapGet("/", async (HostelDbContext db, [AsParameters] PaginationParams p, bool? isActive, string? role) =>
        {
            var query = db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .AsQueryable();

            if (isActive.HasValue)
                query = query.Where(u => u.IsActive == isActive);

            if (!string.IsNullOrEmpty(role))
                query = query.Where(u => u.UserRoles.Any(ur => ur.Role.Code == role));

            if (!string.IsNullOrEmpty(p.Search))
            {
                var searchLower = p.Search.ToLower();
                query = query.Where(u => u.Email.ToLower().Contains(searchLower) ||
                    u.FirstName.ToLower().Contains(searchLower) ||
                    (u.LastName != null && u.LastName.ToLower().Contains(searchLower)) ||
                    (u.FirstName.ToLower() + " " + (u.LastName != null ? u.LastName.ToLower() : "")).Contains(searchLower) ||
                    (u.Department != null && u.Department.ToLower().Contains(searchLower)) ||
                    (u.Designation != null && u.Designation.ToLower().Contains(searchLower)) ||
                    (u.EmployeeId != null && u.EmployeeId.ToLower().Contains(searchLower)));
            }

            query = query.OrderBy(u => u.FirstName);

            var result = await query.ToPagedResponseAsync(p);

            // Load hostel assignments from hostels table (wardenid/caretakerid → hostel name)
            var userIds = result.Data.Select(u => u.Id).ToList();
            var hostelAssignments = await db.Hostels
                .Where(h => (h.WardenId != null && userIds.Contains(h.WardenId.Value)) ||
                            (h.CaretakerId != null && userIds.Contains(h.CaretakerId.Value)))
                .Select(h => new { h.Name, h.WardenId, h.CaretakerId })
                .ToListAsync();

            var userHostelMap = new Dictionary<Guid, List<string>>();
            foreach (var h in hostelAssignments)
            {
                if (h.WardenId.HasValue)
                {
                    if (!userHostelMap.ContainsKey(h.WardenId.Value)) userHostelMap[h.WardenId.Value] = new();
                    userHostelMap[h.WardenId.Value].Add(h.Name);
                }
                if (h.CaretakerId.HasValue)
                {
                    if (!userHostelMap.ContainsKey(h.CaretakerId.Value)) userHostelMap[h.CaretakerId.Value] = new();
                    userHostelMap[h.CaretakerId.Value].Add(h.Name);
                }
            }

            // Compute summary stats across ALL users (unfiltered) for dashboard tiles
            var allUsersBase = db.Users.Include(u => u.UserRoles).ThenInclude(ur => ur.Role).AsQueryable();
            var totalAll = await allUsersBase.CountAsync();
            var activeAll = await allUsersBase.CountAsync(u => u.IsActive);
            var adminsAll = await allUsersBase.CountAsync(u => u.UserRoles.Any(ur => ur.Role.Code == "TENANT_ADMIN" || ur.Role.Code == "HOSTEL_ADMIN"));
            var hostelStaffAll = await allUsersBase.CountAsync(u => u.UserRoles.Any(ur => ur.Role.Code == "WARDEN" || ur.Role.Code == "CARETAKER"));

            return Results.Ok(new { success = true, data = result.Data.Select(u => {
                var hostelNames = userHostelMap.TryGetValue(u.Id, out var names) ? string.Join(", ", names) : null;
                // Fallback: extract hostel name from designation (only for wardens/caretakers, not admins)
                var userRoleCodes = u.UserRoles.Select(ur => ur.Role?.Code).ToList();
                var isUserAdmin = userRoleCodes.Contains("HOSTEL_ADMIN") || userRoleCodes.Contains("TENANT_ADMIN") || userRoleCodes.Contains("SUPER_ADMIN");
                
                if (hostelNames == null && !isUserAdmin && !string.IsNullOrEmpty(u.Designation))
                {
                    var d = u.Designation;
                    var prefixes = new[] { "Warden - ", "Caretaker - ", "Chairperson / ", "Chairperson - " };
                    foreach (var prefix in prefixes)
                    {
                        if (d.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                        {
                            hostelNames = d.Substring(prefix.Length).Trim();
                            // Remove parenthetical notes like "(Co-Convenor)" or "(Convenor Central)"
                            var parenIdx = hostelNames.IndexOf('(');
                            if (parenIdx > 0) hostelNames = hostelNames.Substring(0, parenIdx).Trim();
                            break;
                        }
                    }
                }
                return u.ToDto(hostelName: hostelNames);
            }), pagination = result.Pagination, stats = new { total = totalAll, active = activeAll, admins = adminsAll, hostelStaff = hostelStaffAll } });
        });

        // GET /api/v1/users/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Id == id);

            if (user is null)
                return Results.NotFound(ApiResponse<object>.Error("User not found"));

            // Resolve hostel name from hostels table (wardenid/caretakerid)
            string? hostelName = null;
            var hostel = await db.Hostels
                .Where(h => (h.WardenId != null && h.WardenId == id) ||
                            (h.CaretakerId != null && h.CaretakerId == id))
                .Select(h => h.Name)
                .ToListAsync();
            if (hostel.Count > 0)
                hostelName = string.Join(", ", hostel);

            // Fallback: extract hostel name from designation (only for wardens/caretakers, not admins)
            var roleCodes = user.UserRoles.Select(ur => ur.Role?.Code).ToList();
            var isAdmin = roleCodes.Contains("HOSTEL_ADMIN") || roleCodes.Contains("TENANT_ADMIN") || roleCodes.Contains("SUPER_ADMIN");
            
            if (hostelName == null && !isAdmin && !string.IsNullOrEmpty(user.Designation))
            {
                var d = user.Designation;
                var prefixes = new[] { "Warden - ", "Caretaker - ", "Chairperson / ", "Chairperson - " };
                foreach (var prefix in prefixes)
                {
                    if (d.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    {
                        hostelName = d.Substring(prefix.Length).Trim();
                        var parenIdx = hostelName.IndexOf('(');
                        if (parenIdx > 0) hostelName = hostelName.Substring(0, parenIdx).Trim();
                        break;
                    }
                }
            }

            return Results.Ok(ApiResponse<object>.Ok(user.ToDto(hostelName: hostelName)));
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
            foreach (var roleCode in req.RoleCodes ?? [])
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
        })
        .RequireAuthorization("CanManageUsers");

        // PUT /api/v1/users/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateUserRequest req, HostelDbContext db) =>
        {
            var user = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Id == id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            if (req.FirstName != null) user.FirstName = req.FirstName;
            if (req.LastName != null) user.LastName = req.LastName;
            if (req.Phone != null) user.Phone = req.Phone;
            if (req.EmployeeId != null) user.EmployeeId = req.EmployeeId;
            if (req.Department != null) user.Department = req.Department;
            if (req.Designation != null) user.Designation = req.Designation;
            if (req.ProfileImageUrl != null) user.ProfileImageUrl = req.ProfileImageUrl;

            // Handle hostel assignment (lives on Hostels table, not Users)
            if (req.AssignedHostelId.HasValue)
            {
                var roleCodes = user.UserRoles.Select(ur => ur.Role?.Code).ToList();
                var isWarden = roleCodes.Contains("WARDEN") || roleCodes.Contains("HOSTEL_ADMIN");
                var isCaretaker = roleCodes.Contains("CARETAKER");

                // Clear old hostel assignments for this user
                var oldHostels = await db.Hostels
                    .Where(h => (isWarden && h.WardenId == id) ||
                                (isCaretaker && h.CaretakerId == id) ||
                                (!isWarden && !isCaretaker && (h.WardenId == id || h.CaretakerId == id)))
                    .ToListAsync();
                foreach (var oh in oldHostels)
                {
                    if (oh.WardenId == id) oh.WardenId = null;
                    if (oh.CaretakerId == id) oh.CaretakerId = null;
                }

                // Assign new hostel if a valid ID was provided
                if (req.AssignedHostelId.Value != Guid.Empty)
                {
                    var newHostel = await db.Hostels.FindAsync(req.AssignedHostelId.Value);
                    if (newHostel != null)
                    {
                        if (isCaretaker)
                            newHostel.CaretakerId = id;
                        else
                            newHostel.WardenId = id; // default to warden slot for admins/wardens
                    }
                }
            }

            await db.SaveChangesAsync();

            // Resolve hostel name for response
            string? hostelName = null;
            var hostelNames = await db.Hostels
                .Where(h => h.WardenId == id || h.CaretakerId == id)
                .Select(h => h.Name)
                .ToListAsync();
            if (hostelNames.Count > 0)
                hostelName = string.Join(", ", hostelNames);

            return Results.Ok(ApiResponse<object>.Ok(user.ToDto(hostelName: hostelName)));
        })
        .RequireAuthorization("CanManageUsers");

        // DELETE /api/v1/users/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users
                .Include(u => u.UserRoles)
                .FirstOrDefaultAsync(u => u.Id == id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            // Remove FK references: user roles
            if (user.UserRoles.Any())
                db.UserRoles.RemoveRange(user.UserRoles);

            // Clear hostel warden/caretaker references
            var hostels = await db.Hostels
                .Where(h => h.WardenId == id || h.CaretakerId == id)
                .ToListAsync();
            foreach (var h in hostels)
            {
                if (h.WardenId == id) h.WardenId = null;
                if (h.CaretakerId == id) h.CaretakerId = null;
            }

            db.Users.Remove(user);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        })
        .RequireAuthorization("CanManageUsers");

        // POST /api/v1/users/{id}/activate
        group.MapPost("/{id:guid}/activate", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            user.IsActive = true;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { id, isActive = true }));
        })
        .RequireAuthorization("CanManageUsers");

        // POST /api/v1/users/{id}/deactivate
        group.MapPost("/{id:guid}/deactivate", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.NotFound(ApiResponse<object>.Error("User not found"));

            user.IsActive = false;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { id, isActive = false }));
        })
        .RequireAuthorization("CanManageUsers");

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
        })
        .RequireAuthorization("CanManageUsers");

        // GET /api/v1/users/roles
        group.MapGet("/roles", async (HostelDbContext db) =>
        {
            var roles = await db.Roles.Where(r => r.IsSystemRole || true).ToListAsync();
            return Results.Ok(ApiResponse<object>.Ok(roles.Select(r => r.ToDto())));
        });

        return group;
    }
}
