using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;
using System.Text.Json;

namespace HostelMS.Api.Endpoints;

public static class WorkflowConfigEndpoints
{
    public static RouteGroupBuilder MapWorkflowConfigEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/config/workflows - List all workflows for tenant
        group.MapGet("/workflows", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var workflows = await db.ApprovalWorkflows
                .Include(w => w.Levels.OrderBy(l => l.LevelOrder))
                .Where(w => w.TenantId == tenantId)
                .OrderBy(w => w.Name)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(workflows.Select(w => w.ToWorkflowDto())));
        });

        // GET /api/v1/config/workflows/{id} - Get workflow with levels
        group.MapGet("/workflows/{id:guid}", async (Guid id, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var workflow = await db.ApprovalWorkflows
                .Include(w => w.Levels.OrderBy(l => l.LevelOrder))
                    .ThenInclude(l => l.ApproverUser)
                .Where(w => w.TenantId == tenantId && w.Id == id)
                .FirstOrDefaultAsync();

            if (workflow == null)
                return Results.NotFound(ApiResponse<object>.Error("Workflow not found"));

            return Results.Ok(ApiResponse<object>.Ok(workflow.ToWorkflowDto()));
        });

        // POST /api/v1/config/workflows - Create new workflow
        group.MapPost("/workflows", async (CreateWorkflowRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            // Parse booking type
            if (!Enum.TryParse<BookingType>(req.BookingType, true, out var bookingType))
                return Results.BadRequest(ApiResponse<object>.Error($"Invalid booking type: {req.BookingType}"));

            // Check if workflow already exists for this booking type
            var existingWorkflow = await db.ApprovalWorkflows
                .Where(w => w.TenantId == tenantId && w.BookingType == bookingType && w.IsActive)
                .FirstOrDefaultAsync();

            if (existingWorkflow != null)
                return Results.BadRequest(ApiResponse<object>.Error($"An active workflow already exists for {req.BookingType} bookings"));

            var workflow = new ApprovalWorkflow
            {
                TenantId = tenantId,
                Name = req.Name,
                BookingType = bookingType,
                Description = req.Description,
                IsActive = true
            };

            db.ApprovalWorkflows.Add(workflow);
            await db.SaveChangesAsync();

            // Add levels if provided
            if (req.Levels != null && req.Levels.Count > 0)
            {
                foreach (var levelReq in req.Levels)
                {
                    var level = new ApprovalLevel
                    {
                        TenantId = tenantId,
                        WorkflowId = workflow.Id,
                        LevelOrder = levelReq.LevelOrder,
                        LevelName = levelReq.LevelName,
                        ApproverRoleCode = levelReq.ApproverRoleCode,
                        ApproverUserId = levelReq.ApproverUserId,
                        EscalationHours = levelReq.EscalationHours,
                        IsRequired = levelReq.IsRequired
                    };
                    db.ApprovalLevels.Add(level);
                }
                await db.SaveChangesAsync();
            }

            // Reload with levels
            var created = await db.ApprovalWorkflows
                .Include(w => w.Levels.OrderBy(l => l.LevelOrder))
                .FirstAsync(w => w.Id == workflow.Id);

            return Results.Created($"/api/v1/config/workflows/{workflow.Id}",
                ApiResponse<object>.Ok(created.ToWorkflowDto()));
        });

        // PUT /api/v1/config/workflows/{id} - Update workflow
        group.MapPut("/workflows/{id:guid}", async (Guid id, UpdateWorkflowRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var workflow = await db.ApprovalWorkflows
                .Where(w => w.TenantId == tenantId && w.Id == id)
                .FirstOrDefaultAsync();

            if (workflow == null)
                return Results.NotFound(ApiResponse<object>.Error("Workflow not found"));

            if (req.Name != null) workflow.Name = req.Name;
            if (req.Description != null) workflow.Description = req.Description;
            if (req.IsActive.HasValue) workflow.IsActive = req.IsActive.Value;

            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(workflow.ToWorkflowDto()));
        });

        // DELETE /api/v1/config/workflows/{id} - Soft delete workflow
        group.MapDelete("/workflows/{id:guid}", async (Guid id, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var workflow = await db.ApprovalWorkflows
                .Where(w => w.TenantId == tenantId && w.Id == id)
                .FirstOrDefaultAsync();

            if (workflow == null)
                return Results.NotFound(ApiResponse<object>.Error("Workflow not found"));

            // Soft delete by deactivating
            workflow.IsActive = false;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { message = "Workflow deactivated" }));
        });

        // POST /api/v1/config/workflows/{id}/levels - Add level to workflow
        group.MapPost("/workflows/{workflowId:guid}/levels", async (Guid workflowId, CreateLevelRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var workflow = await db.ApprovalWorkflows
                .Include(w => w.Levels)
                .Where(w => w.TenantId == tenantId && w.Id == workflowId)
                .FirstOrDefaultAsync();

            if (workflow == null)
                return Results.NotFound(ApiResponse<object>.Error("Workflow not found"));

            // Determine level order if not specified
            var levelOrder = req.LevelOrder;
            if (levelOrder == 0)
                levelOrder = workflow.Levels.Count > 0 ? workflow.Levels.Max(l => l.LevelOrder) + 1 : 1;

            var level = new ApprovalLevel
            {
                TenantId = tenantId,
                WorkflowId = workflowId,
                LevelOrder = levelOrder,
                LevelName = req.LevelName,
                ApproverRoleCode = req.ApproverRoleCode,
                ApproverUserId = req.ApproverUserId,
                EscalationHours = req.EscalationHours,
                IsRequired = req.IsRequired
            };

            db.ApprovalLevels.Add(level);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/config/workflows/{workflowId}/levels/{level.Id}",
                ApiResponse<object>.Ok(level.ToLevelDto()));
        });

        // PUT /api/v1/config/workflows/{workflowId}/levels/{levelId} - Update level
        group.MapPut("/workflows/{workflowId:guid}/levels/{levelId:guid}", async (Guid workflowId, Guid levelId, UpdateLevelRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var level = await db.ApprovalLevels
                .Where(l => l.TenantId == tenantId && l.WorkflowId == workflowId && l.Id == levelId)
                .FirstOrDefaultAsync();

            if (level == null)
                return Results.NotFound(ApiResponse<object>.Error("Level not found"));

            if (req.LevelName != null) level.LevelName = req.LevelName;
            if (req.ApproverRoleCode != null) level.ApproverRoleCode = req.ApproverRoleCode;
            if (req.ApproverUserId.HasValue) level.ApproverUserId = req.ApproverUserId;
            if (req.EscalationHours.HasValue) level.EscalationHours = req.EscalationHours.Value;
            if (req.IsRequired.HasValue) level.IsRequired = req.IsRequired.Value;

            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(level.ToLevelDto()));
        });

        // DELETE /api/v1/config/workflows/{workflowId}/levels/{levelId} - Remove level
        group.MapDelete("/workflows/{workflowId:guid}/levels/{levelId:guid}", async (Guid workflowId, Guid levelId, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var level = await db.ApprovalLevels
                .Where(l => l.TenantId == tenantId && l.WorkflowId == workflowId && l.Id == levelId)
                .FirstOrDefaultAsync();

            if (level == null)
                return Results.NotFound(ApiResponse<object>.Error("Level not found"));

            db.ApprovalLevels.Remove(level);
            await db.SaveChangesAsync();

            // Reorder remaining levels
            var remainingLevels = await db.ApprovalLevels
                .Where(l => l.WorkflowId == workflowId)
                .OrderBy(l => l.LevelOrder)
                .ToListAsync();

            for (int i = 0; i < remainingLevels.Count; i++)
            {
                remainingLevels[i].LevelOrder = i + 1;
            }
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { message = "Level removed" }));
        });

        // POST /api/v1/config/workflows/{workflowId}/levels/reorder - Reorder levels
        group.MapPost("/workflows/{workflowId:guid}/levels/reorder", async (Guid workflowId, ReorderLevelsRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var workflow = await db.ApprovalWorkflows
                .Include(w => w.Levels)
                .Where(w => w.TenantId == tenantId && w.Id == workflowId)
                .FirstOrDefaultAsync();

            if (workflow == null)
                return Results.NotFound(ApiResponse<object>.Error("Workflow not found"));

            // Validate all level IDs belong to this workflow
            var levelIds = workflow.Levels.Select(l => l.Id).ToHashSet();
            if (!req.LevelIds.All(id => levelIds.Contains(id)))
                return Results.BadRequest(ApiResponse<object>.Error("Invalid level IDs"));

            // Update order
            for (int i = 0; i < req.LevelIds.Count; i++)
            {
                var level = workflow.Levels.First(l => l.Id == req.LevelIds[i]);
                level.LevelOrder = i + 1;
            }
            await db.SaveChangesAsync();

            // Reload and return
            var updated = await db.ApprovalWorkflows
                .Include(w => w.Levels.OrderBy(l => l.LevelOrder))
                .FirstAsync(w => w.Id == workflowId);

            return Results.Ok(ApiResponse<object>.Ok(updated.ToWorkflowDto()));
        });

        // GET /api/v1/config/tenant - Get current tenant info
        group.MapGet("/tenant", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var tenant = await db.Tenants.FindAsync(tenantId);
            
            if (tenant == null)
                return Results.NotFound(ApiResponse<object>.Error("Tenant not found"));

            return Results.Ok(ApiResponse<object>.Ok(tenant.ToDto()));
        });

        // PUT /api/v1/config/tenant - Update tenant info
        group.MapPut("/tenant", async (UpdateTenantRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var tenant = await db.Tenants.FindAsync(tenantId);
            
            if (tenant == null)
                return Results.NotFound(ApiResponse<object>.Error("Tenant not found"));

            if (req.Name != null) tenant.Name = req.Name;
            if (req.ContactEmail != null) tenant.ContactEmail = req.ContactEmail;
            if (req.ContactPhone != null) tenant.ContactPhone = req.ContactPhone;
            if (req.Address != null) tenant.Address = req.Address;
            if (req.LogoUrl != null) tenant.LogoUrl = req.LogoUrl;
            if (req.PrimaryColor != null) tenant.PrimaryColor = req.PrimaryColor;
            if (req.SecondaryColor != null) tenant.SecondaryColor = req.SecondaryColor;

            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(tenant.ToDto()));
        });

        // POST /api/v1/config/upload-logo - Upload tenant logo image
        group.MapPost("/upload-logo", async (HttpRequest httpReq, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var tenant = await db.Tenants.FindAsync(tenantId);
            if (tenant == null)
                return Results.NotFound(ApiResponse<object>.Error("Tenant not found"));

            if (!httpReq.HasFormContentType)
                return Results.BadRequest(ApiResponse<object>.Error("Request must be multipart/form-data"));

            var form = await httpReq.ReadFormAsync();
            var file = form.Files.GetFile("logo");
            if (file == null || file.Length == 0)
                return Results.BadRequest(ApiResponse<object>.Error("No logo file provided"));

            // Validate file type
            var allowedTypes = new[] { "image/png", "image/jpeg", "image/jpg", "image/gif", "image/svg+xml", "image/webp" };
            if (!allowedTypes.Contains(file.ContentType.ToLower()))
                return Results.BadRequest(ApiResponse<object>.Error("Invalid file type. Allowed: PNG, JPEG, GIF, SVG, WebP"));

            // Validate file size (max 2MB)
            if (file.Length > 2 * 1024 * 1024)
                return Results.BadRequest(ApiResponse<object>.Error("File size must be less than 2MB"));

            // Save file
            var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads", "logos");
            Directory.CreateDirectory(uploadsDir);

            var ext = Path.GetExtension(file.FileName).ToLower();
            var fileName = $"{tenantId}{ext}";
            var filePath = Path.Combine(uploadsDir, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            // Update tenant logoUrl
            var logoUrl = $"/uploads/logos/{fileName}";
            tenant.LogoUrl = logoUrl;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { logoUrl }));
        }).DisableAntiforgery();

        // GET /api/v1/config/roles - Get available roles for approvers
        group.MapGet("/roles", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var roles = await db.Roles
                .Where(r => r.TenantId == tenantId && r.IsSystemRole)
                .OrderBy(r => r.Name)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(roles.Select(r => new
            {
                r.Id,
                r.Code,
                r.Name,
                r.Description
            })));
        }).AllowAnonymous();

        // GET /api/v1/config/users - Get users that can be specific approvers
        group.MapGet("/users", async (HostelDbContext db, DevAuthContext auth, string? roleCode) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var query = db.Users
                .Include(u => u.UserRoles)
                    .ThenInclude(ur => ur.Role)
                .Where(u => u.TenantId == tenantId && u.IsActive);

            if (!string.IsNullOrEmpty(roleCode))
            {
                query = query.Where(u => u.UserRoles.Any(ur => ur.Role!.Code == roleCode));
            }

            var users = await query
                .OrderBy(u => u.FirstName)
                .ThenBy(u => u.LastName)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(users.Select(u => new
            {
                u.Id,
                u.Email,
                u.FullName,
                u.Department,
                u.Designation,
                Roles = u.UserRoles.Select(ur => ur.Role?.Code).Where(c => c != null)
            })));
        });

        // GET /api/v1/config/landing-page - frontend compatibility endpoint
        group.MapGet("/landing-page", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var configSection = await db.SystemConfigurations
                .Where(s => s.TenantId == tenantId && s.ConfigKey == "LANDING_PAGE_CONFIG")
                .FirstOrDefaultAsync();

            var imagesSection = await db.SystemConfigurations
                .Where(s => s.TenantId == tenantId && s.ConfigKey == "LANDING_PAGE_IMAGES")
                .FirstOrDefaultAsync();

            object config = new { };
            Dictionary<string, string> images = new();

            if (!string.IsNullOrWhiteSpace(configSection?.ConfigValue))
            {
                try
                {
                    config = JsonSerializer.Deserialize<JsonElement>(configSection.ConfigValue!);
                }
                catch
                {
                    config = new { };
                }
            }

            if (!string.IsNullOrWhiteSpace(imagesSection?.ConfigValue))
            {
                try
                {
                    images = JsonSerializer.Deserialize<Dictionary<string, string>>(imagesSection.ConfigValue!) ?? new();
                }
                catch
                {
                    images = new();
                }
            }

            return Results.Ok(ApiResponse<object>.Ok(new { config, images }));
        });

        // PUT /api/v1/config/landing-page - save/reset landing page config
        group.MapPut("/landing-page", async (JsonElement req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var section = await db.SystemConfigurations
                .Where(s => s.TenantId == tenantId && s.ConfigKey == "LANDING_PAGE_CONFIG")
                .FirstOrDefaultAsync();

            var isReset = req.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined;

            if (section == null)
            {
                section = new SystemConfiguration
                {
                    TenantId = tenantId,
                    ConfigKey = "LANDING_PAGE_CONFIG",
                    ConfigValue = isReset ? "{}" : req.GetRawText(),
                    ConfigType = "Json",
                    Category = "LandingPage",
                    Description = "Public landing page configuration"
                };
                db.SystemConfigurations.Add(section);
            }
            else
            {
                section.ConfigValue = isReset ? "{}" : req.GetRawText();
            }

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(new { message = isReset ? "Landing page reset" : "Landing page saved" }));
        });

        // POST /api/v1/config/landing-page/image - save image data URL
        group.MapPost("/landing-page/image", async (JsonElement req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var section = req.TryGetProperty("section", out var secEl) ? secEl.GetString() : null;
            var slotKey = req.TryGetProperty("slotKey", out var slotEl) ? slotEl.GetString() : null;
            var imageData = req.TryGetProperty("imageData", out var imgEl) ? imgEl.GetString() : null;

            if (string.IsNullOrWhiteSpace(section) || string.IsNullOrWhiteSpace(slotKey) || string.IsNullOrWhiteSpace(imageData))
                return Results.BadRequest(ApiResponse<object>.Error("section, slotKey and imageData are required"));

            var key = $"{section}/{slotKey}";

            var imagesSection = await db.SystemConfigurations
                .Where(s => s.TenantId == tenantId && s.ConfigKey == "LANDING_PAGE_IMAGES")
                .FirstOrDefaultAsync();

            Dictionary<string, string> images = new();
            if (!string.IsNullOrWhiteSpace(imagesSection?.ConfigValue))
            {
                try
                {
                    images = JsonSerializer.Deserialize<Dictionary<string, string>>(imagesSection.ConfigValue!) ?? new();
                }
                catch
                {
                    images = new();
                }
            }

            images[key] = imageData!;
            var content = JsonSerializer.Serialize(images);

            if (imagesSection == null)
            {
                imagesSection = new SystemConfiguration
                {
                    TenantId = tenantId,
                    ConfigKey = "LANDING_PAGE_IMAGES",
                    ConfigValue = content,
                    ConfigType = "Json",
                    Category = "LandingPage",
                    Description = "Public landing page images map"
                };
                db.SystemConfigurations.Add(imagesSection);
            }
            else
            {
                imagesSection.ConfigValue = content;
            }

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(new { key, dataUrl = imageData }));
        });

        // DELETE /api/v1/config/landing-page/image/{section}/{slotKey}
        group.MapDelete("/landing-page/image/{section}/{slotKey}", async (string section, string slotKey, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var key = $"{section}/{slotKey}";

            var imagesSection = await db.SystemConfigurations
                .Where(s => s.TenantId == tenantId && s.ConfigKey == "LANDING_PAGE_IMAGES")
                .FirstOrDefaultAsync();

            if (imagesSection == null || string.IsNullOrWhiteSpace(imagesSection.ConfigValue))
                return Results.Ok(ApiResponse<object>.Ok(new { key, removed = false }));

            Dictionary<string, string> images;
            try
            {
                images = JsonSerializer.Deserialize<Dictionary<string, string>>(imagesSection.ConfigValue!) ?? new();
            }
            catch
            {
                images = new();
            }

            var removed = images.Remove(key);
            imagesSection.ConfigValue = JsonSerializer.Serialize(images);
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new { key, removed }));
        });

        return group;
    }

    // Extension methods for DTOs
    private static object ToWorkflowDto(this ApprovalWorkflow w) => new
    {
        w.Id,
        w.TenantId,
        w.Name,
        BookingType = w.BookingType.ToString(),
        w.Description,
        w.IsActive,
        w.CreatedAt,
        w.UpdatedAt,
        Levels = w.Levels.OrderBy(l => l.LevelOrder).Select(l => l.ToLevelDto())
    };

    private static object ToLevelDto(this ApprovalLevel l) => new
    {
        l.Id,
        l.WorkflowId,
        l.LevelOrder,
        l.LevelName,
        l.ApproverRoleCode,
        l.ApproverUserId,
        ApproverUser = l.ApproverUser != null ? new { l.ApproverUser.Id, l.ApproverUser.FullName, l.ApproverUser.Email } : null,
        l.EscalationHours,
        l.IsRequired
    };
}
