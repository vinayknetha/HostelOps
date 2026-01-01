// =============================================================================
// NITC Hostel Management System - Filters and Base Controllers
// Version: 1.0.0
// Description: Action filters, operation filters, and base controller class
// =============================================================================

using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.OpenApi.Models;
using Swashbuckle.AspNetCore.SwaggerGen;
using HostelMS.Application.Common;
using HostelMS.Application.Interfaces;

namespace HostelMS.API.Filters;

// =============================================================================
// MODEL VALIDATION FILTER
// =============================================================================
public class ValidateModelAttribute : ActionFilterAttribute
{
    public override void OnActionExecuting(ActionExecutingContext context)
    {
        if (!context.ModelState.IsValid)
        {
            var errors = context.ModelState
                .Where(x => x.Value?.Errors.Count > 0)
                .ToDictionary(
                    kvp => kvp.Key,
                    kvp => kvp.Value!.Errors.Select(e => e.ErrorMessage).ToArray()
                );

            var response = new ApiResponse<object>
            {
                Success = false,
                Message = "Validation failed",
                Errors = errors.SelectMany(e => e.Value).ToList()
            };

            context.Result = new BadRequestObjectResult(response);
        }
    }
}

// =============================================================================
// AUDIT LOG FILTER
// =============================================================================
public class AuditLogAttribute : ActionFilterAttribute
{
    private readonly string _action;
    private readonly string _entityType;

    public AuditLogAttribute(string action, string entityType = "")
    {
        _action = action;
        _entityType = entityType;
    }

    public override async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var auditService = context.HttpContext.RequestServices.GetService<IAuditService>();
        var currentUserService = context.HttpContext.RequestServices.GetService<ICurrentUserService>();

        var userId = currentUserService?.UserId;
        var tenantId = context.HttpContext.Items["TenantId"]?.ToString();
        var correlationId = context.HttpContext.Items["CorrelationId"]?.ToString();
        
        var entityId = context.ActionArguments.TryGetValue("id", out var id) ? id?.ToString() : null;
        var oldValues = string.Empty;

        // For update/delete operations, capture old values if needed
        if (_action is "UPDATE" or "DELETE" && !string.IsNullOrEmpty(entityId))
        {
            // Capture would be done here based on entity type
        }

        var result = await next();

        if (result.Exception == null && auditService != null)
        {
            var newValues = result.Result is ObjectResult objectResult 
                ? System.Text.Json.JsonSerializer.Serialize(objectResult.Value) 
                : string.Empty;

            await auditService.LogAsync(new AuditLogEntry
            {
                Action = _action,
                EntityType = string.IsNullOrEmpty(_entityType) 
                    ? context.Controller.GetType().Name.Replace("Controller", "") 
                    : _entityType,
                EntityId = entityId ?? string.Empty,
                UserId = userId ?? 0,
                TenantId = tenantId ?? string.Empty,
                OldValues = oldValues,
                NewValues = newValues.Length > 4000 ? newValues[..4000] : newValues,
                IpAddress = context.HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                UserAgent = context.HttpContext.Request.Headers.UserAgent.ToString(),
                CorrelationId = correlationId ?? string.Empty
            });
        }
    }
}

// =============================================================================
// PERMISSION AUTHORIZATION FILTER
// =============================================================================
public class RequirePermissionAttribute : TypeFilterAttribute
{
    public RequirePermissionAttribute(string permission) : base(typeof(RequirePermissionFilter))
    {
        Arguments = new object[] { permission };
    }
}

public class RequirePermissionFilter : IAsyncAuthorizationFilter
{
    private readonly string _permission;
    private readonly ICurrentUserService _currentUserService;

    public RequirePermissionFilter(string permission, ICurrentUserService currentUserService)
    {
        _permission = permission;
        _currentUserService = currentUserService;
    }

    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        if (!context.HttpContext.User.Identity?.IsAuthenticated ?? true)
        {
            context.Result = new UnauthorizedResult();
            return;
        }

        var hasPermission = await _currentUserService.HasPermissionAsync(_permission);
        if (!hasPermission)
        {
            context.Result = new ForbidResult();
        }
    }
}

// =============================================================================
// TENANT AUTHORIZATION FILTER
// =============================================================================
public class RequireTenantAttribute : TypeFilterAttribute
{
    public RequireTenantAttribute() : base(typeof(RequireTenantFilter)) { }
}

public class RequireTenantFilter : IAsyncAuthorizationFilter
{
    private readonly ITenantContextService _tenantContextService;

    public RequireTenantFilter(ITenantContextService tenantContextService)
    {
        _tenantContextService = tenantContextService;
    }

    public Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var tenant = _tenantContextService.GetCurrentTenant();
        if (tenant == null)
        {
            context.Result = new BadRequestObjectResult(new ApiResponse<object>
            {
                Success = false,
                Message = "A valid tenant context is required for this operation"
            });
        }
        return Task.CompletedTask;
    }
}

// =============================================================================
// SWAGGER OPERATION FILTERS
// =============================================================================
public class SwaggerTenantHeaderOperationFilter : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        operation.Parameters ??= new List<OpenApiParameter>();

        // Add tenant header for non-public endpoints
        var isPublic = context.MethodInfo.GetCustomAttributes(typeof(AllowAnonymousAttribute), true).Any()
            || context.MethodInfo.DeclaringType?.GetCustomAttributes(typeof(AllowAnonymousAttribute), true).Any() == true;

        if (!isPublic)
        {
            // Tenant header is now optional in parameters (shown in Swagger)
            if (!operation.Parameters.Any(p => p.Name == "X-Tenant-Id"))
            {
                operation.Parameters.Add(new OpenApiParameter
                {
                    Name = "X-Tenant-Id",
                    In = ParameterLocation.Header,
                    Required = false,
                    Description = "Tenant identifier (optional if using subdomain)",
                    Schema = new OpenApiSchema { Type = "string" }
                });
            }
        }
    }
}

