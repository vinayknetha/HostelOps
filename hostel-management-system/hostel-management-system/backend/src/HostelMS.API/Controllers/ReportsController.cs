using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.Interfaces;
using System.ComponentModel.DataAnnotations;

namespace HostelMS.API.Controllers;

/// <summary>
/// Reports controller - handles all reporting and analytics
/// </summary>
[ApiController]
[Route("api/v1/[controller]")]
[Authorize]
[Produces("application/json")]
public class ReportsController : ControllerBase
{
    private readonly IReportingService _reportingService;
    private readonly ILogger<ReportsController> _logger;
    private readonly ICurrentUserService _currentUser;

    public ReportsController(
        IReportingService reportingService,
        ILogger<ReportsController> logger,
        ICurrentUserService currentUser)
    {
        _reportingService = reportingService;
        _logger = logger;
        _currentUser = currentUser;
    }

    #region Dashboard

    /// <summary>
    /// Get dashboard statistics
    /// </summary>
    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(ApiResponse<DashboardStatsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDashboardStats()
    {
        var response = await _reportingService.GetDashboardStatsAsync();
        return Ok(response);
    }

    #endregion

    #region Occupancy Reports

    /// <summary>
    /// Get occupancy trend data
    /// </summary>
    /// <param name="fromDate">Start date</param>
    /// <param name="toDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("occupancy/trend")]
    [ProducesResponseType(typeof(ApiResponse<List<OccupancyTrendDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOccupancyTrend(
        [FromQuery, Required] DateTime fromDate,
        [FromQuery, Required] DateTime toDate,
        [FromQuery] Guid? hostelId = null)
    {
        if (fromDate > toDate)
            return BadRequest(ApiResponse<object>.FailureResponse("Start date must be before end date"));

        var response = await _reportingService.GetOccupancyTrendAsync(fromDate, toDate, hostelId);
        return Ok(response);
    }

    #endregion

    #region Booking Reports

    /// <summary>
    /// Get bookings by department
    /// </summary>
    /// <param name="fromDate">Start date</param>
    /// <param name="toDate">End date</param>
    [HttpGet("bookings/by-department")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingsByDepartmentDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBookingsByDepartment(
        [FromQuery, Required] DateTime fromDate,
        [FromQuery, Required] DateTime toDate)
    {
        if (fromDate > toDate)
            return BadRequest(ApiResponse<object>.FailureResponse("Start date must be before end date"));

        var response = await _reportingService.GetBookingsByDepartmentAsync(fromDate, toDate);
        return Ok(response);
    }

    #endregion

    #region Audit Reports

    /// <summary>
    /// Get audit log report
    /// </summary>
    /// <param name="entityType">Filter by entity type</param>
    /// <param name="userId">Filter by user</param>
    /// <param name="page">Page number</param>
    /// <param name="pageSize">Page size</param>
    [HttpGet("audit-logs")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<AuditLogDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] string? entityType,
        [FromQuery] Guid? userId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50)
    {
        var pagination = new PaginationParams
        {
            Page = page,
            PageSize = Math.Min(pageSize, 100)
        };

        var response = await _reportingService.GetAuditLogsAsync(pagination, entityType, userId);
        return Ok(response);
    }

    #endregion

    #region Export Reports

    /// <summary>
    /// Export bookings report
    /// </summary>
    /// <param name="fromDate">Start date</param>
    /// <param name="toDate">End date</param>
    /// <param name="format">Export format: xlsx, csv, pdf</param>
    [HttpGet("export/bookings")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportBookingsReport(
        [FromQuery, Required] DateTime fromDate,
        [FromQuery, Required] DateTime toDate,
        [FromQuery] string format = "xlsx")
    {
        if (fromDate > toDate)
            return BadRequest(ApiResponse<object>.FailureResponse("Start date must be before end date"));

        try
        {
            var response = await _reportingService.ExportBookingsReportAsync(fromDate, toDate, format);

            if (!response.Success || response.Data == null)
                return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Failed to generate report"));

            _logger.LogInformation("Bookings report exported by user {UserId}", _currentUser.GetUserId());

            var contentType = GetContentType(format);
            var fileName = $"bookings_report_{fromDate:yyyyMMdd}_{toDate:yyyyMMdd}.{format}";
            return File(response.Data, contentType, fileName);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Export occupancy report
    /// </summary>
    /// <param name="fromDate">Start date</param>
    /// <param name="toDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    /// <param name="format">Export format: xlsx, csv, pdf</param>
    [HttpGet("export/occupancy")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportOccupancyReport(
        [FromQuery, Required] DateTime fromDate,
        [FromQuery, Required] DateTime toDate,
        [FromQuery] Guid? hostelId = null,
        [FromQuery] string format = "xlsx")
    {
        if (fromDate > toDate)
            return BadRequest(ApiResponse<object>.FailureResponse("Start date must be before end date"));

        try
        {
            var response = await _reportingService.ExportOccupancyReportAsync(fromDate, toDate, hostelId, format);

            if (!response.Success || response.Data == null)
                return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Failed to generate report"));

            _logger.LogInformation("Occupancy report exported by user {UserId}", _currentUser.GetUserId());

            var contentType = GetContentType(format);
            var fileName = $"occupancy_report_{fromDate:yyyyMMdd}_{toDate:yyyyMMdd}.{format}";
            return File(response.Data, contentType, fileName);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    /// <summary>
    /// Export revenue report
    /// </summary>
    /// <param name="fromDate">Start date</param>
    /// <param name="toDate">End date</param>
    /// <param name="format">Export format: xlsx, csv, pdf</param>
    [HttpGet("export/revenue")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportRevenueReport(
        [FromQuery, Required] DateTime fromDate,
        [FromQuery, Required] DateTime toDate,
        [FromQuery] string format = "xlsx")
    {
        if (fromDate > toDate)
            return BadRequest(ApiResponse<object>.FailureResponse("Start date must be before end date"));

        try
        {
            var response = await _reportingService.ExportRevenueReportAsync(fromDate, toDate, format);

            if (!response.Success || response.Data == null)
                return BadRequest(ApiResponse<object>.FailureResponse(response.Message ?? "Failed to generate report"));

            _logger.LogInformation("Revenue report exported by user {UserId}", _currentUser.GetUserId());

            var contentType = GetContentType(format);
            var fileName = $"revenue_report_{fromDate:yyyyMMdd}_{toDate:yyyyMMdd}.{format}";
            return File(response.Data, contentType, fileName);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.FailureResponse(ex.Message));
        }
    }

    #endregion

    #region Helper Methods

    private static string GetContentType(string format)
    {
        return format.ToLower() switch
        {
            "xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "csv" => "text/csv",
            "pdf" => "application/pdf",
            _ => "application/octet-stream"
        };
    }

    private List<string> GetModelErrors()
    {
        return ModelState.Values
            .SelectMany(v => v.Errors)
            .Select(e => e.ErrorMessage)
            .ToList();
    }

    #endregion
}

#region Report DTOs

public class AuditLogDto
{
    public Guid Id { get; set; }
    public DateTime Timestamp { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public Guid? EntityId { get; set; }
    public Guid? UserId { get; set; }
    public string? UserName { get; set; }
    public string? UserEmail { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
    public string? OldValues { get; set; }
    public string? NewValues { get; set; }
    public string? Description { get; set; }
}

#endregion
