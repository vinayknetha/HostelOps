// =============================================================================
// NITC Hostel Management System - Bookings Controller
// Version: 1.0.0
// Description: Comprehensive booking management endpoints including creation,
//              room allocation, check-in/out, and booking lifecycle
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.Common;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;

namespace HostelMS.API.Controllers;

/// <summary>
/// Booking management endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/bookings")]
[Authorize]
[RequireTenant]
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
    [ProducesResponseType(typeof(PagedResponse<BookingListDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingListDto>>> GetBookings([FromQuery] BookingFilterRequest filter)
    {
        var result = await _bookingService.GetAllAsync(filter);
        return PagedSuccess(result.Items, result.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get booking by ID
    /// </summary>
    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> GetBooking(long id)
    {
        var booking = await _bookingService.GetByIdAsync(id);
        
        if (booking == null)
        {
            return NotFoundResponse<BookingDto>("Booking", id);
        }

        // Check if user can view this booking
        if (!CanAccessBooking(booking))
        {
            return Error<BookingDto>("You do not have permission to view this booking", 403);
        }

        return Success(booking);
    }

    /// <summary>
    /// Get booking by booking number
    /// </summary>
    [HttpGet("by-number/{bookingNumber}")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> GetBookingByNumber(string bookingNumber)
    {
        var booking = await _bookingService.GetByBookingNumberAsync(bookingNumber);
        
        if (booking == null)
        {
            return NotFoundResponse<BookingDto>("Booking", bookingNumber);
        }

        return Success(booking);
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
        var result = await _bookingService.CreateAsync(request, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<BookingDto>(result.Message);
        }

        _logger.LogInformation("Booking created: {BookingNumber} by user {UserId}", 
            result.Data!.BookingNumber, CurrentUserId);

        return Created(result.Data!, nameof(GetBooking), new { id = result.Data!.BookingId });
    }

    /// <summary>
    /// Create bulk booking for event/program
    /// </summary>
    [HttpPost("bulk")]
    [Authorize(Policy = "Staff")]
    [AuditLog("CREATE_BULK", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BulkBookingResultDto>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<BulkBookingResultDto>>> CreateBulkBooking(
        [FromBody] CreateBulkBookingRequest request)
    {
        var result = await _bulkBookingService.CreateBulkBookingAsync(request, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<BulkBookingResultDto>(result.Message);
        }

        return Created(result.Data!, "GetBooking", new { id = result.Data!.BookingId });
    }

    /// <summary>
    /// Upload guest list for bulk booking (Excel file)
    /// </summary>
    [HttpPost("{id:long}/upload-guests")]
    [Authorize(Policy = "Staff")]
    [AuditLog("UPLOAD_GUESTS", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<GuestUploadResultDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<GuestUploadResultDto>>> UploadGuestList(
        long id, 
        [FromForm] IFormFile file)
    {
        if (file == null || file.Length == 0)
        {
            return Error<GuestUploadResultDto>("Please upload a valid Excel file");
        }

        var result = await _bulkBookingService.UploadGuestListAsync(id, file.OpenReadStream(), file.FileName);
        
        if (!result.Success)
        {
            return Error<GuestUploadResultDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Download guest list template
    /// </summary>
    [HttpGet("templates/guest-list")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> DownloadGuestListTemplate()
    {
        var template = await _bulkBookingService.GetGuestListTemplateAsync();
        return File(template.Content, template.ContentType, template.FileName);
    }

    /// <summary>
    /// Update booking
    /// </summary>
    [HttpPut("{id:long}")]
    [AuditLog("UPDATE", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> UpdateBooking(
        long id, 
        [FromBody] UpdateBookingRequest request)
    {
        var result = await _bookingService.UpdateAsync(id, request);
        
        if (!result.Success)
        {
            return Error<BookingDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Cancel booking
    /// </summary>
    [HttpPost("{id:long}/cancel")]
    [AuditLog("CANCEL", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> CancelBooking(
        long id, 
        [FromBody] CancelBookingRequest request)
    {
        var result = await _bookingService.CancelAsync(id, request.Reason, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<BookingDto>(result.Message);
        }

        _logger.LogInformation("Booking cancelled: {BookingId} by user {UserId}. Reason: {Reason}", 
            id, CurrentUserId, request.Reason);

        return Success(result.Data!);
    }

    /// <summary>
    /// Allocate rooms to booking
    /// </summary>
    [HttpPost("{id:long}/allocate-rooms")]
    [Authorize(Policy = "Warden")]
    [AuditLog("ALLOCATE_ROOMS", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> AllocateRooms(
        long id, 
        [FromBody] AllocateRoomsRequest request)
    {
        var result = await _bookingService.AllocateRoomsAsync(id, request.RoomAllocations);
        
        if (!result.Success)
        {
            return Error<BookingDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Check-in guest
    /// </summary>
    [HttpPost("{id:long}/check-in")]
    [Authorize(Policy = "Warden")]
    [AuditLog("CHECK_IN", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> CheckIn(long id, [FromBody] CheckInRequest request)
    {
        var result = await _bookingService.CheckInAsync(id, request, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<BookingDto>(result.Message);
        }

        _logger.LogInformation("Guest checked in for booking: {BookingId}", id);
        return Success(result.Data!);
    }

    /// <summary>
    /// Check-out guest
    /// </summary>
    [HttpPost("{id:long}/check-out")]
    [Authorize(Policy = "Warden")]
    [AuditLog("CHECK_OUT", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<CheckOutResultDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<CheckOutResultDto>>> CheckOut(
        long id, 
        [FromBody] CheckOutRequest request)
    {
        var result = await _bookingService.CheckOutAsync(id, request, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<CheckOutResultDto>(result.Message);
        }

        _logger.LogInformation("Guest checked out from booking: {BookingId}", id);
        return Success(result.Data!);
    }

    /// <summary>
    /// Extend booking stay
    /// </summary>
    [HttpPost("{id:long}/extend")]
    [AuditLog("EXTEND", "Booking")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> ExtendBooking(
        long id, 
        [FromBody] ExtendBookingRequest request)
    {
        var result = await _bookingService.ExtendAsync(id, request.NewCheckOutDate, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<BookingDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Calculate booking cost
    /// </summary>
    [HttpPost("calculate-cost")]
    [ProducesResponseType(typeof(ApiResponse<BookingCostDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingCostDto>>> CalculateCost(
        [FromBody] CalculateCostRequest request)
    {
        var result = await _bookingService.CalculateCostAsync(request);
        return Success(result);
    }

    /// <summary>
    /// Get my bookings (for authenticated user)
    /// </summary>
    [HttpGet("my-bookings")]
    [ProducesResponseType(typeof(PagedResponse<BookingListDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingListDto>>> GetMyBookings([FromQuery] PaginationParams pagination)
    {
        var result = await _bookingService.GetUserBookingsAsync(CurrentUserId, pagination);
        return PagedSuccess(result.Items, result.TotalCount, pagination.Page, pagination.PageSize);
    }

    /// <summary>
    /// Get bookings pending my approval
    /// </summary>
    [HttpGet("pending-approval")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(PagedResponse<BookingListDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingListDto>>> GetPendingApprovalBookings(
        [FromQuery] PaginationParams pagination)
    {
        var result = await _bookingService.GetPendingApprovalAsync(CurrentUserId, pagination);
        return PagedSuccess(result.Items, result.TotalCount, pagination.Page, pagination.PageSize);
    }

    /// <summary>
    /// Get today's check-ins
    /// </summary>
    [HttpGet("today-check-ins")]
    [Authorize(Policy = "Warden")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingListDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<BookingListDto>>>> GetTodayCheckIns([FromQuery] long? hostelId)
    {
        var result = await _bookingService.GetTodayCheckInsAsync(hostelId);
        return Success(result);
    }

    /// <summary>
    /// Get today's check-outs
    /// </summary>
    [HttpGet("today-check-outs")]
    [Authorize(Policy = "Warden")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingListDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<BookingListDto>>>> GetTodayCheckOuts([FromQuery] long? hostelId)
    {
        var result = await _bookingService.GetTodayCheckOutsAsync(hostelId);
        return Success(result);
    }

    /// <summary>
    /// Get booking history for a room
    /// </summary>
    [HttpGet("room/{roomId:long}/history")]
    [Authorize(Policy = "Warden")]
    [ProducesResponseType(typeof(PagedResponse<BookingListDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingListDto>>> GetRoomBookingHistory(
        long roomId, 
        [FromQuery] PaginationParams pagination)
    {
        var result = await _bookingService.GetRoomHistoryAsync(roomId, pagination);
        return PagedSuccess(result.Items, result.TotalCount, pagination.Page, pagination.PageSize);
    }

    private bool CanAccessBooking(BookingDto booking)
    {
        // User can access if they created the booking, are the inviting staff, or have admin roles
        return booking.CreatedBy == CurrentUserId 
            || booking.InvitingStaffId == CurrentUserId
            || HasRole("HOSTEL_ADMIN") 
            || HasRole("WARDEN") 
            || IsTenantAdmin;
    }
}

// =============================================================================
// DTOs
// =============================================================================

public class BookingFilterRequest : PaginationParams
{
    public long? HostelId { get; set; }
    public string? Status { get; set; }
    public string? BookingType { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public long? InvitingStaffId { get; set; }
    public string? GuestName { get; set; }
    public string? BookingNumber { get; set; }
}

public class UpdateBookingRequest
{
    public string? Purpose { get; set; }
    public string? Remarks { get; set; }
    public DateTime? CheckInDate { get; set; }
    public DateTime? CheckOutDate { get; set; }
}

public class CancelBookingRequest
{
    public string Reason { get; set; } = string.Empty;
}

public class AllocateRoomsRequest
{
    public List<RoomAllocationDto> RoomAllocations { get; set; } = new();
}

public class RoomAllocationDto
{
    public long RoomId { get; set; }
    public long? GuestId { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
}

public class CheckInRequest
{
    public string? IdProofType { get; set; }
    public string? IdProofNumber { get; set; }
    public string? IdProofImageUrl { get; set; }
    public string? Remarks { get; set; }
}

public class CheckOutRequest
{
    public string? Remarks { get; set; }
    public bool CalculateFinalCharges { get; set; } = true;
}

public class ExtendBookingRequest
{
    public DateTime NewCheckOutDate { get; set; }
}

public class CalculateCostRequest
{
    public long RoomTypeId { get; set; }
    public DateTime CheckInDate { get; set; }
    public DateTime CheckOutDate { get; set; }
    public int NumberOfRooms { get; set; } = 1;
    public int NumberOfGuests { get; set; } = 1;
}

public class BookingListDto
{
    public long BookingId { get; set; }
    public string BookingNumber { get; set; } = string.Empty;
    public string BookingType { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string GuestName { get; set; } = string.Empty;
    public string HostelName { get; set; } = string.Empty;
    public DateTime CheckInDate { get; set; }
    public DateTime CheckOutDate { get; set; }
    public int NumberOfRooms { get; set; }
    public int NumberOfGuests { get; set; }
    public decimal TotalAmount { get; set; }
    public string PaymentStatus { get; set; } = string.Empty;
    public string ApprovalStatus { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class BulkBookingResultDto
{
    public long BookingId { get; set; }
    public string BookingNumber { get; set; } = string.Empty;
    public int TotalGuests { get; set; }
    public int RoomsAllocated { get; set; }
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class GuestUploadResultDto
{
    public int TotalRows { get; set; }
    public int SuccessfulRows { get; set; }
    public int FailedRows { get; set; }
    public List<GuestUploadError> Errors { get; set; } = new();
}

public class GuestUploadError
{
    public int RowNumber { get; set; }
    public string ErrorMessage { get; set; } = string.Empty;
}

public class CheckOutResultDto
{
    public long BookingId { get; set; }
    public DateTime ActualCheckOut { get; set; }
    public int StayDuration { get; set; }
    public decimal RoomCharges { get; set; }
    public decimal AdditionalCharges { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal BalanceDue { get; set; }
    public string PaymentStatus { get; set; } = string.Empty;
}

public class BookingCostDto
{
    public int NumberOfNights { get; set; }
    public decimal RoomChargePerNight { get; set; }
    public decimal TotalRoomCharges { get; set; }
    public decimal? Discount { get; set; }
    public decimal? Tax { get; set; }
    public decimal TotalAmount { get; set; }
    public string Currency { get; set; } = "INR";
}
