// =============================================================================
// NITC Hostel Management System - Bookings Controller
// Version: 1.0.0
// Description: Comprehensive booking management endpoints including creation,
//              room allocation, check-in/out, and booking lifecycle
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;
using HostelMS.Domain.Enums;

namespace HostelMS.API.Controllers;

/// <summary>
/// Booking management endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/bookings")]
[Authorize]
[Produces("application/json")]
public class BookingsController : BaseController
{
    private readonly IBookingService _bookingService;
    private readonly IBulkBookingService _bulkBookingService;
    private readonly ILogger<BookingsController> _logger;

    public BookingsController(
        IBookingService bookingService,
        IBulkBookingService bulkBookingService,
        ILogger<BookingsController> logger)
    {
        _bookingService = bookingService;
        _bulkBookingService = bulkBookingService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of bookings
    /// </summary>
    [HttpGet]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(PagedResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingDto>>> GetBookings([FromQuery] BookingFilterRequest filter)
    {
        // Parse status if provided
        BookingStatus? status = null;
        if (!string.IsNullOrEmpty(filter.Status) && Enum.TryParse<BookingStatus>(filter.Status, true, out var parsedStatus))
        {
            status = parsedStatus;
        }

        var result = await _bookingService.GetAllAsync(filter, status, filter.FromDate, filter.ToDate);

        if (!result.Success || result.Data == null)
        {
            return PagedSuccess(new List<BookingDto>(), 0, filter.Page, filter.PageSize);
        }

        return PagedSuccess(result.Data.Items, result.Data.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get booking by ID
    /// </summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> GetBooking(Guid id)
    {
        var result = await _bookingService.GetByIdAsync(id);

        if (!result.Success || result.Data == null)
        {
            return NotFoundResponse<BookingDto>("Booking", id);
        }

        // Check if user can view this booking
        if (!CanAccessBooking(result.Data))
        {
            return Error<BookingDto>("You do not have permission to view this booking", 403);
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Get booking by booking number
    /// </summary>
    [HttpGet("by-number/{bookingNumber}")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> GetBookingByNumber(string bookingNumber)
    {
        var result = await _bookingService.GetByBookingNumberAsync(bookingNumber);

        if (!result.Success || result.Data == null)
        {
            return NotFoundResponse<BookingDto>("Booking", bookingNumber);
        }

        return result;
    }

    /// <summary>
    /// Create new individual booking
    /// </summary>
    [HttpPost]
    [AuditLog("CREATE", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> CreateBooking([FromBody] CreateBookingRequest request)
    {
        var result = await _bookingService.CreateAsync(request);

        if (!result.Success)
        {
            return Error<BookingDto>(result.Message ?? "Failed to create booking");
        }

        _logger.LogInformation("Booking created: {BookingNumber} by user {UserId}",
            result.Data!.BookingNumber, CurrentUserId);

        return Created(result.Data!, nameof(GetBooking), new { id = result.Data!.Id });
    }

    /// <summary>
    /// Create bulk booking for event/program
    /// Only Admin and Faculty can create bulk bookings (NITC requirement)
    /// </summary>
    [HttpPost("bulk")]
    [Authorize(Policy = "CanCreateBulkBookings")]
    [AuditLog("CREATE_BULK", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> CreateBulkBooking(
        [FromBody] CreateBookingRequest request)
    {
        var result = await _bulkBookingService.CreateBulkBookingAsync(request);

        if (!result.Success)
        {
            return Error<BookingDto>(result.Message ?? "Failed to create bulk booking");
        }

        return Created(result.Data!, "GetBooking", new { id = result.Data!.Id });
    }

    /// <summary>
    /// Upload guest list for bulk booking (Excel file)
    /// Only Admin and Faculty can upload guest lists (NITC requirement)
    /// </summary>
    [HttpPost("{id:guid}/upload-guests")]
    [Authorize(Policy = "CanCreateBulkBookings")]
    [AuditLog("UPLOAD_GUESTS", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<bool>>> UploadGuestList(
        Guid id,
        [FromForm] IFormFile file)
    {
        if (file == null || file.Length == 0)
        {
            return Error<bool>("Please upload a valid Excel file");
        }

        var result = await _bulkBookingService.UploadGuestListAsync(id, file.OpenReadStream());

        if (!result.Success)
        {
            return Error<bool>(result.Message ?? "Failed to upload guest list");
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Download guest list template
    /// Only Admin and Faculty can download guest list templates (NITC requirement)
    /// </summary>
    [HttpGet("templates/guest-list")]
    [Authorize(Policy = "CanCreateBulkBookings")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> DownloadGuestListTemplate()
    {
        var result = await _bulkBookingService.DownloadGuestTemplateAsync();

        if (!result.Success || result.Data == null)
        {
            return NotFound();
        }

        return File(result.Data, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "guest-list-template.xlsx");
    }

    /// <summary>
    /// Update booking
    /// </summary>
    [HttpPut("{id:guid}")]
    [AuditLog("UPDATE", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> UpdateBooking(
        Guid id,
        [FromBody] CreateBookingRequest request)
    {
        var result = await _bookingService.UpdateAsync(id, request);

        if (!result.Success)
        {
            return Error<BookingDto>(result.Message ?? "Failed to update booking");
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Cancel booking
    /// </summary>
    [HttpPost("{id:guid}/cancel")]
    [AuditLog("CANCEL", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<bool>>> CancelBooking(
        Guid id,
        [FromBody] CancelBookingRequest request)
    {
        var result = await _bookingService.CancelAsync(id, request.Reason);

        if (!result.Success)
        {
            return Error<bool>(result.Message ?? "Failed to cancel booking");
        }

        _logger.LogInformation("Booking cancelled: {BookingId} by user {UserId}. Reason: {Reason}",
            id, CurrentUserId, request.Reason);

        return Success(result.Data);
    }

    /// <summary>
    /// Allocate room to booking
    /// </summary>
    [HttpPost("{id:guid}/allocate-room")]
    [Authorize(Policy = "Warden")]
    [AuditLog("ALLOCATE_ROOM", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<bool>>> AllocateRoom(
        Guid id,
        [FromBody] AllocateRoomRequest request)
    {
        var result = await _bookingService.AllocateRoomAsync(id, request.RoomId, request.Beds);

        if (!result.Success)
        {
            return Error<bool>(result.Message ?? "Failed to allocate room");
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Deallocate room from booking
    /// </summary>
    [HttpPost("{id:guid}/deallocate-room")]
    [Authorize(Policy = "Warden")]
    [AuditLog("DEALLOCATE_ROOM", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<bool>>> DeallocateRoom(
        Guid id,
        [FromBody] DeallocateRoomRequest request)
    {
        var result = await _bookingService.DeallocateRoomAsync(id, request.RoomId);

        if (!result.Success)
        {
            return Error<bool>(result.Message ?? "Failed to deallocate room");
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Check-in guest
    /// </summary>
    [HttpPost("{id:guid}/check-in")]
    [Authorize(Policy = "Warden")]
    [AuditLog("CHECK_IN", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<bool>>> CheckIn(Guid id)
    {
        var result = await _bookingService.CheckInAsync(id);

        if (!result.Success)
        {
            return Error<bool>(result.Message ?? "Failed to check in");
        }

        _logger.LogInformation("Guest checked in for booking: {BookingId}", id);
        return Success(result.Data);
    }

    /// <summary>
    /// Check-out guest
    /// </summary>
    [HttpPost("{id:guid}/check-out")]
    [Authorize(Policy = "Warden")]
    [AuditLog("CHECK_OUT", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<bool>>> CheckOut(Guid id)
    {
        var result = await _bookingService.CheckOutAsync(id);

        if (!result.Success)
        {
            return Error<bool>(result.Message ?? "Failed to check out");
        }

        _logger.LogInformation("Guest checked out from booking: {BookingId}", id);
        return Success(result.Data);
    }

    /// <summary>
    /// Calculate booking total
    /// </summary>
    [HttpPost("calculate-total")]
    [ProducesResponseType(typeof(ApiResponse<decimal>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<decimal>>> CalculateTotal(
        [FromBody] CreateBookingRequest request)
    {
        var result = await _bookingService.CalculateTotalAsync(request);

        if (!result.Success)
        {
            return Error<decimal>(result.Message ?? "Failed to calculate total");
        }

        return Success(result.Data);
    }

    /// <summary>
    /// Get my bookings (for authenticated user)
    /// </summary>
    [HttpGet("my-bookings")]
    [ProducesResponseType(typeof(PagedResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingDto>>> GetMyBookings([FromQuery] PaginationParams pagination)
    {
        var result = await _bookingService.GetByInvitedUserAsync(CurrentUserId, pagination);

        if (!result.Success || result.Data == null)
        {
            return PagedSuccess(new List<BookingDto>(), 0, pagination.Page, pagination.PageSize);
        }

        return PagedSuccess(result.Data.Items, result.Data.TotalCount, pagination.Page, pagination.PageSize);
    }

    /// <summary>
    /// Get bookings by department
    /// </summary>
    [HttpGet("by-department/{department}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(PagedResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingDto>>> GetBookingsByDepartment(
        string department,
        [FromQuery] PaginationParams pagination)
    {
        var result = await _bookingService.GetByDepartmentAsync(department, pagination);

        if (!result.Success || result.Data == null)
        {
            return PagedSuccess(new List<BookingDto>(), 0, pagination.Page, pagination.PageSize);
        }

        return PagedSuccess(result.Data.Items, result.Data.TotalCount, pagination.Page, pagination.PageSize);
    }

    private bool CanAccessBooking(BookingDto booking)
    {
        // User can access if they booked it, are the inviting staff, or have admin roles
        return booking.BookedBy?.Id == CurrentUserId
            || booking.InvitedBy?.Id == CurrentUserId
            || HasRole("HOSTEL_ADMIN")
            || HasRole("WARDEN")
            || IsTenantAdmin;
    }

    /// <summary>
    /// Create public booking (no authentication required)
    /// </summary>
    /// <remarks>
    /// This endpoint allows guests to create bookings without logging in.
    /// The booking will be created with Pending status and require approval.
    /// </remarks>
    [HttpPost("public")]
    [Microsoft.AspNetCore.Authorization.AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> CreatePublicBooking([FromBody] CreateBookingRequest request)
    {
        // Set booking type to Individual for public bookings
        request.BookingType = BookingType.Individual;

        var result = await _bookingService.CreateAsync(request);

        if (!result.Success)
        {
            return Error<BookingDto>(result.Message ?? "Failed to create booking");
        }

        _logger.LogInformation("Public booking created: {BookingNumber}",
            result.Data!.BookingNumber);

        return Created(result.Data!, nameof(GetBooking), new { id = result.Data!.Id });
    }
}

// =============================================================================
// Request DTOs for Bookings Controller
// =============================================================================

/// <summary>
/// Filter parameters for booking list
/// </summary>
public class BookingFilterRequest : PaginationParams
{
    public Guid? HostelId { get; set; }
    public string? Status { get; set; }
    public string? BookingType { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public Guid? InvitingStaffId { get; set; }
    public string? GuestName { get; set; }
    public string? BookingNumber { get; set; }
}

/// <summary>
/// Request to cancel a booking
/// </summary>
public class CancelBookingRequest
{
    public string Reason { get; set; } = string.Empty;
}

/// <summary>
/// Request to allocate a room to a booking
/// </summary>
public class AllocateRoomRequest
{
    public Guid RoomId { get; set; }
    public int Beds { get; set; } = 1;
}

/// <summary>
/// Request to deallocate a room from a booking
/// </summary>
public class DeallocateRoomRequest
{
    public Guid RoomId { get; set; }
}
