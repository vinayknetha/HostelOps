using HostelMS.Application.DTOs.Common;
using HostelMS.Application.DTOs.SuperAdmin;
using HostelMS.Application.Interfaces;
using HostelMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Diagnostics;

namespace HostelMS.Infrastructure.Services;

/// <summary>
/// Service for SuperAdmin cross-tenant operations.
/// Uses SuperAdminRepository (Dapper) for read queries to bypass EF Core entity configuration issues.
/// </summary>
public class SuperAdminService : ISuperAdminService
{
    private readonly ApplicationDbContext _context;
    private readonly SuperAdminRepository _repository;
    private readonly ILogger<SuperAdminService> _logger;

    public SuperAdminService(
        ApplicationDbContext context,
        SuperAdminRepository repository,
        ILogger<SuperAdminService> logger)
    {
        _context = context;
        _repository = repository;
        _logger = logger;
    }

    public async Task<ApiResponse<List<TenantSummaryDto>>> GetAllTenantsAsync()
    {
        try
        {
            var tenants = await _repository.GetAllTenantsAsync();
            return ApiResponse<List<TenantSummaryDto>>.SuccessResponse(tenants);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get all tenants");
            return ApiResponse<List<TenantSummaryDto>>.FailureResponse($"Failed to get tenants: {ex.Message}");
        }
    }

    public async Task<ApiResponse<TenantDetailDto>> GetTenantDetailAsync(Guid tenantId)
    {
        try
        {
            var tenant = await _repository.GetTenantDetailAsync(tenantId);
            if (tenant == null)
            {
                return ApiResponse<TenantDetailDto>.FailureResponse("Tenant not found");
            }
            return ApiResponse<TenantDetailDto>.SuccessResponse(tenant);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get tenant detail for {TenantId}", tenantId);
            return ApiResponse<TenantDetailDto>.FailureResponse($"Failed to get tenant detail: {ex.Message}");
        }
    }

    public async Task<ApiResponse<PagedResponse<UserSummaryDto>>> GetAllUsersAsync(UserSearchParams searchParams)
    {
        try
        {
            var result = await _repository.GetAllUsersAsync(searchParams);
            return ApiResponse<PagedResponse<UserSummaryDto>>.SuccessResponse(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get all users");
            return ApiResponse<PagedResponse<UserSummaryDto>>.FailureResponse($"Failed to get users: {ex.Message}");
        }
    }

    public async Task<ApiResponse<UserDetailDto>> GetUserDetailAsync(Guid userId)
    {
        try
        {
            var user = await _repository.GetUserDetailAsync(userId);
            if (user == null)
            {
                return ApiResponse<UserDetailDto>.FailureResponse("User not found");
            }
            return ApiResponse<UserDetailDto>.SuccessResponse(user);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get user detail for {UserId}", userId);
            return ApiResponse<UserDetailDto>.FailureResponse($"Failed to get user detail: {ex.Message}");
        }
    }

    public async Task<ApiResponse<GlobalAnalyticsDto>> GetGlobalAnalyticsAsync()
    {
        try
        {
            var analytics = await _repository.GetGlobalAnalyticsAsync();
            return ApiResponse<GlobalAnalyticsDto>.SuccessResponse(analytics);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to get global analytics");
            return ApiResponse<GlobalAnalyticsDto>.FailureResponse($"Failed to get analytics: {ex.Message}");
        }
    }

    public async Task<ApiResponse<SystemHealthDto>> GetSystemHealthAsync()
    {
        var health = new SystemHealthDto
        {
            CheckedAt = DateTime.UtcNow,
            Services = new Dictionary<string, string>()
        };

        // Check database connectivity
        var dbStopwatch = Stopwatch.StartNew();
        try
        {
            await _context.Database.ExecuteSqlRawAsync("SELECT 1");
            dbStopwatch.Stop();
            health.Services["Database"] = "Healthy";
            health.DatabaseLatencyMs = dbStopwatch.ElapsedMilliseconds;
        }
        catch (Exception ex)
        {
            health.Services["Database"] = $"Unhealthy: {ex.Message}";
            health.Status = "Degraded";
            _logger.LogError(ex, "Database health check failed");
        }

        // Memory usage
        var process = Process.GetCurrentProcess();
        health.MemoryUsageMb = process.WorkingSet64 / (1024 * 1024);

        // Overall status
        if (health.Services.Values.Any(v => v.StartsWith("Unhealthy")))
        {
            health.Status = "Unhealthy";
        }
        else if (health.Services.Values.Any(v => v.StartsWith("Degraded")))
        {
            health.Status = "Degraded";
        }

        return ApiResponse<SystemHealthDto>.SuccessResponse(health);
    }
}
