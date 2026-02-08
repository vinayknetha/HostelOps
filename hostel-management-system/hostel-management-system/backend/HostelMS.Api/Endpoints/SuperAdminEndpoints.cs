using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Extensions;
using System.Collections.Concurrent;

namespace HostelMS.Api.Endpoints;

public static class SuperAdminEndpoints
{
    // In-memory impersonation session store (production would use DB/Redis)
    private static readonly ConcurrentDictionary<string, ImpersonationSession> _sessions = new();

    public static RouteGroupBuilder MapSuperAdminEndpoints(this RouteGroupBuilder group)
    {
        // ──────────────────────────────────────────
        // Tenant Management
        // ──────────────────────────────────────────

        // GET /api/v1/superadmin/tenants — returns TenantSummaryDto[] with counts
        group.MapGet("/tenants", async (HostelDbContext db) =>
        {
            var tenants = await db.Tenants
                .OrderBy(t => t.Name)
                .Select(t => new
                {
                    id = t.Id,
                    name = t.Name,
                    code = t.Code,
                    subdomain = t.Subdomain,
                    domain = t.Domain,
                    contactEmail = t.ContactEmail,
                    isActive = t.IsActive,
                    createdAt = t.CreatedAt,
                    userCount = db.Users.Count(u => u.TenantId == t.Id),
                    hostelCount = db.Hostels.Count(h => h.TenantId == t.Id),
                    bookingCount = db.Bookings.Count(b => b.TenantId == t.Id),
                })
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(tenants));
        });

