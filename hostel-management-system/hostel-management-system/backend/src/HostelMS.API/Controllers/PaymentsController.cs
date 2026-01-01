using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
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
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var response = await _paymentService.InitiatePaymentAsync(request);
            _logger.LogInformation("Payment initiated for booking {BookingId} by user {UserId}",
                request.BookingId, _currentUser.UserId);

            return Ok(ApiResponse<PaymentInitiationResponse>.Success(response, 
                "Payment initiated successfully"));
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogWarning(ex, "Payment initiation failed for booking {BookingId}", request.BookingId);
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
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
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var response = await _paymentService.GeneratePaymentLinkAsync(request);
            _logger.LogInformation("Payment link generated for booking {BookingId}", request.BookingId);

            return Ok(ApiResponse<PaymentLinkResponse>.Success(response, "Payment link generated"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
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
            // Verify webhook signature based on gateway
            var signature = Request.Headers["X-Payment-Signature"].FirstOrDefault();
            if (!await _paymentService.VerifyWebhookSignatureAsync(gateway, Request.Body, signature))
            {
                _logger.LogWarning("Invalid webhook signature from {Gateway}", gateway);
                return Unauthorized(ApiResponse<object>.Fail("Invalid signature"));
            }

            var response = await _paymentService.ProcessCallbackAsync(gateway, request);
            _logger.LogInformation("Payment callback processed for {PaymentId} with status {Status}",
                response.PaymentId, response.Status);

            return Ok(ApiResponse<PaymentCallbackResponse>.Success(response));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Payment callback processing failed for {Gateway}", gateway);
            return StatusCode(500, ApiResponse<object>.Fail("Callback processing failed"));
        }
    }

    /// <summary>
    /// Verify payment status (client-side verification after redirect)
    /// </summary>
    /// <param name="paymentId">Payment ID or reference</param>
    [HttpGet("verify/{paymentId}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentVerificationResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> VerifyPayment(string paymentId)
    {
        try
        {
            var response = await _paymentService.VerifyPaymentAsync(paymentId);
            return Ok(ApiResponse<PaymentVerificationResponse>.Success(response));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(ApiResponse<object>.Fail("Payment not found"));
        }
    }

    #endregion

    #region Payment Queries

    /// <summary>
    /// Get all payments with filtering and pagination
    /// </summary>
    /// <param name="bookingId">Filter by booking ID</param>
    /// <param name="status">Filter by payment status</param>
    /// <param name="method">Filter by payment method</param>
    /// <param name="fromDate">Filter from date</param>
    /// <param name="toDate">Filter to date</param>
    /// <param name="search">Search by payment number or reference</param>
    /// <param name="page">Page number</param>
    /// <param name="pageSize">Page size</param>
    [HttpGet]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Staff")]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<PaymentDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPayments(
        [FromQuery] long? bookingId,
        [FromQuery] string? status,
        [FromQuery] string? method,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var filter = new PaymentFilterRequest
        {
            BookingId = bookingId,
            Status = status,
            PaymentMethod = method,
            FromDate = fromDate,
            ToDate = toDate,
            Search = search,
            Page = page,
            PageSize = Math.Min(pageSize, 100)
        };

        var result = await _paymentService.GetPaymentsAsync(filter);
        return Ok(ApiResponse<PagedResponse<PaymentDto>>.Success(result));
    }

    /// <summary>
    /// Get a specific payment by ID
    /// </summary>
    /// <param name="id">Payment ID</param>
    [HttpGet("{id:long}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPayment(long id)
    {
        var payment = await _paymentService.GetPaymentByIdAsync(id);
        if (payment == null)
            return NotFound(ApiResponse<object>.Fail("Payment not found"));

        return Ok(ApiResponse<PaymentDto>.Success(payment));
    }

    /// <summary>
    /// Get payments for a specific booking
    /// </summary>
    /// <param name="bookingId">Booking ID</param>
    [HttpGet("booking/{bookingId:long}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<List<PaymentDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPaymentsByBooking(long bookingId)
    {
        var payments = await _paymentService.GetPaymentsByBookingAsync(bookingId);
        return Ok(ApiResponse<List<PaymentDto>>.Success(payments));
    }

    /// <summary>
    /// Get payment summary for a booking
    /// </summary>
    /// <param name="bookingId">Booking ID</param>
    [HttpGet("booking/{bookingId:long}/summary")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PaymentSummaryDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPaymentSummary(long bookingId)
    {
        var summary = await _paymentService.GetPaymentSummaryAsync(bookingId);
        return Ok(ApiResponse<PaymentSummaryDto>.Success(summary));
    }

    #endregion

    #region Refunds

    /// <summary>
    /// Initiate a refund for a payment
    /// </summary>
    /// <param name="id">Payment ID</param>
    /// <param name="request">Refund request</param>
    [HttpPost("{id:long}/refund")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RefundResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> InitiateRefund(long id, [FromBody] InitiateRefundRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var response = await _paymentService.InitiateRefundAsync(id, request);
            _logger.LogInformation("Refund initiated for payment {PaymentId} amount {Amount} by user {UserId}",
                id, request.Amount, _currentUser.UserId);

            return Ok(ApiResponse<RefundResponse>.Success(response, "Refund initiated successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Get refund status
    /// </summary>
    /// <param name="refundId">Refund ID</param>
    [HttpGet("refunds/{refundId}")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<RefundDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRefundStatus(string refundId)
    {
        var refund = await _paymentService.GetRefundStatusAsync(refundId);
        if (refund == null)
            return NotFound(ApiResponse<object>.Fail("Refund not found"));

        return Ok(ApiResponse<RefundDto>.Success(refund));
    }

    #endregion

    #region Receipts

    /// <summary>
    /// Generate payment receipt
    /// </summary>
    /// <param name="id">Payment ID</param>
    [HttpGet("{id:long}/receipt")]
    [Authorize]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GenerateReceipt(long id)
    {
        try
        {
            var receiptData = await _paymentService.GenerateReceiptAsync(id);
            return File(receiptData.Content, receiptData.ContentType, receiptData.FileName);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(ApiResponse<object>.Fail("Payment not found"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Get receipt data (JSON format for custom rendering)
    /// </summary>
    /// <param name="id">Payment ID</param>
    [HttpGet("{id:long}/receipt/data")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ReceiptDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetReceiptData(long id)
    {
        var receipt = await _paymentService.GetReceiptDataAsync(id);
        if (receipt == null)
            return NotFound(ApiResponse<object>.Fail("Payment not found"));

        return Ok(ApiResponse<ReceiptDto>.Success(receipt));
    }

    /// <summary>
    /// Email receipt to guest
    /// </summary>
    /// <param name="id">Payment ID</param>
    /// <param name="request">Email request (optional custom email)</param>
    [HttpPost("{id:long}/receipt/email")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> EmailReceipt(long id, [FromBody] EmailReceiptRequest? request)
    {
        try
        {
            await _paymentService.EmailReceiptAsync(id, request?.Email);
            return Ok(ApiResponse<object>.Success(null, "Receipt sent successfully"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(ApiResponse<object>.Fail("Payment not found"));
        }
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
    public async Task<IActionResult> RecordManualPayment([FromBody] RecordManualPaymentRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var payment = await _paymentService.RecordManualPaymentAsync(request);
            _logger.LogInformation("Manual payment recorded for booking {BookingId} amount {Amount} by user {UserId}",
                request.BookingId, request.Amount, _currentUser.UserId);

            return CreatedAtAction(nameof(GetPayment), new { id = payment.Id },
                ApiResponse<PaymentDto>.Success(payment, "Payment recorded successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Update manual payment details
    /// </summary>
    /// <param name="id">Payment ID</param>
    /// <param name="request">Update request</param>
    [HttpPut("manual/{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<PaymentDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateManualPayment(long id, [FromBody] UpdateManualPaymentRequest request)
    {
        try
        {
            var payment = await _paymentService.UpdateManualPaymentAsync(id, request);
            if (payment == null)
                return NotFound(ApiResponse<object>.Fail("Payment not found"));

            return Ok(ApiResponse<PaymentDto>.Success(payment, "Payment updated successfully"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    #endregion

    #region Payment Methods & Configuration

    /// <summary>
    /// Get available payment methods
    /// </summary>
    [HttpGet("methods")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<List<PaymentMethodDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPaymentMethods()
    {
        var methods = await _paymentService.GetPaymentMethodsAsync();
        return Ok(ApiResponse<List<PaymentMethodDto>>.Success(methods));
    }

    /// <summary>
    /// Get supported payment gateways
    /// </summary>
    [HttpGet("gateways")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<PaymentGatewayDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPaymentGateways()
    {
        var gateways = await _paymentService.GetPaymentGatewaysAsync();
        return Ok(ApiResponse<List<PaymentGatewayDto>>.Success(gateways));
    }

    /// <summary>
    /// Update payment gateway configuration
    /// </summary>
    /// <param name="gateway">Gateway name</param>
    /// <param name="request">Configuration request</param>
    [HttpPut("gateways/{gateway}/config")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateGatewayConfig(
        string gateway,
        [FromBody] UpdateGatewayConfigRequest request)
    {
        try
        {
            await _paymentService.UpdateGatewayConfigAsync(gateway, request);
            _logger.LogInformation("Payment gateway {Gateway} configuration updated by user {UserId}",
                gateway, _currentUser.UserId);

            return Ok(ApiResponse<object>.Success(null, "Gateway configuration updated"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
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
    public async Task<IActionResult> GetPaymentStatistics(
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] string groupBy = "day")
    {
        var stats = await _paymentService.GetStatisticsAsync(
            fromDate ?? DateTime.Today.AddMonths(-1),
            toDate ?? DateTime.Today,
            groupBy);

        return Ok(ApiResponse<PaymentStatisticsDto>.Success(stats));
    }

    /// <summary>
    /// Get daily collection report
    /// </summary>
    /// <param name="date">Date for report (defaults to today)</param>
    [HttpGet("daily-collection")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<DailyCollectionReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDailyCollectionReport([FromQuery] DateTime? date)
    {
        var report = await _paymentService.GetDailyCollectionReportAsync(date ?? DateTime.Today);
        return Ok(ApiResponse<DailyCollectionReportDto>.Success(report));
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
    public async Task<IActionResult> ExportPayments(
        [FromQuery, Required] DateTime fromDate,
        [FromQuery, Required] DateTime toDate,
        [FromQuery] string? status)
    {
        var fileData = await _paymentService.ExportPaymentsAsync(fromDate, toDate, status);
        return File(fileData.Content, fileData.ContentType, fileData.FileName);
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
    public long? BookingId { get; set; }
    public string? Status { get; set; }
    public string? PaymentMethod { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public string? Search { get; set; }
}

public class PaymentDto
{
    public long Id { get; set; }
    public string PaymentNumber { get; set; } = string.Empty;
    public long BookingId { get; set; }
    public string BookingNumber { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "INR";
    public string Status { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = string.Empty;
    public string? PaymentGateway { get; set; }
    public string? TransactionId { get; set; }
    public string? GatewayOrderId { get; set; }
    public DateTime? PaymentDate { get; set; }
    public string? PayerName { get; set; }
    public string? PayerEmail { get; set; }
    public string? PayerPhone { get; set; }
    public string? Notes { get; set; }
    public bool IsRefunded { get; set; }
    public decimal? RefundedAmount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PaymentSummaryDto
{
    public long BookingId { get; set; }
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
    public long BookingId { get; set; }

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
    public long PaymentId { get; set; }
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
    public long BookingId { get; set; }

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
