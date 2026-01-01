using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;
using System.ComponentModel.DataAnnotations;

namespace HostelMS.API.Controllers;

/// <summary>
/// Notifications controller - handles notification management, templates, and delivery
/// </summary>
[ApiController]
[Route("api/v1/[controller]")]
[Authorize]
[Produces("application/json")]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _notificationService;
    private readonly ILogger<NotificationsController> _logger;
    private readonly ICurrentUserService _currentUser;

    public NotificationsController(
        INotificationService notificationService,
        ILogger<NotificationsController> logger,
        ICurrentUserService currentUser)
    {
        _notificationService = notificationService;
        _logger = logger;
        _currentUser = currentUser;
    }

    #region User Notifications

    /// <summary>
    /// Get notifications for current user
    /// </summary>
    /// <param name="unreadOnly">Only return unread notifications</param>
    /// <param name="page">Page number</param>
    /// <param name="pageSize">Page size</param>
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<NotificationDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetNotifications(
        [FromQuery] bool unreadOnly = false,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var notifications = await _notificationService.GetUserNotificationsAsync(
            _currentUser.UserId!.Value, unreadOnly, page, Math.Min(pageSize, 100));
        return Ok(ApiResponse<PagedResponse<NotificationDto>>.Success(notifications));
    }

    /// <summary>
    /// Get unread notification count for current user
    /// </summary>
    [HttpGet("unread-count")]
    [ProducesResponseType(typeof(ApiResponse<NotificationCountDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUnreadCount()
    {
        var count = await _notificationService.GetUnreadCountAsync(_currentUser.UserId!.Value);
        return Ok(ApiResponse<NotificationCountDto>.Success(new NotificationCountDto { UnreadCount = count }));
    }

    /// <summary>
    /// Mark a notification as read
    /// </summary>
    /// <param name="id">Notification ID</param>
    [HttpPatch("{id:long}/read")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> MarkAsRead(long id)
    {
        var success = await _notificationService.MarkAsReadAsync(id, _currentUser.UserId!.Value);
        if (!success)
            return NotFound(ApiResponse<object>.Fail("Notification not found"));

        return Ok(ApiResponse<object>.Success(null, "Notification marked as read"));
    }

    /// <summary>
    /// Mark all notifications as read for current user
    /// </summary>
    [HttpPatch("read-all")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> MarkAllAsRead()
    {
        await _notificationService.MarkAllAsReadAsync(_currentUser.UserId!.Value);
        return Ok(ApiResponse<object>.Success(null, "All notifications marked as read"));
    }

    /// <summary>
    /// Delete a notification
    /// </summary>
    /// <param name="id">Notification ID</param>
    [HttpDelete("{id:long}")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> DeleteNotification(long id)
    {
        var success = await _notificationService.DeleteNotificationAsync(id, _currentUser.UserId!.Value);
        if (!success)
            return NotFound(ApiResponse<object>.Fail("Notification not found"));

        return Ok(ApiResponse<object>.Success(null, "Notification deleted"));
    }

    /// <summary>
    /// Get notification preferences for current user
    /// </summary>
    [HttpGet("preferences")]
    [ProducesResponseType(typeof(ApiResponse<NotificationPreferencesDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPreferences()
    {
        var preferences = await _notificationService.GetUserPreferencesAsync(_currentUser.UserId!.Value);
        return Ok(ApiResponse<NotificationPreferencesDto>.Success(preferences));
    }

    /// <summary>
    /// Update notification preferences for current user
    /// </summary>
    /// <param name="request">Preferences update request</param>
    [HttpPut("preferences")]
    [ProducesResponseType(typeof(ApiResponse<NotificationPreferencesDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdatePreferences([FromBody] UpdateNotificationPreferencesRequest request)
    {
        var preferences = await _notificationService.UpdateUserPreferencesAsync(
            _currentUser.UserId!.Value, request);
        return Ok(ApiResponse<NotificationPreferencesDto>.Success(preferences, "Preferences updated"));
    }

    #endregion

    #region Send Notifications (Admin)

    /// <summary>
    /// Send a notification to a user
    /// </summary>
    /// <param name="request">Send notification request</param>
    [HttpPost("send")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationDto>), StatusCodes.Status201Created)]
    public async Task<IActionResult> SendNotification([FromBody] SendNotificationRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var notification = await _notificationService.SendNotificationAsync(request);
            _logger.LogInformation("Notification sent to user {UserId} by {SenderId}",
                request.UserId, _currentUser.UserId);

            return CreatedAtAction(nameof(GetNotifications), null,
                ApiResponse<NotificationDto>.Success(notification, "Notification sent"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Send notification to multiple users
    /// </summary>
    /// <param name="request">Bulk send request</param>
    [HttpPost("send-bulk")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<BulkNotificationResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendBulkNotification([FromBody] BulkSendNotificationRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var result = await _notificationService.SendBulkNotificationAsync(request);
        _logger.LogInformation("Bulk notification sent to {Count} users by {SenderId}",
            result.SuccessCount, _currentUser.UserId);

        return Ok(ApiResponse<BulkNotificationResultDto>.Success(result,
            $"Notifications sent to {result.SuccessCount} users"));
    }

    /// <summary>
    /// Send notification using template
    /// </summary>
    /// <param name="request">Template notification request</param>
    [HttpPost("send-template")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationDto>), StatusCodes.Status201Created)]
    public async Task<IActionResult> SendTemplateNotification([FromBody] SendTemplateNotificationRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var notification = await _notificationService.SendTemplateNotificationAsync(request);
            return CreatedAtAction(nameof(GetNotifications), null,
                ApiResponse<NotificationDto>.Success(notification, "Notification sent"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Send email notification
    /// </summary>
    /// <param name="request">Email request</param>
    [HttpPost("send-email")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<EmailResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendEmail([FromBody] SendEmailRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var result = await _notificationService.SendEmailAsync(request);
            return Ok(ApiResponse<EmailResultDto>.Success(result,
                result.Success ? "Email sent successfully" : "Email sending failed"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Send SMS notification
    /// </summary>
    /// <param name="request">SMS request</param>
    [HttpPost("send-sms")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<SmsResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendSms([FromBody] SendSmsRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var result = await _notificationService.SendSmsAsync(request);
            return Ok(ApiResponse<SmsResultDto>.Success(result,
                result.Success ? "SMS sent successfully" : "SMS sending failed"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    #endregion

    #region Notification Templates (Admin)

    /// <summary>
    /// Get all notification templates
    /// </summary>
    /// <param name="channel">Filter by channel (Email, SMS, InApp)</param>
    /// <param name="category">Filter by category</param>
    [HttpGet("templates")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<NotificationTemplateDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTemplates(
        [FromQuery] string? channel,
        [FromQuery] string? category)
    {
        var templates = await _notificationService.GetTemplatesAsync(channel, category);
        return Ok(ApiResponse<List<NotificationTemplateDto>>.Success(templates));
    }

    /// <summary>
    /// Get a specific notification template
    /// </summary>
    /// <param name="id">Template ID</param>
    [HttpGet("templates/{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationTemplateDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTemplate(long id)
    {
        var template = await _notificationService.GetTemplateByIdAsync(id);
        if (template == null)
            return NotFound(ApiResponse<object>.Fail("Template not found"));

        return Ok(ApiResponse<NotificationTemplateDto>.Success(template));
    }

    /// <summary>
    /// Get template by code
    /// </summary>
    /// <param name="code">Template code</param>
    [HttpGet("templates/by-code/{code}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationTemplateDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTemplateByCode(string code)
    {
        var template = await _notificationService.GetTemplateByCodeAsync(code);
        if (template == null)
            return NotFound(ApiResponse<object>.Fail("Template not found"));

        return Ok(ApiResponse<NotificationTemplateDto>.Success(template));
    }

    /// <summary>
    /// Create a notification template
    /// </summary>
    /// <param name="request">Template creation request</param>
    [HttpPost("templates")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationTemplateDto>), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateTemplate([FromBody] CreateNotificationTemplateRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var template = await _notificationService.CreateTemplateAsync(request);
            _logger.LogInformation("Notification template {Code} created by user {UserId}",
                request.Code, _currentUser.UserId);

            return CreatedAtAction(nameof(GetTemplate), new { id = template.Id },
                ApiResponse<NotificationTemplateDto>.Success(template, "Template created"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Update a notification template
    /// </summary>
    /// <param name="id">Template ID</param>
    /// <param name="request">Template update request</param>
    [HttpPut("templates/{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationTemplateDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateTemplate(long id, [FromBody] UpdateNotificationTemplateRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var template = await _notificationService.UpdateTemplateAsync(id, request);
        if (template == null)
            return NotFound(ApiResponse<object>.Fail("Template not found"));

        _logger.LogInformation("Notification template {TemplateId} updated by user {UserId}",
            id, _currentUser.UserId);

        return Ok(ApiResponse<NotificationTemplateDto>.Success(template, "Template updated"));
    }

    /// <summary>
    /// Delete a notification template
    /// </summary>
    /// <param name="id">Template ID</param>
    [HttpDelete("templates/{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> DeleteTemplate(long id)
    {
        var success = await _notificationService.DeleteTemplateAsync(id);
        if (!success)
            return NotFound(ApiResponse<object>.Fail("Template not found"));

        return Ok(ApiResponse<object>.Success(null, "Template deleted"));
    }

    /// <summary>
    /// Preview a template with sample data
    /// </summary>
    /// <param name="request">Preview request</param>
    [HttpPost("templates/preview")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<TemplatePreviewDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> PreviewTemplate([FromBody] TemplatePreviewRequest request)
    {
        try
        {
            var preview = await _notificationService.PreviewTemplateAsync(request);
            return Ok(ApiResponse<TemplatePreviewDto>.Success(preview));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Test send a template
    /// </summary>
    /// <param name="request">Test send request</param>
    [HttpPost("templates/test-send")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> TestSendTemplate([FromBody] TestSendTemplateRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            await _notificationService.TestSendTemplateAsync(request);
            return Ok(ApiResponse<object>.Success(null, "Test notification sent"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail($"Test send failed: {ex.Message}"));
        }
    }

    #endregion

    #region Notification History (Admin)

    /// <summary>
    /// Get notification delivery history
    /// </summary>
    /// <param name="channel">Filter by channel</param>
    /// <param name="status">Filter by status</param>
    /// <param name="fromDate">From date</param>
    /// <param name="toDate">To date</param>
    /// <param name="page">Page number</param>
    /// <param name="pageSize">Page size</param>
    [HttpGet("history")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<NotificationHistoryDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetNotificationHistory(
        [FromQuery] string? channel,
        [FromQuery] string? status,
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50)
    {
        var filter = new NotificationHistoryFilterRequest
        {
            Channel = channel,
            Status = status,
            FromDate = fromDate,
            ToDate = toDate,
            Page = page,
            PageSize = Math.Min(pageSize, 100)
        };

        var history = await _notificationService.GetNotificationHistoryAsync(filter);
        return Ok(ApiResponse<PagedResponse<NotificationHistoryDto>>.Success(history));
    }

    /// <summary>
    /// Get notification statistics
    /// </summary>
    /// <param name="fromDate">From date</param>
    /// <param name="toDate">To date</param>
    [HttpGet("statistics")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationStatisticsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetNotificationStatistics(
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate)
    {
        var stats = await _notificationService.GetStatisticsAsync(
            fromDate ?? DateTime.Today.AddMonths(-1),
            toDate ?? DateTime.Today);
        return Ok(ApiResponse<NotificationStatisticsDto>.Success(stats));
    }

    /// <summary>
    /// Retry failed notification
    /// </summary>
    /// <param name="id">Notification ID</param>
    [HttpPost("{id:long}/retry")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> RetryNotification(long id)
    {
        try
        {
            await _notificationService.RetryNotificationAsync(id);
            return Ok(ApiResponse<object>.Success(null, "Notification queued for retry"));
        }
        catch (KeyNotFoundException)
        {
            return NotFound(ApiResponse<object>.Fail("Notification not found"));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    #endregion

    #region Configuration (Admin)

    /// <summary>
    /// Get notification configuration
    /// </summary>
    [HttpGet("config")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationConfigDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetConfiguration()
    {
        var config = await _notificationService.GetConfigurationAsync();
        return Ok(ApiResponse<NotificationConfigDto>.Success(config));
    }

    /// <summary>
    /// Update notification configuration
    /// </summary>
    /// <param name="request">Configuration update request</param>
    [HttpPut("config")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<NotificationConfigDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateConfiguration([FromBody] UpdateNotificationConfigRequest request)
    {
        var config = await _notificationService.UpdateConfigurationAsync(request);
        _logger.LogInformation("Notification configuration updated by user {UserId}", _currentUser.UserId);

        return Ok(ApiResponse<NotificationConfigDto>.Success(config, "Configuration updated"));
    }

    /// <summary>
    /// Test email configuration
    /// </summary>
    /// <param name="testEmail">Email address to send test to</param>
    [HttpPost("config/test-email")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> TestEmailConfig([FromQuery, Required, EmailAddress] string testEmail)
    {
        try
        {
            await _notificationService.TestEmailConfigAsync(testEmail);
            return Ok(ApiResponse<object>.Success(null, "Test email sent successfully"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail($"Email test failed: {ex.Message}"));
        }
    }

    /// <summary>
    /// Test SMS configuration
    /// </summary>
    /// <param name="testPhone">Phone number to send test to</param>
    [HttpPost("config/test-sms")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> TestSmsConfig([FromQuery, Required, Phone] string testPhone)
    {
        try
        {
            await _notificationService.TestSmsConfigAsync(testPhone);
            return Ok(ApiResponse<object>.Success(null, "Test SMS sent successfully"));
        }
        catch (Exception ex)
        {
            return BadRequest(ApiResponse<object>.Fail($"SMS test failed: {ex.Message}"));
        }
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

#region Notification DTOs

public class NotificationDto
{
    public long Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Channel { get; set; } = string.Empty;
    public string? Category { get; set; }
    public bool IsRead { get; set; }
    public DateTime? ReadAt { get; set; }
    public string? ActionUrl { get; set; }
    public string? ActionText { get; set; }
    public Dictionary<string, string>? Metadata { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class NotificationCountDto
{
    public int UnreadCount { get; set; }
}

public class NotificationPreferencesDto
{
    public bool EmailEnabled { get; set; }
    public bool SmsEnabled { get; set; }
    public bool InAppEnabled { get; set; }
    public bool PushEnabled { get; set; }
    public Dictionary<string, ChannelPreferenceDto> ByCategory { get; set; } = new();
    public bool QuietHoursEnabled { get; set; }
    public TimeSpan? QuietHoursStart { get; set; }
    public TimeSpan? QuietHoursEnd { get; set; }
}

public class ChannelPreferenceDto
{
    public bool Email { get; set; }
    public bool Sms { get; set; }
    public bool InApp { get; set; }
    public bool Push { get; set; }
}

public class UpdateNotificationPreferencesRequest
{
    public bool? EmailEnabled { get; set; }
    public bool? SmsEnabled { get; set; }
    public bool? InAppEnabled { get; set; }
    public bool? PushEnabled { get; set; }
    public Dictionary<string, ChannelPreferenceDto>? ByCategory { get; set; }
    public bool? QuietHoursEnabled { get; set; }
    public TimeSpan? QuietHoursStart { get; set; }
    public TimeSpan? QuietHoursEnd { get; set; }
}

public class SendNotificationRequest
{
    [Required]
    public long UserId { get; set; }

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string Message { get; set; } = string.Empty;

    public string Channel { get; set; } = "InApp";

    public string? Category { get; set; }

    [MaxLength(500)]
    public string? ActionUrl { get; set; }

    [MaxLength(50)]
    public string? ActionText { get; set; }

    public Dictionary<string, string>? Metadata { get; set; }
}

public class BulkSendNotificationRequest
{
    [Required, MinLength(1)]
    public List<long> UserIds { get; set; } = new();

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string Message { get; set; } = string.Empty;

    public string Channel { get; set; } = "InApp";

    public string? Category { get; set; }

    [MaxLength(500)]
    public string? ActionUrl { get; set; }
}

public class BulkNotificationResultDto
{
    public int TotalCount { get; set; }
    public int SuccessCount { get; set; }
    public int FailedCount { get; set; }
    public List<string> Errors { get; set; } = new();
}

public class SendTemplateNotificationRequest
{
    [Required]
    public long UserId { get; set; }

    [Required]
    public string TemplateCode { get; set; } = string.Empty;

    public Dictionary<string, string> Variables { get; set; } = new();

    public string? Channel { get; set; }
}

public class SendEmailRequest
{
    [Required, EmailAddress]
    public string To { get; set; } = string.Empty;

    public List<string>? Cc { get; set; }

    public List<string>? Bcc { get; set; }

    [Required, MaxLength(200)]
    public string Subject { get; set; } = string.Empty;

    [Required]
    public string Body { get; set; } = string.Empty;

    public bool IsHtml { get; set; } = true;

    public List<EmailAttachmentDto>? Attachments { get; set; }
}

public class EmailAttachmentDto
{
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string Base64Content { get; set; } = string.Empty;
}

public class EmailResultDto
{
    public bool Success { get; set; }
    public string? MessageId { get; set; }
    public string? ErrorMessage { get; set; }
}

public class SendSmsRequest
{
    [Required, Phone]
    public string To { get; set; } = string.Empty;

    [Required, MaxLength(160)]
    public string Message { get; set; } = string.Empty;
}

public class SmsResultDto
{
    public bool Success { get; set; }
    public string? MessageId { get; set; }
    public string? ErrorMessage { get; set; }
}

public class NotificationTemplateDto
{
    public long Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Channel { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool IsHtml { get; set; }
    public List<string> AvailableVariables { get; set; } = new();
    public bool IsActive { get; set; }
    public bool IsSystem { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ModifiedAt { get; set; }
}

public class CreateNotificationTemplateRequest
{
    [Required, MaxLength(50)]
    public string Code { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [Required]
    public string Channel { get; set; } = string.Empty;

    [Required]
    public string Category { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? Subject { get; set; }

    [Required]
    public string Body { get; set; } = string.Empty;

    public bool IsHtml { get; set; } = true;

    public List<string>? AvailableVariables { get; set; }

    public bool IsActive { get; set; } = true;
}

public class UpdateNotificationTemplateRequest
{
    [MaxLength(100)]
    public string? Name { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(200)]
    public string? Subject { get; set; }

    public string? Body { get; set; }

    public bool? IsHtml { get; set; }

    public List<string>? AvailableVariables { get; set; }

    public bool? IsActive { get; set; }
}

public class TemplatePreviewRequest
{
    public long? TemplateId { get; set; }

    public string? TemplateCode { get; set; }

    public Dictionary<string, string> Variables { get; set; } = new();
}

public class TemplatePreviewDto
{
    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;
}

public class TestSendTemplateRequest
{
    [Required]
    public long TemplateId { get; set; }

    [Required]
    public string TestRecipient { get; set; } = string.Empty; // Email or phone based on channel

    public Dictionary<string, string> Variables { get; set; } = new();
}

public class NotificationHistoryFilterRequest : PaginationParams
{
    public string? Channel { get; set; }
    public string? Status { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}

public class NotificationHistoryDto
{
    public long Id { get; set; }
    public string Channel { get; set; } = string.Empty;
    public string? Recipient { get; set; }
    public string? Subject { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime SentAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime? ReadAt { get; set; }
    public string? ErrorMessage { get; set; }
    public int RetryCount { get; set; }
}

public class NotificationStatisticsDto
{
    public DateTime FromDate { get; set; }
    public DateTime ToDate { get; set; }
    public int TotalSent { get; set; }
    public int TotalDelivered { get; set; }
    public int TotalFailed { get; set; }
    public int TotalRead { get; set; }
    public decimal DeliveryRate { get; set; }
    public decimal OpenRate { get; set; }
    public Dictionary<string, ChannelStatisticsDto> ByChannel { get; set; } = new();
}

public class ChannelStatisticsDto
{
    public int Sent { get; set; }
    public int Delivered { get; set; }
    public int Failed { get; set; }
    public decimal DeliveryRate { get; set; }
}

public class NotificationConfigDto
{
    public EmailConfigDto Email { get; set; } = new();
    public SmsConfigDto Sms { get; set; } = new();
    public PushConfigDto Push { get; set; } = new();
    public GeneralNotificationConfigDto General { get; set; } = new();
}

public class EmailConfigDto
{
    public bool IsEnabled { get; set; }
    public string? Provider { get; set; }
    public string? SmtpHost { get; set; }
    public int? SmtpPort { get; set; }
    public string? FromEmail { get; set; }
    public string? FromName { get; set; }
    public bool IsConfigured { get; set; }
}

public class SmsConfigDto
{
    public bool IsEnabled { get; set; }
    public string? Provider { get; set; }
    public string? SenderId { get; set; }
    public bool IsConfigured { get; set; }
}

public class PushConfigDto
{
    public bool IsEnabled { get; set; }
    public string? Provider { get; set; }
    public bool IsConfigured { get; set; }
}

public class GeneralNotificationConfigDto
{
    public int MaxRetries { get; set; }
    public int RetryDelayMinutes { get; set; }
    public bool BatchProcessingEnabled { get; set; }
    public int BatchSize { get; set; }
}

public class UpdateNotificationConfigRequest
{
    public UpdateEmailConfigRequest? Email { get; set; }
    public UpdateSmsConfigRequest? Sms { get; set; }
    public UpdatePushConfigRequest? Push { get; set; }
    public UpdateGeneralNotificationConfigRequest? General { get; set; }
}

public class UpdateEmailConfigRequest
{
    public bool? IsEnabled { get; set; }
    public string? Provider { get; set; }
    public string? SmtpHost { get; set; }
    public int? SmtpPort { get; set; }
    public string? SmtpUsername { get; set; }
    public string? SmtpPassword { get; set; }
    public string? FromEmail { get; set; }
    public string? FromName { get; set; }
    public bool? UseSsl { get; set; }
}

public class UpdateSmsConfigRequest
{
    public bool? IsEnabled { get; set; }
    public string? Provider { get; set; }
    public string? ApiKey { get; set; }
    public string? ApiSecret { get; set; }
    public string? SenderId { get; set; }
}

public class UpdatePushConfigRequest
{
    public bool? IsEnabled { get; set; }
    public string? Provider { get; set; }
    public string? ApiKey { get; set; }
}

public class UpdateGeneralNotificationConfigRequest
{
    public int? MaxRetries { get; set; }
    public int? RetryDelayMinutes { get; set; }
    public bool? BatchProcessingEnabled { get; set; }
    public int? BatchSize { get; set; }
}

#endregion
