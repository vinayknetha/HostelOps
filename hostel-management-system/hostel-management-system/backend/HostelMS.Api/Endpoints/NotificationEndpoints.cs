using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class NotificationEndpoints
{
    public static RouteGroupBuilder MapNotificationEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/notifications
        group.MapGet("/", async (HostelDbContext db, DevAuthContext auth, [AsParameters] PaginationParams p, bool? unreadOnly) =>
        {
            var userId = await auth.GetUserIdAsync();

            var query = db.Notifications
                .Where(n => n.UserId == userId)
                .AsQueryable();

            if (unreadOnly == true)
                query = query.Where(n => n.ReadAt == null);

            query = query.OrderByDescending(n => n.CreatedAt);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(n => n.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/notifications/unread-count
        group.MapGet("/unread-count", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var userId = await auth.GetUserIdAsync();
            var count = await db.Notifications.CountAsync(n => n.UserId == userId && n.ReadAt == null);
            return Results.Ok(ApiResponse<object>.Ok(new { unreadCount = count }));
        });

        // POST /api/v1/notifications/{id}/mark-read
        group.MapPost("/{id:guid}/mark-read", async (Guid id, HostelDbContext db) =>
        {
            var notification = await db.Notifications.FindAsync(id);
            if (notification is null) return Results.NotFound(ApiResponse<object>.Error("Notification not found"));

            notification.ReadAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { id, readAt = notification.ReadAt }));
        });

        // PATCH/POST /api/v1/notifications/{id}/read - compatibility alias for frontend
        group.MapMethods("/{id:guid}/read", new[] { "PATCH", "POST" }, async (Guid id, HostelDbContext db) =>
        {
            var notification = await db.Notifications.FindAsync(id);
            if (notification is null) return Results.NotFound(ApiResponse<object>.Error("Notification not found"));

            notification.ReadAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { id, readAt = notification.ReadAt }));
        });

        // POST /api/v1/notifications/mark-all-read
        group.MapPost("/mark-all-read", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var userId = await auth.GetUserIdAsync();
            var notifications = await db.Notifications
                .Where(n => n.UserId == userId && n.ReadAt == null)
                .ToListAsync();

            foreach (var n in notifications)
            {
                n.ReadAt = DateTime.UtcNow;
            }

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(new { markedCount = notifications.Count }));
        });

        // DELETE /api/v1/notifications/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var notification = await db.Notifications.FindAsync(id);
            if (notification is null) return Results.NotFound(ApiResponse<object>.Error("Notification not found"));

            db.Notifications.Remove(notification);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        return group;
    }
}
