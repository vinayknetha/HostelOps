using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class AuthEndpoints
{
    public static RouteGroupBuilder MapAuthEndpoints(this RouteGroupBuilder group)
    {
        // Login - checks test users first, then falls back to database
        group.MapPost("/login", async (LoginRequest req, HostelDbContext db) =>
        {
            // First check test users (for development convenience)
            var testResponse = GetTestUserResponse(req.Email, req.Password);
            if (testResponse != null)
                return Results.Ok(ApiResponse<object>.Ok(testResponse));
            
            // Fall back to database lookup
            var user = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Email.ToLower() == req.Email.ToLower() && u.IsActive);

            if (user == null)
            {
                return Results.BadRequest(ApiResponse<object>.Error("User not found or inactive. Try: admin@nitc.ac.in / Admin@123"));
            }

            // Load tenant separately
            var tenant = await db.Tenants.FindAsync(user.TenantId);

            // Update last login
            user.LastLoginAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                accessToken = $"dev-token-{user.Id}",
                refreshToken = $"dev-refresh-{user.Id}",
                expiresAt = DateTime.UtcNow.AddDays(30),
                user = user.ToDto(tenant)
            }));
        });

        // Logout
        group.MapPost("/logout", () => Results.Ok(ApiResponse<bool>.Ok(true)));

        // Refresh token
        group.MapPost("/refresh-token", async (DevAuthContext auth) =>
        {
            var user = await auth.GetCurrentUserAsync();
            return Results.Ok(ApiResponse<object>.Ok(new
            {
                accessToken = $"dev-token-{user.Id}",
                refreshToken = $"dev-refresh-{user.Id}",
                expiresAt = DateTime.UtcNow.AddDays(30)
            }));
        });

        // Get current user
        group.MapGet("/me", async (DevAuthContext auth) =>
        {
            var user = await auth.GetCurrentUserAsync();
            return Results.Ok(ApiResponse<object>.Ok(user.ToDto()));
        });

        return group;
    }
    
    // Helper method for test user login
    private static object? GetTestUserResponse(string email, string password)
    {
        var testUsers = new Dictionary<(string email, string password), (string firstName, string lastName, string[] roles)>
        {
            { ("admin@nitc.ac.in", "Admin@123"), ("Admin", "User", new[] { "TENANT_ADMIN" }) },
            { ("superadmin@hostelops.in", "SuperAdmin@123"), ("Super", "Admin", new[] { "SUPER_ADMIN" }) },
            { ("superadmin@hostels.in", "SuperAdmin@123"), ("Super", "Admin", new[] { "SUPER_ADMIN" }) },
            { ("hosteladmin@nitc.ac.in", "Admin@123"), ("Hostel", "Admin", new[] { "HOSTEL_ADMIN" }) },
            { ("warden@nitc.ac.in", "Warden@123"), ("Dr. Suresh", "Kumar", new[] { "WARDEN" }) },
            { ("caretaker@nitc.ac.in", "Caretaker@123"), ("Ravi", "Sharma", new[] { "CARETAKER" }) },
            { ("faculty@nitc.ac.in", "Faculty@123"), ("Dr. Priya", "Nair", new[] { "DEPT_HEAD" }) },
            { ("student@nitc.ac.in", "Student@123"), ("Arun", "Kumar", new[] { "STAFF" }) },
            { ("guest@nitc.ac.in", "Guest@123"), ("Guest", "User", new[] { "GUEST" }) },
        };
        
        var key = (email.ToLower(), password);
        if (!testUsers.TryGetValue(key, out var userData))
            return null;
            
        var userId = Guid.NewGuid();
        var tenantId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        
        return new
        {
            accessToken = $"dev-token-{userId}",
            refreshToken = $"dev-refresh-{userId}",
            expiresAt = DateTime.UtcNow.AddDays(30),
            user = new
            {
                id = userId,
                email = email.ToLower(),
                firstName = userData.firstName,
                lastName = userData.lastName,
                phone = "9876543210",
                isActive = true,
                roles = userData.roles.Select(r => new { id = Guid.NewGuid(), code = r, name = r.Replace("_", " "), description = $"{r} role", isSystemRole = true }),
                tenant = new { id = tenantId, code = "NITC", name = "NIT Calicut" }
            }
        };
    }
}
