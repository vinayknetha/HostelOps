using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.Interfaces;
using HostelMS.Domain.Enums;
using System.ComponentModel.DataAnnotations;

namespace HostelMS.API.Controllers;

/// <summary>
/// Notifications controller - handles notification management and delivery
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
    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<List<NotificationDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetNotifications([FromQuery] bool unreadOnly = false)
    {
        var notifications = await _notificationService.GetUserNotificationsAsync(
            _currentUser.GetUserId()!.Value, unreadOnly);
        return Ok(notifications);
    }

    /// <summary>
    /// Get unread notification count for current user
    /// </summary>
    [HttpGet("unread-count")]
    [ProducesResponseType(typeof(ApiResponse<NotificationCountDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUnreadCount()
    {
        var response = await _notificationService.GetUnreadCountAsync(_currentUser.GetUserId()!.Value);
        return Ok(ApiResponse<NotificationCountDto>.SuccessResponse(new NotificationCountDto { UnreadCount = response.Data }));
    }

    /// <summary>
    /// Mark a notification as read
    /// </summary>
    /// <param name="id">Notification ID</param>
    [HttpPatch("{id:guid}/read")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> MarkAsRead(Guid id)
    {
        var result = await _notificationService.MarkAsReadAsync(id);
        if (!result.Success)
            return NotFound(ApiResponse<object>.FailureResponse("Notification not found"));

        return Ok(ApiResponse<object>.SuccessResponse(null, "Notification marked as read"));
    }

    /// <summary>
    /// Mark all notifications as read for current user
    /// </summary>
    [HttpPatch("read-all")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status501NotImplemented)]
    public IActionResult MarkAllAsRead()
    {
        // MarkAllAsReadAsync is not available in INotificationService
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This feature is not yet implemented"));
    }

    /// <summary>
    /// Delete a notification
    /// </summary>
    /// <param name="id">Notification ID</param>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status501NotImplemented)]
    public IActionResult DeleteNotification(Guid id)
    {
        // DeleteNotificationAsync is not available in INotificationService
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This feature is not yet implemented"));
    }

    /// <summary>
    /// Get notification preferences for current user
    /// </summary>
    [HttpGet("preferences")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status501NotImplemented)]
    public IActionResult GetPreferences()
    {
        // GetUserPreferencesAsync is not available in INotificationService
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This feature is not yet implemented"));
    }

    /// <summary>
    /// Update notification preferences for current user
    /// </summary>
    /// <param name="request">Preferences update request</param>
    [HttpPut("preferences")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status501NotImplemented)]
    public IActionResult UpdatePreferences([FromBody] UpdateNotificationPreferencesRequest request)
    {
        // UpdateUserPreferencesAsync is not available in INotificationService
        return StatusCode(StatusCodes.Status501NotImplemented,
            ApiResponse<object>.FailureResponse("This feature is not yet implemented"));
    }

    #endregion

    #region Send Notifications (Admin)

    /// <summary>
    /// Send a notification to a user
    /// </summary>
    /// <param name="request">Send notification request</param>
    [HttpPost("send")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status201Created)]
    public async Task<IActionResult> SendNotification([FromBody] SendNotificationRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var result = await _notificationService.SendNotificationAsync(
                request.UserId,
                request.Title,
                request.Message,
                request.ReferenceType,
                request.ReferenceId);

            _logger.LogInformation("Notification sent to user {UserId} by {SenderId}",
                request.UserId, _currentUser.GetUserId());

            return CreatedAtAction(nameof(GetNotifications), null, result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Send notification using template
    /// </summary>
    /// <param name="request">Template notification request</param>
    [HttpPost("send-template")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status201Created)]
    public async Task<IActionResult> SendTemplateNotification([FromBody] SendTemplateNotificationRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var result = await _notificationService.SendTemplateNotificationAsync(
                request.TemplateCode,
                request.Variables,
                request.Recipient,
                request.Channel);

            return CreatedAtAction(nameof(GetNotifications), null, result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Send email notification
    /// </summary>
    /// <param name="request">Email request</param>
    [HttpPost("send-email")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendEmail([FromBody] SendEmailRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var result = await _notificationService.SendEmailAsync(request.To, request.Subject, request.Body);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Send SMS notification
    /// </summary>
    /// <param name="request">SMS request</param>
    [HttpPost("send-sms")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendSms([FromBody] SendSmsRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.FailureResponse("Invalid request", GetModelErrors()));

        try
        {
            var result = await _notificationService.SendSmsAsync(request.To, request.Message);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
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
    public Guid UserId { get; set; }

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string Message { get; set; } = string.Empty;

    public string? ReferenceType { get; set; }

    public Guid? ReferenceId { get; set; }
}

public class SendTemplateNotificationRequest
{
    [Required]
    public string TemplateCode { get; set; } = string.Empty;

    public Dictionary<string, string> Variables { get; set; } = new();

    [Required]
    public string Recipient { get; set; } = string.Empty;

    [Required]
    public NotificationChannel Channel { get; set; }
}

public class SendEmailRequest
{
    [Required, EmailAddress]
    public string To { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string Subject { get; set; } = string.Empty;

    [Required]
    public string Body { get; set; } = string.Empty;
}

public class SendSmsRequest
{
    [Required, Phone]
    public string To { get; set; } = string.Empty;

    [Required, MaxLength(160)]
    public string Message { get; set; } = string.Empty;
}

#endregion
