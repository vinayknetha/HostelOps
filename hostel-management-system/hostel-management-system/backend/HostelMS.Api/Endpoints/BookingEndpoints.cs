using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;
using HostelMS.Api.Services;

namespace HostelMS.Api.Endpoints;

public static class BookingEndpoints
{
    public static RouteGroupBuilder MapBookingEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/bookings
        group.MapGet("/", async (HostelDbContext db, HostelAuthorizationService hostelAuth, [AsParameters] PaginationParams p, string? status) =>
        {
            var query = db.Bookings
                .Include(b => b.PrimaryGuest)
                .Include(b => b.RequestedBy)
                .AsQueryable();

            // Apply hostel-scoped filtering (Warden/Caretaker see only their hostels)
            query = await hostelAuth.ApplyHostelScopeAsync(query);

            if (!string.IsNullOrEmpty(status) && Enum.TryParse<BookingStatus>(status, true, out var statusEnum))
                query = query.Where(b => b.Status == statusEnum);

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(b => b.BookingNumber.Contains(p.Search) ||
                    (b.PrimaryGuest != null && (b.PrimaryGuest.FirstName.Contains(p.Search) || b.PrimaryGuest.Email.Contains(p.Search))));

            query = query.OrderByDescending(b => b.CreatedAt);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(b => b.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/bookings/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this booking's hostel
            await hostelAuth.EnsureCanAccessBookingAsync(id);

            var booking = await db.Bookings
                .Include(b => b.PrimaryGuest)
                .Include(b => b.RequestedBy)
                .Include(b => b.BookingRooms).ThenInclude(br => br.Room).ThenInclude(r => r!.RoomType)
                .Include(b => b.BookingGuests).ThenInclude(bg => bg.Guest)
                .Include(b => b.Payments)
                .Include(b => b.ApprovalHistory).ThenInclude(ah => ah.ApprovedBy)
                .FirstOrDefaultAsync(b => b.Id == id);

            return booking is null
                ? Results.NotFound(ApiResponse<object>.Error("Booking not found"))
                : Results.Ok(ApiResponse<object>.Ok(booking.ToDto()));
        });

        // POST /api/v1/bookings
        group.MapPost("/", async (CreateBookingRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var booking = req.ToEntity(tenantId);
            booking.BookingNumber = GenerateBookingNumber();

            // Get workflow for this booking type
            var workflow = await db.ApprovalWorkflows
                .Include(w => w.Levels)
                .Where(w => w.TenantId == tenantId && w.BookingType == booking.BookingType && w.IsActive)
                .FirstOrDefaultAsync();

            if (workflow != null && workflow.Levels.Any())
            {
                // Assign to first level of workflow
                booking.CurrentApprovalLevel = workflow.Levels.Min(l => l.LevelOrder);
                booking.Status = BookingStatus.PendingApproval;
            }
            else
            {
                // No workflow configured - use default pending status
                booking.CurrentApprovalLevel = 1;
                booking.Status = BookingStatus.Pending;
            }

            db.Bookings.Add(booking);
            await db.SaveChangesAsync();

            var created = await db.Bookings
                .Include(b => b.PrimaryGuest)
                .FirstOrDefaultAsync(b => b.Id == booking.Id);

            return Results.Created($"/api/v1/bookings/{booking.Id}", ApiResponse<object>.Ok(created!.ToDto()));
        });

        // PUT /api/v1/bookings/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateBookingRequest req, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this booking's hostel
            await hostelAuth.EnsureCanAccessBookingAsync(id);

            var booking = await db.Bookings.FindAsync(id);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            if (req.HostelId.HasValue) booking.HostelId = req.HostelId;
            if (req.CheckInDate.HasValue) booking.CheckInDate = req.CheckInDate.Value;
            if (req.CheckOutDate.HasValue) booking.CheckOutDate = req.CheckOutDate.Value;
            if (req.ExpectedArrivalTime.HasValue) booking.ExpectedArrivalTime = req.ExpectedArrivalTime;
            if (req.Purpose != null) booking.Purpose = req.Purpose;
            if (req.NumberOfGuests.HasValue) booking.NumberOfGuests = req.NumberOfGuests.Value;
            if (req.SpecialRequirements != null) booking.SpecialRequirements = req.SpecialRequirements;
            if (req.InternalNotes != null) booking.InternalNotes = req.InternalNotes;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(booking.ToSimpleDto()));
        })
        .RequireAuthorization("CanModifyBookings");

        // DELETE /api/v1/bookings/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var booking = await db.Bookings.FindAsync(id);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            db.Bookings.Remove(booking);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        // POST /api/v1/bookings/{id}/check-in
        group.MapPost("/{id:guid}/check-in", async (Guid id, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this booking's hostel
            await hostelAuth.EnsureCanAccessBookingAsync(id);

            var booking = await db.Bookings.FindAsync(id);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            booking.Status = BookingStatus.CheckedIn;
            booking.CheckedInAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(booking.ToSimpleDto()));
        })
        .RequireAuthorization("CanManageCheckInOut");

        // POST /api/v1/bookings/{id}/check-out
        group.MapPost("/{id:guid}/check-out", async (Guid id, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this booking's hostel
            await hostelAuth.EnsureCanAccessBookingAsync(id);

            var booking = await db.Bookings.FindAsync(id);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            booking.Status = BookingStatus.CheckedOut;
            booking.CheckedOutAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            // Update room occupancy
            var bookingRooms = await db.BookingRooms.Where(br => br.BookingId == id).ToListAsync();
            foreach (var br in bookingRooms)
            {
                br.Status = BookingRoomStatus.Vacated;
                var room = await db.Rooms.FindAsync(br.RoomId);
                if (room != null)
                {
                    room.CurrentOccupancy = Math.Max(0, room.CurrentOccupancy - br.NumberOfBeds);
                    if (room.CurrentOccupancy == 0) room.Status = RoomStatus.Available;
                }
            }
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(booking.ToSimpleDto()));
        })
        .RequireAuthorization("CanManageCheckInOut");

        // POST /api/v1/bookings/{id}/cancel
        group.MapPost("/{id:guid}/cancel", async (Guid id, CancelBookingRequest req, HostelDbContext db) =>
        {
            var booking = await db.Bookings.FindAsync(id);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            booking.Status = BookingStatus.Cancelled;
            booking.CancelledAt = DateTime.UtcNow;
            booking.CancellationReason = req.Reason;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(booking.ToSimpleDto()));
        });

        // POST /api/v1/bookings/{id}/allocate-room
        group.MapPost("/{id:guid}/allocate-room", async (Guid id, AllocateRoomRequest req, HostelDbContext db, DevAuthContext auth, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this booking's hostel
            await hostelAuth.EnsureCanAccessBookingAsync(id);

            var booking = await db.Bookings.FindAsync(id);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            var room = await db.Rooms.FindAsync(req.RoomId);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            var userId = await auth.GetUserIdAsync();
            var tenantId = await auth.GetTenantIdAsync();
            var nights = (booking.CheckOutDate - booking.CheckInDate).Days;

            var bookingRoom = new BookingRoom
            {
                TenantId = tenantId,
                BookingId = id,
                RoomId = req.RoomId,
                GuestId = req.GuestId,
                CheckInDate = booking.CheckInDate,
                CheckOutDate = booking.CheckOutDate,
                NumberOfBeds = req.NumberOfBeds,
                RatePerNight = req.RatePerNight,
                TotalAmount = req.RatePerNight * nights,
                Status = BookingRoomStatus.Reserved,
                AllocatedAt = DateTime.UtcNow,
                AllocatedBy = userId
            };

            db.BookingRooms.Add(bookingRoom);
            room.CurrentOccupancy += req.NumberOfBeds;
            if (room.CurrentOccupancy >= room.BedCount) room.Status = RoomStatus.Occupied;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(bookingRoom.ToDto()));
        })
        .RequireAuthorization("CanAssignRooms");

        // GET /api/v1/bookings/my-bookings
        group.MapGet("/my-bookings", async (HostelDbContext db, DevAuthContext auth, [AsParameters] PaginationParams p) =>
        {
            var userId = await auth.GetUserIdAsync();
            var query = db.Bookings
                .Include(b => b.PrimaryGuest)
                .Where(b => b.RequestedById == userId)
                .OrderByDescending(b => b.CreatedAt);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(b => b.ToDto()), pagination = result.Pagination });
        });

        // POST /api/v1/bookings/public - Public guest booking (no auth required)
        group.MapPost("/public", async (PublicBookingRequest req, HostelDbContext db) =>
        {
            // Get default tenant (first active tenant)
            var tenant = await db.Tenants.FirstOrDefaultAsync(t => t.IsActive);
            if (tenant == null)
                return Results.BadRequest(ApiResponse<object>.Error("No active tenant found"));

            var tenantId = tenant.Id;

            // Get a default admin user to be the "requestor" for public bookings
            var defaultUser = await db.Users
                .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.IsActive && u.UserRoles.Any(ur =>
                    ur.Role != null && (ur.Role.Code == "SUPER_ADMIN" || ur.Role.Code == "TENANT_ADMIN" || ur.Role.Code == "HOSTEL_ADMIN")));
            if (defaultUser == null)
                return Results.BadRequest(ApiResponse<object>.Error("No admin user found for public bookings"));

            // Parse names from full name
            var nameParts = req.GuestDetails.FullName.Trim().Split(' ', 2);
            var firstName = nameParts[0];
            var lastName = nameParts.Length > 1 ? nameParts[1] : "";

            // Create or find guest by email
            var existingGuest = await db.Guests.FirstOrDefaultAsync(g => g.Email == req.GuestDetails.Email);
            Guest guest;
            if (existingGuest != null)
            {
                guest = existingGuest;
                // Update guest details
                guest.FirstName = firstName;
                guest.LastName = lastName;
                guest.Phone = req.GuestDetails.PhoneCountryCode + req.GuestDetails.PhoneNumber;
                guest.IdProofType = req.GuestDetails.IdProofType;
                guest.IdProofNumber = req.GuestDetails.IdProofNumber;
                guest.Address = req.GuestDetails.Address;
                guest.Organization = req.GuestDetails.Organization;
                guest.Designation = req.GuestDetails.Designation;
            }
            else
            {
                guest = new Guest
                {
                    TenantId = tenantId,
                    FirstName = firstName,
                    LastName = lastName,
                    Email = req.GuestDetails.Email,
                    Phone = req.GuestDetails.PhoneCountryCode + req.GuestDetails.PhoneNumber,
                    IdProofType = req.GuestDetails.IdProofType,
                    IdProofNumber = req.GuestDetails.IdProofNumber,
                    Address = req.GuestDetails.Address,
                    Organization = req.GuestDetails.Organization,
                    Designation = req.GuestDetails.Designation,
                    Country = "India"
                };
                db.Guests.Add(guest);
                await db.SaveChangesAsync();
            }

            // Parse dates and convert to UTC
            if (!DateTime.TryParse(req.CheckInDate, out var checkInLocal))
                return Results.BadRequest(ApiResponse<object>.Error("Invalid check-in date"));
            if (!DateTime.TryParse(req.CheckOutDate, out var checkOutLocal))
                return Results.BadRequest(ApiResponse<object>.Error("Invalid check-out date"));

            var checkIn = DateTime.SpecifyKind(checkInLocal, DateTimeKind.Utc);
            var checkOut = DateTime.SpecifyKind(checkOutLocal, DateTimeKind.Utc);

            // Format InvitedBy with designation and contact
            var invitedByParts = new List<string>();
            if (!string.IsNullOrWhiteSpace(req.BookingDetails.InvitedBy))
                invitedByParts.Add(req.BookingDetails.InvitedBy);
            if (!string.IsNullOrWhiteSpace(req.BookingDetails.InvitedByDesignation))
                invitedByParts.Add($"({req.BookingDetails.InvitedByDesignation})");
            if (!string.IsNullOrWhiteSpace(req.BookingDetails.InvitedByContact))
                invitedByParts.Add($"Contact: {req.BookingDetails.InvitedByContact}");
            var invitedByFormatted = string.Join(" ", invitedByParts);

            // Get workflow for Guest booking type
            var workflow = await db.ApprovalWorkflows
                .Include(w => w.Levels)
                .Where(w => w.TenantId == tenantId && w.BookingType == BookingType.Guest && w.IsActive)
                .FirstOrDefaultAsync();

            // Determine initial approval level and status
            int initialLevel = 1;
            BookingStatus initialStatus = BookingStatus.Pending;

            if (workflow != null && workflow.Levels.Any())
            {
                initialLevel = workflow.Levels.Min(l => l.LevelOrder);
                initialStatus = BookingStatus.PendingApproval;
            }

            // Create booking
            var bookingNumber = GenerateBookingNumber();
            var booking = new Booking
            {
                TenantId = tenantId,
                BookingNumber = bookingNumber,
                BookingType = BookingType.Guest,
                PrimaryGuestId = guest.Id,
                HostelId = req.HostelId,
                RequestedById = defaultUser.Id, // Set the admin as requestor for public bookings
                InvitedByUserId = defaultUser.Id, // Also set as inviter for public bookings
                Department = req.BookingDetails.Department,
                InvitedBy = invitedByFormatted,
                CheckInDate = checkIn,
                CheckOutDate = checkOut,
                Purpose = req.BookingDetails.Purpose,
                NumberOfGuests = req.BookingDetails.NumberOfGuests,
                SpecialRequirements = req.BookingDetails.SpecialRequests,
                Status = initialStatus,
                CurrentApprovalLevel = initialLevel,
                TotalAmount = req.TotalAmount,
                PaymentStatus = PaymentStatus.Pending
            };

            db.Bookings.Add(booking);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/bookings/{booking.Id}", new
            {
                success = true,
                message = "Booking submitted successfully",
                bookingNumber = bookingNumber,
                bookingId = booking.Id
            });
        });

        // GET /api/v1/bookings/public/status - Check booking status (no auth)
        group.MapGet("/public/status", async (string? email, string? bookingId, HostelDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(bookingId))
                return Results.BadRequest(ApiResponse<object>.Error("Email and booking ID are required"));

            var booking = await db.Bookings
                .Include(b => b.PrimaryGuest)
                .FirstOrDefaultAsync(b => b.BookingNumber == bookingId &&
                    b.PrimaryGuest != null && b.PrimaryGuest.Email == email);

            if (booking == null)
                return Results.NotFound(ApiResponse<object>.Error("Booking not found. Please check your email and booking number."));

            return Results.Ok(ApiResponse<object>.Ok(new
            {
                bookingNumber = booking.BookingNumber,
                status = booking.Status.ToString(),
                guestName = booking.PrimaryGuest?.FullName,
                checkInDate = booking.CheckInDate.ToString("yyyy-MM-dd"),
                checkOutDate = booking.CheckOutDate.ToString("yyyy-MM-dd"),
                numberOfGuests = booking.NumberOfGuests,
                numberOfNights = booking.NumberOfNights,
                totalAmount = booking.TotalAmount,
                paidAmount = booking.PaidAmount,
                paymentStatus = booking.PaymentStatus.ToString(),
                purpose = booking.Purpose,
                specialRequirements = booking.SpecialRequirements,
                createdAt = booking.CreatedAt.ToString("yyyy-MM-dd HH:mm")
            }));
        });

        return group;
    }

    private static string GenerateBookingNumber()
    {
        return $"BK{DateTime.UtcNow:yyyyMMdd}{Guid.NewGuid().ToString("N")[..6].ToUpper()}";
    }
}
