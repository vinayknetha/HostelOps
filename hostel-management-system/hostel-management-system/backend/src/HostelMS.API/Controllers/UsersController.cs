// =============================================================================
// NITC Hostel Management System - Users Controller
// Version: 1.0.0
// Description: User management endpoints (CRUD, activation, role assignment)
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.Common;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;

namespace HostelMS.API.Controllers;

/// <summary>
/// User management endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/users")]
[Authorize]
[RequireTenant]
[Produces("application/json")]
public class UsersController : BaseController
{
    private readonly IUserService _userService;
    private readonly ILogger<UsersController> _logger;

    public UsersController(IUserService userService, ILogger<UsersController> logger)
    {
        _userService = userService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of users
    /// </summary>
    /// <param name="filter">Filter and pagination parameters</param>
    [HttpGet]
    [Authorize(Policy = "HostelAdmin")]
    [ProducesResponseType(typeof(PagedResponse<UserListDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<UserListDto>>> GetUsers([FromQuery] UserFilterRequest filter)
    {
        var result = await _userService.GetAllAsync(filter);
        return PagedSuccess(result.Items, result.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get user by ID
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpGet("{id:long}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<UserDto>>> GetUser(long id)
    {
        var user = await _userService.GetByIdAsync(id);
        
        if (user == null)
        {
            return NotFoundResponse<UserDto>("User", id);
        }

        return Success(user);
    }

    /// <summary>
    /// Create new user
    /// </summary>
    /// <param name="request">User creation data</param>
    [HttpPost]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("CREATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<UserDto>>> CreateUser([FromBody] CreateUserRequest request)
    {
        var result = await _userService.CreateAsync(request);
        
        if (!result.Success)
        {
            return Error<UserDto>(result.Message);
        }

        _logger.LogInformation("User created: {UserId} by {CreatedBy}", 
            result.Data!.UserId, CurrentUserId);
        
        return Created(result.Data!, nameof(GetUser), new { id = result.Data!.UserId });
    }

    /// <summary>
    /// Update user
    /// </summary>
    /// <param name="id">User ID</param>
    /// <param name="request">User update data</param>
    [HttpPut("{id:long}")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("UPDATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<UserDto>>> UpdateUser(long id, [FromBody] UpdateUserRequest request)
    {
        var result = await _userService.UpdateAsync(id, request);
        
        if (!result.Success)
        {
            if (result.Message.Contains("not found"))
            {
                return NotFoundResponse<UserDto>("User", id);
            }
            return Error<UserDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Delete user (soft delete)
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpDelete("{id:long}")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("DELETE", "User")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult> DeleteUser(long id)
    {
        var result = await _userService.DeleteAsync(id);
        
        if (!result.Success)
        {
            return NotFoundResponse<object>("User", id);
        }

        _logger.LogInformation("User deleted: {UserId} by {DeletedBy}", id, CurrentUserId);
        return NoContent();
    }

    /// <summary>
    /// Activate user account
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpPost("{id:long}/activate")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("ACTIVATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> ActivateUser(long id)
    {
        await _userService.ActivateAsync(id);
        return Success<object>(null!, "User activated successfully");
    }

    /// <summary>
    /// Deactivate user account
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpPost("{id:long}/deactivate")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("DEACTIVATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> DeactivateUser(long id)
    {
        await _userService.DeactivateAsync(id);
        return Success<object>(null!, "User deactivated successfully");
    }

    /// <summary>
    /// Assign roles to user
    /// </summary>
    /// <param name="id">User ID</param>
    /// <param name="request">Role IDs to assign</param>
    [HttpPost("{id:long}/roles")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("ASSIGN_ROLES", "User")]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<UserDto>>> AssignRoles(long id, [FromBody] AssignRolesRequest request)
    {
        var result = await _userService.AssignRolesAsync(id, request.RoleIds);
        
        if (!result.Success)
        {
            return Error<UserDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Get users by department
    /// </summary>
    /// <param name="departmentId">Department ID</param>
    [HttpGet("by-department/{departmentId}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<UserListDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<UserListDto>>>> GetUsersByDepartment(long departmentId)
    {
        var users = await _userService.GetByDepartmentAsync(departmentId);
        return Success(users);
    }

    /// <summary>
    /// Get users by role
    /// </summary>
    /// <param name="roleCode">Role code (e.g., WARDEN, STAFF)</param>
    [HttpGet("by-role/{roleCode}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<UserListDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<UserListDto>>>> GetUsersByRole(string roleCode)
    {
        var users = await _userService.GetByRoleAsync(roleCode);
        return Success(users);
    }

    /// <summary>
    /// Reset user password (admin action)
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpPost("{id:long}/reset-password")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("RESET_PASSWORD", "User")]
    [ProducesResponseType(typeof(ApiResponse<PasswordResetResult>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PasswordResetResult>>> ResetUserPassword(long id)
    {
        var result = await _userService.ResetPasswordAsync(id);
        return Success(new PasswordResetResult { TemporaryPassword = result });
    }

    /// <summary>
    /// Unlock user account
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpPost("{id:long}/unlock")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("UNLOCK", "User")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> UnlockUser(long id)
    {
        await _userService.UnlockAsync(id);
        return Success<object>(null!, "User account unlocked successfully");
    }
}

/// <summary>
/// User filter request parameters
/// </summary>
public class UserFilterRequest : PaginationParams
{
    public string? RoleCode { get; set; }
    public long? DepartmentId { get; set; }
    public bool? IsActive { get; set; }
    public bool? IsEmailVerified { get; set; }
}

/// <summary>
/// Role assignment request
/// </summary>
public class AssignRolesRequest
{
    public List<long> RoleIds { get; set; } = new();
}

/// <summary>
/// Password reset result
/// </summary>
public class PasswordResetResult
{
    public string TemporaryPassword { get; set; } = string.Empty;
}
