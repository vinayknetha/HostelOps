// =============================================================================
// NITC Hostel Management System - SuperAdmin Controller
// Version: 1.0.0
// Description: Handles SuperAdmin operations including cross-tenant management
//              and user impersonation
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.DTOs.SuperAdmin;
using HostelMS.Application.Interfaces;
using HostelMS.Domain.Enums;

namespace HostelMS.API.Controllers;

/// <summary>
/// SuperAdmin operations - cross-tenant management and user impersonation
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/superadmin")]
[Produces("application/json")]
[Authorize(Policy = "SuperAdminOnly")]
public class SuperAdminController : BaseController
{
    private readonly ISuperAdminService _superAdminService;
    private readonly IImpersonationService _impersonationService;
    private readonly ILogger<SuperAdminController> _logger;

    public SuperAdminController(
        ISuperAdminService superAdminService,
        IImpersonationService impersonationService,
        ILogger<SuperAdminController> logger)
    {
        _superAdminService = superAdminService;
        _impersonationService = impersonationService;
        _logger = logger;
    }

    // =============================================================================
    // TENANT MANAGEMENT
    // =============================================================================

    /// <summary>
    /// Get all tenants summary
    /// </summary>
    /// <returns>List of all tenants with statistics</returns>
    [HttpGet("tenants")]
    [ProducesResponseType(typeof(ApiResponse<List<TenantSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<TenantSummaryDto>>>> GetAllTenants()
    {
        _logger.LogInformation("SuperAdmin {UserId} requested all tenants", CurrentUserId);

        var result = await _superAdminService.GetAllTenantsAsync();

        if (!result.Success)
        {
            return Error<List<TenantSummaryDto>>(result.Message ?? "Failed to get tenants");
        }

        return Success(result.Data!, "Tenants retrieved successfully");
    }

    /// <summary>
    /// Get detailed tenant information
    /// </summary>
    /// <param name="id">Tenant ID</param>
    /// <returns>Detailed tenant information including users and hostels</returns>
    [HttpGet("tenants/{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<TenantDetailDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<TenantDetailDto>>> GetTenantDetail(Guid id)
    {
        _logger.LogInformation("SuperAdmin {UserId} requested tenant detail for {TenantId}", CurrentUserId, id);

        var result = await _superAdminService.GetTenantDetailAsync(id);

        if (!result.Success)
        {
            return NotFoundResponse<TenantDetailDto>("Tenant", id);
        }

        return Success(result.Data!, "Tenant detail retrieved successfully");
    }

    // =============================================================================
    // USER MANAGEMENT (CROSS-TENANT)
    // =============================================================================

    /// <summary>
    /// Search all users across tenants
    /// </summary>
    /// <param name="searchParams">Search and filter parameters</param>
    /// <returns>Paged list of users</returns>
    [HttpGet("users")]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<UserSummaryDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResponse<UserSummaryDto>>>> GetAllUsers(
        [FromQuery] UserSearchParams searchParams)
    {
        _logger.LogInformation("SuperAdmin {UserId} searching users with term: {SearchTerm}",
            CurrentUserId, searchParams.SearchTerm);

        var result = await _superAdminService.GetAllUsersAsync(searchParams);

        if (!result.Success)
        {
            return Error<PagedResponse<UserSummaryDto>>(result.Message ?? "Failed to search users");
        }

        return Success(result.Data!, "Users retrieved successfully");
    }

    /// <summary>
    /// Get detailed user information
    /// </summary>
    /// <param name="id">User ID</param>
    /// <returns>Detailed user information including activity</returns>
    [HttpGet("users/{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<UserDetailDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<UserDetailDto>>> GetUserDetail(Guid id)
    {
        _logger.LogInformation("SuperAdmin {UserId} requested user detail for {TargetUserId}",
            CurrentUserId, id);

        var result = await _superAdminService.GetUserDetailAsync(id);

        if (!result.Success)
        {
            return NotFoundResponse<UserDetailDto>("User", id);
        }

        return Success(result.Data!, "User detail retrieved successfully");
    }

    // =============================================================================
    // GLOBAL ANALYTICS
    // =============================================================================

    /// <summary>
    /// Get global analytics across all tenants
    /// </summary>
    /// <returns>Aggregated statistics and trends</returns>
    [HttpGet("analytics")]
    [ProducesResponseType(typeof(ApiResponse<GlobalAnalyticsDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<GlobalAnalyticsDto>>> GetGlobalAnalytics()
    {
        _logger.LogInformation("SuperAdmin {UserId} requested global analytics", CurrentUserId);

        var result = await _superAdminService.GetGlobalAnalyticsAsync();

        if (!result.Success)
        {
            return Error<GlobalAnalyticsDto>(result.Message ?? "Failed to get analytics");
        }

        return Success(result.Data!, "Analytics retrieved successfully");
    }

    /// <summary>
    /// Get system health status
    /// </summary>
    /// <returns>Health check results for all services</returns>
    [HttpGet("health")]
    [ProducesResponseType(typeof(ApiResponse<SystemHealthDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<SystemHealthDto>>> GetSystemHealth()
    {
        var result = await _superAdminService.GetSystemHealthAsync();

        return Success(result.Data!, "Health check completed");
    }

    // =============================================================================
    // IMPERSONATION
    // =============================================================================

    /// <summary>
    /// Start impersonating a user
    /// </summary>
    /// <param name="request">Target user and impersonation mode</param>
    /// <returns>New tokens for impersonated session</returns>
    [HttpPost("impersonate")]
    [AuditLog("IMPERSONATION_START", "User")]
    [ProducesResponseType(typeof(ApiResponse<ImpersonationStartResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ApiResponse<ImpersonationStartResponse>>> StartImpersonation(
        [FromBody] StartImpersonationRequest request)
    {
        _logger.LogInformation(
            "SuperAdmin {AdminId} attempting to impersonate user {TargetId} in {Mode} mode",
            CurrentUserId, request.TargetUserId, request.Mode);

        var result = await _impersonationService.StartImpersonationAsync(
            CurrentUserId, request.TargetUserId, request.Mode);

        if (!result.Success)
        {
            _logger.LogWarning(
                "Impersonation failed for SuperAdmin {AdminId} targeting {TargetId}: {Reason}",
                CurrentUserId, request.TargetUserId, result.Message);

            if (result.Message?.Contains("SuperAdmin") == true)
            {
                return Error<ImpersonationStartResponse>(result.Message, StatusCodes.Status403Forbidden);
            }

            return Error<ImpersonationStartResponse>(result.Message ?? "Failed to start impersonation");
        }

        _logger.LogInformation(
            "SuperAdmin {AdminId} started impersonating user {TargetId}. Session: {SessionId}",
            CurrentUserId, request.TargetUserId, result.Data!.Session.Id);

        return Success(result.Data!, $"Now impersonating {result.Data.ImpersonatedUser.FullName}");
    }

    /// <summary>
    /// End current impersonation session
    /// </summary>
    /// <param name="request">End reason (optional)</param>
    /// <returns>Success status</returns>
    [HttpPost("impersonate/end")]
    [AllowInViewOnlyMode]
    [AuditLog("IMPERSONATION_END", "User")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<bool>>> EndImpersonation(
        [FromBody] EndImpersonationRequest? request = null)
    {
        // Get session ID from token claims
        var sessionIdClaim = User.FindFirst("impersonation_session_id")?.Value;

        if (string.IsNullOrEmpty(sessionIdClaim) || !Guid.TryParse(sessionIdClaim, out var sessionId))
        {
            return Error<bool>("No active impersonation session found");
        }

        _logger.LogInformation("Ending impersonation session {SessionId}", sessionId);

        var result = await _impersonationService.EndImpersonationAsync(
            sessionId, request?.Reason ?? "manual");

        if (!result.Success)
        {
            return Error<bool>(result.Message ?? "Failed to end impersonation");
        }

        return Success(true, "Impersonation session ended. Please use your original credentials.");
    }

    /// <summary>
    /// Get current active impersonation session
    /// </summary>
    /// <returns>Current session details or null</returns>
    [HttpGet("impersonate/current")]
    [AllowInViewOnlyMode]
    [ProducesResponseType(typeof(ApiResponse<ImpersonationSessionDto?>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<ImpersonationSessionDto?>>> GetCurrentSession()
    {
        // Check if currently impersonating (get original user ID)
        var originalUserIdClaim = User.FindFirst("original_user_id")?.Value;
        var sessionIdClaim = User.FindFirst("impersonation_session_id")?.Value;

        if (!string.IsNullOrEmpty(sessionIdClaim) && Guid.TryParse(sessionIdClaim, out var sessionId))
        {
            var result = await _impersonationService.GetSessionByIdAsync(sessionId);
            return Success(result.Data, result.Data != null ? "Active session found" : "No active session");
        }

        // Check for active session by admin user ID
        var activeSession = await _impersonationService.GetActiveSessionAsync(CurrentUserId);
        return Success(activeSession.Data, activeSession.Data != null ? "Active session found" : "No active session");
    }

    /// <summary>
    /// Get impersonation history
    /// </summary>
    /// <param name="historyParams">Filter parameters</param>
    /// <returns>Paged list of impersonation sessions</returns>
    [HttpGet("impersonate/history")]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<ImpersonationSessionDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResponse<ImpersonationSessionDto>>>> GetImpersonationHistory(
        [FromQuery] ImpersonationHistoryParams historyParams)
    {
        _logger.LogInformation("SuperAdmin {UserId} requested impersonation history", CurrentUserId);

        var result = await _impersonationService.GetHistoryAsync(historyParams);

        if (!result.Success)
        {
            return Error<PagedResponse<ImpersonationSessionDto>>(result.Message ?? "Failed to get history");
        }

        return Success(result.Data!, "History retrieved successfully");
    }

    /// <summary>
    /// Validate if a session is still active
    /// </summary>
    /// <param name="sessionId">Session ID to validate</param>
    /// <returns>Validation result</returns>
    [HttpGet("impersonate/validate/{sessionId:guid}")]
    [AllowInViewOnlyMode]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<bool>>> ValidateSession(Guid sessionId)
    {
        var isValid = await _impersonationService.ValidateSessionAsync(sessionId);
        return Success(isValid, isValid ? "Session is valid" : "Session is invalid or expired");
    }
}
