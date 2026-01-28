using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Models;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class NotificationTemplateEndpoints
{
    public static RouteGroupBuilder MapNotificationTemplateEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/notification-templates
        group.MapGet("/", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            
            var templates = await db.NotificationTemplates
                .Where(t => t.TenantId == tenantId)
                .OrderBy(t => t.TemplateCode)
                .ToListAsync();

            var result = templates.Select(t => new
            {
                id = t.Id,
                code = t.TemplateCode,
                name = t.Name,
                channel = t.Channel.ToString().ToLower(),
                subject = t.Subject ?? "",
                body = t.Body,
                active = t.IsActive
            });

            return Results.Ok(result);
        });

        // GET /api/v1/notification-templates/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var template = await db.NotificationTemplates.FindAsync(id);
            if (template is null) 
                return Results.NotFound(ApiResponse<object>.Error("Template not found"));

            return Results.Ok(new
            {
                id = template.Id,
                code = template.TemplateCode,
                name = template.Name,
                channel = template.Channel.ToString().ToLower(),
                subject = template.Subject ?? "",
                body = template.Body,
                active = template.IsActive
            });
        });

        // PUT /api/v1/notification-templates/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateNotificationTemplateRequest req, HostelDbContext db) =>
        {
            var template = await db.NotificationTemplates.FindAsync(id);
            if (template is null) 
                return Results.NotFound(ApiResponse<object>.Error("Template not found"));

            if (req.Name != null) template.Name = req.Name;
            if (req.Subject != null) template.Subject = req.Subject;
            if (req.Body != null) template.Body = req.Body;
            if (req.Active.HasValue) template.IsActive = req.Active.Value;

            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                id = template.Id,
                code = template.TemplateCode,
                name = template.Name,
                channel = template.Channel.ToString().ToLower(),
                subject = template.Subject ?? "",
                body = template.Body,
                active = template.IsActive
            });
        });

        // POST /api/v1/notification-templates
        group.MapPost("/", async (CreateNotificationTemplateRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var template = new NotificationTemplate
            {
                TenantId = tenantId,
                TemplateCode = req.Code,
                Name = req.Name,
                Channel = Enum.TryParse<Enums.NotificationChannel>(req.Channel, true, out var channel) 
                    ? channel 
                    : Enums.NotificationChannel.Email,
                Subject = req.Subject,
                Body = req.Body,
                IsActive = req.Active ?? true
            };

            db.NotificationTemplates.Add(template);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/notification-templates/{template.Id}", new
            {
                id = template.Id,
                code = template.TemplateCode,
                name = template.Name,
                channel = template.Channel.ToString().ToLower(),
                subject = template.Subject ?? "",
                body = template.Body,
                active = template.IsActive
            });
        });

        // DELETE /api/v1/notification-templates/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var template = await db.NotificationTemplates.FindAsync(id);
            if (template is null) 
                return Results.NotFound(ApiResponse<object>.Error("Template not found"));

            db.NotificationTemplates.Remove(template);
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        return group;
    }
}

public record UpdateNotificationTemplateRequest(
    string? Name,
    string? Subject,
    string? Body,
    bool? Active
);

public record CreateNotificationTemplateRequest(
    string Code,
    string Name,
    string Channel,
    string? Subject,
    string Body,
    bool? Active
);
