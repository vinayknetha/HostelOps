using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Endpoints;
using HostelMS.Api.Models;
using HostelMS.Api.Services;

namespace HostelMS.Api.Extensions;

/// <summary>
/// Extension methods for configuring the HTTP pipeline and endpoints.
/// Extracted from Program.cs for maintainability.
/// </summary>
public static class WebApplicationExtensions
{
    /// <summary>
    /// Runs database schema migrations and seed data on startup.
    /// </summary>
    public static async Task<WebApplication> RunDatabaseMigrationsAsync(this WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<HostelDbContext>();
        try
        {
            await DatabaseMigrationService.RunMigrationsAsync(db);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Schema migration warning: {ex.Message}");
        }

        return app;
    }

    /// <summary>
    /// Configures middleware pipeline (CORS, Swagger, error handling).
    /// </summary>
    public static WebApplication UseApplicationMiddleware(this WebApplication app)
    {
        app.UseCors();
        app.UseStaticFiles(); // Serve uploaded logos from wwwroot/
        app.UseSwagger();
        app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "HostelMS API v1"));

        // Authentication and Authorization middleware
        app.UseAuthentication();
        app.UseAuthorization();

        // Global error handler
        app.Use(async (ctx, next) =>
        {
            try
            {
                await next();
            }
            catch (Exception ex)
            {
                ctx.Response.StatusCode = 500;
                var errorMsg = ex.InnerException?.Message ?? ex.Message;
                Console.WriteLine($"ERROR: {ex}");
                await ctx.Response.WriteAsJsonAsync(ApiResponse<object>.Error(errorMsg));
            }
        });

        return app;
    }

    /// <summary>
    /// Maps all API endpoints (v1 routes, public routes, health check).
    /// </summary>
    public static WebApplication MapApplicationEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api/v1");
        api.MapGroup("/auth").MapAuthEndpoints();
        api.MapGroup("/bookings").MapBookingEndpoints();
        api.MapGroup("/rooms").MapRoomEndpoints();
        api.MapGroup("/guests").MapGuestEndpoints();
        api.MapGroup("/hostels").MapHostelEndpoints();
        api.MapGroup("/payments").MapPaymentEndpoints();
        api.MapGroup("/approvals").MapApprovalEndpoints();
        api.MapGroup("/notifications").MapNotificationEndpoints();
        api.MapGroup("/notification-templates").MapNotificationTemplateEndpoints();
        api.MapGroup("/reports").MapReportEndpoints();
        api.MapGroup("/users").MapUserEndpoints();
        api.MapGroup("/dashboard").MapDashboardEndpoints();
        api.MapGroup("/superadmin").MapSuperAdminEndpoints();
        api.MapGroup("/config").MapWorkflowConfigEndpoints();
        api.MapAmenityEndpoints();
        api.MapSidebarEndpoints();

        // Public endpoints (no auth required)
        var publicApi = api.MapGroup("/public");
        publicApi.MapPublicEndpoints();

        // Health check
        app.MapGet("/health", () => Results.Ok(new { status = "healthy", timestamp = DateTime.UtcNow }));

        return app;
    }
}
