using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;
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
    /// <param name="roomTypeId">Filter by room type ID</param>
    /// <param name="status">Filter by room status</param>
    /// <param name="floorNumber">Filter by floor number</param>
    /// <param name="search">Search by room number</param>
    /// <param name="page">Page number (default: 1)</param>
    /// <param name="pageSize">Page size (default: 20, max: 100)</param>
    /// <param name="sortBy">Sort field (default: RoomNumber)</param>
    /// <param name="sortDesc">Sort descending (default: false)</param>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<RoomDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRooms(
        [FromQuery] long? hostelId,
        [FromQuery] long? roomTypeId,
        [FromQuery] string? status,
        [FromQuery] int? floorNumber,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string sortBy = "RoomNumber",
        [FromQuery] bool sortDesc = false)
    {
        var filter = new RoomFilterRequest
        {
            HostelId = hostelId,
            RoomTypeId = roomTypeId,
            Status = status,
            FloorNumber = floorNumber,
            Search = search,
            Page = page,
            PageSize = Math.Min(pageSize, 100),
            SortBy = sortBy,
            SortDescending = sortDesc
        };

        var result = await _roomService.GetRoomsAsync(filter);
        return Ok(ApiResponse<PagedResponse<RoomDto>>.Success(result));
    }

    /// <summary>
    /// Get a specific room by ID
    /// </summary>
    /// <param name="id">Room ID</param>
    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetRoom(long id)
    {
        var room = await _roomService.GetRoomByIdAsync(id);
        if (room == null)
            return NotFound(ApiResponse<object>.Fail("Room not found"));

        return Ok(ApiResponse<RoomDto>.Success(room));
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
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var room = await _roomService.CreateRoomAsync(request);
            _logger.LogInformation("Room {RoomNumber} created in hostel {HostelId} by user {UserId}",
                room.RoomNumber, room.HostelId, _currentUser.UserId);

            return CreatedAtAction(nameof(GetRoom), new { id = room.Id }, 
                ApiResponse<RoomDto>.Success(room, "Room created successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Update an existing room
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="request">Room update request</param>
    [HttpPut("{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateRoom(long id, [FromBody] UpdateRoomRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var room = await _roomService.UpdateRoomAsync(id, request);
            if (room == null)
                return NotFound(ApiResponse<object>.Fail("Room not found"));

            _logger.LogInformation("Room {RoomId} updated by user {UserId}", id, _currentUser.UserId);
            return Ok(ApiResponse<RoomDto>.Success(room, "Room updated successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Delete a room (soft delete)
    /// </summary>
    /// <param name="id">Room ID</param>
    [HttpDelete("{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteRoom(long id)
    {
        var success = await _roomService.DeleteRoomAsync(id);
        if (!success)
            return NotFound(ApiResponse<object>.Fail("Room not found"));

        _logger.LogInformation("Room {RoomId} deleted by user {UserId}", id, _currentUser.UserId);
        return Ok(ApiResponse<object>.Success(null, "Room deleted successfully"));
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
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        if (request.CheckInDate >= request.CheckOutDate)
            return BadRequest(ApiResponse<object>.Fail("Check-out date must be after check-in date"));

        if (request.CheckInDate < DateTime.Today)
            return BadRequest(ApiResponse<object>.Fail("Check-in date cannot be in the past"));

        var availability = await _roomService.CheckAvailabilityAsync(request);
        return Ok(ApiResponse<List<RoomAvailabilityDto>>.Success(availability));
    }

    /// <summary>
    /// Get available rooms for a hostel within a date range
    /// </summary>
    /// <param name="hostelId">Hostel ID</param>
    /// <param name="checkInDate">Check-in date</param>
    /// <param name="checkOutDate">Check-out date</param>
    /// <param name="roomTypeId">Optional room type filter</param>
    /// <param name="guestCount">Number of guests (for capacity filtering)</param>
    [HttpGet("available")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAvailableRooms(
        [FromQuery, Required] long hostelId,
        [FromQuery, Required] DateTime checkInDate,
        [FromQuery, Required] DateTime checkOutDate,
        [FromQuery] long? roomTypeId,
        [FromQuery] int? guestCount)
    {
        if (checkInDate >= checkOutDate)
            return BadRequest(ApiResponse<object>.Fail("Check-out date must be after check-in date"));

        var rooms = await _roomService.GetAvailableRoomsAsync(
            hostelId, checkInDate, checkOutDate, roomTypeId, guestCount);

        return Ok(ApiResponse<List<RoomDto>>.Success(rooms));
    }

    /// <summary>
    /// Block a room for a date range
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="request">Block request</param>
    [HttpPost("{id:long}/block")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> BlockRoom(long id, [FromBody] RoomBlockRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            await _roomService.BlockRoomAsync(id, request.StartDate, request.EndDate, request.Reason);
            _logger.LogInformation("Room {RoomId} blocked from {Start} to {End} by user {UserId}",
                id, request.StartDate, request.EndDate, _currentUser.UserId);

            return Ok(ApiResponse<object>.Success(null, "Room blocked successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Unblock a room
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="startDate">Optional start date to unblock specific range</param>
    /// <param name="endDate">Optional end date to unblock specific range</param>
    [HttpPost("{id:long}/unblock")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UnblockRoom(
        long id,
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate)
    {
        await _roomService.UnblockRoomAsync(id, startDate, endDate);
        _logger.LogInformation("Room {RoomId} unblocked by user {UserId}", id, _currentUser.UserId);

        return Ok(ApiResponse<object>.Success(null, "Room unblocked successfully"));
    }

    /// <summary>
    /// Update room status (maintenance, cleaning, etc.)
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="request">Status update request</param>
    [HttpPatch("{id:long}/status")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden,Caretaker")]
    [ProducesResponseType(typeof(ApiResponse<RoomDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateRoomStatus(long id, [FromBody] UpdateRoomStatusRequest request)
    {
        try
        {
            var room = await _roomService.UpdateRoomStatusAsync(id, request.Status, request.Notes);
            if (room == null)
                return NotFound(ApiResponse<object>.Fail("Room not found"));

            _logger.LogInformation("Room {RoomId} status updated to {Status} by user {UserId}",
                id, request.Status, _currentUser.UserId);

            return Ok(ApiResponse<RoomDto>.Success(room, "Room status updated"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Get room availability calendar for a month
    /// </summary>
    /// <param name="id">Room ID</param>
    /// <param name="year">Year</param>
    /// <param name="month">Month (1-12)</param>
    [HttpGet("{id:long}/calendar")]
    [ProducesResponseType(typeof(ApiResponse<RoomCalendarDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoomCalendar(long id, [FromQuery] int year, [FromQuery] int month)
    {
        if (month < 1 || month > 12)
            return BadRequest(ApiResponse<object>.Fail("Invalid month"));

        var calendar = await _roomService.GetRoomCalendarAsync(id, year, month);
        if (calendar == null)
            return NotFound(ApiResponse<object>.Fail("Room not found"));

        return Ok(ApiResponse<RoomCalendarDto>.Success(calendar));
    }

    #endregion

    #region Room Types

    /// <summary>
    /// Get all room types
    /// </summary>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("types")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<RoomTypeDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoomTypes([FromQuery] long? hostelId)
    {
        var roomTypes = await _roomTypeService.GetRoomTypesAsync(hostelId);
        return Ok(ApiResponse<List<RoomTypeDto>>.Success(roomTypes));
    }

    /// <summary>
    /// Get a specific room type by ID
    /// </summary>
    /// <param name="id">Room type ID</param>
    [HttpGet("types/{id:long}")]
    [ProducesResponseType(typeof(ApiResponse<RoomTypeDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetRoomType(long id)
    {
        var roomType = await _roomTypeService.GetRoomTypeByIdAsync(id);
        if (roomType == null)
            return NotFound(ApiResponse<object>.Fail("Room type not found"));

        return Ok(ApiResponse<RoomTypeDto>.Success(roomType));
    }

    /// <summary>
    /// Create a new room type
    /// </summary>
    /// <param name="request">Room type creation request</param>
    [HttpPost("types")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomTypeDto>), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateRoomType([FromBody] CreateRoomTypeRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var roomType = await _roomTypeService.CreateRoomTypeAsync(request);
        return CreatedAtAction(nameof(GetRoomType), new { id = roomType.Id },
            ApiResponse<RoomTypeDto>.Success(roomType, "Room type created successfully"));
    }

    /// <summary>
    /// Update a room type
    /// </summary>
    /// <param name="id">Room type ID</param>
    /// <param name="request">Room type update request</param>
    [HttpPut("types/{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomTypeDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateRoomType(long id, [FromBody] UpdateRoomTypeRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var roomType = await _roomTypeService.UpdateRoomTypeAsync(id, request);
        if (roomType == null)
            return NotFound(ApiResponse<object>.Fail("Room type not found"));

        return Ok(ApiResponse<RoomTypeDto>.Success(roomType, "Room type updated successfully"));
    }

    /// <summary>
    /// Delete a room type
    /// </summary>
    /// <param name="id">Room type ID</param>
    [HttpDelete("types/{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> DeleteRoomType(long id)
    {
        var success = await _roomTypeService.DeleteRoomTypeAsync(id);
        if (!success)
            return NotFound(ApiResponse<object>.Fail("Room type not found"));

        return Ok(ApiResponse<object>.Success(null, "Room type deleted successfully"));
    }

    #endregion

    #region Room Tariffs

    /// <summary>
    /// Get tariffs for a room type
    /// </summary>
    /// <param name="roomTypeId">Room type ID</param>
    [HttpGet("types/{roomTypeId:long}/tariffs")]
    [ProducesResponseType(typeof(ApiResponse<List<RoomTariffDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoomTariffs(long roomTypeId)
    {
        var tariffs = await _roomTypeService.GetTariffsAsync(roomTypeId);
        return Ok(ApiResponse<List<RoomTariffDto>>.Success(tariffs));
    }

    /// <summary>
    /// Create or update a room tariff
    /// </summary>
    /// <param name="roomTypeId">Room type ID</param>
    /// <param name="request">Tariff request</param>
    [HttpPost("types/{roomTypeId:long}/tariffs")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RoomTariffDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpsertRoomTariff(long roomTypeId, [FromBody] CreateRoomTariffRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var tariff = await _roomTypeService.UpsertTariffAsync(roomTypeId, request);
        return Ok(ApiResponse<RoomTariffDto>.Success(tariff, "Tariff saved successfully"));
    }

    /// <summary>
    /// Delete a room tariff
    /// </summary>
    /// <param name="roomTypeId">Room type ID</param>
    /// <param name="tariffId">Tariff ID</param>
    [HttpDelete("types/{roomTypeId:long}/tariffs/{tariffId:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> DeleteRoomTariff(long roomTypeId, long tariffId)
    {
        var success = await _roomTypeService.DeleteTariffAsync(roomTypeId, tariffId);
        if (!success)
            return NotFound(ApiResponse<object>.Fail("Tariff not found"));

        return Ok(ApiResponse<object>.Success(null, "Tariff deleted successfully"));
    }

    /// <summary>
    /// Calculate tariff for a room type and date range
    /// </summary>
    /// <param name="roomTypeId">Room type ID</param>
    /// <param name="checkInDate">Check-in date</param>
    /// <param name="checkOutDate">Check-out date</param>
    /// <param name="guestCategory">Guest category (optional)</param>
    [HttpGet("types/{roomTypeId:long}/calculate-tariff")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<TariffCalculationDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> CalculateTariff(
        long roomTypeId,
        [FromQuery, Required] DateTime checkInDate,
        [FromQuery, Required] DateTime checkOutDate,
        [FromQuery] string? guestCategory)
    {
        if (checkInDate >= checkOutDate)
            return BadRequest(ApiResponse<object>.Fail("Check-out date must be after check-in date"));

        var calculation = await _roomTypeService.CalculateTariffAsync(
            roomTypeId, checkInDate, checkOutDate, guestCategory);

        return Ok(ApiResponse<TariffCalculationDto>.Success(calculation));
    }

    #endregion

    #region Bulk Operations

    /// <summary>
    /// Bulk create rooms
    /// </summary>
    /// <param name="request">Bulk creation request</param>
    [HttpPost("bulk")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<BulkCreateRoomsResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> BulkCreateRooms([FromBody] BulkCreateRoomsRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var result = await _roomService.BulkCreateRoomsAsync(request);
        _logger.LogInformation("Bulk created {Count} rooms by user {UserId}", 
            result.CreatedCount, _currentUser.UserId);

        return Ok(ApiResponse<BulkCreateRoomsResultDto>.Success(result, 
            $"{result.CreatedCount} rooms created successfully"));
    }

    /// <summary>
    /// Bulk update room status
    /// </summary>
    /// <param name="request">Bulk status update request</param>
    [HttpPatch("bulk/status")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> BulkUpdateRoomStatus([FromBody] BulkUpdateRoomStatusRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var updatedCount = await _roomService.BulkUpdateStatusAsync(request.RoomIds, request.Status, request.Notes);
        _logger.LogInformation("Bulk updated {Count} room statuses to {Status} by user {UserId}",
            updatedCount, request.Status, _currentUser.UserId);

        return Ok(ApiResponse<object>.Success(null, $"{updatedCount} rooms updated successfully"));
    }

    #endregion

    #region Room Statistics

    /// <summary>
    /// Get room statistics for a hostel
    /// </summary>
    /// <param name="hostelId">Hostel ID</param>
    [HttpGet("statistics")]
    [ProducesResponseType(typeof(ApiResponse<RoomStatisticsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRoomStatistics([FromQuery] long? hostelId)
    {
        var stats = await _roomService.GetStatisticsAsync(hostelId);
        return Ok(ApiResponse<RoomStatisticsDto>.Success(stats));
    }

    /// <summary>
    /// Get occupancy report for a date range
    /// </summary>
    /// <param name="hostelId">Hostel ID</param>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("occupancy-report")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<OccupancyReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOccupancyReport(
        [FromQuery] long? hostelId,
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        if (startDate > endDate)
            return BadRequest(ApiResponse<object>.Fail("Start date must be before end date"));

        var report = await _roomService.GetOccupancyReportAsync(hostelId, startDate, endDate);
        return Ok(ApiResponse<OccupancyReportDto>.Success(report));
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

#region Additional DTOs for Rooms Controller

public class RoomFilterRequest : PaginationParams
{
    public long? HostelId { get; set; }
    public long? RoomTypeId { get; set; }
    public string? Status { get; set; }
    public int? FloorNumber { get; set; }
    public string? Search { get; set; }
}

public class RoomBlockRequest
{
    [Required]
    public DateTime StartDate { get; set; }

    [Required]
    public DateTime EndDate { get; set; }

    [MaxLength(500)]
    public string? Reason { get; set; }
}

public class UpdateRoomStatusRequest
{
    [Required]
    public string Status { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Notes { get; set; }
}

public class UpdateRoomRequest
{
    [MaxLength(20)]
    public string? RoomNumber { get; set; }

    public long? RoomTypeId { get; set; }

    public int? FloorNumber { get; set; }

    public int? Capacity { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    public List<string>? Amenities { get; set; }

    public bool? IsActive { get; set; }
}

public class CreateRoomTypeRequest
{
    [Required]
    public long HostelId { get; set; }

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Code { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [Required]
    public int BaseCapacity { get; set; }

    public int? MaxCapacity { get; set; }

    [Required]
    public decimal BasePrice { get; set; }

    public List<string>? Amenities { get; set; }
}

public class UpdateRoomTypeRequest
{
    [MaxLength(100)]
    public string? Name { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    public int? BaseCapacity { get; set; }

    public int? MaxCapacity { get; set; }

    public decimal? BasePrice { get; set; }

    public List<string>? Amenities { get; set; }

    public bool? IsActive { get; set; }
}

public class CreateRoomTariffRequest
{
    [Required]
    public string TariffType { get; set; } = string.Empty; // Regular, Event, Seasonal, Special

    [Required]
    public decimal PricePerNight { get; set; }

    public DateTime? StartDate { get; set; }

    public DateTime? EndDate { get; set; }

    public string? GuestCategory { get; set; }

    public decimal? DiscountPercentage { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }
}

public class BulkCreateRoomsRequest
{
    [Required]
    public long HostelId { get; set; }

    [Required]
    public long RoomTypeId { get; set; }

    [Required, MinLength(1)]
    public List<BulkRoomItem> Rooms { get; set; } = new();
}

public class BulkRoomItem
{
    [Required, MaxLength(20)]
    public string RoomNumber { get; set; } = string.Empty;

    public int FloorNumber { get; set; }

    public int? Capacity { get; set; }
}

public class BulkCreateRoomsResultDto
{
    public int CreatedCount { get; set; }
    public int FailedCount { get; set; }
    public List<string> Errors { get; set; } = new();
    public List<RoomDto> CreatedRooms { get; set; } = new();
}

public class BulkUpdateRoomStatusRequest
{
    [Required, MinLength(1)]
    public List<long> RoomIds { get; set; } = new();

    [Required]
    public string Status { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Notes { get; set; }
}

public class RoomCalendarDto
{
    public long RoomId { get; set; }
    public string RoomNumber { get; set; } = string.Empty;
    public int Year { get; set; }
    public int Month { get; set; }
    public List<CalendarDayDto> Days { get; set; } = new();
}

public class CalendarDayDto
{
    public DateTime Date { get; set; }
    public string Status { get; set; } = string.Empty; // Available, Booked, Blocked, Maintenance
    public long? BookingId { get; set; }
    public string? GuestName { get; set; }
    public string? Notes { get; set; }
}

public class RoomTariffDto
{
    public long Id { get; set; }
    public long RoomTypeId { get; set; }
    public string TariffType { get; set; } = string.Empty;
    public decimal PricePerNight { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? GuestCategory { get; set; }
    public decimal? DiscountPercentage { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class TariffCalculationDto
{
    public long RoomTypeId { get; set; }
    public DateTime CheckInDate { get; set; }
    public DateTime CheckOutDate { get; set; }
    public int NumberOfNights { get; set; }
    public decimal BasePrice { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public decimal FinalAmount { get; set; }
    public List<TariffBreakdownDto> Breakdown { get; set; } = new();
}

public class TariffBreakdownDto
{
    public DateTime Date { get; set; }
    public string TariffType { get; set; } = string.Empty;
    public decimal Price { get; set; }
}

public class RoomStatisticsDto
{
    public int TotalRooms { get; set; }
    public int AvailableRooms { get; set; }
    public int OccupiedRooms { get; set; }
    public int BlockedRooms { get; set; }
    public int MaintenanceRooms { get; set; }
    public decimal OccupancyRate { get; set; }
    public Dictionary<string, int> RoomsByType { get; set; } = new();
    public Dictionary<string, int> RoomsByStatus { get; set; } = new();
}

public class OccupancyReportDto
{
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public decimal AverageOccupancyRate { get; set; }
    public int TotalBookings { get; set; }
    public int TotalGuestNights { get; set; }
    public decimal TotalRevenue { get; set; }
    public List<DailyOccupancyDto> DailyData { get; set; } = new();
}

public class DailyOccupancyDto
{
    public DateTime Date { get; set; }
    public int TotalRooms { get; set; }
    public int OccupiedRooms { get; set; }
    public decimal OccupancyRate { get; set; }
    public decimal Revenue { get; set; }
}

#endregion
