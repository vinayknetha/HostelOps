// =============================================================================
// NITC Hostel Management System - Hostels Controller
// Version: 1.0.0
// Description: Hostel management endpoints
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.Common;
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
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<HostelDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<HostelDto>>>> GetHostels([FromQuery] HostelFilterRequest filter)
    {
        var hostels = await _hostelService.GetAllAsync(filter);
        return Success(hostels);
    }

    /// <summary>
    /// Get hostel by ID
    /// </summary>
    [HttpGet("{id:long}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<HostelDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<HostelDto>>> GetHostel(long id)
    {
        var hostel = await _hostelService.GetByIdAsync(id);
        
        if (hostel == null)
        {
            return NotFoundResponse<HostelDto>("Hostel", id);
        }

        return Success(hostel);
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
            return Error<HostelDto>(result.Message);
        }

        return Created(result.Data!, nameof(GetHostel), new { id = result.Data!.HostelId });
    }

    /// <summary>
    /// Update hostel
    /// </summary>
    [HttpPut("{id:long}")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog("UPDATE", "Hostel")]
    [ProducesResponseType(typeof(ApiResponse<HostelDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<HostelDto>>> UpdateHostel(long id, [FromBody] UpdateHostelRequest request)
    {
        var result = await _hostelService.UpdateAsync(id, request);
        
        if (!result.Success)
        {
            return Error<HostelDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Delete hostel
    /// </summary>
    [HttpDelete("{id:long}")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("DELETE", "Hostel")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<ActionResult> DeleteHostel(long id)
    {
        await _hostelService.DeleteAsync(id);
        return NoContent();
    }

    /// <summary>
    /// Get hostel statistics
    /// </summary>
    [HttpGet("{id:long}/statistics")]
    [Authorize(Policy = "Warden")]
    [ProducesResponseType(typeof(ApiResponse<HostelStatisticsDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<HostelStatisticsDto>>> GetHostelStatistics(long id)
    {
        var stats = await _hostelService.GetStatisticsAsync(id);
        return Success(stats);
    }

    /// <summary>
    /// Get rooms in hostel
    /// </summary>
    [HttpGet("{id:long}/rooms")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<RoomDto>>>> GetHostelRooms(long id)
    {
        var rooms = await _hostelService.GetRoomsAsync(id);
        return Success(rooms);
    }
}

/// <summary>
/// Hostel filter parameters
/// </summary>
public class HostelFilterRequest
{
    public string? Type { get; set; }
    public bool? IsActive { get; set; }
    public string? Search { get; set; }
}

/// <summary>
/// Update hostel request
/// </summary>
public class UpdateHostelRequest
{
    public string? Name { get; set; }
    public string? Description { get; set; }
    public string? Address { get; set; }
    public string? ContactPhone { get; set; }
    public string? ContactEmail { get; set; }
    public int? TotalCapacity { get; set; }
    public bool? IsActive { get; set; }
    public string? ImageUrl { get; set; }
}

/// <summary>
/// Hostel statistics DTO
/// </summary>
public class HostelStatisticsDto
{
    public long HostelId { get; set; }
    public string HostelName { get; set; } = string.Empty;
    public int TotalRooms { get; set; }
    public int AvailableRooms { get; set; }
    public int OccupiedRooms { get; set; }
    public int MaintenanceRooms { get; set; }
    public int TotalCapacity { get; set; }
    public int CurrentOccupancy { get; set; }
    public decimal OccupancyRate { get; set; }
    public int TodayCheckIns { get; set; }
    public int TodayCheckOuts { get; set; }
    public int PendingBookings { get; set; }
}

// =============================================================================
// ROOMS CONTROLLER
// =============================================================================

/// <summary>
/// Room management endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/rooms")]
[Authorize]
[RequireTenant]
[Produces("application/json")]
public class RoomsController : BaseController
{
    private readonly IRoomService _roomService;
    private readonly ILogger<RoomsController> _logger;

    public RoomsController(IRoomService roomService, ILogger<RoomsController> logger)
    {
        _roomService = roomService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of rooms
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    [ProducesResponseType(typeof(PagedResponse<RoomDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<RoomDto>>> GetRooms([FromQuery] RoomFilterRequest filter)
    {
        var result = await _roomService.GetAllAsync(filter);
        return PagedSuccess(result.Items, result.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get room by ID
    /// </summary>
    [HttpGet("{id:long}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<RoomDto>>> GetRoom(long id)
    {
        var room = await _roomService.GetByIdAsync(id);
        
        if (room == null)
        {
            return NotFoundResponse<RoomDto>("Room", id);
        }

        return Success(room);
    }

    /// <summary>
    /// Create new room
    /// </summary>
    [HttpPost]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog("CREATE", "Room")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<RoomDto>>> CreateRoom([FromBody] CreateRoomRequest request)
    {
        var result = await _roomService.CreateAsync(request);
        
        if (!result.Success)
        {
            return Error<RoomDto>(result.Message);
        }

        return Created(result.Data!, nameof(GetRoom), new { id = result.Data!.RoomId });
    }

    /// <summary>
    /// Update room
    /// </summary>
    [HttpPut("{id:long}")]
    [Authorize(Policy = "Warden")]
    [AuditLog("UPDATE", "Room")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<RoomDto>>> UpdateRoom(long id, [FromBody] UpdateRoomRequest request)
    {
        var result = await _roomService.UpdateAsync(id, request);
        
        if (!result.Success)
        {
            return Error<RoomDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Delete room
    /// </summary>
    [HttpDelete("{id:long}")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog("DELETE", "Room")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<ActionResult> DeleteRoom(long id)
    {
        await _roomService.DeleteAsync(id);
        return NoContent();
    }

    /// <summary>
    /// Check room availability for date range
    /// </summary>
    [HttpGet("availability")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomAvailabilityDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<RoomAvailabilityDto>>>> CheckAvailability(
        [FromQuery] RoomAvailabilityRequest request)
    {
        var result = await _roomService.CheckAvailabilityAsync(request);
        return Success(result);
    }

    /// <summary>
    /// Block room for specific dates
    /// </summary>
    [HttpPost("{id:long}/block")]
    [Authorize(Policy = "Warden")]
    [AuditLog("BLOCK", "Room")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> BlockRoom(long id, [FromBody] BlockRoomRequest request)
    {
        await _roomService.BlockRoomAsync(id, request);
        return Success<object>(null!, "Room blocked successfully");
    }

    /// <summary>
    /// Unblock room
    /// </summary>
    [HttpPost("{id:long}/unblock")]
    [Authorize(Policy = "Warden")]
    [AuditLog("UNBLOCK", "Room")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> UnblockRoom(long id, [FromBody] UnblockRoomRequest request)
    {
        await _roomService.UnblockRoomAsync(id, request);
        return Success<object>(null!, "Room unblocked successfully");
    }

    /// <summary>
    /// Update room status
    /// </summary>
    [HttpPatch("{id:long}/status")]
    [Authorize(Policy = "Warden")]
    [AuditLog("UPDATE_STATUS", "Room")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<RoomDto>>> UpdateRoomStatus(
        long id, 
        [FromBody] UpdateRoomStatusRequest request)
    {
        var result = await _roomService.UpdateStatusAsync(id, request.Status, request.Remarks);
        return Success(result);
    }

    /// <summary>
    /// Get room types
    /// </summary>
    [HttpGet("types")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomTypeDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<RoomTypeDto>>>> GetRoomTypes()
    {
        var types = await _roomService.GetRoomTypesAsync();
        return Success(types);
    }

    /// <summary>
    /// Get room tariffs
    /// </summary>
    [HttpGet("{id:long}/tariffs")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomTariffDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<RoomTariffDto>>>> GetRoomTariffs(long id)
    {
        var tariffs = await _roomService.GetTariffsAsync(id);
        return Success(tariffs);
    }

    /// <summary>
    /// Set room tariff
    /// </summary>
    [HttpPost("{id:long}/tariffs")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog("SET_TARIFF", "Room")]
    [ProducesResponseType(typeof(ApiResponse<RoomTariffDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<RoomTariffDto>>> SetRoomTariff(
        long id, 
        [FromBody] SetRoomTariffRequest request)
    {
        var result = await _roomService.SetTariffAsync(id, request);
        return Success(result);
    }
}

/// <summary>
/// Room filter parameters
/// </summary>
public class RoomFilterRequest : PaginationParams
{
    public long? HostelId { get; set; }
    public long? RoomTypeId { get; set; }
    public string? Status { get; set; }
    public int? MinCapacity { get; set; }
    public int? MaxCapacity { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public bool? HasAC { get; set; }
    public bool? HasAttachedBathroom { get; set; }
}

/// <summary>
/// Update room request
/// </summary>
public class UpdateRoomRequest
{
    public string? RoomNumber { get; set; }
    public string? Floor { get; set; }
    public int? Capacity { get; set; }
    public string? Description { get; set; }
    public string? Amenities { get; set; }
    public bool? IsActive { get; set; }
}

/// <summary>
/// Block room request
/// </summary>
public class BlockRoomRequest
{
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public string Reason { get; set; } = string.Empty;
}

/// <summary>
/// Unblock room request
/// </summary>
public class UnblockRoomRequest
{
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
}

/// <summary>
/// Update room status request
/// </summary>
public class UpdateRoomStatusRequest
{
    public string Status { get; set; } = string.Empty;
    public string? Remarks { get; set; }
}

/// <summary>
/// Set room tariff request
/// </summary>
public class SetRoomTariffRequest
{
    public string TariffType { get; set; } = "Regular";
    public decimal BasePrice { get; set; }
    public decimal? DiscountPercentage { get; set; }
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
    public string? Description { get; set; }
}

/// <summary>
/// Room tariff DTO
/// </summary>
public class RoomTariffDto
{
    public long TariffId { get; set; }
    public long RoomId { get; set; }
    public string TariffType { get; set; } = string.Empty;
    public decimal BasePrice { get; set; }
    public decimal? DiscountPercentage { get; set; }
    public decimal EffectivePrice { get; set; }
    public DateTime EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
    public bool IsActive { get; set; }
}