// =============================================================================
// ALLOW ANONYMOUS ATTRIBUTE (for clarity in our codebase)
// =============================================================================
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public class AllowAnonymousAttribute : Attribute { }

// =============================================================================
// AUDIT SERVICE INTERFACE & ENTRY
// =============================================================================
public interface IAuditService
{
    Task LogAsync(AuditLogEntry entry);
}

public class AuditLogEntry
{
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public long UserId { get; set; }
    public string TenantId { get; set; } = string.Empty;
    public string OldValues { get; set; } = string.Empty;
    public string NewValues { get; set; } = string.Empty;
    public string IpAddress { get; set; } = string.Empty;
    public string UserAgent { get; set; } = string.Empty;
    public string CorrelationId { get; set; } = string.Empty;
}

namespace HostelMS.API.Controllers;

// =============================================================================
// BASE CONTROLLER
// =============================================================================
[ApiController]
[Route("api/v{version:apiVersion}/[controller]")]
[Produces("application/json")]
public abstract class BaseController : ControllerBase
{
    /// <summary>
    /// Gets the current user's ID from claims
    /// </summary>
    protected long CurrentUserId => 
        long.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value, out var id) 
            ? id : 0;

    /// <summary>
    /// Gets the current user's email from claims
    /// </summary>
    protected string CurrentUserEmail => 
        User.FindFirst(ClaimTypes.Email)?.Value ?? User.FindFirst("email")?.Value ?? string.Empty;

    /// <summary>
    /// Gets the current user's roles from claims
    /// </summary>
    protected IEnumerable<string> CurrentUserRoles =>
        User.FindAll(ClaimTypes.Role).Select(c => c.Value);

    /// <summary>
    /// Gets the current tenant ID from context
    /// </summary>
    protected string CurrentTenantId =>
        HttpContext.Items["TenantId"]?.ToString() ?? string.Empty;

    /// <summary>
    /// Gets the correlation ID from context
    /// </summary>
    protected string CorrelationId =>
        HttpContext.Items["CorrelationId"]?.ToString() ?? string.Empty;

    /// <summary>
    /// Creates a standardized success response
    /// </summary>
    protected ActionResult<ApiResponse<T>> Success<T>(T data, string message = "Success")
    {
        return Ok(new ApiResponse<T>
        {
            Success = true,
            Message = message,
            Data = data
        });
    }

    /// <summary>
    /// Creates a standardized created response
    /// </summary>
    protected ActionResult<ApiResponse<T>> Created<T>(T data, string actionName, object? routeValues = null)
    {
        return CreatedAtAction(actionName, routeValues, new ApiResponse<T>
        {
            Success = true,
            Message = "Created successfully",
            Data = data
        });
    }

    /// <summary>
    /// Creates a standardized error response
    /// </summary>
    protected ActionResult<ApiResponse<T>> Error<T>(string message, int statusCode = 400)
    {
        return StatusCode(statusCode, new ApiResponse<T>
        {
            Success = false,
            Message = message
        });
    }

    /// <summary>
    /// Creates a standardized not found response
    /// </summary>
    protected ActionResult<ApiResponse<T>> NotFoundResponse<T>(string entityName, object key)
    {
        return NotFound(new ApiResponse<T>
        {
            Success = false,
            Message = $"{entityName} with ID '{key}' was not found"
        });
    }

    /// <summary>
    /// Creates a standardized paged response
    /// </summary>
    protected ActionResult<PagedResponse<T>> PagedSuccess<T>(
        IEnumerable<T> items, 
        int totalCount, 
        int page, 
        int pageSize)
    {
        return Ok(new PagedResponse<T>
        {
            Success = true,
            Message = "Success",
            Data = items.ToList(),
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = (int)Math.Ceiling(totalCount / (double)pageSize)
        });
    }

    /// <summary>
    /// Creates a standardized no content response for successful deletes
    /// </summary>
    protected new ActionResult NoContent()
    {
        return StatusCode(204);
    }

    /// <summary>
    /// Validates that the request is for the same tenant
    /// </summary>
    protected bool IsSameTenant(string tenantId)
    {
        return string.Equals(CurrentTenantId, tenantId, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Checks if user has a specific role
    /// </summary>
    protected bool HasRole(string role)
    {
        return CurrentUserRoles.Contains(role, StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Checks if user is a super admin
    /// </summary>
    protected bool IsSuperAdmin => HasRole("SUPER_ADMIN");

    /// <summary>
    /// Checks if user is a tenant admin
    /// </summary>
    protected bool IsTenantAdmin => HasRole("TENANT_ADMIN") || IsSuperAdmin;
}

// =============================================================================
// API RESPONSE MODELS (moved to shared location)
// =============================================================================
namespace HostelMS.Application.Common;

public class ApiResponse<T>
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
    public List<string> Errors { get; set; } = new();
}

public class PagedResponse<T> : ApiResponse<List<T>>
{
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
    public bool HasNextPage => Page < TotalPages;
    public bool HasPreviousPage => Page > 1;
}

public class PaginationParams
{
    private const int MaxPageSize = 100;
    private int _pageSize = 10;

    public int Page { get; set; } = 1;
    
    public int PageSize
    {
        get => _pageSize;
        set => _pageSize = value > MaxPageSize ? MaxPageSize : value;
    }

    public string? SortBy { get; set; }
    public bool SortDescending { get; set; }
    public string? Search { get; set; }
}
