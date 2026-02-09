using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;

namespace HostelMS.Api.Endpoints;

public static class ReportEndpoints
{
    public static RouteGroupBuilder MapReportEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/reports/dashboard
        group.MapGet("/dashboard", async (HostelDbContext db, DateTime? startDate, DateTime? endDate) =>
        {
            var start = startDate ?? DateTime.UtcNow.AddMonths(-1);
            var end = endDate ?? DateTime.UtcNow;

            var bookings = await db.Bookings
                .Where(b => b.CreatedAt >= start && b.CreatedAt <= end)
                .ToListAsync();

            var payments = await db.Payments
                .Where(p => p.CompletedAt >= start && p.CompletedAt <= end && p.TransactionStatus == TransactionStatus.Success)
                .ToListAsync();

            var report = new
            {
                period = new { start, end },
                bookings = new
                {
                    total = bookings.Count,
                    confirmed = bookings.Count(b => b.Status == BookingStatus.Confirmed),
                    cancelled = bookings.Count(b => b.Status == BookingStatus.Cancelled),
                    checkedIn = bookings.Count(b => b.Status == BookingStatus.CheckedIn),
                    checkedOut = bookings.Count(b => b.Status == BookingStatus.CheckedOut)
                },
                revenue = new
                {
                    total = payments.Sum(p => p.Amount),
                    averagePerBooking = bookings.Count > 0 ? payments.Sum(p => p.Amount) / bookings.Count : 0
                },
                bookingsByType = bookings
                    .GroupBy(b => b.BookingType)
                    .Select(g => new { type = g.Key.ToString(), count = g.Count() })
            };

            return Results.Ok(ApiResponse<object>.Ok(report));
        })
        .RequireAuthorization("CanGenerateReports");

        // GET /api/v1/reports/occupancy
        group.MapGet("/occupancy", async (HostelDbContext db, Guid? hostelId, DateTime? date) =>
        {
            var targetDate = date ?? DateTime.UtcNow.Date;

            var query = db.Rooms.Include(r => r.Hostel).AsQueryable();

            if (hostelId.HasValue)
                query = query.Where(r => r.HostelId == hostelId);

            var rooms = await query.ToListAsync();

            var report = new
            {
                date = targetDate,
                summary = new
                {
                    totalRooms = rooms.Count,
                    totalBeds = rooms.Sum(r => r.BedCount),
                    occupiedBeds = rooms.Sum(r => r.CurrentOccupancy),
                    availableBeds = rooms.Sum(r => r.BedCount - r.CurrentOccupancy),
                    occupancyRate = rooms.Sum(r => r.BedCount) > 0
                        ? Math.Round((double)rooms.Sum(r => r.CurrentOccupancy) / rooms.Sum(r => r.BedCount) * 100, 2)
                        : 0
                },
                byHostel = rooms
                    .GroupBy(r => r.Hostel?.Name ?? "Unknown")
                    .Select(g => new
                    {
                        hostel = g.Key,
                        totalBeds = g.Sum(r => r.BedCount),
                        occupiedBeds = g.Sum(r => r.CurrentOccupancy),
                        occupancyRate = g.Sum(r => r.BedCount) > 0
                            ? Math.Round((double)g.Sum(r => r.CurrentOccupancy) / g.Sum(r => r.BedCount) * 100, 2)
                            : 0
                    }),
                byRoomStatus = rooms
                    .GroupBy(r => r.Status)
                    .Select(g => new { status = g.Key.ToString(), count = g.Count() })
            };

            return Results.Ok(ApiResponse<object>.Ok(report));
        })
        .RequireAuthorization("CanGenerateReports");

        // GET /api/v1/reports/revenue
        group.MapGet("/revenue", async (HostelDbContext db, DateTime? startDate, DateTime? endDate) =>
        {
            var start = startDate ?? DateTime.UtcNow.AddMonths(-1);
            var end = endDate ?? DateTime.UtcNow;

            var payments = await db.Payments
                .Include(p => p.Booking)
                .Where(p => p.CompletedAt >= start && p.CompletedAt <= end && p.TransactionStatus == TransactionStatus.Success)
                .ToListAsync();

            var report = new
            {
                period = new { start, end },
                totalRevenue = payments.Sum(p => p.Amount),
                transactionCount = payments.Count,
                averageTransaction = payments.Count > 0 ? payments.Average(p => p.Amount) : 0,
                byPaymentMethod = payments
                    .GroupBy(p => p.PaymentMethod?.ToString() ?? "Unknown")
                    .Select(g => new { method = g.Key, amount = g.Sum(p => p.Amount), count = g.Count() }),
                byPaymentType = payments
                    .GroupBy(p => p.PaymentType)
                    .Select(g => new { type = g.Key.ToString(), amount = g.Sum(p => p.Amount), count = g.Count() }),
                dailyRevenue = payments
                    .GroupBy(p => p.CompletedAt?.Date)
                    .OrderBy(g => g.Key)
                    .Select(g => new { date = g.Key?.ToString("yyyy-MM-dd"), amount = g.Sum(p => p.Amount) })
            };

            return Results.Ok(ApiResponse<object>.Ok(report));
        })
        .RequireAuthorization("CanGenerateReports");

        // GET /api/v1/reports/guests
        group.MapGet("/guests", async (HostelDbContext db, DateTime? startDate, DateTime? endDate) =>
        {
            var start = startDate ?? DateTime.UtcNow.AddMonths(-1);
            var end = endDate ?? DateTime.UtcNow;

            var guests = await db.Guests
                .Where(g => g.CreatedAt >= start && g.CreatedAt <= end)
                .ToListAsync();

            var bookingGuests = await db.BookingGuests
                .Include(bg => bg.Guest)
                .Include(bg => bg.Booking)
                .Where(bg => bg.Booking!.CheckInDate >= start && bg.Booking.CheckInDate <= end)
                .ToListAsync();

            var report = new
            {
                period = new { start, end },
                newGuests = guests.Count,
                totalVisits = bookingGuests.Count,
                byOrganization = guests
                    .Where(g => !string.IsNullOrEmpty(g.Organization))
                    .GroupBy(g => g.Organization)
                    .Select(g => new { organization = g.Key, count = g.Count() })
                    .OrderByDescending(x => x.count)
                    .Take(10),
                byState = guests
                    .Where(g => !string.IsNullOrEmpty(g.State))
                    .GroupBy(g => g.State)
                    .Select(g => new { state = g.Key, count = g.Count() })
                    .OrderByDescending(x => x.count)
            };

            return Results.Ok(ApiResponse<object>.Ok(report));
        })
        .RequireAuthorization("CanGenerateReports");

        return group;
    }
}
