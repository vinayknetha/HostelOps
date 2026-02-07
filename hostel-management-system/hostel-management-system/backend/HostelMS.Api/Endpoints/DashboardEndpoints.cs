using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class DashboardEndpoints
{
    public static RouteGroupBuilder MapDashboardEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/dashboard/stats
        group.MapGet("/stats", async (HostelDbContext db) =>
        {
            var today = DateTime.UtcNow.Date;
            var rooms = await db.Rooms.ToListAsync();
            var bookings = await db.Bookings.ToListAsync();
            var guests = await db.Guests.CountAsync();
            var totalRevenue = bookings.Sum(b => b.PaidAmount);

            // Return in format expected by frontend
            var stats = new
            {
                bookings = new
                {
                    total = bookings.Count.ToString(),
                    pending = bookings.Count(b => b.Status == BookingStatus.Pending || b.Status == BookingStatus.PendingApproval).ToString(),
                    confirmed = bookings.Count(b => b.Status == BookingStatus.Confirmed).ToString(),
                    checked_in = bookings.Count(b => b.Status == BookingStatus.CheckedIn).ToString(),
                    completed = bookings.Count(b => b.Status == BookingStatus.CheckedOut).ToString()
                },
                rooms = new
                {
                    total = rooms.Count.ToString(),
                    available = rooms.Count(r => r.Status == RoomStatus.Available).ToString(),
                    occupied = rooms.Count(r => r.Status == RoomStatus.Occupied).ToString()
                },
                guests = new
                {
                    total = guests.ToString()
                },
                revenue = new
                {
                    total = totalRevenue.ToString("F2")
                }
            };

            return Results.Ok(ApiResponse<object>.Ok(stats));
        });

        // GET /api/v1/dashboard/recent-bookings
        group.MapGet("/recent-bookings", async (HostelDbContext db, int? limit) =>
        {
            var bookings = await db.Bookings
                .Include(b => b.PrimaryGuest)
                .OrderByDescending(b => b.CreatedAt)
                .Take(limit ?? 10)
                .ToListAsync();

            // Return in format expected by frontend (lowercase with underscores)
            var result = bookings.Select(b => new
            {
                bookingid = b.Id.ToString(),
                bookingnumber = b.BookingNumber,
                status = b.Status.ToString(),
                checkindate = b.CheckInDate.ToString("yyyy-MM-dd"),
                checkoutdate = b.CheckOutDate.ToString("yyyy-MM-dd"),
                totalamount = b.TotalAmount,
                createdat = b.CreatedAt.ToString("yyyy-MM-dd"),
                guest_firstname = b.PrimaryGuest?.FirstName ?? "",
                guest_lastname = b.PrimaryGuest?.LastName ?? "",
                hostelname = "Guest House" // Hostel relation is ignored, use default
            });

            return Results.Ok(ApiResponse<object>.Ok(result));
        });

        // GET /api/v1/dashboard/occupancy-trend
        group.MapGet("/occupancy-trend", async (HostelDbContext db, int? days) =>
        {
            var periodDays = days ?? 30;
            var startDate = DateTime.UtcNow.Date.AddDays(-periodDays);

            var bookings = await db.Bookings
                .Where(b => b.CreatedAt >= startDate)
                .ToListAsync();

            var trend = Enumerable.Range(0, periodDays)
                .Select(d => startDate.AddDays(d))
                .Select(date => new
                {
                    date = date.ToString("yyyy-MM-dd"),
                    bookings = bookings.Count(b => b.CreatedAt.Date == date),
                    checkIns = bookings.Count(b => b.CheckInDate.Date == date),
                    checkOuts = bookings.Count(b => b.CheckOutDate.Date == date)
                });

            return Results.Ok(ApiResponse<object>.Ok(trend));
        });

        // GET /api/v1/dashboard/hostel-summary
        group.MapGet("/hostel-summary", async (HostelDbContext db) =>
        {
            var hostels = await db.Hostels
                .Include(h => h.Rooms)
                .Where(h => h.IsActive)
                .ToListAsync();

            var summary = hostels.Select(h => new
            {
                h.Id,
                h.Name,
                h.Code,
                type = h.Type.ToString(),
                totalRooms = h.Rooms.Count,
                availableRooms = h.Rooms.Count(r => r.Status == RoomStatus.Available),
                totalBeds = h.Rooms.Sum(r => r.BedCount),
                occupiedBeds = h.Rooms.Sum(r => r.CurrentOccupancy),
                occupancyRate = h.Rooms.Sum(r => r.BedCount) > 0
                    ? Math.Round((double)h.Rooms.Sum(r => r.CurrentOccupancy) / h.Rooms.Sum(r => r.BedCount) * 100, 2)
                    : 0
            });

            return Results.Ok(ApiResponse<object>.Ok(summary));
        });

        // GET /api/v1/dashboard/booking-status-distribution
        group.MapGet("/booking-status-distribution", async (HostelDbContext db) =>
        {
            var bookings = await db.Bookings.ToListAsync();

            var distribution = bookings
                .GroupBy(b => b.Status)
                .Select(g => new
                {
                    status = g.Key.ToString(),
                    count = g.Count()
                })
                .OrderByDescending(x => x.count);

            return Results.Ok(ApiResponse<object>.Ok(distribution));
        });

        return group;
    }
}

public static class SidebarEndpoints
{
    public static RouteGroupBuilder MapSidebarEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/sidebar-counts
        group.MapGet("/sidebar-counts", async (HostelDbContext db, Guid? hostelId) =>
        {
            var bookingsQuery = db.Bookings.AsQueryable();
            var roomsQuery = db.Rooms.AsQueryable();

            if (hostelId.HasValue)
            {
                var roomIds = db.Rooms.Where(r => r.HostelId == hostelId.Value).Select(r => r.Id);
                bookingsQuery = bookingsQuery.Where(b =>
                    db.BookingRooms.Any(br => br.BookingId == b.Id && roomIds.Contains(br.RoomId)));
                roomsQuery = roomsQuery.Where(r => r.HostelId == hostelId.Value);
            }

            var bookings = await bookingsQuery.CountAsync();
            var pendingApprovals = await bookingsQuery
                .Where(b => b.Status == BookingStatus.Pending || b.Status == BookingStatus.PendingApproval)
                .CountAsync();
            var rooms = await roomsQuery.CountAsync();
            var guests = await db.Guests.CountAsync();
            var hostels = await db.Hostels.Where(h => h.IsActive).CountAsync();

            return Results.Ok(new
            {
                bookings,
                pendingApprovals,
                rooms,
                guests,
                hostels
            });
        });

        return group;
    }
}
