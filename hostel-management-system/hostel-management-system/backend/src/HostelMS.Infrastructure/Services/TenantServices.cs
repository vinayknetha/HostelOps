using HostelMS.Application.Interfaces;
using Microsoft.AspNetCore.Http;
using System.Security.Claims;

namespace HostelMS.Infrastructure.Services;

/// <summary>
/// Service to resolve and manage tenant context from HTTP requests
/// </summary>
public class TenantContextService : ITenantContextService
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private Guid _tenantId = Guid.Empty;
    private string? _tenantCode;
    private bool _isResolved;

    public TenantContextService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public Guid GetCurrentTenantId()
    {
        if (!_isResolved)
        {
            ResolveTenant();
        }
        return _tenantId;
    }

    public string? GetCurrentTenantCode()
    {
        if (!_isResolved)
        {
            ResolveTenant();
        }
        return _tenantCode;
    }

    public void SetTenant(Guid tenantId)
    {
        _tenantId = tenantId;
        _isResolved = true;
    }

    public void SetTenantByCode(string tenantCode)
    {
        _tenantCode = tenantCode;
        _isResolved = true;
    }

    public void SetTenantBySubdomain(string subdomain)
    {
        _tenantCode = subdomain.ToUpperInvariant();
        _isResolved = true;
    }

    public Task<TenantDto?> GetTenantAsync(string tenantId)
    {
        // For now, return a simple tenant DTO based on the ID
        // In a real implementation, this would query the database
        if (Guid.TryParse(tenantId, out var parsedId))
        {
            var tenant = new TenantDto
            {
                TenantId = parsedId,
                Code = tenantId,
                Name = tenantId
            };
            return Task.FromResult<TenantDto?>(tenant);
        }

        // Try to resolve by code
        var tenantByCode = new TenantDto
        {
            TenantId = Guid.NewGuid(), // Would come from DB in real implementation
            Code = tenantId,
            Name = tenantId
        };
        return Task.FromResult<TenantDto?>(tenantByCode);
    }

    public void SetCurrentTenant(TenantDto tenant)
    {
        _tenantId = tenant.TenantId;
        _tenantCode = tenant.Code;
        _isResolved = true;
    }

    private void ResolveTenant()
    {
        var context = _httpContextAccessor.HttpContext;
        if (context == null)
        {
            _isResolved = true;
            return;
        }

        // 1. Check for tenant ID in header (for API calls)
        if (context.Request.Headers.TryGetValue("X-Tenant-Id", out var headerTenantId) &&
            Guid.TryParse(headerTenantId, out var parsedId))
        {
            _tenantId = parsedId;
            _isResolved = true;
            return;
        }

        // 2. Check for tenant ID in claims (from JWT)
        var tenantClaim = context.User?.FindFirst("tenant_id");
        if (tenantClaim != null && Guid.TryParse(tenantClaim.Value, out var claimTenantId))
        {
            _tenantId = claimTenantId;
            _isResolved = true;
            return;
        }

        // 3. Resolve from subdomain (e.g., nitc.hostelsystem.com → "NITC")
        var host = context.Request.Host.Host;
        if (!string.IsNullOrEmpty(host))
        {
            var subdomain = ExtractSubdomain(host);
            if (!string.IsNullOrEmpty(subdomain) &&
                !subdomain.Equals("www", StringComparison.OrdinalIgnoreCase) &&
                !subdomain.Equals("api", StringComparison.OrdinalIgnoreCase))
            {
                _tenantCode = subdomain.ToUpperInvariant();
            }
        }

        _isResolved = true;
    }

    private static string? ExtractSubdomain(string host)
    {
        var hostWithoutPort = host.Split(':')[0];
        var parts = hostWithoutPort.Split('.');

        if (parts.Length >= 3)
        {
            return parts[0];
        }

        if (parts.Length == 2 && parts[1].Equals("localhost", StringComparison.OrdinalIgnoreCase))
        {
            return parts[0];
        }

        return null;
    }
}

/// <summary>
/// Service to access current authenticated user information
/// </summary>
public class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    // Custom claim type for assigned hostel ID
    public const string AssignedHostelIdClaimType = "assigned_hostel_id";

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public Guid? GetUserId()
    {
        var userIdString = _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (Guid.TryParse(userIdString, out var userId))
        {
            return userId;
        }
        return null;
    }

    public string? GetUserEmail()
    {
        return _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.Email)?.Value;
    }

    public List<string> GetUserRoles()
    {
        var roleClaims = _httpContextAccessor.HttpContext?.User?.FindAll(ClaimTypes.Role);
        return roleClaims?.Select(c => c.Value).ToList() ?? new List<string>();
    }

    public bool IsInRole(string role)
    {
        return _httpContextAccessor.HttpContext?.User?.IsInRole(role) ?? false;
    }

    public bool IsAuthenticated()
    {
        return _httpContextAccessor.HttpContext?.User?.Identity?.IsAuthenticated ?? false;
    }

    /// <summary>
    /// Gets the assigned hostel ID for Warden/Caretaker roles (NITC requirement)
    /// Returns null if user is not hostel-scoped (Admin can see all)
    /// </summary>
    public Guid? GetAssignedHostelId()
    {
        var hostelIdString = _httpContextAccessor.HttpContext?.User?.FindFirst(AssignedHostelIdClaimType)?.Value;
        if (Guid.TryParse(hostelIdString, out var hostelId))
        {
            return hostelId;
        }
        return null;
    }

    /// <summary>
    /// Checks if the current user is hostel-scoped (Warden or Caretaker)
    /// Hostel-scoped users can only view/manage bookings for their assigned hostel
    /// </summary>
    public bool IsHostelScoped()
    {
        var roles = GetUserRoles();
        // Warden and Caretaker are hostel-scoped, but only if they have an assigned hostel
        var isHostelScopedRole = roles.Contains("WARDEN") || roles.Contains("CARETAKER");

        // Admin and Super Admin are never hostel-scoped - they see everything
        if (roles.Contains("HOSTEL_ADMIN") || roles.Contains("SUPER_ADMIN") || roles.Contains("TENANT_ADMIN"))
        {
            return false;
        }

        return isHostelScopedRole && GetAssignedHostelId().HasValue;
    }
}

/// <summary>
/// JWT token generation service interface
/// </summary>
public interface IJwtTokenService
{
    string GenerateAccessToken(Guid userId, string email, string tenantId, IEnumerable<string> roles);
    string GenerateRefreshToken();
    ClaimsPrincipal? ValidateToken(string token, bool validateLifetime = true);
    DateTime GetAccessTokenExpiry();
}
