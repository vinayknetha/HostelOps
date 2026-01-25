// =============================================================================
// NITC Hostel Management System - Users Controller
// Version: 1.0.0
// Description: User management endpoints (CRUD, activation, role assignment)
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.DTOs.Common;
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
    [ProducesResponseType(typeof(PagedResponse<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<UserDto>>> GetUsers([FromQuery] UserFilterRequest filter)
    {
        var pagination = new PaginationParams
        {
            Page = filter.Page,
            PageSize = filter.PageSize,
            SortBy = filter.SortBy,
            SortDescending = filter.SortDescending,
            SearchTerm = filter.SearchTerm
        };

        var result = await _userService.GetAllAsync(pagination, filter.Department, filter.RoleCode);

        if (!result.Success || result.Data == null)
        {
            return PagedSuccess(new List<UserDto>(), 0, filter.Page, filter.PageSize);
        }

        return PagedSuccess(result.Data.Items, result.Data.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get user by ID
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpGet("{id:guid}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<UserDto>>> GetUser(Guid id)
    {
        var result = await _userService.GetByIdAsync(id);

        if (!result.Success || result.Data == null)
        {
            return NotFoundResponse<UserDto>("User", id);
        }

        return Success(result.Data);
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

        if (!result.Success || result.Data == null)
        {
            return Error<UserDto>(result.Message ?? "Failed to create user");
        }

        _logger.LogInformation("User created: {UserId} by {CreatedBy}",
            result.Data.Id, CurrentUserId);

        return Created(result.Data, nameof(GetUser), new { id = result.Data.Id });
    }

    /// <summary>
    /// Update user
    /// </summary>
    /// <param name="id">User ID</param>
    /// <param name="request">User update data</param>
    [HttpPut("{id:guid}")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("UPDATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<UserDto>>> UpdateUser(Guid id, [FromBody] UpdateUserRequest request)
    {
        var result = await _userService.UpdateAsync(id, request);

        if (!result.Success || result.Data == null)
        {
            if (result.Message?.Contains("not found") == true)
            {
                return NotFoundResponse<UserDto>("User", id);
            }
            return Error<UserDto>(result.Message ?? "Failed to update user");
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Delete user (soft delete)
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpDelete("{id:guid}")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("DELETE", "User")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteUser(Guid id)
    {
        var result = await _userService.DeleteAsync(id);

        if (!result.Success)
        {
            return NotFound(ApiResponse<object>.FailureResponse($"User with ID '{id}' was not found."));
        }

        _logger.LogInformation("User deleted: {UserId} by {DeletedBy}", id, CurrentUserId);
        return NoContent();
    }

    /// <summary>
    /// Activate user account
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpPost("{id:guid}/activate")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("ACTIVATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> ActivateUser(Guid id)
    {
        var result = await _userService.ActivateAsync(id);

        if (!result.Success)
        {
            return Error<object>(result.Message ?? "Failed to activate user");
        }

        return Success<object>(null!, "User activated successfully");
    }

    /// <summary>
    /// Deactivate user account
    /// </summary>
    /// <param name="id">User ID</param>
    [HttpPost("{id:guid}/deactivate")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("DEACTIVATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> DeactivateUser(Guid id)
    {
        var result = await _userService.DeactivateAsync(id);

        if (!result.Success)
        {
            return Error<object>(result.Message ?? "Failed to deactivate user");
        }

        return Success<object>(null!, "User deactivated successfully");
    }

    /// <summary>
    /// Get users by department
    /// </summary>
    /// <param name="department">Department name</param>
    [HttpGet("by-department/{department}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(PagedResponse<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<UserDto>>> GetUsersByDepartment(string department, [FromQuery] PaginationParams pagination)
    {
        var result = await _userService.GetAllAsync(pagination, department: department);

        if (!result.Success || result.Data == null)
        {
            return PagedSuccess(new List<UserDto>(), 0, pagination.Page, pagination.PageSize);
        }

        return PagedSuccess(result.Data.Items, result.Data.TotalCount, pagination.Page, pagination.PageSize);
    }

    /// <summary>
    /// Get users by role
    /// </summary>
    /// <param name="roleCode">Role code (e.g., WARDEN, STAFF)</param>
    [HttpGet("by-role/{roleCode}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<UserDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<UserDto>>>> GetUsersByRole(string roleCode)
    {
        var result = await _userService.GetByRoleAsync(roleCode);

        if (!result.Success || result.Data == null)
        {
            return Success(new List<UserDto>());
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Get all departments
    /// </summary>
    [HttpGet("departments")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<SelectOption>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<SelectOption>>>> GetDepartments()
    {
        var result = await _userService.GetDepartmentsAsync();

        if (!result.Success || result.Data == null)
        {
            return Success(new List<SelectOption>());
        }

        return Success(result.Data);
    }
}

/// <summary>
/// User filter request parameters
/// </summary>
public class UserFilterRequest : PaginationParams
{
    public string? RoleCode { get; set; }
    public string? Department { get; set; }
    public bool? IsActive { get; set; }
    public bool? IsEmailVerified { get; set; }
}

/// <summary>
/// User list DTO for grid display
/// </summary>
public class UserListDto
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullName => $"{FirstName} {LastName}".Trim();
    public string? Phone { get; set; }
    public string? Department { get; set; }
    public string? Designation { get; set; }
    public List<string> Roles { get; set; } = new();
    public bool IsActive { get; set; }
    public bool IsEmailVerified { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public DateTime CreatedAt { get; set; }
}
