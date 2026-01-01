// =============================================================================
// NITC Hostel Management System - Approvals Controller
// Version: 1.0.0
// Description: Multi-level approval workflow management
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.Common;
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
[RequireTenant]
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
    /// Get bookings pending approval for current user
    /// </summary>
    [HttpGet("pending")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(PagedResponse<ApprovalItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<ApprovalItemDto>>> GetPendingApprovals(
        [FromQuery] ApprovalFilterRequest filter)
    {
        var result = await _approvalService.GetPendingApprovalsAsync(CurrentUserId, filter);
        return PagedSuccess(result.Items, result.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get approval history for a booking
    /// </summary>
    [HttpGet("booking/{bookingId:long}/history")]
    [ProducesResponseType(typeof(ApiResponse<List<ApprovalHistoryDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<ApprovalHistoryDto>>>> GetApprovalHistory(long bookingId)
    {
        var history = await _approvalService.GetHistoryAsync(bookingId);
        return Success(history);
    }

    /// <summary>
    /// Approve a booking
    /// </summary>
    [HttpPost("{bookingId:long}/approve")]
    [Authorize(Policy = "Staff")]
    [AuditLog("APPROVE", "Approval")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<ApprovalResultDto>>> ApproveBooking(
        long bookingId, 
        [FromBody] ApprovalActionRequest request)
    {
        request.Action = "APPROVE";
        var result = await _approvalService.ProcessApprovalAsync(bookingId, CurrentUserId, request);
        
        if (!result.Success)
        {
            return Error<ApprovalResultDto>(result.Message);
        }

        _logger.LogInformation("Booking {BookingId} approved by user {UserId}", bookingId, CurrentUserId);
        return Success(result.Data!);
    }

    /// <summary>
    /// Reject a booking
    /// </summary>
    [HttpPost("{bookingId:long}/reject")]
    [Authorize(Policy = "Staff")]
    [AuditLog("REJECT", "Approval")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalResultDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<ApprovalResultDto>>> RejectBooking(
        long bookingId, 
        [FromBody] ApprovalActionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Comments))
        {
            return Error<ApprovalResultDto>("Comments are required when rejecting a booking");
        }

        request.Action = "REJECT";
        var result = await _approvalService.ProcessApprovalAsync(bookingId, CurrentUserId, request);
        
        if (!result.Success)
        {
            return Error<ApprovalResultDto>(result.Message);
        }

        _logger.LogInformation("Booking {BookingId} rejected by user {UserId}. Reason: {Reason}", 
            bookingId, CurrentUserId, request.Comments);
        return Success(result.Data!);
    }

    /// <summary>
    /// Request more information for a booking
    /// </summary>
    [HttpPost("{bookingId:long}/request-info")]
    [Authorize(Policy = "Staff")]
    [AuditLog("REQUEST_INFO", "Approval")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalResultDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<ApprovalResultDto>>> RequestMoreInfo(
        long bookingId, 
        [FromBody] ApprovalActionRequest request)
    {
        request.Action = "REQUEST_INFO";
        var result = await _approvalService.ProcessApprovalAsync(bookingId, CurrentUserId, request);
        
        if (!result.Success)
        {
            return Error<ApprovalResultDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Escalate booking to next approval level
    /// </summary>
    [HttpPost("{bookingId:long}/escalate")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog("ESCALATE", "Approval")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalResultDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<ApprovalResultDto>>> EscalateBooking(
        long bookingId, 
        [FromBody] ApprovalActionRequest request)
    {
        request.Action = "ESCALATE";
        var result = await _approvalService.ProcessApprovalAsync(bookingId, CurrentUserId, request);
        
        if (!result.Success)
        {
            return Error<ApprovalResultDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Get approval workflow configuration
    /// </summary>
    [HttpGet("workflows")]
    [Authorize(Policy = "HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<ApprovalWorkflowDto>>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<List<ApprovalWorkflowDto>>>> GetApprovalWorkflows()
    {
        var workflows = await _approvalService.GetWorkflowsAsync();
        return Success(workflows);
    }

    /// <summary>
    /// Configure approval workflow
    /// </summary>
    [HttpPost("workflows")]
    [Authorize(Policy = "TenantAdmin")]
    [AuditLog("CREATE", "ApprovalWorkflow")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalWorkflowDto>), StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<ApprovalWorkflowDto>>> CreateWorkflow(
        [FromBody] CreateApprovalWorkflowRequest request)
    {
        var result = await _approvalService.CreateWorkflowAsync(request);
        
        if (!result.Success)
        {
            return Error<ApprovalWorkflowDto>(result.Message);
        }

        return Created(result.Data!, "GetApprovalWorkflows", null);
    }

    /// <summary>
    /// Get approval statistics
    /// </summary>
    [HttpGet("statistics")]
    [Authorize(Policy = "HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalStatisticsDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<ApprovalStatisticsDto>>> GetApprovalStatistics(
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate)
    {
        var stats = await _approvalService.GetStatisticsAsync(fromDate, toDate);
        return Success(stats);
    }
}

// =============================================================================
// DTOs
// =============================================================================

public class ApprovalFilterRequest : PaginationParams
{
    public string? BookingType { get; set; }
    public string? Priority { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}

public class ApprovalItemDto
{
    public long BookingId { get; set; }
    public string BookingNumber { get; set; } = string.Empty;
    public string BookingType { get; set; } = string.Empty;
    public string GuestName { get; set; } = string.Empty;
    public string Purpose { get; set; } = string.Empty;
    public DateTime CheckInDate { get; set; }
    public DateTime CheckOutDate { get; set; }
    public int NumberOfGuests { get; set; }
    public decimal TotalAmount { get; set; }
    public string InvitingStaffName { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public int CurrentLevel { get; set; }
    public int TotalLevels { get; set; }
    public DateTime SubmittedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public string Priority { get; set; } = "Normal";
}

public class ApprovalHistoryDto
{
    public long HistoryId { get; set; }
    public int Level { get; set; }
    public string LevelName { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string ApproverName { get; set; } = string.Empty;
    public string Comments { get; set; } = string.Empty;
    public DateTime ActionDate { get; set; }
}

public class ApprovalResultDto
{
    public long BookingId { get; set; }
    public string BookingNumber { get; set; } = string.Empty;
    public string NewStatus { get; set; } = string.Empty;
    public int CurrentLevel { get; set; }
    public bool IsFullyApproved { get; set; }
    public bool IsRejected { get; set; }
    public string? NextApproverRole { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class ApprovalWorkflowDto
{
    public long WorkflowId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string BookingType { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public List<ApprovalLevelDto> Levels { get; set; } = new();
}

public class ApprovalLevelDto
{
    public int Level { get; set; }
    public string Name { get; set; } = string.Empty;
    public string ApproverRole { get; set; } = string.Empty;
    public int? TimeoutHours { get; set; }
    public bool CanSkip { get; set; }
}

public class CreateApprovalWorkflowRequest
{
    public string Name { get; set; } = string.Empty;
    public string BookingType { get; set; } = string.Empty;
    public List<CreateApprovalLevelRequest> Levels { get; set; } = new();
}

public class CreateApprovalLevelRequest
{
    public int Level { get; set; }
    public string Name { get; set; } = string.Empty;
    public string ApproverRoleCode { get; set; } = string.Empty;
    public int? TimeoutHours { get; set; }
    public bool CanSkip { get; set; }
}

public class ApprovalStatisticsDto
{
    public int TotalPending { get; set; }
    public int ApprovedThisMonth { get; set; }
    public int RejectedThisMonth { get; set; }
    public decimal AverageApprovalTimeHours { get; set; }
    public Dictionary<string, int> ByBookingType { get; set; } = new();
    public Dictionary<string, int> ByApprover { get; set; } = new();
}

// =============================================================================
// PAYMENTS CONTROLLER
// =============================================================================

/// <summary>
/// Payment processing endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/payments")]
[Produces("application/json")]
public class PaymentsController : BaseController
{
    private readonly IPaymentService _paymentService;
    private readonly ILogger<PaymentsController> _logger;

    public PaymentsController(IPaymentService paymentService, ILogger<PaymentsController> logger)
    {
        _paymentService = paymentService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of payments
    /// </summary>
    [HttpGet]
    [Authorize(Policy = "HostelAdmin")]
    [RequireTenant]
    [ProducesResponseType(typeof(PagedResponse<PaymentListDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<PaymentListDto>>> GetPayments([FromQuery] PaymentFilterRequest filter)
    {
        var result = await _paymentService.GetAllAsync(filter);
        return PagedSuccess(result.Items, result.TotalCount, filter.Page, filter.PageSize);
    }

    /// <summary>
    /// Get payment by ID
    /// </summary>
    [HttpGet("{id:long}")]
    [Authorize]
    [RequireTenant]
    [ProducesResponseType(typeof(ApiResponse<PaymentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PaymentDto>>> GetPayment(long id)
    {
        var payment = await _paymentService.GetByIdAsync(id);
        
        if (payment == null)
        {
            return NotFoundResponse<PaymentDto>("Payment", id);
        }

        return Success(payment);
    }

    /// <summary>
    /// Initiate payment for a booking
    /// </summary>
    [HttpPost("initiate")]
    [Authorize]
    [RequireTenant]
    [AuditLog("INITIATE", "Payment")]
    [ProducesResponseType(typeof(ApiResponse<PaymentInitiationResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PaymentInitiationResponse>>> InitiatePayment(
        [FromBody] InitiatePaymentRequest request)
    {
        var result = await _paymentService.InitiatePaymentAsync(request, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<PaymentInitiationResponse>(result.Message);
        }

        _logger.LogInformation("Payment initiated for booking {BookingId}. OrderId: {OrderId}", 
            request.BookingId, result.Data!.OrderId);

        return Success(result.Data!);
    }

    /// <summary>
    /// Verify payment after gateway callback
    /// </summary>
    [HttpPost("verify")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<PaymentVerificationResult>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PaymentVerificationResult>>> VerifyPayment(
        [FromBody] PaymentVerificationRequest request)
    {
        var result = await _paymentService.VerifyPaymentAsync(request);
        
        if (!result.Success)
        {
            _logger.LogWarning("Payment verification failed. OrderId: {OrderId}", request.OrderId);
            return Error<PaymentVerificationResult>(result.Message);
        }

        _logger.LogInformation("Payment verified successfully. OrderId: {OrderId}, PaymentId: {PaymentId}", 
            request.OrderId, result.Data!.PaymentId);

        return Success(result.Data!);
    }

    /// <summary>
    /// Handle payment gateway webhook
    /// </summary>
    [HttpPost("webhook")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult> HandleWebhook([FromBody] object payload, [FromHeader(Name = "X-Razorpay-Signature")] string signature)
    {
        try
        {
            await _paymentService.HandleWebhookAsync(payload.ToString()!, signature);
            return Ok();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Payment webhook processing failed");
            return Ok(); // Return 200 to prevent retries for invalid webhooks
        }
    }

    /// <summary>
    /// Generate payment link for a booking
    /// </summary>
    [HttpPost("generate-link")]
    [Authorize(Policy = "Staff")]
    [RequireTenant]
    [AuditLog("GENERATE_LINK", "Payment")]
    [ProducesResponseType(typeof(ApiResponse<PaymentLinkDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PaymentLinkDto>>> GeneratePaymentLink(
        [FromBody] GeneratePaymentLinkRequest request)
    {
        var result = await _paymentService.GeneratePaymentLinkAsync(request);
        
        if (!result.Success)
        {
            return Error<PaymentLinkDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Process refund
    /// </summary>
    [HttpPost("{id:long}/refund")]
    [Authorize(Policy = "HostelAdmin")]
    [RequireTenant]
    [AuditLog("REFUND", "Payment")]
    [ProducesResponseType(typeof(ApiResponse<RefundResultDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<RefundResultDto>>> ProcessRefund(
        long id, 
        [FromBody] ProcessRefundRequest request)
    {
        var result = await _paymentService.ProcessRefundAsync(id, request, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<RefundResultDto>(result.Message);
        }

        _logger.LogInformation("Refund processed for payment {PaymentId}. Amount: {Amount}", 
            id, request.Amount);

        return Success(result.Data!);
    }

    /// <summary>
    /// Generate payment receipt
    /// </summary>
    [HttpGet("{id:long}/receipt")]
    [Authorize]
    [RequireTenant]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> GenerateReceipt(long id)
    {
        var receipt = await _paymentService.GenerateReceiptAsync(id);
        return File(receipt.Content, "application/pdf", $"Receipt_{receipt.ReceiptNumber}.pdf");
    }

    /// <summary>
    /// Get payment summary for a booking
    /// </summary>
    [HttpGet("booking/{bookingId:long}/summary")]
    [Authorize]
    [RequireTenant]
    [ProducesResponseType(typeof(ApiResponse<BookingPaymentSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<BookingPaymentSummaryDto>>> GetBookingPaymentSummary(long bookingId)
    {
        var summary = await _paymentService.GetBookingPaymentSummaryAsync(bookingId);
        return Success(summary);
    }

    /// <summary>
    /// Record offline payment (cash/cheque)
    /// </summary>
    [HttpPost("record-offline")]
    [Authorize(Policy = "Warden")]
    [RequireTenant]
    [AuditLog("RECORD_OFFLINE", "Payment")]
    [ProducesResponseType(typeof(ApiResponse<PaymentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<PaymentDto>>> RecordOfflinePayment(
        [FromBody] RecordOfflinePaymentRequest request)
    {
        var result = await _paymentService.RecordOfflinePaymentAsync(request, CurrentUserId);
        
        if (!result.Success)
        {
            return Error<PaymentDto>(result.Message);
        }

        return Success(result.Data!);
    }
}

// =============================================================================
// Payment DTOs
// =============================================================================

public class PaymentFilterRequest : PaginationParams
{
    public long? BookingId { get; set; }
    public string? Status { get; set; }
    public string? PaymentMethod { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}

public class PaymentListDto
{
    public long PaymentId { get; set; }
    public string PaymentNumber { get; set; } = string.Empty;
    public string BookingNumber { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "INR";
    public string Status { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = string.Empty;
    public DateTime? PaidAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PaymentDto
{
    public long PaymentId { get; set; }
    public string PaymentNumber { get; set; } = string.Empty;
    public long BookingId { get; set; }
    public string BookingNumber { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "INR";
    public string Status { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = string.Empty;
    public string? TransactionId { get; set; }
    public string? GatewayOrderId { get; set; }
    public DateTime? PaidAt { get; set; }
    public string? ReceiptNumber { get; set; }
    public string? RefundStatus { get; set; }
    public decimal? RefundAmount { get; set; }
}

public class PaymentVerificationRequest
{
    public string OrderId { get; set; } = string.Empty;
    public string PaymentId { get; set; } = string.Empty;
    public string Signature { get; set; } = string.Empty;
}

public class PaymentVerificationResult
{
    public long PaymentId { get; set; }
    public string PaymentNumber { get; set; } = string.Empty;
    public bool IsVerified { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? ReceiptUrl { get; set; }
}

public class GeneratePaymentLinkRequest
{
    public long BookingId { get; set; }
    public decimal Amount { get; set; }
    public string Description { get; set; } = string.Empty;
    public int ExpiryHours { get; set; } = 24;
    public bool SendEmail { get; set; } = true;
    public bool SendSms { get; set; }
}

public class PaymentLinkDto
{
    public string PaymentLinkId { get; set; } = string.Empty;
    public string PaymentUrl { get; set; } = string.Empty;
    public string ShortUrl { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime ExpiresAt { get; set; }
}

public class ProcessRefundRequest
{
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
}

public class RefundResultDto
{
    public string RefundId { get; set; } = string.Empty;
    public decimal RefundAmount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? ProcessedAt { get; set; }
}

public class BookingPaymentSummaryDto
{
    public long BookingId { get; set; }
    public string BookingNumber { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal PendingAmount { get; set; }
    public decimal RefundedAmount { get; set; }
    public string PaymentStatus { get; set; } = string.Empty;
    public List<PaymentListDto> Payments { get; set; } = new();
}

public class RecordOfflinePaymentRequest
{
    public long BookingId { get; set; }
    public decimal Amount { get; set; }
    public string PaymentMethod { get; set; } = string.Empty; // CASH, CHEQUE, BANK_TRANSFER
    public string? ReferenceNumber { get; set; }
    public DateTime? PaymentDate { get; set; }
    public string? Remarks { get; set; }
}