        // GET /api/v1/superadmin/tenants/{id}
        group.MapGet("/tenants/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var tenant = await db.Tenants.FindAsync(id);
            if (tenant is null)
                return Results.NotFound(ApiResponse<object>.Error("Tenant not found"));

            var userCount = await db.Users.CountAsync(u => u.TenantId == id);
            var hostelCount = await db.Hostels.CountAsync(h => h.TenantId == id);
            var bookingCount = await db.Bookings.CountAsync(b => b.TenantId == id);
            var totalRooms = await db.Rooms.CountAsync(r => r.TenantId == id);
            var availableRooms = await db.Rooms.CountAsync(r => r.TenantId == id && r.Status == RoomStatus.Available);
            var activeBookings = await db.Bookings.CountAsync(b => b.TenantId == id &&
                (b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.CheckedIn));

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                id = tenant.Id,
                name = tenant.Name,
                code = tenant.Code,
                subdomain = tenant.Subdomain,
                domain = tenant.Domain,
                contactEmail = tenant.ContactEmail,
                contactPhone = tenant.ContactPhone,
                address = tenant.Address,
                logoUrl = tenant.LogoUrl,
                isActive = tenant.IsActive,
                createdAt = tenant.CreatedAt,
                userCount,
                hostelCount,
                bookingCount,
                totalRooms,
                availableRooms,
                activeBookings,
                totalRevenue = 0m,
            }));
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

        // ──────────────────────────────────────────
        // User Management (cross-tenant)
        // ──────────────────────────────────────────

        // GET /api/v1/superadmin/users — returns PagedResponse<UserSummaryDto>
        group.MapGet("/users", async (HostelDbContext db, string? searchTerm, string? tenantId,
            string? role, bool? isActive, int page = 1, int pageSize = 20) =>
        {
            var query = db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .AsQueryable();

            if (!string.IsNullOrEmpty(tenantId) && Guid.TryParse(tenantId, out var tid))
                query = query.Where(u => u.TenantId == tid);

            if (!string.IsNullOrEmpty(searchTerm))
            {
                var searchLower = searchTerm.ToLower();
                query = query.Where(u =>
                    u.Email.ToLower().Contains(searchLower) ||
                    u.FirstName.ToLower().Contains(searchLower) ||
                    (u.LastName != null && u.LastName.ToLower().Contains(searchLower)) ||
                    (u.FirstName.ToLower() + " " + (u.LastName != null ? u.LastName.ToLower() : "")).Contains(searchLower) ||
                    (u.Department != null && u.Department.ToLower().Contains(searchLower)) ||
                    (u.Designation != null && u.Designation.ToLower().Contains(searchLower)));
            }

            if (!string.IsNullOrEmpty(role))
                query = query.Where(u => u.UserRoles.Any(ur => ur.Role != null && ur.Role.Code == role));

            if (isActive.HasValue)
                query = query.Where(u => u.IsActive == isActive.Value);

            query = query.OrderBy(u => u.Email);

            var totalCount = await query.CountAsync();
            var users = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            // Load tenant names
            var tenantIds = users.Where(u => u.TenantId != Guid.Empty).Select(u => u.TenantId).Distinct().ToList();
            var tenantMap = await db.Tenants
                .Where(t => tenantIds.Contains(t.Id))
                .ToDictionaryAsync(t => t.Id, t => t.Name);

            // Load hostel assignments from hostels table (wardenid/caretakerid → hostel name)
            var userIds = users.Select(u => u.Id).ToList();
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

            var items = users.Select(u => {
                var hostelName = userHostelMap.TryGetValue(u.Id, out var hnames) ? string.Join(", ", hnames) : (string?)null;
                // Fallback: extract hostel name from designation like "Warden - MHB 2 G Block"
                if (hostelName == null && !string.IsNullOrEmpty(u.Designation))
                {
                    var d = u.Designation;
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
                return new
                {
                    id = u.Id.ToString(),
                    email = u.Email,
                    firstName = u.FirstName,
                    lastName = u.LastName,
                    fullName = u.FullName ?? $"{u.FirstName} {u.LastName}".Trim(),
                    phone = u.Phone,
                    department = u.Department,
                    roles = u.UserRoles.Where(ur => ur.Role != null).Select(ur => ur.Role!.Code).ToList(),
                    tenantId = u.TenantId == Guid.Empty ? null : u.TenantId.ToString(),
                    tenantName = tenantMap.TryGetValue(u.TenantId, out var tn) ? tn : null,
                    assignedHostelName = hostelName,
                    isActive = u.IsActive,
                    lastLoginAt = u.LastLoginAt,
                    canImpersonate = !u.UserRoles.Any(ur => ur.Role != null && ur.Role.Code == RoleCodes.SuperAdmin),
                };
            });

            var totalPages = (int)Math.Ceiling((double)totalCount / pageSize);

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                items,
                page,
                pageSize,
                totalCount,
                totalPages,
                hasNextPage = page < totalPages,
                hasPreviousPage = page > 1,
            }));
        });

        // GET /api/v1/superadmin/users/{id}
        group.MapGet("/users/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var user = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Id == id);

            if (user is null)
                return Results.NotFound(ApiResponse<object>.Error("User not found"));

            var tenantName = user.TenantId != Guid.Empty
                ? (await db.Tenants.FindAsync(user.TenantId))?.Name
                : null;

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                id = user.Id.ToString(),
                email = user.Email,
                firstName = user.FirstName,
                lastName = user.LastName,
                fullName = user.FullName ?? $"{user.FirstName} {user.LastName}".Trim(),
                phone = user.Phone,
                department = user.Department,
                designation = user.Designation,
                employeeId = user.EmployeeId,
                roles = user.UserRoles.Where(ur => ur.Role != null).Select(ur => ur.Role!.Code).ToList(),
                tenantId = user.TenantId == Guid.Empty ? null : user.TenantId.ToString(),
                tenantName,
                isActive = user.IsActive,
                lastLoginAt = user.LastLoginAt,
                createdAt = user.CreatedAt,
                canImpersonate = !user.UserRoles.Any(ur => ur.Role != null && ur.Role.Code == RoleCodes.SuperAdmin),
            }));
        });

        // ──────────────────────────────────────────
        // Analytics
        // ──────────────────────────────────────────

        // GET /api/v1/superadmin/analytics — returns GlobalAnalyticsDto
        group.MapGet("/analytics", async (HostelDbContext db) =>
        {
            var totalTenants = await db.Tenants.CountAsync();
            var activeTenants = await db.Tenants.CountAsync(t => t.IsActive);
            var totalUsers = await db.Users.CountAsync();
            var activeUsers = await db.Users.CountAsync(u => u.IsActive);
            var totalHostels = await db.Hostels.CountAsync();
            var totalRooms = await db.Rooms.CountAsync();
            var totalBookings = await db.Bookings.CountAsync();
            var activeBookings = await db.Bookings
                .CountAsync(b => b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.CheckedIn);

            // Bookings by status
            var bookingsByStatus = await db.Bookings
                .GroupBy(b => b.Status)
                .Select(g => new { Status = g.Key.ToString(), Count = g.Count() })
                .ToListAsync();

            // Users by role
            var usersByRole = await db.UserRoles
                .Where(ur => ur.Role != null)
                .GroupBy(ur => ur.Role!.Code)
                .Select(g => new { Role = g.Key, Count = g.Count() })
                .ToListAsync();

            // Revenue by tenant
            var revenueByTenant = await db.Tenants
                .Select(t => new
                {
                    tenantId = t.Id.ToString(),
                    tenantName = t.Name,
                    revenue = 0m, // No payment amounts tracked yet
                    bookingCount = db.Bookings.Count(b => b.TenantId == t.Id),
                })
                .Where(x => x.bookingCount > 0)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                totalTenants,
                activeTenants,
                totalUsers,
                activeUsers,
                totalHostels,
                totalRooms,
                totalBookings,
                activeBookings,
                totalRevenue = 0m,
                monthlyRevenue = 0m,
                bookingsByStatus = bookingsByStatus.ToDictionary(x => x.Status, x => x.Count),
                usersByRole = usersByRole.ToDictionary(x => x.Role, x => x.Count),
                bookingsByTenant = new Dictionary<string, int>(),
                revenueByTenant,
                dailyTrend = Array.Empty<object>(),
            }));
        });

        // GET /api/v1/superadmin/health — system health
        group.MapGet("/health", async (HostelDbContext db) =>
        {
            var sw = System.Diagnostics.Stopwatch.StartNew();
            await db.Database.ExecuteSqlRawAsync("SELECT 1");
            sw.Stop();

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                status = "healthy",
                checkedAt = DateTime.UtcNow,
                services = new Dictionary<string, string> { ["database"] = "healthy", ["api"] = "healthy" },
                databaseLatencyMs = sw.ElapsedMilliseconds,
                memoryUsageMb = GC.GetTotalMemory(false) / (1024.0 * 1024.0),
                cpuUsagePercent = 0.0,
            }));
        });

        // ──────────────────────────────────────────
        // Audit Logs
        // ──────────────────────────────────────────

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

        // ──────────────────────────────────────────
        // Impersonation
        // ──────────────────────────────────────────

        // POST /api/v1/superadmin/impersonate — start impersonation
        group.MapPost("/impersonate", async (StartImpersonationRequest req, HostelDbContext db) =>
        {
            if (!Guid.TryParse(req.TargetUserId, out var targetUserId))
                return Results.BadRequest(ApiResponse<object>.Error("Invalid target user ID"));

            var targetUser = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Id == targetUserId);

            if (targetUser is null)
                return Results.NotFound(ApiResponse<object>.Error("Target user not found"));

            // Prevent impersonating other super admins
            if (targetUser.UserRoles.Any(ur => ur.Role?.Code == RoleCodes.SuperAdmin))
                return Results.BadRequest(ApiResponse<object>.Error("Cannot impersonate another Super Admin"));

            var tenantName = targetUser.TenantId != Guid.Empty
                ? (await db.Tenants.FindAsync(targetUser.TenantId))?.Name
                : null;

            var session = new ImpersonationSession
            {
                Id = Guid.NewGuid().ToString(),
                AdminUserId = "superadmin",
                AdminUserName = "Super Admin",
                AdminUserEmail = "superadmin@hostels.in",
                TargetUserId = targetUser.Id.ToString(),
                TargetUserName = $"{targetUser.FirstName} {targetUser.LastName}".Trim(),
                TargetUserEmail = targetUser.Email,
                TargetUserRoles = targetUser.UserRoles.Where(ur => ur.Role != null).Select(ur => ur.Role!.Code).ToList(),
                TargetTenantId = targetUser.TenantId == Guid.Empty ? null : targetUser.TenantId.ToString(),
                TargetTenantName = tenantName,
                Mode = req.Mode ?? "view_only",
                StartedAt = DateTime.UtcNow,
                ExpiresAt = DateTime.UtcNow.AddHours(1),
                IsActive = true,
            };

            _sessions[session.Id] = session;

            // Generate impersonation token
            var impersonationToken = $"impersonate-token-{targetUser.Id}-{session.Id}";
            var refreshToken = $"impersonate-refresh-{targetUser.Id}-{session.Id}";

            var tenant = targetUser.TenantId != Guid.Empty
                ? await db.Tenants.FindAsync(targetUser.TenantId)
                : null;

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                session = MapSessionDto(session),
                accessToken = impersonationToken,
                refreshToken,
                expiresAt = session.ExpiresAt,
                impersonatedUser = new
                {
                    id = targetUser.Id,
                    email = targetUser.Email,
                    firstName = targetUser.FirstName,
                    lastName = targetUser.LastName,
                    fullName = targetUser.FullName ?? $"{targetUser.FirstName} {targetUser.LastName}".Trim(),
                    phone = targetUser.Phone,
                    department = targetUser.Department,
                    designation = targetUser.Designation,
                    isActive = targetUser.IsActive,
                    roles = targetUser.UserRoles.Where(ur => ur.Role != null).Select(ur => new
                    {
                        id = ur.Role!.Id,
                        code = ur.Role.Code,
                        name = ur.Role.Name,
                        description = ur.Role.Description,
                        isSystemRole = ur.Role.IsSystemRole,
                    }),
                    tenant = tenant != null ? new { id = tenant.Id, code = tenant.Code, name = tenant.Name } : null,
                    hostelId = targetUser.AssignedHostelId,
                }
            }));
        });

        // POST /api/v1/superadmin/impersonate/end — end impersonation
        group.MapPost("/impersonate/end", (EndImpersonationRequest? req) =>
        {
            // End all active sessions (simplified)
            foreach (var kvp in _sessions.Where(s => s.Value.IsActive))
            {
                kvp.Value.IsActive = false;
                kvp.Value.EndedAt = DateTime.UtcNow;
                kvp.Value.EndReason = req?.Reason ?? "Manual end";
            }
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        // GET /api/v1/superadmin/impersonate/current — current active session
        group.MapGet("/impersonate/current", () =>
        {
            var active = _sessions.Values.FirstOrDefault(s => s.IsActive && s.ExpiresAt > DateTime.UtcNow);
            if (active is null)
                return Results.Ok(ApiResponse<object?>.Ok(null));

            return Results.Ok(ApiResponse<object>.Ok(MapSessionDto(active)));
        });

        // GET /api/v1/superadmin/impersonate/history — session history
        group.MapGet("/impersonate/history", (int page = 1, int pageSize = 20) =>
        {
            var all = _sessions.Values.OrderByDescending(s => s.StartedAt).ToList();
            var items = all.Skip((page - 1) * pageSize).Take(pageSize).Select(MapSessionDto);
            var totalCount = all.Count;
            var totalPages = (int)Math.Ceiling((double)totalCount / pageSize);

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                items,
                page,
                pageSize,
                totalCount,
                totalPages,
                hasNextPage = page < totalPages,
                hasPreviousPage = page > 1,
            }));
        });

        // GET /api/v1/superadmin/impersonate/validate/{sessionId}
        group.MapGet("/impersonate/validate/{sessionId}", (string sessionId) =>
        {
            var valid = _sessions.TryGetValue(sessionId, out var session)
                && session.IsActive
                && session.ExpiresAt > DateTime.UtcNow;

            return Results.Ok(ApiResponse<bool>.Ok(valid));
        });

        return group;
    }

    private static object MapSessionDto(ImpersonationSession s) => new
    {
        id = s.Id,
        adminUserId = s.AdminUserId,
        adminUserName = s.AdminUserName,
        adminUserEmail = s.AdminUserEmail,
        targetUserId = s.TargetUserId,
        targetUserName = s.TargetUserName,
        targetUserEmail = s.TargetUserEmail,
        targetUserRoles = s.TargetUserRoles,
        targetTenantId = s.TargetTenantId,
        targetTenantName = s.TargetTenantName,
        mode = s.Mode,
        modeDisplay = s.Mode == "view_only" ? "View Only" : "Full Access",
        startedAt = s.StartedAt,
        expiresAt = s.ExpiresAt,
        endedAt = s.EndedAt,
        endReason = s.EndReason,
        isActive = s.IsActive,
        remainingMinutes = Math.Max(0, (int)(s.ExpiresAt - DateTime.UtcNow).TotalMinutes),
    };
}

// ──────────────────────────────────────────
// DTOs
// ──────────────────────────────────────────

public class ImpersonationSession
{
    public string Id { get; set; } = "";
    public string AdminUserId { get; set; } = "";
    public string AdminUserName { get; set; } = "";
    public string AdminUserEmail { get; set; } = "";
    public string TargetUserId { get; set; } = "";
    public string TargetUserName { get; set; } = "";
    public string TargetUserEmail { get; set; } = "";
    public List<string> TargetUserRoles { get; set; } = new();
    public string? TargetTenantId { get; set; }
    public string? TargetTenantName { get; set; }
    public string Mode { get; set; } = "view_only";
    public DateTime StartedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public string? EndReason { get; set; }
    public bool IsActive { get; set; }
}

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

public record StartImpersonationRequest(string TargetUserId, string? Mode);

public record EndImpersonationRequest(string? Reason);
