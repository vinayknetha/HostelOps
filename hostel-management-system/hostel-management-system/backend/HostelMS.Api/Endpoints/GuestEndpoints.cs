using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;

namespace HostelMS.Api.Endpoints;

public static class GuestEndpoints
{
    public static RouteGroupBuilder MapGuestEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/guests
        group.MapGet("/", async (HostelDbContext db, [AsParameters] PaginationParams p) =>
        {
            var query = db.Guests.AsQueryable();

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(g => g.FirstName.Contains(p.Search) ||
                    (g.LastName != null && g.LastName.Contains(p.Search)) ||
                    g.Email.Contains(p.Search) ||
                    g.Phone.Contains(p.Search));

            query = query.OrderByDescending(g => g.CreatedAt);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(g => g.ToDto()), pagination = result.Pagination });
        });

        // GET /api/v1/guests/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var guest = await db.Guests.FindAsync(id);
            return guest is null
                ? Results.NotFound(ApiResponse<object>.Error("Guest not found"))
                : Results.Ok(ApiResponse<object>.Ok(guest.ToDto()));
        });

        // POST /api/v1/guests
        group.MapPost("/", async (CreateGuestRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();

            // Check for existing guest with same email
            var existing = await db.Guests.FirstOrDefaultAsync(g => g.Email == req.Email);
            if (existing != null)
                return Results.BadRequest(ApiResponse<object>.Error("Guest with this email already exists"));

            var guest = req.ToEntity(tenantId);
            db.Guests.Add(guest);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/guests/{guest.Id}", ApiResponse<object>.Ok(guest.ToDto()));
        });

        // PUT /api/v1/guests/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateGuestRequest req, HostelDbContext db) =>
        {
            var guest = await db.Guests.FindAsync(id);
            if (guest is null) return Results.NotFound(ApiResponse<object>.Error("Guest not found"));

            if (req.FirstName != null) guest.FirstName = req.FirstName;
            if (req.LastName != null) guest.LastName = req.LastName;
            if (req.Email != null) guest.Email = req.Email;
            if (req.Phone != null) guest.Phone = req.Phone;
            if (req.AlternatePhone != null) guest.AlternatePhone = req.AlternatePhone;
            if (req.Gender != null) guest.Gender = req.Gender;
            if (req.DateOfBirth.HasValue) guest.DateOfBirth = req.DateOfBirth;
            if (req.IdProofType != null) guest.IdProofType = req.IdProofType;
            if (req.IdProofNumber != null) guest.IdProofNumber = req.IdProofNumber;
            if (req.IdProofImageUrl != null) guest.IdProofImageUrl = req.IdProofImageUrl;
            if (req.Address != null) guest.Address = req.Address;
            if (req.City != null) guest.City = req.City;
            if (req.State != null) guest.State = req.State;
            if (req.Country != null) guest.Country = req.Country;
            if (req.PinCode != null) guest.PinCode = req.PinCode;
            if (req.Organization != null) guest.Organization = req.Organization;
            if (req.Designation != null) guest.Designation = req.Designation;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(guest.ToDto()));
        });

        // DELETE /api/v1/guests/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var guest = await db.Guests.FindAsync(id);
            if (guest is null) return Results.NotFound(ApiResponse<object>.Error("Guest not found"));

            db.Guests.Remove(guest);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        // GET /api/v1/guests/search
        group.MapGet("/search", async (string q, HostelDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(q) || q.Length < 2)
                return Results.BadRequest(ApiResponse<object>.Error("Search query must be at least 2 characters"));

            var guests = await db.Guests
                .Where(g => g.FirstName.Contains(q) ||
                    (g.LastName != null && g.LastName.Contains(q)) ||
                    g.Email.Contains(q) ||
                    g.Phone.Contains(q))
                .Take(10)
                .ToListAsync();

            return Results.Ok(ApiResponse<object>.Ok(guests.Select(g => g.ToSimpleDto())));
        });

        return group;
    }
}
