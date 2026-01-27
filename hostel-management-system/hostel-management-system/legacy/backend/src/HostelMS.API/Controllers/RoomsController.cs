using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.Interfaces;
using HostelMS.Domain.Enums;
using System.ComponentModel.DataAnnotations;

namespace HostelMS.API.Controllers;

/// <summary>
/// Room management controller - handles room CRUD, availability, and allocation
/// </summary>
[ApiController]
[Route("api/v1/[controller]")]
[Authorize]
[Produces("application/json")]
public class RoomsController : ControllerBase
{
    private readonly IRoomService _roomService;
    private readonly IRoomTypeService _roomTypeService;
    private readonly ILogger<RoomsController> _logger;
    private readonly ICurrentUserService _currentUser;

    public RoomsController(
        IRoomService roomService,
        IRoomTypeService roomTypeService,
        ILogger<RoomsController> logger,
        ICurrentUserService currentUser)
    {
        _roomService = roomService;
        _roomTypeService = roomTypeService;
        _logger = logger;
        _currentUser = currentUser;
    }

    #region Room CRUD Operations

    /// <summary>
    /// Get all rooms with filtering, sorting, and pagination
    /// </summary>
    /// <param name="hostelId">Filter by hostel ID</param>
    /// <param name="status">Filter by room status</param>
    /// <param name="page">Page number (default: 1)</param>
    /// <param name="pageSize">Page size (default: 20, max: 100)</param>
    /// <param name="sortBy">Sort field (default: RoomNumber)</param>
    /// <param name="sortDesc">Sort descending (default: false)</param>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<RoomDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRooms(
        [FromQuery] Guid? hostelId,
        [FromQuery] RoomStatus? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string sortBy = "RoomNumber",
        [FromQuery] bool sortDesc = false)
    {
        var pagination = new PaginationParams
        {
            Page = page,
            PageSize = Math.Min(pageSize, 100),
            SortBy = sortBy,
            SortDescending = sortDesc
        };

        var result = await _roomService.GetAllAsync(pagination, hostelId, status);
        return Ok(result);
    }

    /// <summary>
    /// Get a specific room by ID
    /// </summary>
    /// <param name="id">Room ID</param>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetRoom(Guid id)
    {
        var result = await _roomService.GetByIdAsync(id);
        if (!result.Success || result.Data == null)
            return NotFound(ApiResponse<object>.FailureResponse("Room not found"));

        return Ok(result);
    }

    /// <summary>
    /// Create a new room
    /// </summary>
    /// <param name="request">Room creation request</param>
    [HttpPost]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateRoom([FromBody] CreateRoomRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var result = await _roomService.CreateAsync(request);
            if (!result.Success || result.Data == null)
                return BadRequest(ApiResponse<object>.FailureResponse(result.Message ?? "Failed to create room"));

            var room = result.Data;
            _logger.LogInformation("Room {RoomNumber} created in hostel {HostelId} by user {UserId}",
                room.RoomNumber, room.HostelId, _currentUser.GetUserId());

            return CreatedAtAction(nameof(GetRoom), new { id = room.Id }, result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Update an existing room
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="request">Room update request</param>
    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateRoom(Guid id, [FromBody] CreateRoomRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var result = await _roomService.UpdateAsync(id, request);
            if (!result.Success || result.Data == null)
                return NotFound(ApiResponse<object>.FailureResponse(result.Message ?? "Room not found"));

            _logger.LogInformation("Room {RoomId} updated by user {UserId}", id, _currentUser.GetUserId());
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Delete a room (soft delete)
    /// </summary>
    /// <param name="id">Room ID</param>
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteRoom(Guid id)
    {
        var result = await _roomService.DeleteAsync(id);
        if (!result.Success || !result.Data)
            return NotFound(ApiResponse<object>.FailureResponse(result.Message ?? "Room not found"));

        _logger.LogInformation("Room {RoomId} deleted by user {UserId}", id, _currentUser.GetUserId());
        return Ok(ApiResponse<object>.SuccessResponse(null, "Room deleted successfully"));
    }

    #endregion

    #region Room Availability

    /// <summary>
    /// Check room availability for a date range
    /// </summary>
    /// <param name="request">Availability check request</param>
    [HttpPost("availability/check")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomAvailabilityDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> CheckAvailability([FromBody] RoomAvailabilityRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        if (request.CheckInDate >= request.CheckOutDate)
            return BadRequest(ApiResponse<object>.FailureResponse("Check-out date must be after check-in date"));

        if (request.CheckInDate < DateTime.Today)
            return BadRequest(ApiResponse<object>.FailureResponse("Check-in date cannot be in the past"));

        var result = await _roomService.CheckAvailabilityAsync(request);
        return Ok(result);
    }

    /// <summary>
    /// Block a room for a date range
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="request">Block request</param>
    [HttpPost("{id:guid}/block")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> BlockRoom(Guid id, [FromBody] RoomBlockRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        if (string.IsNullOrWhiteSpace(request.Reason))
            return BadRequest(ApiResponse<object>.FailureResponse("Reason is required for blocking a room"));

        try
        {
            var result = await _roomService.BlockRoomAsync(id, request.StartDate, request.EndDate, request.Reason);
            if (!result.Success)
                return BadRequest(ApiResponse<object>.FailureResponse(result.Message ?? "Failed to block room"));

            _logger.LogInformation("Room {RoomId} blocked from {Start} to {End} by user {UserId}",
                id, request.StartDate, request.EndDate, _currentUser.GetUserId());

            return Ok(ApiResponse<object>.SuccessResponse(null, "Room blocked successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Unblock a room for a specific date range
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="request">Unblock request with date range</param>
    [HttpPost("{id:guid}/unblock")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UnblockRoom(Guid id, [FromBody] RoomUnblockRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        var result = await _roomService.UnblockRoomAsync(id, request.FromDate, request.ToDate);
        if (!result.Success)
            return BadRequest(ApiResponse<object>.FailureResponse(result.Message ?? "Failed to unblock room"));

        _logger.LogInformation("Room {RoomId} unblocked from {Start} to {End} by user {UserId}",
            id, request.FromDate, request.ToDate, _currentUser.GetUserId());

        return Ok(ApiResponse<object>.SuccessResponse(null, "Room unblocked successfully"));
    }

    /// <summary>
    /// Update room status (maintenance, cleaning, etc.)
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="request">Status update request</param>
    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden,Caretaker")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateRoomStatus(Guid id, [FromBody] UpdateRoomStatusRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var result = await _roomService.UpdateStatusAsync(id, request.Status, request.Notes);
            if (!result.Success)
                return NotFound(ApiResponse<object>.FailureResponse(result.Message ?? "Room not found"));

            _logger.LogInformation("Room {RoomId} status updated to {Status} by user {UserId}",
                id, request.Status, _currentUser.GetUserId());

            return Ok(ApiResponse<object>.SuccessResponse(null, "Room status updated"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    #endregion

    #region Room Types

    /// <summary>
    /// Get all room types
    /// </summary>
    [HttpGet("types")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomTypeDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoomTypes()
    {
        var result = await _roomTypeService.GetAllAsync();
        return Ok(result);
    }

    /// <summary>
    /// Get room type options for dropdowns
    /// </summary>
    [HttpGet("types/options")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<SelectOption>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoomTypeOptions()
    {
        var result = await _roomTypeService.GetRoomTypeOptionsAsync();
        return Ok(result);
    }

    /// <summary>
    /// Get a specific room type by ID
    /// </summary>
    /// <param name="id">Room type ID</param>
    [HttpGet("types/{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<RoomTypeDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetRoomType(Guid id)
    {
        var result = await _roomTypeService.GetByIdAsync(id);
        if (!result.Success || result.Data == null)
            return NotFound(ApiResponse<object>.FailureResponse("Room type not found"));

        return Ok(result);
    }

    /// <summary>
    /// Create a new room type
    /// </summary>
    /// <param name="request">Room type creation request</param>
    [HttpPost("types")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomTypeDto>), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateRoomType([FromBody] RoomTypeDto request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        var result = await _roomTypeService.CreateAsync(request);
        if (!result.Success || result.Data == null)
            return BadRequest(ApiResponse<object>.FailureResponse(result.Message ?? "Failed to create room type"));

        return CreatedAtAction(nameof(GetRoomType), new { id = result.Data.Id }, result);
    }

    /// <summary>
    /// Update a room type
    /// </summary>
    /// <param name="id">Room type ID</param>
    /// <param name="request">Room type update request</param>
    [HttpPut("types/{id:guid}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomTypeDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateRoomType(Guid id, [FromBody] RoomTypeDto request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        var result = await _roomTypeService.UpdateAsync(id, request);
        if (!result.Success || result.Data == null)
            return NotFound(ApiResponse<object>.FailureResponse(result.Message ?? "Room type not found"));

        return Ok(result);
    }

    /// <summary>
    /// Delete a room type
    /// </summary>
    /// <param name="id">Room type ID</param>
    [HttpDelete("types/{id:guid}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> DeleteRoomType(Guid id)
    {
        var result = await _roomTypeService.DeleteAsync(id);
        if (!result.Success || !result.Data)
            return NotFound(ApiResponse<object>.FailureResponse(result.Message ?? "Room type not found"));

        return Ok(ApiResponse<object>.SuccessResponse(null, "Room type deleted successfully"));
    }

    #endregion

    #region Not Implemented Endpoints

    /// <summary>
    /// Get available rooms for a hostel within a date range (Not Implemented)
    /// </summary>
    [HttpGet("available")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult GetAvailableRooms()
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented. Use POST /availability/check instead."));
    }

    /// <summary>
    /// Get room availability calendar for a month (Not Implemented)
    /// </summary>
    [HttpGet("{id:guid}/calendar")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult GetRoomCalendar(Guid id, [FromQuery] int year, [FromQuery] int month)
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Get tariffs for a room type (Not Implemented)
    /// </summary>
    [HttpGet("types/{roomTypeId:guid}/tariffs")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult GetRoomTariffs(Guid roomTypeId)
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Create or update a room tariff (Not Implemented)
    /// </summary>
    [HttpPost("types/{roomTypeId:guid}/tariffs")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult UpsertRoomTariff(Guid roomTypeId)
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Delete a room tariff (Not Implemented)
    /// </summary>
    [HttpDelete("types/{roomTypeId:guid}/tariffs/{tariffId:guid}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult DeleteRoomTariff(Guid roomTypeId, Guid tariffId)
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Calculate tariff for a room type and date range (Not Implemented)
    /// </summary>
    [HttpGet("types/{roomTypeId:guid}/calculate-tariff")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult CalculateTariff(Guid roomTypeId)
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Bulk create rooms (Not Implemented)
    /// </summary>
    [HttpPost("bulk")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult BulkCreateRooms()
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Bulk update room status (Not Implemented)
    /// </summary>
    [HttpPatch("bulk/status")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult BulkUpdateRoomStatus()
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Get room statistics for a hostel (Not Implemented)
    /// </summary>
    [HttpGet("statistics")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult GetRoomStatistics()
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    /// <summary>
    /// Get occupancy report for a date range (Not Implemented)
    /// </summary>
    [HttpGet("occupancy-report")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public IActionResult GetOccupancyReport()
    {
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This endpoint is not implemented."));
    }

    #endregion

    #region Helper Methods

    private List<string> GetModelErrors()
    {
        return ModelState.Values
            .SelectMany(v => v.Errors)
            .Select(e => e.ErrorMessage)
            .ToList();
    }

    #endregion
}

#region DTOs for Rooms Controller

public class RoomBlockRequest
{
    [Required]
    public DateTime StartDate { get; set; }

    [Required]
    public DateTime EndDate { get; set; }

    [Required]
    [MaxLength(500)]
    public string Reason { get; set; } = string.Empty;
}

public class RoomUnblockRequest
{
    [Required]
    public DateTime FromDate { get; set; }

    [Required]
    public DateTime ToDate { get; set; }
}

public class UpdateRoomStatusRequest
{
    [Required]
    public RoomStatus Status { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}

#endregion
