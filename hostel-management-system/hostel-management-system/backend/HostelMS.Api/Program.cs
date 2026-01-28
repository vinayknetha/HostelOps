using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Endpoints;
using HostelMS.Api.Models;

var builder = WebApplication.CreateBuilder(args);

// Database
builder.Services.AddDbContext<HostelDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// Dev Auth Context (fetches real user from DB, bypasses password validation)
builder.Services.AddScoped<DevAuthContext>();

// CORS - allow configured origins
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>())
          .AllowAnyMethod()
          .AllowAnyHeader()
          .AllowCredentials()));

// Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new() { Title = "HostelMS API", Version = "v1" });
});

// JSON settings
builder.Services.ConfigureHttpJsonOptions(opt =>
{
    opt.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    opt.SerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    opt.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

var app = builder.Build();

// Run database migrations for missing columns
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<HostelDbContext>();
    try
    {
        // Add missing columns to bookings table if they don't exist
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'department') THEN
                    ALTER TABLE bookings ADD COLUMN department VARCHAR(200);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'invitedby') THEN
                    ALTER TABLE bookings ADD COLUMN invitedby VARCHAR(500);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'bookings' AND column_name = 'internalnotes') THEN
                    ALTER TABLE bookings ADD COLUMN internalnotes TEXT;
                END IF;
            END $$;
        ");

        // Seed data for existing bookings that have empty invitedby/department
        await db.Database.ExecuteSqlRawAsync(@"
            UPDATE bookings
            SET
                department = 'Computer Science & Engineering',
                invitedby = 'Prof. Anand Sharma (Professor, CSE Department)'
            WHERE (department IS NULL OR department = '')
              AND (invitedby IS NULL OR invitedby = '');
        ");

        // Add approverrolecode column to approvallevels if it doesn't exist
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'approvallevels' AND column_name = 'approverrolecode') THEN
                    ALTER TABLE approvallevels ADD COLUMN approverrolecode VARCHAR(50);
                END IF;
            END $$;
        ");

        // Seed system roles for each tenant
        await db.Database.ExecuteSqlRawAsync(@"
            INSERT INTO roles (roleid, tenantid, rolecode, rolename, description, issystemrole, createdat)
            SELECT gen_random_uuid(), t.tenantid, r.code, r.name, r.description, true, NOW()
            FROM tenants t
            CROSS JOIN (VALUES
                ('HOSTEL_ADMIN', 'Hostel Administrator', 'Full hostel management and final approvals'),
                ('WARDEN', 'Warden', 'Approve bookings and manage rooms'),
                ('CARETAKER', 'Caretaker', 'Day-to-day hostel operations'),
                ('STAFF', 'Staff', 'General hostel staff'),
                ('DEPT_HEAD', 'Department Head', 'Department level authority')
            ) AS r(code, name, description)
            WHERE NOT EXISTS (
                SELECT 1 FROM roles WHERE tenantid = t.tenantid AND rolecode = r.code
            );
        ");

        // Seed default 'Guest Booking' workflow for tenants without one
        await db.Database.ExecuteSqlRawAsync(@"
            INSERT INTO approvalworkflows (workflowid, tenantid, workflowname, bookingtype, description, isactive, createdat)
            SELECT gen_random_uuid(), t.tenantid, 'Guest Booking Approval', 'Guest',
                   'Default 3-level approval for guest bookings', true, NOW()
            FROM tenants t
            WHERE NOT EXISTS (
                SELECT 1 FROM approvalworkflows
                WHERE tenantid = t.tenantid AND bookingtype = 'Guest'
            );
        ");

        // Add levels to the default workflow for workflows that have none
        await db.Database.ExecuteSqlRawAsync(@"
            INSERT INTO approvallevels (levelid, workflowid, levelorder, levelname, approverrolecode, escalationhours, isrequired, createdat)
            SELECT gen_random_uuid(), w.workflowid, l.levelorder, l.levelname, l.rolecode, l.hours, true, NOW()
            FROM approvalworkflows w
            CROSS JOIN (VALUES
                (1, 'Department Verification', 'DEPT_HEAD', 48),
                (2, 'Warden Approval', 'WARDEN', 24),
                (3, 'Admin Confirmation', 'HOSTEL_ADMIN', 24)
            ) AS l(levelorder, levelname, rolecode, hours)
            WHERE w.workflowname = 'Guest Booking Approval'
            AND NOT EXISTS (
                SELECT 1 FROM approvallevels WHERE workflowid = w.workflowid
            );
        ");

        // Ensure SUPER_ADMIN and TENANT_ADMIN roles exist for all tenants (needed for migration)
        await db.Database.ExecuteSqlRawAsync(@"
            INSERT INTO roles (roleid, tenantid, rolecode, rolename, description, issystemrole, createdat)
            SELECT gen_random_uuid(), t.tenantid, r.code, r.name, r.description, true, NOW()
            FROM tenants t
            CROSS JOIN (VALUES
                ('SUPER_ADMIN', 'Super Administrator', 'Full system access across all tenants'),
                ('TENANT_ADMIN', 'Tenant Administrator', 'Full administration within tenant')
            ) AS r(code, name, description)
            WHERE NOT EXISTS (
                SELECT 1 FROM roles WHERE tenantid = t.tenantid AND rolecode = r.code
            );
        ");

        // Migrate user role assignments from duplicate codes to standard SCREAMING_SNAKE_CASE codes
        // Then remove the duplicate role codes
        await db.Database.ExecuteSqlRawAsync(@"
            -- Update userroles to point to underscore versions
            UPDATE userroles ur
            SET roleid = new_role.roleid
            FROM roles old_role, roles new_role
            WHERE ur.roleid = old_role.roleid
            AND old_role.rolecode = 'HOSTELADMIN'
            AND new_role.rolecode = 'HOSTEL_ADMIN'
            AND old_role.tenantid = new_role.tenantid;

            UPDATE userroles ur
            SET roleid = new_role.roleid
            FROM roles old_role, roles new_role
            WHERE ur.roleid = old_role.roleid
            AND old_role.rolecode = 'DEPTHEAD'
            AND new_role.rolecode = 'DEPT_HEAD'
            AND old_role.tenantid = new_role.tenantid;

            UPDATE userroles ur
            SET roleid = new_role.roleid
            FROM roles old_role, roles new_role
            WHERE ur.roleid = old_role.roleid
            AND old_role.rolecode = 'SUPERADMIN'
            AND new_role.rolecode = 'SUPER_ADMIN'
            AND old_role.tenantid = new_role.tenantid;

            UPDATE userroles ur
            SET roleid = new_role.roleid
            FROM roles old_role, roles new_role
            WHERE ur.roleid = old_role.roleid
            AND old_role.rolecode = 'TENANTADMIN'
            AND new_role.rolecode = 'TENANT_ADMIN'
            AND old_role.tenantid = new_role.tenantid;

            -- Update approvallevels to use underscore versions
            UPDATE approvallevels al
            SET approverroleid = new_role.roleid
            FROM roles old_role, roles new_role
            WHERE al.approverroleid = old_role.roleid
            AND old_role.rolecode IN ('HOSTELADMIN', 'DEPTHEAD', 'SUPERADMIN', 'TENANTADMIN')
            AND new_role.rolecode = CASE old_role.rolecode
                WHEN 'HOSTELADMIN' THEN 'HOSTEL_ADMIN'
                WHEN 'DEPTHEAD' THEN 'DEPT_HEAD'
                WHEN 'SUPERADMIN' THEN 'SUPER_ADMIN'
                WHEN 'TENANTADMIN' THEN 'TENANT_ADMIN'
            END
            AND old_role.tenantid = new_role.tenantid;

            -- Now safe to delete the duplicate roles
            DELETE FROM roles WHERE rolecode IN ('HOSTELADMIN', 'DEPTHEAD', 'SUPERADMIN', 'TENANTADMIN');
        ");

        Console.WriteLine("Database schema updated, roles seeded, duplicates removed");
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Schema migration warning: {ex.Message}");
    }
}

app.UseCors();
app.UseSwagger();
app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "HostelMS API v1"));

// Global error handler
app.Use(async (ctx, next) =>
{
    try
    {
        await next();
    }
    catch (Exception ex)
    {
        ctx.Response.StatusCode = 500;
        var errorMsg = ex.InnerException?.Message ?? ex.Message;
        Console.WriteLine($"ERROR: {ex}");
        await ctx.Response.WriteAsJsonAsync(ApiResponse<object>.Error(errorMsg));
    }
});

// Map all endpoints
var api = app.MapGroup("/api/v1");
api.MapGroup("/auth").MapAuthEndpoints();
api.MapGroup("/bookings").MapBookingEndpoints();
api.MapGroup("/rooms").MapRoomEndpoints();
api.MapGroup("/guests").MapGuestEndpoints();
api.MapGroup("/hostels").MapHostelEndpoints();
api.MapGroup("/payments").MapPaymentEndpoints();
api.MapGroup("/approvals").MapApprovalEndpoints();
api.MapGroup("/notifications").MapNotificationEndpoints();
api.MapGroup("/notification-templates").MapNotificationTemplateEndpoints();
api.MapGroup("/reports").MapReportEndpoints();
api.MapGroup("/users").MapUserEndpoints();
api.MapGroup("/dashboard").MapDashboardEndpoints();
api.MapGroup("/superadmin").MapSuperAdminEndpoints();
api.MapGroup("/config").MapWorkflowConfigEndpoints();

// Public endpoints (no auth required)
var publicApi = api.MapGroup("/public");

// Demo bookings for testing
publicApi.MapGet("/demo-bookings", async (HostelDbContext db) =>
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

publicApi.MapGet("/booking-status", async (string? email, string? bookingId, HostelDbContext db) =>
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

app.MapGet("/health", () => Results.Ok(new { status = "healthy", timestamp = DateTime.UtcNow }));

app.Run();
