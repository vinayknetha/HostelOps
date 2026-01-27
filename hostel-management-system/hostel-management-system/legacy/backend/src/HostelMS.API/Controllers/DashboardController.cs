// =============================================================================
// NITC Hostel Management System - Dashboard Controller
// Version: 1.0.0
// Description: Dashboard statistics and summary endpoints
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.DTOs;

namespace HostelMS.API.Controllers;

/// <summary>
/// Dashboard endpoints for statistics and summaries
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/dashboard")]
[Authorize]
[Produces("application/json")]
public class DashboardController : BaseController
{
    private readonly ILogger<DashboardController> _logger;

    public DashboardController(ILogger<DashboardController> logger)
    {
        _logger = logger;
    }

    /// <summary>
    /// Get dashboard statistics
    /// </summary>
    [HttpGet("stats")]
    [ProducesResponseType(typeof(ApiResponse<DashboardStatsDto>), StatusCodes.Status200OK)]
    public ActionResult<ApiResponse<DashboardStatsDto>> GetStats()
    {
        var stats = new DashboardStatsDto
        {
            TotalBookings = 150,
            PendingApprovals = 8,
            TotalRooms = 50,
            OccupiedRooms = 30,
            AvailableRooms = 18,
            TodayCheckIns = 5,
            TodayCheckOuts = 3,
            TotalRevenue = 125000,
            MonthlyRevenue = 45000,
            OccupancyRate = 60
        };

        return Success(stats);
    }

    /// <summary>
    /// Get recent bookings for dashboard
    /// </summary>
    [HttpGet("recent-bookings")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingDto>>), StatusCodes.Status200OK)]
    public ActionResult<ApiResponse<List<BookingDto>>> GetRecentBookings([FromQuery] int count = 5)
    {
        var bookings = new List<BookingDto>
        {
            new BookingDto
            {
                Id = Guid.NewGuid(),
                BookingNumber = "BK20260125001",
                BookingType = "Individual",
                Status = "Confirmed",
                CheckInDate = DateTime.Today.AddDays(1),
                CheckOutDate = DateTime.Today.AddDays(3),
                NumberOfGuests = 2,
                TotalAmount = 2400
            },
            new BookingDto
            {
                Id = Guid.NewGuid(),
                BookingNumber = "BK20260125002",
                BookingType = "Individual",
                Status = "Pending",
                CheckInDate = DateTime.Today.AddDays(2),
                CheckOutDate = DateTime.Today.AddDays(4),
                NumberOfGuests = 1,
                TotalAmount = 1600
            },
            new BookingDto
            {
                Id = Guid.NewGuid(),
                BookingNumber = "BK20260124003",
                BookingType = "Bulk",
                Status = "CheckedIn",
                CheckInDate = DateTime.Today,
                CheckOutDate = DateTime.Today.AddDays(2),
                NumberOfGuests = 5,
                TotalAmount = 8000
            }
        };

        return Success(bookings.Take(count).ToList());
    }

    /// <summary>
    /// Get occupancy trend data
    /// </summary>
    [HttpGet("occupancy-trend")]
    [ProducesResponseType(typeof(ApiResponse<List<OccupancyTrendDto>>), StatusCodes.Status200OK)]
    public ActionResult<ApiResponse<List<OccupancyTrendDto>>> GetOccupancyTrend([FromQuery] int days = 7)
    {
        var trends = new List<OccupancyTrendDto>();
        var random = new Random(42); // Fixed seed for consistent data

        for (int i = days - 1; i >= 0; i--)
        {
            var occupiedRooms = 25 + random.Next(20);
            trends.Add(new OccupancyTrendDto
            {
                Date = DateTime.Today.AddDays(-i),
                TotalRooms = 50,
                OccupiedRooms = occupiedRooms,
                OccupancyRate = (occupiedRooms / 50m) * 100
            });
        }

        return Success(trends);
    }
}
