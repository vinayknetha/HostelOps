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
        // Login - finds user by email in real database, skips password check in dev mode
        group.MapPost("/login", async (LoginRequest req, HostelDbContext db) =>
        {
            var user = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Email == req.Email && u.IsActive);

            if (user == null)
                return Results.BadRequest(ApiResponse<object>.Error("User not found or inactive"));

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
}
