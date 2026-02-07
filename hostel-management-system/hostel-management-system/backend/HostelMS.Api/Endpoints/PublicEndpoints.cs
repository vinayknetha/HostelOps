using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Models;

namespace HostelMS.Api.Endpoints;

public static class PublicEndpoints
{
    public static RouteGroupBuilder MapPublicEndpoints(this RouteGroupBuilder group)
    {
        // Demo bookings for testing
        group.MapGet("/demo-bookings", async (HostelDbContext db) =>
        {
            var bookings = await db.Bookings
                .Include(b => b.PrimaryGuest)
                .OrderByDescending(b => b.CreatedAt)
                .Take(5)
                .ToListAsync();

            var result = bookings.Select(b => new
            {
                bookingnumber = b.BookingNumber,
                guestemail = b.PrimaryGuest?.Email ?? "",
                guestname = b.PrimaryGuest?.FullName ?? "",
                status = b.Status.ToString(),
                hostelname = "NITC Guest House"
            });

            return Results.Ok(result);
        });

        group.MapGet("/booking-status", async (string? email, string? bookingId, HostelDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(bookingId))
                return Results.BadRequest(ApiResponse<object>.Error("Email and booking ID are required"));

            var booking = await db.Bookings
                .Include(b => b.PrimaryGuest)
                .FirstOrDefaultAsync(b => b.BookingNumber == bookingId &&
                    b.PrimaryGuest != null && b.PrimaryGuest.Email == email);

            if (booking == null)
                return Results.NotFound(ApiResponse<object>.Error("Booking not found. Please check your email and booking number."));

            // Fetch approval history for this booking
            var approvalHistory = await db.ApprovalHistories
                .Include(a => a.ApprovedBy)
                .Where(a => a.BookingId == booking.Id)
                .OrderBy(a => a.LevelOrder)
                .ToListAsync();

            // Build approval steps based on status
            var approvalSteps = new List<object>();
            var currentLevel = booking.CurrentApprovalLevel;
            var status = booking.Status.ToString();

            // Add submission step first
            approvalSteps.Add(new
            {
                level = 0,
                name = "Booking Submitted",
                status = "approved",
                approvedAt = booking.CreatedAt.ToString("o"),
                approvedBy = (string?)null
            });

            // Standard approval workflow
            var levels = new[] {
                new { level = 1, name = "Department Verification" },
                new { level = 2, name = "Warden Approval" },
                new { level = 3, name = "Admin Confirmation" }
            };

            foreach (var level in levels)
            {
                string stepStatus;
                string? approvedAt = null;
                string? approvedBy = null;

                // Check if this level has approval history
                var history = approvalHistory.FirstOrDefault(h => h.LevelOrder == level.level);

                if (status == "Rejected" || status == "Cancelled")
                {
                    stepStatus = level.level <= currentLevel ? "rejected" : "waiting";
                    if (history != null)
                    {
                        approvedAt = history.ActionAt.ToString("o");
                        approvedBy = history.ApprovedBy?.FullName;
                    }
                }
                else if (status == "Approved" || status == "Confirmed" || status == "CheckedIn" || status == "CheckedOut")
                {
                    stepStatus = "approved";
                    if (history != null)
                    {
                        approvedAt = history.ActionAt.ToString("o");
                        approvedBy = history.ApprovedBy?.FullName;
                    }
                }
                else if (level.level < currentLevel)
                {
                    stepStatus = "approved";
                    if (history != null)
                    {
                        approvedAt = history.ActionAt.ToString("o");
                        approvedBy = history.ApprovedBy?.FullName;
                    }
                }
                else if (level.level == currentLevel)
                {
                    stepStatus = "pending";
                }
                else
                {
                    stepStatus = "waiting";
                }

                approvalSteps.Add(new
                {
                    level = level.level,
                    name = level.name,
                    status = stepStatus,
                    approvedAt = approvedAt,
                    approvedBy = approvedBy
                });
            }

            return Results.Ok(new
            {
                bookingid = booking.Id.ToString(),
                bookingnumber = booking.BookingNumber,
                guestname = booking.PrimaryGuest?.FullName ?? "",
                guestemail = booking.PrimaryGuest?.Email ?? "",
                guestphone = booking.PrimaryGuest?.Phone ?? "",
                hostelname = "NITC Guest House",
                roomnumbers = "",
                checkindate = booking.CheckInDate.ToString("yyyy-MM-dd"),
                checkoutdate = booking.CheckOutDate.ToString("yyyy-MM-dd"),
                numberofguests = booking.NumberOfGuests,
                totalamount = booking.TotalAmount ?? 0,
                status = booking.Status.ToString(),
                paymentstatus = booking.PaymentStatus.ToString(),
                purpose = booking.Purpose,
                department = booking.Department ?? "",
                invitedby = booking.InvitedBy ?? "",
                specialrequests = booking.SpecialRequirements ?? "",
                createdat = booking.CreatedAt.ToString("yyyy-MM-dd HH:mm"),
                approvalSteps = approvalSteps,
                rooms = new List<object>(),
                payment = (object?)null
            });
        });

        return group;
    }
}
