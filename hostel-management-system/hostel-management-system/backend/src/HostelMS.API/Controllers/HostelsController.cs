// =============================================================================
// NITC Hostel Management System - Hostels Controller
// Version: 1.0.0
// Description: Hostel management endpoints
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;

namespace HostelMS.API.Controllers;

/// <summary>
/// Hostel management endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/hostels")]
[Authorize]
[RequireTenant]
[Produces("application/json")]
public class HostelsController : BaseController
{
    private readonly IHostelService _hostelService;
    private readonly ILogger<HostelsController> _logger;

    public HostelsController(IHostelService hostelService, ILogger<HostelsController> logger)
    {
        _hostelService = hostelService;
        _logger = logger;
    }

    /// <summary>
    /// Get all hostels
    /// </summary>
    [HttpGet]
    [Microsoft.AspNetCore.Authorization.AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<HostelDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PagedResponse<HostelDto>>>> GetHostels([FromQuery] HostelFilterRequest filter)
    {
        var pagination = new PaginationParams
        {
            Page = filter.Page,
            PageSize = filter.PageSize,
            SearchTerm = filter.Search
        };
        var result = await _hostelService.GetAllAsync(pagination);

        if (!result.Success)
        {
            return Error<PagedResponse<HostelDto>>(result.Message ?? "Failed to retrieve hostels");
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Get hostel by ID
    /// </summary>
    [HttpGet("{id:guid}")]
    [Microsoft.AspNetCore.Authorization.AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<HostelDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<HostelDto>>> GetHostel(Guid id)
    {
        var result = await _hostelService.GetByIdAsync(id);

        if (!result.Success || result.Data == null)
        {
            return NotFoundResponse<HostelDto>("Hostel", id);
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Create new hostel
    /// </summary>
    [HttpPost]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("CREATE", "Hostel")]
    [ProducesResponseType(typeof(ApiResponse<HostelDto>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<HostelDto>>> CreateHostel([FromBody] CreateHostelRequest request)
    {
        var result = await _hostelService.CreateAsync(request);

        if (!result.Success)
        {
            return Error<HostelDto>(result.Message ?? "Failed to create hostel");
        }

        return Created(result.Data!, nameof(GetHostel), new { id = result.Data!.Id });
    }

    /// <summary>
    /// Update hostel
    /// </summary>
    [HttpPut("{id:guid}")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog("UPDATE", "Hostel")]
    [ProducesResponseType(typeof(ApiResponse<HostelDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<HostelDto>>> UpdateHostel(Guid id, [FromBody] CreateHostelRequest request)
    {
        var result = await _hostelService.UpdateAsync(id, request);

        if (!result.Success)
        {
            return Error<HostelDto>(result.Message ?? "Failed to update hostel");
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Delete hostel
    /// </summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("DELETE", "Hostel")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> DeleteHostel(Guid id)
    {
        var result = await _hostelService.DeleteAsync(id);

        if (!result.Success)
        {
            return BadRequest(new ApiResponse<object>
            {
                Success = false,
                Message = result.Message ?? "Failed to delete hostel"
            });
        }

        return NoContent();
    }

    /// <summary>
    /// Get hostel statistics
    /// </summary>
    [HttpGet("{id:guid}/statistics")]
    [Authorize(Policy = "Warden")]
    [ProducesResponseType(typeof(ApiResponse<DashboardStatsDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<DashboardStatsDto>>> GetHostelStatistics(Guid id)
    {
        var result = await _hostelService.GetHostelStatsAsync(id);

        if (!result.Success)
        {
            return Error<DashboardStatsDto>(result.Message ?? "Failed to retrieve hostel statistics");
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Get rooms in hostel
    /// </summary>
    /// <remarks>
    /// This endpoint is not implemented. Use the Rooms API with hostelId filter instead.
    /// </remarks>
    [HttpGet("{id:guid}/rooms")]
    [Microsoft.AspNetCore.Authorization.AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomDto>>), StatusCodes.Status501NotImplemented)]
    public ActionResult<ApiResponse<List<RoomDto>>> GetHostelRooms(Guid id)
    {
        return StatusCode(StatusCodes.Status501NotImplemented, new ApiResponse<List<RoomDto>>
        {
            Success = false,
            Message = "This endpoint is not implemented. Use GET /api/v1/rooms?hostelId={hostelId} instead."
        });
    }
}

/// <summary>
/// Hostel filter parameters
/// </summary>
public class HostelFilterRequest
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Type { get; set; }
    public bool? IsActive { get; set; }
    public string? Search { get; set; }
}

