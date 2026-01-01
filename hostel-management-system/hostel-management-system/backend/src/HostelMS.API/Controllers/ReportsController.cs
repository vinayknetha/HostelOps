using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs;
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
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(ApiResponse<DashboardStatsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDashboardStats([FromQuery] long? hostelId)
    {
        var stats = await _reportingService.GetDashboardStatsAsync(hostelId);
        return Ok(ApiResponse<DashboardStatsDto>.Success(stats));
    }

    /// <summary>
    /// Get dashboard widgets data
    /// </summary>
    /// <param name="widgets">Comma-separated widget names</param>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("dashboard/widgets")]
    [ProducesResponseType(typeof(ApiResponse<Dictionary<string, object>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDashboardWidgets(
        [FromQuery] string? widgets,
        [FromQuery] long? hostelId)
    {
        var widgetList = widgets?.Split(',').Select(w => w.Trim()).ToList() ?? new List<string>();
        var data = await _reportingService.GetDashboardWidgetsAsync(widgetList, hostelId);
        return Ok(ApiResponse<Dictionary<string, object>>.Success(data));
    }

    #endregion

    #region Occupancy Reports

    /// <summary>
    /// Get occupancy report for a date range
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    /// <param name="groupBy">Group by: day, week, month</param>
    [HttpGet("occupancy")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<OccupancyReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOccupancyReport(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate,
        [FromQuery] long? hostelId,
        [FromQuery] string groupBy = "day")
    {
        if (startDate > endDate)
            return BadRequest(ApiResponse<object>.Fail("Start date must be before end date"));

        var report = await _reportingService.GetOccupancyReportAsync(startDate, endDate, hostelId, groupBy);
        return Ok(ApiResponse<OccupancyReportDto>.Success(report));
    }

    /// <summary>
    /// Get occupancy trend data
    /// </summary>
    /// <param name="days">Number of days (default 30)</param>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("occupancy/trend")]
    [ProducesResponseType(typeof(ApiResponse<List<OccupancyTrendDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOccupancyTrend(
        [FromQuery] int days = 30,
        [FromQuery] long? hostelId)
    {
        var trend = await _reportingService.GetOccupancyTrendAsync(days, hostelId);
        return Ok(ApiResponse<List<OccupancyTrendDto>>.Success(trend));
    }

    /// <summary>
    /// Get occupancy by room type
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("occupancy/by-room-type")]
    [ProducesResponseType(typeof(ApiResponse<List<RoomTypeOccupancyDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetOccupancyByRoomType(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate,
        [FromQuery] long? hostelId)
    {
        var report = await _reportingService.GetOccupancyByRoomTypeAsync(startDate, endDate, hostelId);
        return Ok(ApiResponse<List<RoomTypeOccupancyDto>>.Success(report));
    }

    #endregion

    #region Revenue Reports

    /// <summary>
    /// Get revenue report for a date range
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    /// <param name="groupBy">Group by: day, week, month</param>
    [HttpGet("revenue")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RevenueReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRevenueReport(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate,
        [FromQuery] long? hostelId,
        [FromQuery] string groupBy = "day")
    {
        if (startDate > endDate)
            return BadRequest(ApiResponse<object>.Fail("Start date must be before end date"));

        var report = await _reportingService.GetRevenueReportAsync(startDate, endDate, hostelId, groupBy);
        return Ok(ApiResponse<RevenueReportDto>.Success(report));
    }

    /// <summary>
    /// Get revenue by department/category
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("revenue/by-department")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<DepartmentRevenueDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRevenueByDepartment(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetRevenueByDepartmentAsync(startDate, endDate);
        return Ok(ApiResponse<List<DepartmentRevenueDto>>.Success(report));
    }

    /// <summary>
    /// Get monthly revenue comparison (year over year)
    /// </summary>
    /// <param name="year">Year to compare</param>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("revenue/monthly-comparison")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<MonthlyComparisonReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMonthlyRevenueComparison(
        [FromQuery] int? year,
        [FromQuery] long? hostelId)
    {
        var report = await _reportingService.GetMonthlyRevenueComparisonAsync(
            year ?? DateTime.Today.Year, hostelId);
        return Ok(ApiResponse<MonthlyComparisonReportDto>.Success(report));
    }

    #endregion

    #region Booking Reports

    /// <summary>
    /// Get booking statistics report
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("bookings")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<BookingReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBookingReport(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate,
        [FromQuery] long? hostelId)
    {
        var report = await _reportingService.GetBookingReportAsync(startDate, endDate, hostelId);
        return Ok(ApiResponse<BookingReportDto>.Success(report));
    }

    /// <summary>
    /// Get bookings by department
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("bookings/by-department")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingsByDepartmentDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBookingsByDepartment(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetBookingsByDepartmentAsync(startDate, endDate);
        return Ok(ApiResponse<List<BookingsByDepartmentDto>>.Success(report));
    }

    /// <summary>
    /// Get booking status breakdown
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    [HttpGet("bookings/status-breakdown")]
    [ProducesResponseType(typeof(ApiResponse<BookingStatusBreakdownDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBookingStatusBreakdown(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate,
        [FromQuery] long? hostelId)
    {
        var report = await _reportingService.GetBookingStatusBreakdownAsync(startDate, endDate, hostelId);
        return Ok(ApiResponse<BookingStatusBreakdownDto>.Success(report));
    }

    /// <summary>
    /// Get booking source analysis
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("bookings/source-analysis")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingSourceDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBookingSourceAnalysis(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetBookingSourceAnalysisAsync(startDate, endDate);
        return Ok(ApiResponse<List<BookingSourceDto>>.Success(report));
    }

    #endregion

    #region Guest Reports

    /// <summary>
    /// Get guest statistics report
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("guests")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin,Warden")]
    [ProducesResponseType(typeof(ApiResponse<GuestReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGuestReport(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetGuestReportAsync(startDate, endDate);
        return Ok(ApiResponse<GuestReportDto>.Success(report));
    }

    /// <summary>
    /// Get guest demographics breakdown
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("guests/demographics")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<GuestDemographicsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGuestDemographics(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetGuestDemographicsAsync(startDate, endDate);
        return Ok(ApiResponse<GuestDemographicsDto>.Success(report));
    }

    /// <summary>
    /// Get repeat guest analysis
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("guests/repeat-analysis")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<RepeatGuestAnalysisDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRepeatGuestAnalysis(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetRepeatGuestAnalysisAsync(startDate, endDate);
        return Ok(ApiResponse<RepeatGuestAnalysisDto>.Success(report));
    }

    #endregion

    #region Approval Reports

    /// <summary>
    /// Get approval workflow statistics
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("approvals")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalReportDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetApprovalReport(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetApprovalReportAsync(startDate, endDate);
        return Ok(ApiResponse<ApprovalReportDto>.Success(report));
    }

    /// <summary>
    /// Get approval turnaround time analysis
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("approvals/turnaround-time")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<ApprovalTurnaroundDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetApprovalTurnaroundTime(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetApprovalTurnaroundAsync(startDate, endDate);
        return Ok(ApiResponse<ApprovalTurnaroundDto>.Success(report));
    }

    #endregion

    #region Audit Reports

    /// <summary>
    /// Get audit log report
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    /// <param name="userId">Filter by user</param>
    /// <param name="action">Filter by action type</param>
    /// <param name="entityType">Filter by entity type</param>
    /// <param name="page">Page number</param>
    /// <param name="pageSize">Page size</param>
    [HttpGet("audit-logs")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<AuditLogDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate,
        [FromQuery] long? userId,
        [FromQuery] string? action,
        [FromQuery] string? entityType,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50)
    {
        var filter = new AuditLogFilterRequest
        {
            StartDate = startDate,
            EndDate = endDate,
            UserId = userId,
            Action = action,
            EntityType = entityType,
            Page = page,
            PageSize = Math.Min(pageSize, 100)
        };

        var report = await _reportingService.GetAuditLogsAsync(filter);
        return Ok(ApiResponse<PagedResponse<AuditLogDto>>.Success(report));
    }

    /// <summary>
    /// Get user activity report
    /// </summary>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    [HttpGet("user-activity")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<UserActivityDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetUserActivityReport(
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate)
    {
        var report = await _reportingService.GetUserActivityReportAsync(startDate, endDate);
        return Ok(ApiResponse<List<UserActivityDto>>.Success(report));
    }

    #endregion

    #region Export Reports

    /// <summary>
    /// Export any report to Excel
    /// </summary>
    /// <param name="reportType">Report type</param>
    /// <param name="startDate">Start date</param>
    /// <param name="endDate">End date</param>
    /// <param name="hostelId">Optional hostel filter</param>
    /// <param name="format">Export format: xlsx, csv, pdf</param>
    [HttpGet("export/{reportType}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportReport(
        string reportType,
        [FromQuery, Required] DateTime startDate,
        [FromQuery, Required] DateTime endDate,
        [FromQuery] long? hostelId,
        [FromQuery] string format = "xlsx")
    {
        try
        {
            var fileData = await _reportingService.ExportReportAsync(
                reportType, startDate, endDate, hostelId, format);

            _logger.LogInformation("Report {ReportType} exported by user {UserId}",
                reportType, _currentUser.UserId);

            return File(fileData.Content, fileData.ContentType, fileData.FileName);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Schedule a report for email delivery
    /// </summary>
    /// <param name="request">Schedule request</param>
    [HttpPost("schedule")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<ScheduledReportDto>), StatusCodes.Status201Created)]
    public async Task<IActionResult> ScheduleReport([FromBody] ScheduleReportRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        var scheduled = await _reportingService.ScheduleReportAsync(request);
        return CreatedAtAction(nameof(GetScheduledReports), null,
            ApiResponse<ScheduledReportDto>.Success(scheduled, "Report scheduled successfully"));
    }

    /// <summary>
    /// Get all scheduled reports
    /// </summary>
    [HttpGet("scheduled")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<ScheduledReportDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetScheduledReports()
    {
        var reports = await _reportingService.GetScheduledReportsAsync();
        return Ok(ApiResponse<List<ScheduledReportDto>>.Success(reports));
    }

    /// <summary>
    /// Delete a scheduled report
    /// </summary>
    /// <param name="id">Scheduled report ID</param>
    [HttpDelete("scheduled/{id:long}")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin,HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<IActionResult> DeleteScheduledReport(long id)
    {
        var success = await _reportingService.DeleteScheduledReportAsync(id);
        if (!success)
            return NotFound(ApiResponse<object>.Fail("Scheduled report not found"));

        return Ok(ApiResponse<object>.Success(null, "Scheduled report deleted"));
    }

    #endregion

    #region Custom Reports

    /// <summary>
    /// Execute a custom report query
    /// </summary>
    /// <param name="request">Custom report request</param>
    [HttpPost("custom")]
    [Authorize(Roles = "SuperAdmin,TenantAdmin")]
    [ProducesResponseType(typeof(ApiResponse<CustomReportResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExecuteCustomReport([FromBody] CustomReportRequest request)
    {
        if (!ModelState.IsValid)
            return BadRequest(ApiResponse<object>.Fail("Invalid request", GetModelErrors()));

        try
        {
            var result = await _reportingService.ExecuteCustomReportAsync(request);
            return Ok(ApiResponse<CustomReportResultDto>.Success(result));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    /// <summary>
    /// Get available report templates
    /// </summary>
    [HttpGet("templates")]
    [ProducesResponseType(typeof(ApiResponse<List<ReportTemplateDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetReportTemplates()
    {
        var templates = await _reportingService.GetReportTemplatesAsync();
        return Ok(ApiResponse<List<ReportTemplateDto>>.Success(templates));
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

#region Report DTOs

public class RevenueReportDto
{
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public decimal TotalRevenue { get; set; }
    public decimal RoomRevenue { get; set; }
    public decimal ServiceRevenue { get; set; }
    public decimal TaxCollected { get; set; }
    public decimal RefundsIssued { get; set; }
    public decimal NetRevenue { get; set; }
    public decimal AverageRevenuePerBooking { get; set; }
    public decimal RevenuePerAvailableRoom { get; set; }
    public List<RevenueDataPointDto> DataPoints { get; set; } = new();
}

public class RevenueDataPointDto
{
    public DateTime Date { get; set; }
    public decimal Revenue { get; set; }
    public int Bookings { get; set; }
}

public class DepartmentRevenueDto
{
    public string Department { get; set; } = string.Empty;
    public decimal Revenue { get; set; }
    public int BookingCount { get; set; }
    public decimal Percentage { get; set; }
}

public class MonthlyComparisonReportDto
{
    public int CurrentYear { get; set; }
    public int PreviousYear { get; set; }
    public List<MonthlyComparisonItemDto> Data { get; set; } = new();
    public decimal YearOverYearGrowth { get; set; }
}

public class MonthlyComparisonItemDto
{
    public int Month { get; set; }
    public string MonthName { get; set; } = string.Empty;
    public decimal CurrentYearRevenue { get; set; }
    public decimal PreviousYearRevenue { get; set; }
    public decimal Growth { get; set; }
    public decimal GrowthPercentage { get; set; }
}

public class BookingReportDto
{
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int TotalBookings { get; set; }
    public int ConfirmedBookings { get; set; }
    public int CancelledBookings { get; set; }
    public int NoShowBookings { get; set; }
    public decimal CancellationRate { get; set; }
    public decimal NoShowRate { get; set; }
    public int TotalGuestNights { get; set; }
    public decimal AverageStayDuration { get; set; }
    public decimal AverageLeadTime { get; set; }
    public List<BookingTrendItemDto> Trend { get; set; } = new();
}

public class BookingTrendItemDto
{
    public DateTime Date { get; set; }
    public int NewBookings { get; set; }
    public int CheckIns { get; set; }
    public int CheckOuts { get; set; }
}

public class BookingStatusBreakdownDto
{
    public int Pending { get; set; }
    public int PendingApproval { get; set; }
    public int Approved { get; set; }
    public int Confirmed { get; set; }
    public int CheckedIn { get; set; }
    public int CheckedOut { get; set; }
    public int Cancelled { get; set; }
    public int Rejected { get; set; }
    public int NoShow { get; set; }
}

public class BookingSourceDto
{
    public string Source { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal Revenue { get; set; }
    public decimal Percentage { get; set; }
}

public class GuestReportDto
{
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int TotalGuests { get; set; }
    public int NewGuests { get; set; }
    public int ReturningGuests { get; set; }
    public decimal ReturnRate { get; set; }
    public decimal AverageSatisfactionScore { get; set; }
    public int TotalGuestNights { get; set; }
}

public class GuestDemographicsDto
{
    public Dictionary<string, int> ByGuestType { get; set; } = new();
    public Dictionary<string, int> ByNationality { get; set; } = new();
    public Dictionary<string, int> ByPurpose { get; set; } = new();
    public Dictionary<string, int> ByAgeGroup { get; set; } = new();
}

public class RepeatGuestAnalysisDto
{
    public int TotalRepeatGuests { get; set; }
    public decimal RepeatGuestPercentage { get; set; }
    public decimal RevenueFromRepeatGuests { get; set; }
    public decimal RevenuePercentageFromRepeat { get; set; }
    public List<TopRepeatGuestDto> TopRepeatGuests { get; set; } = new();
}

public class TopRepeatGuestDto
{
    public long GuestId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int VisitCount { get; set; }
    public int TotalNights { get; set; }
    public decimal TotalSpent { get; set; }
    public DateTime LastVisit { get; set; }
}

public class ApprovalReportDto
{
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public int TotalApprovals { get; set; }
    public int Approved { get; set; }
    public int Rejected { get; set; }
    public int Pending { get; set; }
    public decimal ApprovalRate { get; set; }
    public double AverageApprovalTimeHours { get; set; }
    public Dictionary<string, ApprovalLevelStatsDto> ByLevel { get; set; } = new();
}

public class ApprovalLevelStatsDto
{
    public string LevelName { get; set; } = string.Empty;
    public int Total { get; set; }
    public int Approved { get; set; }
    public int Rejected { get; set; }
    public double AverageTimeHours { get; set; }
}

public class ApprovalTurnaroundDto
{
    public double OverallAverageHours { get; set; }
    public double MedianHours { get; set; }
    public double MinHours { get; set; }
    public double MaxHours { get; set; }
    public Dictionary<string, double> ByApprover { get; set; } = new();
    public List<TurnaroundDistributionDto> Distribution { get; set; } = new();
}

public class TurnaroundDistributionDto
{
    public string Range { get; set; } = string.Empty; // "0-4h", "4-8h", etc.
    public int Count { get; set; }
    public decimal Percentage { get; set; }
}

public class RoomTypeOccupancyDto
{
    public long RoomTypeId { get; set; }
    public string RoomTypeName { get; set; } = string.Empty;
    public int TotalRooms { get; set; }
    public int TotalRoomNights { get; set; }
    public int OccupiedRoomNights { get; set; }
    public decimal OccupancyRate { get; set; }
    public decimal Revenue { get; set; }
    public decimal RevPAR { get; set; }
}

public class AuditLogFilterRequest : PaginationParams
{
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public long? UserId { get; set; }
    public string? Action { get; set; }
    public string? EntityType { get; set; }
}

public class AuditLogDto
{
    public long Id { get; set; }
    public DateTime Timestamp { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public long? EntityId { get; set; }
    public long? UserId { get; set; }
    public string? UserName { get; set; }
    public string? UserEmail { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
    public string? OldValues { get; set; }
    public string? NewValues { get; set; }
    public string? Description { get; set; }
}

public class UserActivityDto
{
    public long UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int LoginCount { get; set; }
    public int ActionsPerformed { get; set; }
    public DateTime? LastLogin { get; set; }
    public DateTime? LastActivity { get; set; }
}

public class ScheduleReportRequest
{
    [Required]
    public string ReportType { get; set; } = string.Empty;

    [Required]
    public string Schedule { get; set; } = string.Empty; // Daily, Weekly, Monthly

    [Required, EmailAddress]
    public string RecipientEmail { get; set; } = string.Empty;

    public List<string>? AdditionalRecipients { get; set; }

    public string Format { get; set; } = "xlsx";

    public Dictionary<string, string>? Parameters { get; set; }

    public bool IsActive { get; set; } = true;
}

public class ScheduledReportDto
{
    public long Id { get; set; }
    public string ReportType { get; set; } = string.Empty;
    public string Schedule { get; set; } = string.Empty;
    public string RecipientEmail { get; set; } = string.Empty;
    public List<string> AdditionalRecipients { get; set; } = new();
    public string Format { get; set; } = string.Empty;
    public Dictionary<string, string> Parameters { get; set; } = new();
    public bool IsActive { get; set; }
    public DateTime? LastRunAt { get; set; }
    public DateTime? NextRunAt { get; set; }
    public string CreatedBy { get; set; } = string.Empty;
}

public class CustomReportRequest
{
    [Required]
    public string ReportName { get; set; } = string.Empty;

    [Required]
    public List<string> Columns { get; set; } = new();

    public List<CustomReportFilterDto>? Filters { get; set; }

    public string? GroupBy { get; set; }

    public string? SortBy { get; set; }

    public bool SortDescending { get; set; }

    public int? Limit { get; set; }
}

public class CustomReportFilterDto
{
    public string Field { get; set; } = string.Empty;
    public string Operator { get; set; } = string.Empty; // equals, contains, gt, lt, etc.
    public string Value { get; set; } = string.Empty;
}

public class CustomReportResultDto
{
    public string ReportName { get; set; } = string.Empty;
    public List<string> Columns { get; set; } = new();
    public List<Dictionary<string, object>> Data { get; set; } = new();
    public int TotalRows { get; set; }
    public DateTime GeneratedAt { get; set; }
}

public class ReportTemplateDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public List<string> AvailableColumns { get; set; } = new();
    public List<string> AvailableFilters { get; set; } = new();
    public bool SupportsScheduling { get; set; }
}

#endregion
