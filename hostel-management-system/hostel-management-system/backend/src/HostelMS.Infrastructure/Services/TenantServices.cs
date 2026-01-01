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
    private string? _tenantId;
    private bool _isResolved;

    public TenantContextService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public string? TenantId
    {
        get
        {
            if (!_isResolved)
            {
                _tenantId = ResolveTenantId();
                _isResolved = true;
            }
            return _tenantId;
        }
    }

    public void SetTenant(string tenantId)
    {
        _tenantId = tenantId;
        _isResolved = true;
    }

    public void ClearTenant()
    {
        _tenantId = null;
        _isResolved = false;
    }

    private string? ResolveTenantId()
    {
        var context = _httpContextAccessor.HttpContext;
        if (context == null) return null;

        // 1. Check for tenant ID in header (for API calls)
        if (context.Request.Headers.TryGetValue("X-Tenant-Id", out var headerTenantId) &&
            !string.IsNullOrEmpty(headerTenantId))
        {
            return headerTenantId!;
        }

        // 2. Check for tenant ID in claims (from JWT)
        var tenantClaim = context.User?.FindFirst("tenant_id");
        if (tenantClaim != null && !string.IsNullOrEmpty(tenantClaim.Value))
        {
            return tenantClaim.Value;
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
                return subdomain.ToUpperInvariant();
            }
        }

        // 4. Check query parameter (for testing/admin purposes)
        if (context.Request.Query.TryGetValue("tenantId", out var queryTenantId) &&
            !string.IsNullOrEmpty(queryTenantId))
        {
            return queryTenantId!;
        }

        return null;
    }

    private static string? ExtractSubdomain(string host)
    {
        // Remove port if present
        var hostWithoutPort = host.Split(':')[0];
        
        // Split by dots
        var parts = hostWithoutPort.Split('.');
        
        // If we have at least 3 parts (subdomain.domain.tld), return the first part
        if (parts.Length >= 3)
        {
            return parts[0];
        }
        
        // For localhost with subdomain pattern (nitc.localhost)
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

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public string? UserId => _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    
    public string? UserName => _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.Name)?.Value;
    
    public string? Email => _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.Email)?.Value;
    
    public string? TenantId => _httpContextAccessor.HttpContext?.User?.FindFirst("tenant_id")?.Value;
    
    public IEnumerable<string> Roles
    {
        get
        {
            var roleClaims = _httpContextAccessor.HttpContext?.User?.FindAll(ClaimTypes.Role);
            return roleClaims?.Select(c => c.Value) ?? Enumerable.Empty<string>();
        }
    }

    public bool IsAuthenticated => _httpContextAccessor.HttpContext?.User?.Identity?.IsAuthenticated ?? false;
    
    public bool IsInRole(string role)
    {
        return _httpContextAccessor.HttpContext?.User?.IsInRole(role) ?? false;
    }

    public bool HasPermission(string permission)
    {
        var permissionClaims = _httpContextAccessor.HttpContext?.User?.FindAll("permission");
        return permissionClaims?.Any(c => c.Value.Equals(permission, StringComparison.OrdinalIgnoreCase)) ?? false;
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
