using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class PaymentEndpoints
{
    public static RouteGroupBuilder MapPaymentEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/payments
        group.MapGet("/", async (HostelDbContext db, [AsParameters] PaginationParams p, Guid? bookingId) =>
        {
            var query = db.Payments
                .Include(p => p.Booking)
                .AsQueryable();

            if (bookingId.HasValue)
                query = query.Where(p => p.BookingId == bookingId);

            query = query.OrderByDescending(p => p.InitiatedAt);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(p => p.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/payments/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var payment = await db.Payments
                .Include(p => p.Booking)
                .FirstOrDefaultAsync(p => p.Id == id);

            return payment is null
                ? Results.NotFound(ApiResponse<object>.Error("Payment not found"))
                : Results.Ok(ApiResponse<object>.Ok(payment.ToDto()));
        });

        // POST /api/v1/payments/initiate
        group.MapPost("/initiate", async (InitiatePaymentRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var booking = await db.Bookings.FindAsync(req.BookingId);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            var tenantId = await auth.GetTenantIdAsync();

            var payment = new Payment
            {
                TenantId = tenantId,
                BookingId = req.BookingId,
                PaymentNumber = GeneratePaymentNumber(),
                Amount = req.Amount,
                PaymentMethod = req.PaymentMethod,
                PaymentType = req.PaymentType,
                TransactionStatus = TransactionStatus.Initiated,
                InitiatedAt = DateTime.UtcNow
            };

            db.Payments.Add(payment);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/payments/{payment.Id}", ApiResponse<object>.Ok(payment.ToDto()));
        });

        // POST /api/v1/payments/verify
        group.MapPost("/verify", async (VerifyPaymentRequest req, HostelDbContext db) =>
        {
            var payment = await db.Payments
                .Include(p => p.Booking)
                .FirstOrDefaultAsync(p => p.GatewayOrderId == req.GatewayOrderId);

            if (payment is null) return Results.NotFound(ApiResponse<object>.Error("Payment not found"));

            payment.GatewayTransactionId = req.GatewayTransactionId;
            payment.GatewaySignature = req.GatewaySignature;
            payment.TransactionStatus = TransactionStatus.Success;
            payment.CompletedAt = DateTime.UtcNow;

            // Update booking payment status
            if (payment.Booking != null)
            {
                payment.Booking.PaidAmount += payment.Amount;
                if (payment.Booking.PaidAmount >= (payment.Booking.TotalAmount ?? 0))
                {
                    payment.Booking.PaymentStatus = PaymentStatus.Completed;
                    payment.Booking.PaymentCompletedAt = DateTime.UtcNow;
                    payment.Booking.Status = BookingStatus.Confirmed;
                }
                else
                {
                    payment.Booking.PaymentStatus = PaymentStatus.Partial;
                }
            }

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(payment.ToDto()));
        });

        // POST /api/v1/payments/offline
        group.MapPost("/offline", async (RecordOfflinePaymentRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var booking = await db.Bookings.FindAsync(req.BookingId);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            var tenantId = await auth.GetTenantIdAsync();

            var payment = new Payment
            {
                TenantId = tenantId,
                BookingId = req.BookingId,
                PaymentNumber = GeneratePaymentNumber(),
                Amount = req.Amount,
                PaymentMethod = req.PaymentMethod,
                PaymentType = PaymentType.Full,
                TransactionStatus = TransactionStatus.Success,
                ReceiptNumber = req.ReceiptNumber,
                InitiatedAt = DateTime.UtcNow,
                CompletedAt = DateTime.UtcNow
            };

            db.Payments.Add(payment);

            // Update booking payment status
            booking.PaidAmount += req.Amount;
            if (booking.PaidAmount >= (booking.TotalAmount ?? 0))
            {
                booking.PaymentStatus = PaymentStatus.Completed;
                booking.PaymentCompletedAt = DateTime.UtcNow;
                booking.Status = BookingStatus.Confirmed;
            }
            else
            {
                booking.PaymentStatus = PaymentStatus.Partial;
            }

            await db.SaveChangesAsync();
            return Results.Created($"/api/v1/payments/{payment.Id}", ApiResponse<object>.Ok(payment.ToDto()));
        });

        // POST /api/v1/payments/link
        group.MapPost("/link", async (CreatePaymentLinkRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var booking = await db.Bookings.FindAsync(req.BookingId);
            if (booking is null) return Results.NotFound(ApiResponse<object>.Error("Booking not found"));

            var tenantId = await auth.GetTenantIdAsync();

            var paymentLink = new PaymentLink
            {
                TenantId = tenantId,
                BookingId = req.BookingId,
                LinkToken = Guid.NewGuid().ToString("N"),
                Amount = req.Amount,
                Description = req.Description,
                RecipientEmail = req.RecipientEmail,
                RecipientPhone = req.RecipientPhone,
                ExpiresAt = DateTime.UtcNow.AddHours(req.ExpiryHours)
            };

            db.PaymentLinks.Add(paymentLink);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/payments/link/{paymentLink.Id}", ApiResponse<object>.Ok(new
            {
                paymentLink.Id,
                paymentLink.LinkToken,
                paymentLink.Amount,
                paymentLink.ExpiresAt,
                payUrl = $"/pay/{paymentLink.LinkToken}"
            }));
        });

        // GET /api/v1/payments/receipts/{bookingId}
        group.MapGet("/receipts/{bookingId:guid}", async (Guid bookingId, HostelDbContext db) =>
        {
            var payments = await db.Payments
                .Where(p => p.BookingId == bookingId && p.TransactionStatus == TransactionStatus.Success)
                .OrderByDescending(p => p.CompletedAt)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(payments.Select(p => p.ToDto())));
        });

        return group;
    }

    private static string GeneratePaymentNumber()
    {
        return $"PAY{DateTime.UtcNow:yyyyMMdd}{Guid.NewGuid().ToString("N")[..6].ToUpper()}";
    }
}
