using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;
using HostelMS.Api.Services;

namespace HostelMS.Api.Endpoints;

public static class ApprovalEndpoints
{
    public static RouteGroupBuilder MapApprovalEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/approvals - Alias for /pending (returns pending approvals for current user)
        group.MapGet("/", async (HostelDbContext db, DevAuthContext auth, HostelAuthorizationService hostelAuth, [AsParameters] PaginationParams p) =>
        {
            return await GetPendingApprovals(db, auth, p, hostelAuth);
        });

        // GET /api/v1/approvals/pending - Filter by current user's role
        group.MapGet("/pending", async (HostelDbContext db, DevAuthContext auth, HostelAuthorizationService hostelAuth, [AsParameters] PaginationParams p) =>
        {
            return await GetPendingApprovals(db, auth, p, hostelAuth);
        });

        // POST /api/v1/approvals/{bookingId}/approve - Multi-level approval
        group.MapPost("/{bookingId:guid}/approve", async (Guid bookingId, ApproveRequest req, HostelDbContext db, DevAuthContext auth, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this booking's hostel
            await hostelAuth.EnsureCanAccessBookingAsync(bookingId);

            var booking = await db.Bookings.FindAsync(bookingId);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            var userId = await auth.GetUserIdAsync();
            var tenantId = await auth.GetTenantIdAsync();

            // Validate user can approve this level
            var canApprove = await CanUserApproveLevel(db, userId, booking);
            if (!canApprove)
                return Results.Json(ApiResponse<object>.Error("You are not authorized to approve this booking at the current level"), statusCode: 403);

            // Get the current approval level info for history
            var currentLevel = await GetCurrentApprovalLevel(db, booking);

            // Create approval history
            var history = new ApprovalHistory
            {
                BookingId = bookingId,
                ApprovalLevelId = currentLevel?.Id,
                LevelOrder = booking.CurrentApprovalLevel,
                ApprovedById = userId,
                Action = ApprovalAction.Approved,
                Comments = req.Comments,
                ActionAt = DateTime.UtcNow
            };

            db.ApprovalHistories.Add(history);

            // Get workflow and check for next level
            var workflow = await GetWorkflowForBooking(db, booking);
            var nextLevel = workflow?.Levels
                .Where(l => l.LevelOrder > booking.CurrentApprovalLevel)
                .OrderBy(l => l.LevelOrder)
                .FirstOrDefault();

            if (nextLevel != null)
            {
                // Move to next level
                booking.CurrentApprovalLevel = nextLevel.LevelOrder;
                booking.Status = BookingStatus.PendingApproval;
            }
            else
            {
                // Final approval - no more levels
                booking.Status = booking.TotalAmount.HasValue && booking.TotalAmount > 0
                    ? BookingStatus.PaymentPending
                    : BookingStatus.Approved;
                booking.ApprovedAt = DateTime.UtcNow;
            }

            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                bookingId,
                status = booking.Status.ToString(),
                currentLevel = booking.CurrentApprovalLevel,
                nextLevelName = nextLevel?.LevelName,
                approvedAt = booking.ApprovedAt,
                isFinalApproval = nextLevel == null
            }));
        })
        .RequireAuthorization("CanApproveBookings");

        // POST /api/v1/approvals/{bookingId}/reject
        group.MapPost("/{bookingId:guid}/reject", async (Guid bookingId, RejectRequest req, HostelDbContext db, DevAuthContext auth, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this booking's hostel
            await hostelAuth.EnsureCanAccessBookingAsync(bookingId);

            var booking = await db.Bookings.FindAsync(bookingId);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            var userId = await auth.GetUserIdAsync();
            var tenantId = await auth.GetTenantIdAsync();

            // Validate user can approve this level (rejection follows same rules)
            var canApprove = await CanUserApproveLevel(db, userId, booking);
            if (!canApprove)
                return Results.Json(ApiResponse<object>.Error("You are not authorized to reject this booking at the current level"), statusCode: 403);

            // Get the current approval level info for history
            var currentLevel = await GetCurrentApprovalLevel(db, booking);

            // Create approval history
            var history = new ApprovalHistory
            {
                BookingId = bookingId,
                ApprovalLevelId = currentLevel?.Id,
                LevelOrder = booking.CurrentApprovalLevel,
                ApprovedById = userId,
                Action = ApprovalAction.Rejected,
                Comments = req.Reason,
                ActionAt = DateTime.UtcNow
            };

            db.ApprovalHistories.Add(history);

            // Update booking status
            booking.Status = BookingStatus.Rejected;
            booking.CancellationReason = req.Reason;

            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                bookingId,
                status = booking.Status.ToString(),
                reason = req.Reason
            }));
        })
        .RequireAuthorization("CanApproveBookings");

        // GET /api/v1/approvals/history/{bookingId}
        group.MapGet("/history/{bookingId:guid}", async (Guid bookingId, HostelDbContext db) =>
        {
            var history = await db.ApprovalHistories
                .Include(h => h.ApprovedBy)
                .Include(h => h.ApprovalLevel)
                .Where(h => h.BookingId == bookingId)
                .OrderBy(h => h.LevelOrder)
                .ThenBy(h => h.ActionAt)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(history.Select(h => new
            {
                h.Id,
                h.BookingId,
                h.LevelOrder,
                LevelName = h.ApprovalLevel?.LevelName ?? $"Level {h.LevelOrder}",
                Action = h.Action.ToString(),
                h.Comments,
                h.ActionAt,
                ApprovedBy = h.ApprovedBy != null ? new
                {
                    h.ApprovedBy.Id,
                    h.ApprovedBy.FullName,
                    h.ApprovedBy.Email
                } : null
            })));
        });

        // GET /api/v1/approvals/workflows - List active workflows
        group.MapGet("/workflows", async (HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var workflows = await db.ApprovalWorkflows
                .Include(w => w.Levels.OrderBy(l => l.LevelOrder))
                .Where(w => w.TenantId == tenantId && w.IsActive)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(workflows.Select(w => new
            {
                w.Id,
                w.Name,
                bookingType = w.BookingType.ToString(),
                w.Description,
                levels = w.Levels.OrderBy(l => l.LevelOrder).Select(l => new
                {
                    l.Id,
                    l.LevelOrder,
                    l.LevelName,
                    l.ApproverRoleCode,
                    l.ApproverUserId,
                    l.EscalationHours,
                    l.IsRequired
                })
            })));
        });

        // GET /api/v1/approvals/{bookingId}/status - Get approval status for a booking
        group.MapGet("/{bookingId:guid}/status", async (Guid bookingId, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            var booking = await db.Bookings
                .Where(b => b.TenantId == tenantId && b.Id == bookingId)
                .FirstOrDefaultAsync();

            if (booking == null)
                return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            var workflow = await GetWorkflowForBooking(db, booking);
            var history = await db.ApprovalHistories
                .Include(h => h.ApprovedBy)
                .Where(h => h.BookingId == bookingId)
                .OrderBy(h => h.LevelOrder)
                .ToListAsync();

            var levels = workflow?.Levels.OrderBy(l => l.LevelOrder).ToList() ?? new List<ApprovalLevel>();

            var steps = levels.Select(level =>
            {
                var historyEntry = history.FirstOrDefault(h => h.LevelOrder == level.LevelOrder);
                string stepStatus;

                if (booking.Status == BookingStatus.Rejected)
                {
                    stepStatus = historyEntry?.Action == ApprovalAction.Rejected ? "rejected" :
                                 level.LevelOrder < booking.CurrentApprovalLevel ? "approved" : "waiting";
                }
                else if (booking.Status == BookingStatus.Approved || booking.Status == BookingStatus.Confirmed ||
                         booking.Status == BookingStatus.CheckedIn || booking.Status == BookingStatus.CheckedOut ||
                         booking.Status == BookingStatus.PaymentPending)
                {
                    stepStatus = "approved";
                }
                else if (level.LevelOrder < booking.CurrentApprovalLevel)
                {
                    stepStatus = "approved";
                }
                else if (level.LevelOrder == booking.CurrentApprovalLevel)
                {
                    stepStatus = "pending";
                }
                else
                {
                    stepStatus = "waiting";
                }

                return new
                {
                    level = level.LevelOrder,
                    name = level.LevelName,
                    status = stepStatus,
                    roleCode = level.ApproverRoleCode,
                    approvedAt = historyEntry?.ActionAt,
                    approvedBy = historyEntry?.ApprovedBy?.FullName,
                    comments = historyEntry?.Comments
                };
            }).ToList();

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                bookingId,
                bookingStatus = booking.Status.ToString(),
                currentLevel = booking.CurrentApprovalLevel,
                totalLevels = levels.Count,
                steps
            }));
        });

        return group;
    }

    // Helper: Check if user can approve the current level of a booking
    private static async Task<bool> CanUserApproveLevel(HostelDbContext db, Guid userId, Booking booking)
    {
        var userRoles = await db.UserRoles
            .Include(ur => ur.Role)
            .Where(ur => ur.UserId == userId)
            .Select(ur => ur.Role!.Code)
            .ToListAsync();

        // SuperAdmin and TenantAdmin can approve anything
        if (userRoles.Contains(RoleCodes.SuperAdmin) || userRoles.Contains(RoleCodes.TenantAdmin))
            return true;

        var currentLevel = await db.ApprovalLevels
            .Include(l => l.Workflow)
            .Where(l => l.Workflow!.TenantId == booking.TenantId
                && l.Workflow.BookingType == booking.BookingType
                && l.Workflow.IsActive
                && l.LevelOrder == booking.CurrentApprovalLevel)
            .FirstOrDefaultAsync();

        if (currentLevel == null)
        {
            // No workflow configured - HostelAdmin can approve
            return userRoles.Contains(RoleCodes.HostelAdmin);
        }

        // Check specific user OR role
        return currentLevel.ApproverUserId == userId ||
               (currentLevel.ApproverRoleCode != null && userRoles.Contains(currentLevel.ApproverRoleCode));
    }

    // Helper: Get pending approvals for current user
    private static async Task<IResult> GetPendingApprovals(HostelDbContext db, DevAuthContext auth, PaginationParams p, HostelAuthorizationService? hostelAuth = null)
    {
        var userId = await auth.GetUserIdAsync();
        var tenantId = await auth.GetTenantIdAsync();

        // Get user's role codes
        var userRoles = await db.UserRoles
            .Include(ur => ur.Role)
            .Where(ur => ur.UserId == userId)
            .Select(ur => ur.Role!.Code)
            .ToListAsync();

        // Get all pending bookings for this tenant
        var pendingBookings = await db.Bookings
            .Include(b => b.PrimaryGuest)
            .Include(b => b.RequestedBy)
            .Where(b => b.TenantId == tenantId)
            .Where(b => b.Status == BookingStatus.Pending || b.Status == BookingStatus.PendingApproval)
            .ToListAsync();

        // Apply hostel-scoped filtering if service is available
        if (hostelAuth != null)
        {
            var accessibleHostelIds = await hostelAuth.GetAccessibleHostelIdsAsync();
            pendingBookings = pendingBookings.Where(b => b.HostelId.HasValue && accessibleHostelIds.Contains(b.HostelId.Value)).ToList();
        }

        // Filter by checking if user can approve current level
        var approvalLevels = await db.ApprovalLevels
            .Include(l => l.Workflow)
            .Where(l => l.Workflow!.TenantId == tenantId && l.Workflow.IsActive)
            .ToListAsync();

        var filteredBookings = pendingBookings.Where(b =>
        {
            // Find the current approval level for this booking
            var currentLevel = approvalLevels
                .Where(l => l.Workflow!.BookingType == b.BookingType &&
                            l.LevelOrder == b.CurrentApprovalLevel)
                .FirstOrDefault();

            if (currentLevel == null)
            {
                // No workflow configured - check if user is admin (can approve all)
                return userRoles.Contains(RoleCodes.SuperAdmin) ||
                       userRoles.Contains(RoleCodes.TenantAdmin) ||
                       userRoles.Contains(RoleCodes.HostelAdmin);
            }

            // Check if user is specific approver or has required role
            return currentLevel.ApproverUserId == userId ||
                   (currentLevel.ApproverRoleCode != null && userRoles.Contains(currentLevel.ApproverRoleCode));
        }).ToList();

        // Apply pagination
        var totalCount = filteredBookings.Count;
        var skip = (p.Page - 1) * p.PageSize;
        var pagedBookings = filteredBookings
            .OrderBy(b => b.CreatedAt)
            .Skip(skip)
            .Take(p.PageSize)
            .ToList();

        var pagination = new
        {
            currentPage = p.Page,
            pageSize = p.PageSize,
            totalItems = totalCount,
            totalPages = (int)Math.Ceiling(totalCount / (double)p.PageSize)
        };

        return Results.Ok(new
        {
            success = true,
            data = pagedBookings.Select(b => b.ToApprovalDto(approvalLevels)),
            pagination
        });
    }

    // Helper: Get current approval level entity
    private static async Task<ApprovalLevel?> GetCurrentApprovalLevel(HostelDbContext db, Booking booking)
    {
        return await db.ApprovalLevels
            .Include(l => l.Workflow)
            .Where(l => l.Workflow!.TenantId == booking.TenantId
                && l.Workflow.BookingType == booking.BookingType
                && l.Workflow.IsActive
                && l.LevelOrder == booking.CurrentApprovalLevel)
            .FirstOrDefaultAsync();
    }

    // Helper: Get workflow for a booking
    private static async Task<ApprovalWorkflow?> GetWorkflowForBooking(HostelDbContext db, Booking booking)
    {
        return await db.ApprovalWorkflows
            .Include(w => w.Levels)
            .Where(w => w.TenantId == booking.TenantId
                && w.BookingType == booking.BookingType
                && w.IsActive)
            .FirstOrDefaultAsync();
    }

    // Extension method for booking DTO with approval info
    private static object ToApprovalDto(this Booking b, List<ApprovalLevel> allLevels)
    {
        var currentLevel = allLevels
            .FirstOrDefault(l => l.Workflow!.BookingType == b.BookingType &&
                                 l.LevelOrder == b.CurrentApprovalLevel);

        return new
        {
            b.Id,
            b.BookingNumber,
            BookingType = b.BookingType.ToString(),
            Status = b.Status.ToString(),
            b.CurrentApprovalLevel,
            CurrentLevelName = currentLevel?.LevelName ?? $"Level {b.CurrentApprovalLevel}",
            RequiredRole = currentLevel?.ApproverRoleCode,
            b.CheckInDate,
            b.CheckOutDate,
            b.NumberOfGuests,
            b.Purpose,
            b.Department,
            b.TotalAmount,
            b.CreatedAt,
            PrimaryGuest = b.PrimaryGuest != null ? new
            {
                b.PrimaryGuest.Id,
                b.PrimaryGuest.FullName,
                b.PrimaryGuest.Email,
                b.PrimaryGuest.Phone
            } : null,
            RequestedBy = b.RequestedBy != null ? new
            {
                b.RequestedBy.Id,
                b.RequestedBy.FullName,
                b.RequestedBy.Email
            } : null
        };
    }
}
