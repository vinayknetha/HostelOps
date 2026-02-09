using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;

namespace HostelMS.Api.Services;

/// <summary>
/// Handles database schema migrations and seed data.
/// Extracted from Program.cs for maintainability.
/// </summary>
public static class DatabaseMigrationService
{
    public static async Task RunMigrationsAsync(HostelDbContext db)
    {
        await AddMissingBookingColumns(db);
        await SeedBookingDefaults(db);
        await AddApprovalLevelColumns(db);
        await SeedSystemRoles(db);
        await SeedDefaultWorkflows(db);
        await SeedWorkflowLevels(db);
        await SeedSuperAdminRoles(db);
        await MigrateRoleCodes(db);
        await CreateAmenitiesTables(db);
        await CreateHostelGalleryTable(db);
        await CreateHostelNoticesTable(db);
        await CreateHostelFloorsTable(db);
        await AddRoomsDailyRateColumn(db);
        await EnsureHostelsImageUrlColumn(db);
        await AddHostelsCampusColumns(db);
        await SeedAmenitiesData(db);
        await RemoveSuperAdminFromTenantAdmin(db);
        await HostelDataSeedService.SeedAsync(db);

        Console.WriteLine("Database schema updated, roles seeded, duplicates removed");
    }

    private static async Task AddMissingBookingColumns(HostelDbContext db)
    {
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
    }

    private static async Task SeedBookingDefaults(HostelDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync(@"
            UPDATE bookings
            SET
                department = 'Computer Science & Engineering',
                invitedby = 'Prof. Anand Sharma (Professor, CSE Department)'
            WHERE (department IS NULL OR department = '')
              AND (invitedby IS NULL OR invitedby = '');
        ");
    }

    private static async Task AddApprovalLevelColumns(HostelDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'approvallevels' AND column_name = 'approverrolecode') THEN
                    ALTER TABLE approvallevels ADD COLUMN approverrolecode VARCHAR(50);
                END IF;
            END $$;
        ");
    }

    private static async Task SeedSystemRoles(HostelDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync(@"
            INSERT INTO roles (roleid, tenantid, rolecode, rolename, description, issystemrole, createdat)
            SELECT gen_random_uuid(), t.tenantid, r.code, r.name, r.description, true, NOW()
            FROM tenants t
            CROSS JOIN (VALUES
                ('HOSTEL_ADMIN', 'Hostel Administrator', 'Full hostel management and final approvals'),
                ('WARDEN', 'Warden', 'Approve bookings and manage rooms'),
                ('CONVENER', 'Convener', 'Campus-level convener overseeing wardens'),
                ('CARETAKER', 'Caretaker', 'Day-to-day hostel operations'),
                ('STAFF', 'Staff', 'General hostel staff'),
                ('DEPT_HEAD', 'Department Head', 'Department level authority')
            ) AS r(code, name, description)
            WHERE NOT EXISTS (
                SELECT 1 FROM roles WHERE tenantid = t.tenantid AND rolecode = r.code
            );
        ");
    }

    private static async Task SeedDefaultWorkflows(HostelDbContext db)
    {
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
    }

    private static async Task SeedWorkflowLevels(HostelDbContext db)
    {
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
    }

    private static async Task SeedSuperAdminRoles(HostelDbContext db)
    {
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
    }

    private static async Task MigrateRoleCodes(HostelDbContext db)
    {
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
    }

    private static async Task CreateAmenitiesTables(HostelDbContext db)
    {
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
    }

    private static async Task CreateHostelGalleryTable(HostelDbContext db)
    {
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
    }

    private static async Task CreateHostelNoticesTable(HostelDbContext db)
    {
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
    }

    private static async Task CreateHostelFloorsTable(HostelDbContext db)
    {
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
    }

    private static async Task AddRoomsDailyRateColumn(HostelDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'rooms' AND column_name = 'dailyrate') THEN
                    ALTER TABLE rooms ADD COLUMN dailyrate DECIMAL(10,2);
                END IF;
            END $$;
        ");
        Console.WriteLine("Rooms dailyrate column verified");
    }

    private static async Task EnsureHostelsImageUrlColumn(HostelDbContext db)
    {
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
    }

    private static async Task AddHostelsCampusColumns(HostelDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync(@"
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='campus') THEN
                    ALTER TABLE hostels ADD COLUMN campus VARCHAR(50);
                END IF;
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='convener_id') THEN
                    ALTER TABLE hostels ADD COLUMN convener_id UUID REFERENCES users(userid) ON DELETE SET NULL;
                END IF;
            END $$;
        ");
        Console.WriteLine("Hostels campus + convener_id columns verified");
    }

    private static async Task SeedAmenitiesData(HostelDbContext db)
    {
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
    }

    /// <summary>
    /// Ensures admin@nitc.ac.in only has TENANT_ADMIN, not SUPER_ADMIN.
    /// SUPER_ADMIN should only belong to dedicated superadmin accounts.
    /// </summary>
    private static async Task RemoveSuperAdminFromTenantAdmin(HostelDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync(@"
            DELETE FROM userroles
            WHERE userid IN (SELECT userid FROM users WHERE LOWER(email) = 'admin@nitc.ac.in')
            AND roleid IN (SELECT roleid FROM roles WHERE rolecode = 'SUPER_ADMIN');
        ");
    }
}
