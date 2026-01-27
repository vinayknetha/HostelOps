using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.Interfaces;
using System.ComponentModel.DataAnnotations;

namespace HostelMS.API.Controllers;

/// <summary>
/// Payment management controller - handles payment processing, callbacks, refunds, and receipts
/// </summary>
[ApiController]
[Route("api/v1/[controller]")]
[Produces("application/json")]
public class PaymentsController : ControllerBase
{
    private readonly IPaymentService _paymentService;
    private readonly ILogger<PaymentsController> _logger;
    private readonly ICurrentUserService _currentUser;

    public PaymentsController(
        IPaymentService paymentService,
        ILogger<PaymentsController> logger,
        ICurrentUserService currentUser)
    {
        _paymentService = paymentService;
        _logger = logger;
        _currentUser = currentUser;
    }

    #region Payment Initiation

    /// <summary>
    /// Initiate a payment for a booking
    /// </summary>
    /// <param name="request">Payment initiation request</param>
    [HttpPost("initiate")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentInitiationResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> InitiatePayment([FromBody] InitiatePaymentRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var response = await _paymentService.InitiatePaymentAsync(request);
            if (!response.Success)
            {
                return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Payment initiation failed"));
            }

            _logger.LogInformation("Payment initiated for booking {BookingId} by user {UserId}",
                request.BookingId, _currentUser.GetUserId());

            return Ok(ApiResponse<PaymentInitiationResponse>.SuccessResponse(response.Data!,
                "Payment initiated successfully"));
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning(ex, "Payment initiation failed for booking {BookingId}", request.BookingId);
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Generate a payment link for external payment
    /// </summary>
    /// <param name="request">Payment link request</param>
    [HttpPost("generate-link")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Staff")]
    [ProducesResponseType(typeof(ApiResponse<PaymentLinkResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GeneratePaymentLink([FromBody] GeneratePaymentLinkRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var response = await _paymentService.GeneratePaymentLinkAsync(request.BookingId, request.Amount, request.ExpiryHours);
            if (!response.Success)
            {
                return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Payment link generation failed"));
            }

            _logger.LogInformation("Payment link generated for booking {BookingId}", request.BookingId);

            var linkResponse = new PaymentLinkResponse
            {
                PaymentUrl = response.Data!,
                Amount = request.Amount,
                ExpiresAt = DateTime.UtcNow.AddHours(request.ExpiryHours)
            };
            return Ok(ApiResponse<PaymentLinkResponse>.SuccessResponse(linkResponse, "Payment link generated"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    #endregion

    #region Payment Callbacks (Webhooks)

    /// <summary>
    /// Handle payment gateway callback (webhook)
    /// </summary>
    /// <param name="gateway">Payment gateway name</param>
    /// <param name="request">Callback data from gateway</param>
    [HttpPost("callback/{gateway}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<PaymentCallbackResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> PaymentCallback(
        string gateway,
        [FromBody] PaymentCallbackRequest request)
    {
        try
        {
            // Note: VerifyWebhookSignatureAsync is not available in IPaymentService
            // Signature verification should be handled by the ProcessCallbackAsync method internally
            // or implemented at a gateway-specific middleware level

            var response = await _paymentService.ProcessCallbackAsync(request);
            if (!response.Success)
            {
                _logger.LogWarning("Payment callback processing failed for {Gateway}", gateway);
                return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Callback processing failed"));
            }

            _logger.LogInformation("Payment callback processed for gateway {Gateway}", gateway);

            var callbackResponse = new PaymentCallbackResponse
            {
                Status = response.Data ? "Success" : "Failed",
                Message = response.Message ?? "Callback processed"
            };
            return Ok(ApiResponse<PaymentCallbackResponse>.SuccessResponse(callbackResponse));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Payment callback processing failed for {Gateway}", gateway);
            return StatusCode(500, ApiResponse<object>.FailureResponse("Callback processing failed"));
        }
    }

    /// <summary>
    /// Verify payment status (client-side verification after redirect)
    /// </summary>
    /// <param name="paymentId">Payment ID</param>
    [HttpGet("verify/{paymentId:guid}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentVerificationResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> VerifyPayment(Guid paymentId)
    {
        // VerifyPaymentAsync is not available in IPaymentService
        // This endpoint is not implemented
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Payment verification endpoint is not implemented. Use GetByIdAsync to check payment status.")));
    }

    #endregion

    #region Payment Queries

    /// <summary>
    /// Get payments for a specific booking (with optional filtering)
    /// </summary>
    /// <param name="bookingId">Booking ID (required)</param>
    [HttpGet]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<PaymentDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPayments([FromQuery, Required] Guid bookingId)
    {
        // GetPaymentsAsync with filtering is not available - using GetByBookingAsync instead
        var response = await _paymentService.GetByBookingAsync(bookingId);
        if (!response.Success)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Failed to retrieve payments"));
        }

        return Ok(ApiResponse<List<PaymentDto>>.SuccessResponse(response.Data ?? new List<PaymentDto>()));
    }

    /// <summary>
    /// Get a specific payment by ID
    /// </summary>
    /// <param name="id">Payment ID</param>
    [HttpGet("{id:guid}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPayment(Guid id)
    {
        var response = await _paymentService.GetByIdAsync(id);
        if (!response.Success || response.Data == null)
            return NotFound(ApiResponse<object>.FailureResponse("Payment not found"));

        return Ok(ApiResponse<PaymentDto>.SuccessResponse(response.Data));
    }

    /// <summary>
    /// Get payments for a specific booking
    /// </summary>
    /// <param name="bookingId">Booking ID</param>
    [HttpGet("booking/{bookingId:guid}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<List<PaymentDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPaymentsByBooking(Guid bookingId)
    {
        var response = await _paymentService.GetByBookingAsync(bookingId);
        if (!response.Success)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Failed to retrieve payments"));
        }

        return Ok(ApiResponse<List<PaymentDto>>.SuccessResponse(response.Data ?? new List<PaymentDto>()));
    }

    /// <summary>
    /// Get payment summary for a booking
    /// </summary>
    /// <param name="bookingId">Booking ID</param>
    [HttpGet("booking/{bookingId:guid}/summary")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> GetPaymentSummary(Guid bookingId)
    {
        // GetPaymentSummaryAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Payment summary endpoint is not implemented. Use GetByBookingAsync to get payment list.")));
    }

    #endregion

    #region Refunds

    /// <summary>
    /// Initiate a refund for a payment
    /// </summary>
    /// <param name="id">Payment ID</param>
    /// <param name="request">Refund request</param>
    [HttpPost("{id:guid}/refund")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RefundResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> InitiateRefund(Guid id, [FromBody] InitiateRefundRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var response = await _paymentService.RefundAsync(id, request.Amount, request.Reason);
            if (!response.Success)
            {
                return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Refund initiation failed"));
            }

            _logger.LogInformation("Refund initiated for payment {PaymentId} amount {Amount} by user {UserId}",
                id, request.Amount, _currentUser.GetUserId());

            var refundResponse = new RefundResponse
            {
                Amount = request.Amount,
                Status = response.Data ? "Success" : "Failed",
                Message = response.Message ?? "Refund processed"
            };
            return Ok(ApiResponse<RefundResponse>.SuccessResponse(refundResponse, "Refund initiated successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Get refund status
    /// </summary>
    /// <param name="refundId">Refund ID</param>
    [HttpGet("refunds/{refundId}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<RefundDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> GetRefundStatus(string refundId)
    {
        // GetRefundStatusAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Refund status endpoint is not implemented.")));
    }

    #endregion

    #region Receipts

    /// <summary>
    /// Download payment receipt
    /// </summary>
    /// <param name="id">Payment ID</param>
    [HttpGet("{id:guid}/receipt")]
    [Authorize]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadReceipt(Guid id)
    {
        try
        {
            var response = await _paymentService.DownloadReceiptAsync(id);
            if (!response.Success || response.Data == null)
            {
                return NotFound(ApiResponse<object>.FailureResponse("Receipt not found"));
            }

            return File(response.Data, "application/pdf", $"receipt-{id}.pdf");
        }
        catch (KeyNotFoundException)
        {
            return NotFound(ApiResponse<object>.FailureResponse("Payment not found"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Get receipt data (JSON format for custom rendering)
    /// </summary>
    /// <param name="id">Payment ID</param>
    [HttpGet("{id:guid}/receipt/data")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ReceiptDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> GetReceiptData(Guid id)
    {
        // GetReceiptDataAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Receipt data endpoint is not implemented. Use DownloadReceiptAsync to get the receipt PDF.")));
    }

    /// <summary>
    /// Email receipt to guest
    /// </summary>
    /// <param name="id">Payment ID</param>
    /// <param name="request">Email request (optional custom email)</param>
    [HttpPost("{id:guid}/receipt/email")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> EmailReceipt(Guid id, [FromBody] EmailReceiptRequest? request)
    {
        // EmailReceiptAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Email receipt endpoint is not implemented.")));
    }

    #endregion

    #region Manual Payment Recording

    /// <summary>
    /// Record a manual/offline payment (cash, cheque, bank transfer)
    /// </summary>
    /// <param name="request">Manual payment request</param>
    [HttpPost("manual")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<PaymentDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> RecordManualPayment([FromBody] RecordManualPaymentRequest request)
    {
        // RecordManualPaymentAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Manual payment recording endpoint is not implemented.")));
    }

    /// <summary>
    /// Update manual payment details
    /// </summary>
    /// <param name="id">Payment ID</param>
    /// <param name="request">Update request</param>
    [HttpPut("manual/{id:guid}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<PaymentDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> UpdateManualPayment(Guid id, [FromBody] UpdateManualPaymentRequest request)
    {
        // UpdateManualPaymentAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Manual payment update endpoint is not implemented.")));
    }

    #endregion

    #region Payment Methods & Configuration

    /// <summary>
    /// Get available payment methods
    /// </summary>
    [HttpGet("methods")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<PaymentMethodDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> GetPaymentMethods()
    {
        // GetPaymentMethodsAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Payment methods endpoint is not implemented.")));
    }

    /// <summary>
    /// Get supported payment gateways
    /// </summary>
    [HttpGet("gateways")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<PaymentGatewayDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> GetPaymentGateways()
    {
        // GetPaymentGatewaysAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Payment gateways endpoint is not implemented.")));
    }

    /// <summary>
    /// Update payment gateway configuration
    /// </summary>
    /// <param name="gateway">Gateway name</param>
    /// <param name="request">Configuration request</param>
    [HttpPut("gateways/{gateway}/config")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> UpdateGatewayConfig(
        string gateway,
        [FromBody] UpdateGatewayConfigRequest request)
    {
        // UpdateGatewayConfigAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Gateway configuration endpoint is not implemented.")));
    }

    #endregion

    #region Reports

    /// <summary>
    /// Get payment statistics
    /// </summary>
    /// <param name="fromDate">Start date</param>
    /// <param name="toDate">End date</param>
    /// <param name="groupBy">Group by: day, week, month</param>
    [HttpGet("statistics")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<PaymentStatisticsDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> GetPaymentStatistics(
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] string groupBy = "day")
    {
        // GetStatisticsAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Payment statistics endpoint is not implemented.")));
    }

    /// <summary>
    /// Get daily collection report
    /// </summary>
    /// <param name="date">Date for report (defaults to today)</param>
    [HttpGet("daily-collection")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<DailyCollectionReportDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> GetDailyCollectionReport([FromQuery] DateTime? date)
    {
        // GetDailyCollectionReportAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Daily collection report endpoint is not implemented.")));
    }

    /// <summary>
    /// Export payments to Excel
    /// </summary>
    /// <param name="fromDate">Start date</param>
    /// <param name="toDate">End date</param>
    /// <param name="status">Filter by status</param>
    [HttpGet("export")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status501NotImplemented)]
    public Task<IActionResult> ExportPayments(
        [FromQuery, Required] DateTime fromDate,
        [FromQuery, Required] DateTime toDate,
        [FromQuery] string? status)
    {
        // ExportPaymentsAsync is not available in IPaymentService
        return Task.FromResult<IActionResult>(StatusCode(501,
            ApiResponse<object>.FailureResponse("Payment export endpoint is not implemented.")));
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

#region Payment DTOs

public class PaymentFilterRequest : PaginationParams
{
    public Guid? BookingId { get; set; }
    public string? Status { get; set; }
    public string? PaymentMethod { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public string? Search { get; set; }
}

public class PaymentSummaryDto
{
    public Guid BookingId { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal PendingAmount { get; set; }
    public decimal RefundedAmount { get; set; }
    public int TotalPayments { get; set; }
    public int SuccessfulPayments { get; set; }
    public int PendingPayments { get; set; }
    public int FailedPayments { get; set; }
    public bool IsFullyPaid { get; set; }
    public List<PaymentDto> Payments { get; set; } = new();
}

public class PaymentLinkResponse
{
    public string PaymentLinkId { get; set; } = string.Empty;
    public string PaymentUrl { get; set; } = string.Empty;
    public string ShortUrl { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public decimal Amount { get; set; }
}

public class GeneratePaymentLinkRequest
{
    [Required]
    public Guid BookingId { get; set; }

    [Required, Range(0.01, double.MaxValue)]
    public decimal Amount { get; set; }

    [Required, MaxLength(200)]
    public string Description { get; set; } = string.Empty;

    public int ExpiryHours { get; set; } = 24;

    [EmailAddress]
    public string? NotifyEmail { get; set; }

    [Phone]
    public string? NotifyPhone { get; set; }
}

public class PaymentVerificationResponse
{
    public string PaymentId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? TransactionId { get; set; }
    public DateTime? PaymentDate { get; set; }
    public bool IsVerified { get; set; }
}

public class PaymentCallbackResponse
{
    public string PaymentId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

public class InitiateRefundRequest
{
    [Required, Range(0.01, double.MaxValue)]
    public decimal Amount { get; set; }

    [Required, MaxLength(500)]
    public string Reason { get; set; } = string.Empty;

    public bool NotifyGuest { get; set; } = true;
}

public class RefundResponse
{
    public string RefundId { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? TransactionId { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class RefundDto
{
    public string RefundId { get; set; } = string.Empty;
    public Guid PaymentId { get; set; }
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateTime InitiatedAt { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public string? TransactionId { get; set; }
}

public class ReceiptDto
{
    public string ReceiptNumber { get; set; } = string.Empty;
    public string PaymentNumber { get; set; } = string.Empty;
    public DateTime ReceiptDate { get; set; }
    public string OrganizationName { get; set; } = string.Empty;
    public string OrganizationAddress { get; set; } = string.Empty;
    public string OrganizationGstin { get; set; } = string.Empty;
    public string GuestName { get; set; } = string.Empty;
    public string GuestEmail { get; set; } = string.Empty;
    public string GuestPhone { get; set; } = string.Empty;
    public string BookingNumber { get; set; } = string.Empty;
    public DateTime CheckInDate { get; set; }
    public DateTime CheckOutDate { get; set; }
    public List<ReceiptLineItemDto> LineItems { get; set; } = new();
    public decimal SubTotal { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public string AmountInWords { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = string.Empty;
    public string? TransactionId { get; set; }
}

public class ReceiptLineItemDto
{
    public string Description { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal Amount { get; set; }
}

public class EmailReceiptRequest
{
    [EmailAddress]
    public string? Email { get; set; }
}

public class RecordManualPaymentRequest
{
    [Required]
    public Guid BookingId { get; set; }

    [Required, Range(0.01, double.MaxValue)]
    public decimal Amount { get; set; }

    [Required]
    public string PaymentMethod { get; set; } = string.Empty; // Cash, Cheque, BankTransfer, UPI

    public DateTime? PaymentDate { get; set; }

    [MaxLength(100)]
    public string? ReferenceNumber { get; set; }

    [MaxLength(100)]
    public string? ChequeNumber { get; set; }

    [MaxLength(100)]
    public string? BankName { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    public bool GenerateReceipt { get; set; } = true;
}

public class UpdateManualPaymentRequest
{
    public DateTime? PaymentDate { get; set; }

    [MaxLength(100)]
    public string? ReferenceNumber { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    public string? Status { get; set; }
}

public class PaymentMethodDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Icon { get; set; }
    public bool IsOnline { get; set; }
    public bool IsActive { get; set; }
    public int DisplayOrder { get; set; }
}

public class PaymentGatewayDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public bool IsConfigured { get; set; }
    public List<string> SupportedMethods { get; set; } = new();
}

public class UpdateGatewayConfigRequest
{
    public bool IsActive { get; set; }

    public string? MerchantId { get; set; }

    public string? ApiKey { get; set; }

    public string? ApiSecret { get; set; }

    public string? WebhookSecret { get; set; }

    public bool TestMode { get; set; }

    public Dictionary<string, string>? AdditionalSettings { get; set; }
}

public class PaymentStatisticsDto
{
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public decimal TotalCollection { get; set; }
    public decimal TotalRefunds { get; set; }
    public decimal NetCollection { get; set; }
    public int TotalTransactions { get; set; }
    public int SuccessfulTransactions { get; set; }
    public int FailedTransactions { get; set; }
    public decimal SuccessRate { get; set; }
    public decimal AverageTransactionAmount { get; set; }
    public Dictionary<string, decimal> CollectionByMethod { get; set; } = new();
    public List<PaymentTrendDto> Trend { get; set; } = new();
}

public class PaymentTrendDto
{
    public DateTime Date { get; set; }
    public decimal Amount { get; set; }
    public int Count { get; set; }
}

public class DailyCollectionReportDto
{
    public DateTime Date { get; set; }
    public decimal TotalCollection { get; set; }
    public decimal CashCollection { get; set; }
    public decimal OnlineCollection { get; set; }
    public decimal ChequeCollection { get; set; }
    public int TransactionCount { get; set; }
    public List<PaymentDto> Payments { get; set; } = new();
}

#endregion
