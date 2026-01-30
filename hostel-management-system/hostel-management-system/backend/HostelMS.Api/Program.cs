using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Endpoints;
using HostelMS.Api.Models;

var builder = WebApplication.CreateBuilder(args);

// Database
builder.Services.AddDbContext<HostelDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"),
        npgsqlOptions =>
        {
            npgsqlOptions.EnableRetryOnFailure(
                maxRetryCount: 5,
                maxRetryDelay: TimeSpan.FromSeconds(10),
                errorCodesToAdd: null);
            npgsqlOptions.CommandTimeout(30);
        }));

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

        // Create amenities table if not exists
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS amenities (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                tenantid UUID REFERENCES tenants(tenantid),
                category VARCHAR(50) NOT NULL,
                name VARCHAR(100) NOT NULL,
                code VARCHAR(50) NOT NULL,
                description TEXT,
                icon VARCHAR(50),
                displayorder INTEGER DEFAULT 0,
                isactive BOOLEAN DEFAULT TRUE,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(code)
            );

            CREATE TABLE IF NOT EXISTS hostelamenities (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
                amenityid UUID NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
                isavailable BOOLEAN DEFAULT TRUE,
                notes TEXT,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(hostelid, amenityid)
            );

            CREATE INDEX IF NOT EXISTS idx_amenities_category ON amenities(category);
            CREATE INDEX IF NOT EXISTS idx_amenities_code ON amenities(code);
            CREATE INDEX IF NOT EXISTS idx_hostelamenities_hostelid ON hostelamenities(hostelid);
        ");

        // Create hostelgallery table for storing images
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS hostelgallery (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                tenantid UUID NOT NULL REFERENCES tenants(tenantid),
                hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
                title VARCHAR(200) NOT NULL,
                description TEXT,
                imagedata TEXT NOT NULL,
                mimetype VARCHAR(50) DEFAULT 'image/jpeg',
                filename VARCHAR(255),
                filesize BIGINT DEFAULT 0,
                displayorder INTEGER DEFAULT 0,
                isprimary BOOLEAN DEFAULT FALSE,
                isactive BOOLEAN DEFAULT TRUE,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                createdby UUID,
                updatedby UUID
            );

            CREATE INDEX IF NOT EXISTS idx_hostelgallery_hostelid ON hostelgallery(hostelid);
            CREATE INDEX IF NOT EXISTS idx_hostelgallery_isprimary ON hostelgallery(isprimary);
        ");
        Console.WriteLine("HostelGallery table created/verified");

        // Create hostelnotices table for notices & announcements
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS hostelnotices (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                tenantid UUID NOT NULL REFERENCES tenants(tenantid),
                hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
                title VARCHAR(500) NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                type VARCHAR(50) NOT NULL DEFAULT 'General',
                ispinned BOOLEAN DEFAULT FALSE,
                publishdate TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                expirydate TIMESTAMP,
                imageurl TEXT,
                isactive BOOLEAN DEFAULT TRUE,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE INDEX IF NOT EXISTS idx_hostelnotices_hostelid ON hostelnotices(hostelid);
            CREATE INDEX IF NOT EXISTS idx_hostelnotices_publishdate ON hostelnotices(publishdate DESC);
        ");
        Console.WriteLine("HostelNotices table created/verified");

        // Create hostelfloors table for floor configuration
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS hostelfloors (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                tenantid UUID NOT NULL REFERENCES tenants(tenantid),
                hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
                floornumber INTEGER NOT NULL DEFAULT 0,
                floorname VARCHAR(100) NOT NULL DEFAULT '',
                displayorder INTEGER NOT NULL DEFAULT 0,
                isactive BOOLEAN DEFAULT TRUE,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE UNIQUE INDEX IF NOT EXISTS idx_hostelfloors_hostel_floor ON hostelfloors(hostelid, floornumber);
        ");
        Console.WriteLine("HostelFloors table created/verified");

        // Add dailyrate column to rooms table if it doesn't exist
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rooms' AND column_name = 'dailyrate') THEN
                    ALTER TABLE rooms ADD COLUMN dailyrate DECIMAL(10,2);
                END IF;
            END $$;
        ");
        Console.WriteLine("Rooms dailyrate column verified");

        // Ensure hostels.imageurl column exists and is TEXT type to handle large Base64 strings
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='imageurl') THEN
                    ALTER TABLE hostels ADD COLUMN imageurl TEXT;
                END IF;
                -- Alter column type to TEXT if it's not already (to handle large Base64 strings)
                ALTER TABLE hostels ALTER COLUMN imageurl TYPE TEXT;
            EXCEPTION WHEN OTHERS THEN
                -- Ignore errors (column might already be TEXT)
                NULL;
            END $$;
        ");
        Console.WriteLine("Hostels imageurl column verified");

        // Seed amenities data
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            DECLARE
                tid UUID;
            BEGIN
                SELECT tenantid INTO tid FROM tenants LIMIT 1;
                IF tid IS NULL THEN RETURN; END IF;

                -- Room amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Room', 'Bed', 'ROOM_BED', 'bed', 1),
                (tid, 'Room', 'Mattress', 'ROOM_MATTRESS', 'mattress', 2),
                (tid, 'Room', 'Study Table', 'ROOM_STUDY_TABLE', 'table', 3),
                (tid, 'Room', 'Chair', 'ROOM_CHAIR', 'chair', 4),
                (tid, 'Room', 'Cupboard', 'ROOM_CUPBOARD', 'cabinet', 5),
                (tid, 'Room', 'Fan', 'ROOM_FAN', 'fan', 6),
                (tid, 'Room', 'Light', 'ROOM_LIGHT', 'lightbulb', 7),
                (tid, 'Room', 'Power Socket', 'ROOM_POWER_SOCKET', 'plug', 8)
                ON CONFLICT (code) DO NOTHING;

                -- Common amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Common', 'TV Room', 'COMMON_TV_ROOM', 'tv', 1),
                (tid, 'Common', 'Reading Room', 'COMMON_READING_ROOM', 'book-open', 2),
                (tid, 'Common', 'Common Room', 'COMMON_COMMON_ROOM', 'users', 3),
                (tid, 'Common', 'Newspaper', 'COMMON_NEWSPAPER', 'newspaper', 4),
                (tid, 'Common', 'Water Cooler', 'COMMON_WATER_COOLER', 'droplet', 5),
                (tid, 'Common', 'Washing Machine', 'COMMON_WASHING_MACHINE', 'washing-machine', 6)
                ON CONFLICT (code) DO NOTHING;

                -- Sports amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Sports', 'Indoor Games', 'SPORTS_INDOOR_GAMES', 'gamepad', 1),
                (tid, 'Sports', 'Badminton Court', 'SPORTS_BADMINTON', 'activity', 2),
                (tid, 'Sports', 'Table Tennis', 'SPORTS_TABLE_TENNIS', 'table-tennis', 3),
                (tid, 'Sports', 'Carrom', 'SPORTS_CARROM', 'square', 4),
                (tid, 'Sports', 'Chess', 'SPORTS_CHESS', 'crown', 5),
                (tid, 'Sports', 'Gym', 'SPORTS_GYM', 'dumbbell', 6)
                ON CONFLICT (code) DO NOTHING;

                -- Food amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Food', 'Mess', 'FOOD_MESS', 'utensils', 1),
                (tid, 'Food', 'Canteen', 'FOOD_CANTEEN', 'coffee', 2),
                (tid, 'Food', 'Night Canteen', 'FOOD_NIGHT_CANTEEN', 'moon', 3),
                (tid, 'Food', 'Water Purifier', 'FOOD_WATER_PURIFIER', 'droplets', 4),
                (tid, 'Food', 'Microwave', 'FOOD_MICROWAVE', 'microwave', 5)
                ON CONFLICT (code) DO NOTHING;

                -- Security amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Security', 'CCTV', 'SECURITY_CCTV', 'video', 1),
                (tid, 'Security', '24/7 Security', 'SECURITY_247', 'shield', 2),
                (tid, 'Security', 'Biometric Entry', 'SECURITY_BIOMETRIC', 'fingerprint', 3),
                (tid, 'Security', 'Fire Extinguisher', 'SECURITY_FIRE_EXTINGUISHER', 'flame', 4),
                (tid, 'Security', 'Emergency Exit', 'SECURITY_EMERGENCY_EXIT', 'door-open', 5)
                ON CONFLICT (code) DO NOTHING;

                -- Technology amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Technology', 'WiFi', 'TECH_WIFI', 'wifi', 1),
                (tid, 'Technology', 'LAN Connection', 'TECH_LAN', 'cable', 2),
                (tid, 'Technology', 'Computer Lab', 'TECH_COMPUTER_LAB', 'monitor', 3),
                (tid, 'Technology', 'Printer', 'TECH_PRINTER', 'printer', 4)
                ON CONFLICT (code) DO NOTHING;

                -- Health amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Health', 'First Aid', 'HEALTH_FIRST_AID', 'heart-pulse', 1),
                (tid, 'Health', 'Sick Room', 'HEALTH_SICK_ROOM', 'bed', 2),
                (tid, 'Health', 'Ambulance Access', 'HEALTH_AMBULANCE', 'ambulance', 3),
                (tid, 'Health', 'Doctor on Call', 'HEALTH_DOCTOR', 'stethoscope', 4)
                ON CONFLICT (code) DO NOTHING;

                -- Services amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Services', 'Laundry', 'SERVICES_LAUNDRY', 'shirt', 1),
                (tid, 'Services', 'Ironing', 'SERVICES_IRONING', 'iron', 2),
                (tid, 'Services', 'Housekeeping', 'SERVICES_HOUSEKEEPING', 'sparkles', 3),
                (tid, 'Services', 'Maintenance', 'SERVICES_MAINTENANCE', 'wrench', 4)
                ON CONFLICT (code) DO NOTHING;

                -- Outdoor amenities
                INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
                (tid, 'Outdoor', 'Garden', 'OUTDOOR_GARDEN', 'flower', 1),
                (tid, 'Outdoor', 'Parking', 'OUTDOOR_PARKING', 'car', 2),
                (tid, 'Outdoor', 'Cycle Stand', 'OUTDOOR_CYCLE_STAND', 'bike', 3),
                (tid, 'Outdoor', 'Lawn', 'OUTDOOR_LAWN', 'trees', 4)
                ON CONFLICT (code) DO NOTHING;
            END $$;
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
api.MapAmenityEndpoints();  // Amenities endpoints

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
