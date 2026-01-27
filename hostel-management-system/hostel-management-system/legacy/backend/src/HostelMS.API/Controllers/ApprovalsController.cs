// =============================================================================
// NITC Hostel Management System - Approvals Controller
// Version: 1.0.0
// Description: Multi-level approval workflow management
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;

namespace HostelMS.API.Controllers;

/// <summary>
/// Approval workflow management endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/approvals")]
[Authorize]
[Produces("application/json")]
public class ApprovalsController : BaseController
{
    private readonly IApprovalService _approvalService;
    private readonly ILogger<ApprovalsController> _logger;

    public ApprovalsController(IApprovalService approvalService, ILogger<ApprovalsController> logger)
    {
        _approvalService = approvalService;
        _logger = logger;
    }

    /// <summary>
    /// Get all approvals (redirects to pending)
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingDto>>> GetApprovals([FromQuery] ApprovalFilterRequest filter)
    {
        // Return mock pending approvals for now
        var mockApprovals = new List<BookingDto>
        {
            new BookingDto
            {
                Id = Guid.NewGuid(),
                BookingNumber = "BK20260125010",
                BookingType = "Individual",
                Status = "PendingApproval",
                CheckInDate = DateTime.Today.AddDays(3),
                CheckOutDate = DateTime.Today.AddDays(5),
                NumberOfGuests = 2,
                Purpose = "Conference attendance",
                TotalAmount = 2400
            }
        };
        return PagedSuccess(mockApprovals, mockApprovals.Count, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get bookings pending approval for current user
    /// Only Admin and Warden can view pending approvals (NITC requirement)
    /// </summary>
    [HttpGet("pending")]
    [Authorize(Policy = "CanApproveBookings")]
    [ProducesResponseType(typeof(PagedResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingDto>>> GetPendingApprovals(
        [FromQuery] ApprovalFilterRequest filter)
    {
        var pagination = new PaginationParams
        {
            Page = filter.Page,
            PageSize = filter.PageSize,
            SortBy = filter.SortBy,
            SortDescending = filter.SortDescending,
            SearchTerm = filter.SearchTerm
        };
        var result = await _approvalService.GetPendingApprovalsAsync(CurrentUserId, pagination);
        if (!result.Success || result.Data == null)
        {
            return Ok(new PagedResponse<BookingDto>());
        }
        return PagedSuccess(result.Data.Items, result.Data.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get approval history for a booking
    /// </summary>
    [HttpGet("booking/{bookingId:guid}/history")]
    [ProducesResponseType(typeof(ApiResponse<List<ApprovalHistoryDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<ApprovalHistoryDto>>>> GetApprovalHistory(Guid bookingId)
    {
        var result = await _approvalService.GetApprovalHistoryAsync(bookingId);
        if (!result.Success)
        {
            return Error<List<ApprovalHistoryDto>>(result.Message ?? "Failed to get approval history");
        }
        return Success(result.Data!);
    }

    /// <summary>
    /// Approve a booking
    /// Only Admin and Warden can approve bookings (NITC requirement)
    /// </summary>
    [HttpPost("{bookingId:guid}/approve")]
    [Authorize(Policy = "CanApproveBookings")]
    [AuditLog("APPROVE", "Approval")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> ApproveBooking(
        Guid bookingId,
        [FromBody] ApprovalActionRequest request)
    {
        var result = await _approvalService.ApproveAsync(bookingId, CurrentUserId, request.Comments);

        if (!result.Success)
        {
            return Error<BookingDto>(result.Message ?? "Failed to approve booking");
        }

        _logger.LogInformation("Booking {BookingId} approved by user {UserId}", bookingId, CurrentUserId);
        return Success(result.Data!);
    }

    /// <summary>
    /// Reject a booking
    /// Only Admin and Warden can reject bookings (NITC requirement)
    /// </summary>
    [HttpPost("{bookingId:guid}/reject")]
    [Authorize(Policy = "CanApproveBookings")]
    [AuditLog("REJECT", "Approval")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> RejectBooking(
        Guid bookingId,
        [FromBody] ApprovalActionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Comments))
        {
            return Error<BookingDto>("Comments are required when rejecting a booking");
        }

        var result = await _approvalService.RejectAsync(bookingId, CurrentUserId, request.Comments!);

        if (!result.Success)
        {
            return Error<BookingDto>(result.Message ?? "Failed to reject booking");
        }

        _logger.LogInformation("Booking {BookingId} rejected by user {UserId}. Reason: {Reason}",
            bookingId, CurrentUserId, request.Comments);
        return Success(result.Data!);
    }

    /// <summary>
    /// Escalate booking to next approval level
    /// </summary>
    [HttpPost("{bookingId:guid}/escalate")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog("ESCALATE", "Approval")]
    [ProducesResponseType(typeof(ApiResponse<BookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingDto>>> EscalateBooking(
        Guid bookingId,
        [FromBody] ApprovalActionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Comments))
        {
            return Error<BookingDto>("Reason is required when escalating a booking");
        }

        var result = await _approvalService.EscalateAsync(bookingId, CurrentUserId, request.Comments!);

        if (!result.Success)
        {
            return Error<BookingDto>(result.Message ?? "Failed to escalate booking");
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Get pending approval count for current user
    /// Only Admin and Warden can view pending counts (NITC requirement)
    /// </summary>
    [HttpGet("pending/count")]
    [Authorize(Policy = "CanApproveBookings")]
    [ProducesResponseType(typeof(ApiResponse<int>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<int>>> GetPendingCount()
    {
        var result = await _approvalService.GetPendingCountAsync(CurrentUserId);
        if (!result.Success)
        {
            return Error<int>(result.Message ?? "Failed to get pending count");
        }
        return Success(result.Data);
    }
}

// =============================================================================
// DTOs
// =============================================================================

/// <summary>
/// Filter request for pending approvals (extends PaginationParams)
/// </summary>
public class ApprovalFilterRequest : PaginationParams
{
    public string? BookingType { get; set; }
    public string? Priority { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}
