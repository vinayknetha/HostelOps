using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;

namespace HostelMS.Api.Services;

/// <summary>
/// Seeds real NITC hostel data: hostels, room types, rooms, wardens, caretakers
/// sourced from the official Hostel-details.xlsx spreadsheet.
/// All operations are idempotent (safe to re-run).
///
/// DB Column Name Reference (differs from C# entity properties):
///   hostels:    hostelid, hostelcode, hostelname, hosteltype, wardenid, caretakerid
///   roomtypes:  roomtypeid, typecode, typename, defaulttariff
///   rooms:      roomid, floornumber, blockname
///   users:      userid, phone
///   userroles:  userroleid, userid, roleid
///   roles:      roleid, rolecode, rolename
/// </summary>
public static class HostelDataSeedService
{
    public static async Task SeedAsync(HostelDbContext db)
    {
        // Always clean up test hostels regardless of seed state
        await DeleteTestHostels(db);

        // Always remove non-essential users (keep wardens + conveners + admins)
        await PruneNonEssentialUsers(db);

        // Always ensure warden profile images are set
        await SeedWardenProfileImages(db);

        // Always ensure hostel-warden junction table is populated
        var tenantIdForWardens = await GetNitcTenantId(db);
        if (tenantIdForWardens != Guid.Empty)
        {
            await SeedHostelWardens(db, tenantIdForWardens);
        }

        // Always ensure convener role + users exist (even after initial seed)
        var tenantIdForConveners = await GetNitcTenantId(db);
        if (tenantIdForConveners != Guid.Empty)
        {
            await SeedConveners(db, tenantIdForConveners);
            await SetHostelCampusAndConveners(db, tenantIdForConveners);
        }

        // Always ensure caretakers exist and are assigned (even after initial seed)
        var tenantIdForCaretakers = await GetNitcTenantId(db);
        if (tenantIdForCaretakers != Guid.Empty)
        {
            await SeedCaretakers(db, tenantIdForCaretakers);
            await AssignStaffToHostels(db, tenantIdForCaretakers);
        }

        // Check if rooms have actually been seeded (not just the hostel record)
        // F-HOSTEL having rooms means the full seed completed successfully
        var fHostel = await db.Hostels.FirstOrDefaultAsync(h => h.Code == "F-HOSTEL");
        if (fHostel != null)
        {
            var fRoomCount = await db.Rooms.CountAsync(r => r.HostelId == fHostel.Id);
            if (fRoomCount > 100)
            {
                Console.WriteLine("[HostelSeed] Real hostel data already seeded, skipping.");
                return;
            }
        }

        Console.WriteLine("[HostelSeed] Seeding real NITC hostel data...");

        var tenantId = await GetNitcTenantId(db);
        if (tenantId == Guid.Empty)
        {
            Console.WriteLine("[HostelSeed] NITC tenant not found, skipping.");
            return;
        }

        await SeedRoomTypes(db, tenantId);
        await UpdateExistingHostels(db, tenantId);
        await AddMissingHostels(db, tenantId);
        await SeedWardens(db, tenantId);
        await SeedRooms(db, tenantId);
        await SeedHostelFloors(db, tenantId);

        Console.WriteLine("[HostelSeed] Real NITC hostel data seeded successfully!");
    }

    private static async Task<Guid> GetNitcTenantId(HostelDbContext db)
    {
        var tenant = await db.Tenants.FirstOrDefaultAsync(t => t.Code == "NITC");
        return tenant?.Id ?? Guid.Empty;
    }

    // ===================================================================
    // ROOM TYPES
    // ===================================================================
    private static async Task SeedRoomTypes(HostelDbContext db, Guid tenantId)
    {
        var types = new (string code, string name, string desc, int occ, decimal price)[]
        {
            ("SINGLE",      "Single Room",           "Single occupancy room for one student",              1, 50m),
            ("DOUBLE",      "Double Room",           "Double occupancy room for two students",             2, 75m),
            ("TRIPLE",      "Triple Room",           "Triple occupancy room for three students",           3, 100m),
            ("FOUR-SEATED", "Four Seated Room",      "Four occupancy room for four students",              4, 120m),
            ("ATTACHED",    "Attached Bathroom",     "Room with attached private bathroom (Non-AC)",       1, 200m),
            ("ATTACHED-AC", "Attached AC Room",      "Room with attached bathroom and air conditioning",   1, 500m),
            ("GUEST",       "Guest Room",            "Guest room with attached bathroom",                  2, 300m),
            ("GUEST-AC",    "Guest AC Room",         "Air-conditioned guest room with attached bathroom",  2, 800m),
            ("WARDEN",      "Warden Room",           "Reserved room for hostel warden",                    1, 0m),
            ("SPECIAL",     "Special / Office Room", "Office, store, common room, sick room, etc.",        0, 0m),
        };

        foreach (var (code, name, desc, occ, price) in types)
        {
            await db.Database.ExecuteSqlRawAsync($@"
                INSERT INTO roomtypes (roomtypeid, tenantid, typecode, typename, description, maxoccupancy, defaulttariff, isactive, createdat)
                SELECT gen_random_uuid(), '{tenantId}', '{code}', '{name}', '{desc}', {occ}, {price}, true, NOW()
                WHERE NOT EXISTS (SELECT 1 FROM roomtypes WHERE tenantid = '{tenantId}' AND typecode = '{code}');
            ");
        }
        Console.WriteLine("  [HostelSeed] Room types seeded");
    }

    // ===================================================================
    // UPDATE EXISTING HOSTELS
    // ===================================================================
    private static async Task UpdateExistingHostels(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();

        // G Hostel (code GH in DB) — Central Campus Boys, 229 rooms
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET
                hostelname = 'G Hostel', hosteltype = 1, totalrooms = 229, totalbeds = 236,
                description = 'Central Campus boys hostel. 4 floors (GF:44, 1F:70, 2F:72, 3F:43). 229 rooms: 213 student + 16 special. Facilities: WiFi, water purifier, CCTV, gym, common room.',
                contactemail = 'ghostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'GH';
        ");

        // A Hostel — 141 rooms, 3 floors
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 141, totalbeds = 344,
                description = 'Central Campus boys hostel (1960s REC era + 2004 extension). 3 floors (GF:48, 1F:47, 2F:46). 141 rooms: triple, double, attached. Capacity ~344 beds.',
                contactemail = 'warden_ahostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'A-HOSTEL';
        ");

        // B Hostel — 141 rooms, 3 floors
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 141, totalbeds = 359,
                description = 'Central Campus boys hostel. 3 floors (GF:48, 1F:47, 2F:45). 141 rooms: 113 triple, 5 double, 3 attached. Common: water purifier, geyser, washing machine, CCTV, gym.',
                contactemail = 'warden_bhostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'B-HOSTEL';
        ");

        // C Hostel — 141 rooms, 3 floors
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 141, totalbeds = 350,
                description = 'Central Campus boys hostel. 3 floors. 141 rooms: 110 triple, 5 double, 4 attached. Common: water purifier, washing machine, CCTV, basketball ground.',
                contactemail = 'warden_chostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'C-HOSTEL';
        ");

        // D Hostel — 190 rooms, 3 floors
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 190, totalbeds = 171,
                description = 'Central Campus boys hostel. 3 floors (GF:60, 1F:66, 2F:64). 190 rooms: single + attached. 171 student beds. Common: water purifier, geyser, CCTV, common room.',
                contactemail = 'warden_dhostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'D-HOSTEL';
        ");

        // E Hostel — 189 rooms, 3 floors
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 189, totalbeds = 172,
                description = 'Central Campus boys hostel. 3 floors (GF:57, 1F:66, 2F:66). 189 rooms: single + attached. 172 student beds. Common: water purifier, CCTV, lift, common room.',
                contactemail = 'warden_ehostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'E-HOSTEL';
        ");

        // PG-I — 170 rooms, 3 floors
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 170, totalbeds = 170,
                description = 'Central Campus PG hostel. 3 floors. 170 rooms: 157 single, 1 attached. Common: water purifier, geyser, housekeeping.',
                contactemail = 'warden_pg1hostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'PG-I';
        ");

        // PG-II — 129 rooms, 3 floors
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 129, totalbeds = 129,
                description = 'Central Campus PG hostel. 3 floors. 129 rooms: 116 single, 2 attached AC, 3 attached non-AC. Common: water purifier, geyser, common room.',
                contactemail = 'warden_pg2hostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'PG-II';
        ");

        // MBH-1 — 435 rooms, 8 floors, 3 buildings (B1:149, B2:145, B3:141)
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 435, totalbeds = 435,
                description = 'West Campus MHB-I. 3 buildings (B1:149, B2:145, B3:141), 8 floors each. 435 single rooms with shared bathroom. Common: LAN, water purifier, geyser, CCTV, lift, gym, laundry.',
                contactemail = 'warden_mhb1@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'MBH-1';
        ");

        // MBH-2 — 1602 rooms, 7 buildings A-G, all double
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 1602, totalbeds = 3204,
                description = 'West Campus MHB-II. 7 blocks (A:590, B:112, C:96, D:190, E:96, F:96, G:422). All double occupancy. Common: WiFi, CCTV, gym, study room, TV room, indoor sports.',
                contactemail = 'warden_mhb2@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'MBH-2';
        ");

        // LH — 345 rooms, 5 blocks (B1:44, B2:74, B3:172, B4:48, REC:7)
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 345, totalbeds = 518,
                description = 'West Campus ladies hostel. 4 blocks + recreation (B1:44, B2:74, B3:172, B4:48, REC:7). 345 rooms: mixed single/double/four-seated. Guest rooms, library, gym.',
                contactemail = 'warden_lhhostel@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'LH';
        ");

        // MHL — 516 rooms (494 student + 22 special), 9 floors, double
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET totalrooms = 516, totalbeds = 1018,
                description = 'West Campus mega ladies hostel (MLH). 9 floors (GF:40, 1F:62..8F:16). 494 double student rooms + 22 special. 1018 beds. Common: WiFi, water purifier, recreation, CCTV, lift, 2 mess halls.',
                contactemail = 'warden_mhl@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'MHL';
        ");

        // GHL → Guest Hostel
        await db.Database.ExecuteSqlRawAsync($@"
            UPDATE hostels SET
                hostelname = 'Guest Hostel (GHL)', hosteltype = 3, totalrooms = 50, totalbeds = 100,
                description = 'Central Campus guest hostel. Temporary accommodation for guests and visitors.',
                contactemail = 'warden_ghl@nitc.ac.in'
            WHERE tenantid = '{tid}' AND hostelcode = 'GHL';
        ");

        Console.WriteLine("  [HostelSeed] Existing hostels updated with real data");
    }

    // ===================================================================
    // ADD MISSING HOSTELS
    // ===================================================================
    private static async Task AddMissingHostels(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();

        // F Hostel: 2 buildings (F1:104, F2:106), 3 floors each, 210 rooms
        await db.Database.ExecuteSqlRawAsync($@"
            INSERT INTO hostels (hostelid, tenantid, hostelcode, hostelname, hosteltype, description, address, totalrooms, totalbeds, contactphone, contactemail, isactive, createdat)
            SELECT gen_random_uuid(), '{tid}', 'F-HOSTEL', 'F Hostel', 1,
                'Central Campus boys hostel. 2 buildings (F1:104, F2:106), 3 floors each. 210 rooms (mostly single). Common: WiFi, water purifier, CCTV, security, incinerator.',
                'NIT Campus, Kozhikode', 210, 205, '0495-2286210', 'warden_fhostel@nitc.ac.in', true, NOW()
            WHERE NOT EXISTS (SELECT 1 FROM hostels WHERE tenantid = '{tid}' AND hostelcode = 'F-HOSTEL');
        ");

        // MBA Hostel: 4 buildings (Entrance:19, A:64, B:64, C:72), 219 rooms
        await db.Database.ExecuteSqlRawAsync($@"
            INSERT INTO hostels (hostelid, tenantid, hostelcode, hostelname, hosteltype, description, address, totalrooms, totalbeds, contactphone, contactemail, isactive, createdat)
            SELECT gen_random_uuid(), '{tid}', 'MBA-HOSTEL', 'MBA Hostel', 2,
                'West Campus ladies hostel. 4 buildings (Entrance:19, A:64, B:64, C:72). 219 rooms: double + single (intl). A Block 4F = International Hostel. Common: WiFi, laundry, CCTV, security.',
                'NIT Campus, Kozhikode', 219, 407, '0495-2286223', 'warden_mbahostel@nitc.ac.in', true, NOW()
            WHERE NOT EXISTS (SELECT 1 FROM hostels WHERE tenantid = '{tid}' AND hostelcode = 'MBA-HOSTEL');
        ");

        Console.WriteLine("  [HostelSeed] Missing hostels added (F Hostel, MBA Hostel)");
    }

    // ===================================================================
    // DELETE TEST HOSTELS
    // ===================================================================
    private static async Task DeleteTestHostels(HostelDbContext db)
    {
        // Delete rooms first (respecting bookingrooms FK), then the hostel itself
        await db.Database.ExecuteSqlRawAsync(@"
            DELETE FROM rooms WHERE hostelid IN (SELECT hostelid FROM hostels WHERE hostelcode = 'V-Hostel')
              AND NOT EXISTS (SELECT 1 FROM bookingrooms br WHERE br.roomid = rooms.roomid);
            DELETE FROM hostels WHERE hostelcode = 'V-Hostel'
              AND NOT EXISTS (SELECT 1 FROM rooms r WHERE r.hostelid = hostels.hostelid);
        ");
        Console.WriteLine("  [HostelSeed] Test hostels cleaned up");
    }

    /// <summary>
    /// Removes all users except the 27 wardens + 3 admin accounts (30 total).
    /// Kept: warden_*@nitc.ac.in, chiefwarden@nitc.ac.in, admin@nitc.ac.in,
    ///       chairperson.cow@nitc.ac.in, superintendent.hostels@nitc.ac.in
    /// Cleans up FK references (userroles, hostel assignments) before deleting.
    /// </summary>
    private static async Task PruneNonEssentialUsers(HostelDbContext db)
    {
        // Check if pruning is needed (skip if already at target count or fewer)
        // 27 wardens + 3 conveners + 4 admins = 34
        var totalUsers = await db.Users.CountAsync();
        if (totalUsers <= 34)
        {
            Console.WriteLine($"  [HostelSeed] User count already {totalUsers}, skipping prune.");
            return;
        }

        Console.WriteLine($"  [HostelSeed] Pruning non-essential users ({totalUsers} → 34)...");

        // The emails to KEEP
        var keepEmails = new List<string>
        {
            "admin@nitc.ac.in",
            "chairperson.cow@nitc.ac.in",
            "superintendent.hostels@nitc.ac.in",
            "chiefwarden@nitc.ac.in",
            "convener.central@nitc.ac.in",
            "convener.west@nitc.ac.in",
            "convener.ladies@nitc.ac.in",
        };

        // Also keep all warden_*@nitc.ac.in emails
        var wardenEmails = await db.Users
            .Where(u => u.Email.StartsWith("warden_") && u.Email.EndsWith("@nitc.ac.in"))
            .Select(u => u.Email)
            .ToListAsync();
        keepEmails.AddRange(wardenEmails);

        // Get IDs of users to delete
        var usersToDelete = await db.Users
            .Where(u => !keepEmails.Contains(u.Email))
            .ToListAsync();

        if (usersToDelete.Count == 0)
        {
            Console.WriteLine("  [HostelSeed] No users to prune.");
            return;
        }

        var deleteIds = usersToDelete.Select(u => u.Id).ToList();

        // 1. Remove userroles for these users
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM userroles WHERE userid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 2. Remove refresh tokens
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM refreshtokens WHERE userid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 3. Remove hostelapprovers references
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM hostelapprovers WHERE userid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 4. Null out hostel FK references (wardenid, caretakerid)
        await db.Database.ExecuteSqlRawAsync(
            "UPDATE hostels SET wardenid = NULL WHERE wardenid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));
        await db.Database.ExecuteSqlRawAsync(
            "UPDATE hostels SET caretakerid = NULL WHERE caretakerid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 5. Null out approval levels referencing these users as approvers
        await db.Database.ExecuteSqlRawAsync(
            "UPDATE approvallevels SET approveruserid = NULL WHERE approveruserid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 6. Delete approval history for bookings by these users AND by these approvers
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM approvalhistory WHERE bookingid IN (SELECT bookingid FROM bookings WHERE bookedbyuserid = ANY(@p0) OR invitedbyuserid = ANY(@p0))",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM approvalhistory WHERE approveruserid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 7. Delete payments for bookings by these users
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM payments WHERE bookingid IN (SELECT bookingid FROM bookings WHERE bookedbyuserid = ANY(@p0) OR invitedbyuserid = ANY(@p0))",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 8. Delete bookingrooms then bookings
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM bookingrooms WHERE bookingid IN (SELECT bookingid FROM bookings WHERE bookedbyuserid = ANY(@p0) OR invitedbyuserid = ANY(@p0))",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM bookings WHERE bookedbyuserid = ANY(@p0) OR invitedbyuserid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 9. Delete notifications for these users
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM notifications WHERE recipientuserid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        // 10. Delete the users
        await db.Database.ExecuteSqlRawAsync(
            "DELETE FROM users WHERE userid = ANY(@p0)",
            new Npgsql.NpgsqlParameter("@p0", deleteIds.ToArray()));

        var remaining = await db.Users.CountAsync();
        Console.WriteLine($"  [HostelSeed] Pruned {usersToDelete.Count} users. Remaining: {remaining}");
    }

    // ===================================================================
    // SEED WARDENS
    // ===================================================================
    private static async Task SeedWardens(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();
        await db.Database.ExecuteSqlRawAsync($@"
            DO $$
            DECLARE tid UUID := '{tid}';
            DECLARE warden_role UUID;
            BEGIN
                SELECT roleid INTO warden_role FROM roles WHERE rolecode = 'WARDEN' AND tenantid = tid LIMIT 1;
                IF warden_role IS NULL THEN
                    RAISE NOTICE 'WARDEN role not found, skipping';
                    RETURN;
                END IF;

                INSERT INTO users (userid, tenantid, email, firstname, lastname, passwordhash, department, designation, phone, isactive, createdat, updatedat)
                VALUES
                    (gen_random_uuid(), tid, 'warden_ahostel_sm@nitc.ac.in', 'Subhasis',  'Mandal',        '$2a$11$placeholder', 'CHED',  'Warden - A Hostel',                   '9564000810', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_ahostel_sf@nitc.ac.in', 'Shareef',   'M',             '$2a$11$placeholder', 'PHY',   'Warden - A Hostel (Co-Convenor)',     '9633919891', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_bhostel_pd@nitc.ac.in', 'Pranesh',   'Das',           '$2a$11$placeholder', 'CSED',  'Warden - B Hostel',                   '8787897693', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_bhostel_am@nitc.ac.in', 'Ashiq Muhammed','P E',       '$2a$11$placeholder', 'EED',   'Warden - B Hostel',                   '9483910501', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_chostel_ms@nitc.ac.in', 'Muniyandi', 'Sankaralingam', '$2a$11$placeholder', 'CHY',   'Warden - C Hostel',                   '9003586778', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_chostel_ds@nitc.ac.in', 'Devesh',    'Shukla',        '$2a$11$placeholder', 'EED',   'Warden - C Hostel',                   '8009819147', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_dhostel_sd@nitc.ac.in', 'Sudev',     'Das',           '$2a$11$placeholder', 'CHED',  'Warden - D Hostel',                   '9402331995', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_ehostel_lk@nitc.ac.in', 'Lalit',     'Kumar',         '$2a$11$placeholder', 'ECED',  'Warden - E Hostel',                   '8590244396', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_fhostel_kk@nitc.ac.in', 'Kiruthiga', 'K',             '$2a$11$placeholder', 'DAP',   'Warden - F Hostel',                   '7708037240', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_ghl_ss@nitc.ac.in',     'Samiksha',  'Srichandan',    '$2a$11$placeholder', 'DAP',   'Warden - GHL',                        '8114685970', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_pg1_nt@nitc.ac.in',     'Nehem',     'Tudu',          '$2a$11$placeholder', 'MAT',   'Warden - PG1',                        '8137061940', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_pg2_bk@nitc.ac.in',     'Basil',     'Kuriachen',     '$2a$11$placeholder', 'MED',   'Warden - PG2 (Convenor Central)',     '9947187133', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb1_rv@nitc.ac.in',    'R.',        'Vijayakumar',   '$2a$11$placeholder', 'MAT',   'Warden - MHB 1',                      '9597321989', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2a_sc@nitc.ac.in',   'Sudarshan', 'Chakravarthy',  '$2a$11$placeholder', 'CSED',  'Warden - MHB 2 A Block',              '9866103571', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2a_nk@nitc.ac.in',   'Noel Jacob','Kaleekkal',     '$2a$11$placeholder', 'CHED',  'Warden - MHB 2 A Block',              '8754557380', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2a_st@nitc.ac.in',   'Srinivasa', 'T M',           '$2a$11$placeholder', 'CSED',  'Warden - MHB 2 A Block',              '9446810142', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2b_sn@nitc.ac.in',   'Suresh Kumar','Nadupuri',    '$2a$11$placeholder', 'MAT',   'Warden - MHB 2 B Block (Convener)',   '9447053309', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2cf_rk@nitc.ac.in',  'Ravindra',  'Kumar',         '$2a$11$placeholder', 'SOBT',  'Warden - MHB 2 C&F Block',            '9556213211', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2de_mk@nitc.ac.in',  'Madhavan',  'K',             '$2a$11$placeholder', 'CED',   'Warden - MHB 2 D&E Block',            '8987105797', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2g_sb@nitc.ac.in',   'Sharu',     'B K',           '$2a$11$placeholder', 'MED',   'Warden - MHB 2 G Block',              '8286350004', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhb2g_aa@nitc.ac.in',   'Allen',     'Anilkumar',     '$2a$11$placeholder', 'MED',   'Warden - MHB 2 G Block',              '7709790452', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_lh_lr@nitc.ac.in',      'Lintu',     'Rajan',         '$2a$11$placeholder', 'ECED',  'Warden - LH (Convenor Ladies)',       '9495807919', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_lh_tv@nitc.ac.in',      'T.',        'Veni',          '$2a$11$placeholder', 'CSED',  'Warden - LH',                         '9894613178', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhl_sp@nitc.ac.in',     'Seethalakshmi','P',          '$2a$11$placeholder', 'CED',   'Warden - MHL',                        '9442259922', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mhl_sm@nitc.ac.in',     'Shreelakshmi','M P',         '$2a$11$placeholder', 'EED',   'Warden - MHL/MBA',                    '9656586586', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'warden_mba_mm@nitc.ac.in',     'Manju',     'Mahipalan',     '$2a$11$placeholder', 'CED',   'Warden - MBA Hostel',                 '9446142355', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'chiefwarden@nitc.ac.in',       'K.',        'Haribabu',      '$2a$11$placeholder', 'CHED',  'Chairperson / Chief Warden',          '9495224777', true, NOW(), NOW())
                ON CONFLICT (tenantid, email) DO NOTHING;

                -- Assign WARDEN role
                INSERT INTO userroles (userroleid, userid, roleid)
                SELECT gen_random_uuid(), u.userid, warden_role
                FROM users u
                WHERE u.tenantid = tid
                  AND (u.email LIKE 'warden_%@nitc.ac.in' OR u.email = 'chiefwarden@nitc.ac.in')
                  AND NOT EXISTS (SELECT 1 FROM userroles ur WHERE ur.userid = u.userid AND ur.roleid = warden_role);
            END $$;
        ");
        Console.WriteLine("  [HostelSeed] 27 wardens seeded");
    }

    // ===================================================================
    // SEED CONVENERS  (campus-level coordinators above wardens)
    // ===================================================================
    private static async Task SeedConveners(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();
        await db.Database.ExecuteSqlRawAsync($@"
            DO $$
            DECLARE tid UUID := '{tid}';
            DECLARE convener_role UUID;
            BEGIN
                SELECT roleid INTO convener_role FROM roles WHERE rolecode = 'CONVENER' AND tenantid = tid LIMIT 1;
                IF convener_role IS NULL THEN
                    RAISE NOTICE 'CONVENER role not found, skipping';
                    RETURN;
                END IF;

                INSERT INTO users (userid, tenantid, email, firstname, lastname, passwordhash, department, designation, phone, isactive, createdat, updatedat)
                VALUES
                    (gen_random_uuid(), tid, 'convener.central@nitc.ac.in', 'Basil',        'Kuriachen',       '$2a$11$placeholder', 'MED',  'Convener', '9446053544', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'convener.west@nitc.ac.in',    'Suresh Kumar', 'Nadupuri',        '$2a$11$placeholder', 'MAT',  'Convener', '9447135780', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'convener.ladies@nitc.ac.in',  'Lintu',        'Rajan',           '$2a$11$placeholder', 'ECED', 'Convener', '9446475120', true, NOW(), NOW())
                ON CONFLICT (tenantid, email) DO NOTHING;

                -- Assign CONVENER role to convener users
                INSERT INTO userroles (userroleid, userid, roleid)
                SELECT gen_random_uuid(), u.userid, convener_role
                FROM users u
                WHERE u.tenantid = tid
                  AND u.email IN ('convener.central@nitc.ac.in', 'convener.west@nitc.ac.in', 'convener.ladies@nitc.ac.in')
                  AND NOT EXISTS (SELECT 1 FROM userroles ur WHERE ur.userid = u.userid AND ur.roleid = convener_role);
            END $$;
        ");
        Console.WriteLine("  [HostelSeed] 3 conveners seeded (Central, West, Ladies)");
    }

    // ===================================================================
    // SET CAMPUS + CONVENER ON EVERY HOSTEL
    // ===================================================================
    private static async Task SetHostelCampusAndConveners(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();
        await db.Database.ExecuteSqlRawAsync($@"
            DO $$
            DECLARE tid UUID := '{tid}';
            DECLARE conv_central UUID;
            DECLARE conv_west    UUID;
            DECLARE conv_ladies  UUID;
            BEGIN
                SELECT userid INTO conv_central FROM users WHERE tenantid = tid AND email = 'convener.central@nitc.ac.in' LIMIT 1;
                SELECT userid INTO conv_west    FROM users WHERE tenantid = tid AND email = 'convener.west@nitc.ac.in'    LIMIT 1;
                SELECT userid INTO conv_ladies  FROM users WHERE tenantid = tid AND email = 'convener.ladies@nitc.ac.in'  LIMIT 1;

                -- Central Campus hostels (A-G, PG-I, PG-II, GHL, ATITHI, RSH) -- Campus enum: Central=1
                UPDATE hostels SET campus = 1, convener_id = conv_central
                WHERE tenantid = tid AND hostelcode IN ('A-HOSTEL','B-HOSTEL','C-HOSTEL','D-HOSTEL','E-HOSTEL','F-HOSTEL','GH','PG-I','PG-II','GHL','ATITHI','RSH');

                -- West Campus hostels (MBH-1, MBH-2) -- Campus enum: West=2
                UPDATE hostels SET campus = 2, convener_id = conv_west
                WHERE tenantid = tid AND hostelcode IN ('MBH-1','MBH-2');

                -- West Campus Ladies hostels (LH, MHL, MBA) -- Campus enum: WestLadies=3
                UPDATE hostels SET campus = 3, convener_id = conv_ladies
                WHERE tenantid = tid AND hostelcode IN ('LH','MHL','MBA-HOSTEL');
            END $$;
        ");
        Console.WriteLine("  [HostelSeed] Campus + convener assigned to all 17 hostels");
    }

    // ===================================================================
    // SEED CARETAKERS
    // ===================================================================
    private static async Task SeedCaretakers(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();
        await db.Database.ExecuteSqlRawAsync($@"
            DO $$
            DECLARE tid UUID := '{tid}';
            DECLARE caretaker_role UUID;
            BEGIN
                SELECT roleid INTO caretaker_role FROM roles WHERE rolecode = 'CARETAKER' AND tenantid = tid LIMIT 1;
                IF caretaker_role IS NULL THEN
                    RAISE NOTICE 'CARETAKER role not found, skipping';
                    RETURN;
                END IF;

                INSERT INTO users (userid, tenantid, email, firstname, lastname, passwordhash, department, designation, phone, isactive, createdat, updatedat)
                VALUES
                    (gen_random_uuid(), tid, 'ct_savitha@nitc.ac.in',   'Savitha',   'P K',         '$2a$11$placeholder', 'Hostel Office', 'Caretaker - MBA Hostel',           '9496891675', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_sreelatha@nitc.ac.in', 'Sreelatha', 'K',           '$2a$11$placeholder', 'Hostel Office', 'Caretaker - GHL/FHL',              '9539479000', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_mujesh@nitc.ac.in',    'Mujesh',    'K M',         '$2a$11$placeholder', 'Hostel Office', 'Caretaker - MHB-2',                '8848036672', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_vijin@nitc.ac.in',     'Vijin',     'P',           '$2a$11$placeholder', 'Hostel Office', 'Caretaker - MHB-2',                '9645654992', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_rajasree@nitc.ac.in',  'Rajasree',  'K T',         '$2a$11$placeholder', 'Hostel Office', 'Caretaker - Ladies Hostel',         '8589810218', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_jubin@nitc.ac.in',     'Jubin',     'M',           '$2a$11$placeholder', 'Hostel Office', 'Caretaker - MHB I',                '8136910173', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_prahul@nitc.ac.in',    'Prahul',    'E',           '$2a$11$placeholder', 'Hostel Office', 'Caretaker - Central Campus',        '9400391189', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_sreejisha@nitc.ac.in', 'Sreejisha', 'P T',         '$2a$11$placeholder', 'Hostel Office', 'Caretaker - Mega Ladies Hostel',    '8075102961', true, NOW(), NOW()),
                    (gen_random_uuid(), tid, 'ct_sajin@nitc.ac.in',     'Sajin',     'Padikkottil', '$2a$11$placeholder', 'Hostel Office', 'Caretaker - Central Campus',        '8848465005', true, NOW(), NOW())
                ON CONFLICT (tenantid, email) DO NOTHING;

                INSERT INTO userroles (userroleid, userid, roleid)
                SELECT gen_random_uuid(), u.userid, caretaker_role
                FROM users u
                WHERE u.tenantid = tid
                  AND u.email LIKE 'ct_%@nitc.ac.in'
                  AND NOT EXISTS (SELECT 1 FROM userroles ur WHERE ur.userid = u.userid AND ur.roleid = caretaker_role);
            END $$;
        ");
        Console.WriteLine("  [HostelSeed] 9 caretakers seeded");
    }

    // ===================================================================
    // ASSIGN STAFF TO HOSTELS
    // ===================================================================
    private static async Task AssignStaffToHostels(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();
        await db.Database.ExecuteSqlRawAsync($@"
            DO $$
            DECLARE tid UUID := '{tid}';
            BEGIN
                -- Wardens
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_ahostel_sm@nitc.ac.in' AND tenantid = tid LIMIT 1) WHERE hostelcode = 'A-HOSTEL' AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_bhostel_pd@nitc.ac.in' AND tenantid = tid LIMIT 1) WHERE hostelcode = 'B-HOSTEL' AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_chostel_ms@nitc.ac.in' AND tenantid = tid LIMIT 1) WHERE hostelcode = 'C-HOSTEL' AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_dhostel_sd@nitc.ac.in' AND tenantid = tid LIMIT 1) WHERE hostelcode = 'D-HOSTEL' AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_ehostel_lk@nitc.ac.in' AND tenantid = tid LIMIT 1) WHERE hostelcode = 'E-HOSTEL' AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_fhostel_kk@nitc.ac.in' AND tenantid = tid LIMIT 1) WHERE hostelcode = 'F-HOSTEL' AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_ghl_ss@nitc.ac.in'     AND tenantid = tid LIMIT 1) WHERE hostelcode IN ('GH','GHL') AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_pg1_nt@nitc.ac.in'     AND tenantid = tid LIMIT 1) WHERE hostelcode = 'PG-I'    AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_pg2_bk@nitc.ac.in'     AND tenantid = tid LIMIT 1) WHERE hostelcode = 'PG-II'   AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_mhb1_rv@nitc.ac.in'    AND tenantid = tid LIMIT 1) WHERE hostelcode = 'MBH-1'   AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_mhb2a_sc@nitc.ac.in'   AND tenantid = tid LIMIT 1) WHERE hostelcode = 'MBH-2'   AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_lh_lr@nitc.ac.in'      AND tenantid = tid LIMIT 1) WHERE hostelcode = 'LH'      AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_mhl_sp@nitc.ac.in'     AND tenantid = tid LIMIT 1) WHERE hostelcode = 'MHL'     AND tenantid = tid AND wardenid IS NULL;
                UPDATE hostels SET wardenid = (SELECT userid FROM users WHERE email = 'warden_mba_mm@nitc.ac.in'     AND tenantid = tid LIMIT 1) WHERE hostelcode = 'MBA-HOSTEL' AND tenantid = tid AND wardenid IS NULL;

                -- Caretakers
                UPDATE hostels SET caretakerid = (SELECT userid FROM users WHERE email = 'ct_prahul@nitc.ac.in' AND tenantid = tid LIMIT 1)
                    WHERE hostelcode IN ('A-HOSTEL','B-HOSTEL','C-HOSTEL','D-HOSTEL','E-HOSTEL','PG-I','PG-II') AND tenantid = tid AND caretakerid IS NULL;
                UPDATE hostels SET caretakerid = (SELECT userid FROM users WHERE email = 'ct_sreelatha@nitc.ac.in' AND tenantid = tid LIMIT 1)
                    WHERE hostelcode IN ('GH','GHL','F-HOSTEL') AND tenantid = tid AND caretakerid IS NULL;
                UPDATE hostels SET caretakerid = (SELECT userid FROM users WHERE email = 'ct_mujesh@nitc.ac.in' AND tenantid = tid LIMIT 1)
                    WHERE hostelcode = 'MBH-2' AND tenantid = tid AND caretakerid IS NULL;
                UPDATE hostels SET caretakerid = (SELECT userid FROM users WHERE email = 'ct_jubin@nitc.ac.in' AND tenantid = tid LIMIT 1)
                    WHERE hostelcode = 'MBH-1' AND tenantid = tid AND caretakerid IS NULL;
                UPDATE hostels SET caretakerid = (SELECT userid FROM users WHERE email = 'ct_rajasree@nitc.ac.in' AND tenantid = tid LIMIT 1)
                    WHERE hostelcode = 'LH' AND tenantid = tid AND caretakerid IS NULL;
                UPDATE hostels SET caretakerid = (SELECT userid FROM users WHERE email = 'ct_sreejisha@nitc.ac.in' AND tenantid = tid LIMIT 1)
                    WHERE hostelcode = 'MHL' AND tenantid = tid AND caretakerid IS NULL;
                UPDATE hostels SET caretakerid = (SELECT userid FROM users WHERE email = 'ct_savitha@nitc.ac.in' AND tenantid = tid LIMIT 1)
                    WHERE hostelcode = 'MBA-HOSTEL' AND tenantid = tid AND caretakerid IS NULL;
            END $$;
        ");
        Console.WriteLine("  [HostelSeed] Wardens and caretakers assigned to hostels");
    }

    // ===================================================================
    // HOSTEL WARDENS JUNCTION TABLE (many-to-many)
    // ===================================================================
    private static async Task SeedHostelWardens(HostelDbContext db, Guid tenantId)
    {
        var tid = tenantId.ToString();

        // Create table if not exists
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS hostelwardens (
                hostelwardenid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
                userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
                role VARCHAR(100) NOT NULL DEFAULT 'Warden',
                isprimary BOOLEAN NOT NULL DEFAULT false,
                createdat TIMESTAMP NOT NULL DEFAULT NOW(),
                updatedat TIMESTAMP NOT NULL DEFAULT NOW(),
                UNIQUE(hostelid, userid)
            );
        ");

        // Check if already populated
        var count = await db.Database.ExecuteSqlRawAsync("SELECT 1 FROM hostelwardens LIMIT 1");
        var hasData = await db.HostelWardens.AnyAsync();
        if (hasData)
        {
            Console.WriteLine("  [HostelSeed] HostelWardens junction table already populated, skipping.");
            return;
        }

        // Insert all warden-hostel associations
        await db.Database.ExecuteSqlRawAsync($@"
            DO $$
            DECLARE tid UUID := '{tid}';
            BEGIN
                -- A-HOSTEL: Subhasis Mandal (primary) + Shareef M (Co-Convenor)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'A-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_ahostel_sm@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'A-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_ahostel_sf@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- B-HOSTEL: Pranesh Das (primary) + Ashiq Muhammed
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'B-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_bhostel_pd@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'B-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_bhostel_am@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- C-HOSTEL: Muniyandi S. (primary) + Devesh Shukla
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'C-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_chostel_ms@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'C-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_chostel_ds@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- D-HOSTEL: Sudev Das (primary, single warden)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'D-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_dhostel_sd@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- E-HOSTEL: Lalit Kumar (primary, single warden)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'E-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_ehostel_lk@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- F-HOSTEL: Kiruthiga K (primary, single warden)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'F-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_fhostel_kk@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- GH (G Hostel) + GHL (Guest House Ladies): Samiksha S.
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'GH' AND h.tenantid = tid
                  AND u.email = 'warden_ghl_ss@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'GHL' AND h.tenantid = tid
                  AND u.email = 'warden_ghl_ss@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- PG-I: Nehem Tudu (primary, single warden)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'PG-I' AND h.tenantid = tid
                  AND u.email = 'warden_pg1_nt@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- PG-II: Basil Kuriachen (primary, single warden)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'PG-II' AND h.tenantid = tid
                  AND u.email = 'warden_pg2_bk@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- MBH-1: R. Vijayakumar (primary, single warden)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-1' AND h.tenantid = tid
                  AND u.email = 'warden_mhb1_rv@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- MBH-2: 8 block wardens
                -- Block A: Sudarshan C. (primary), Noel Jacob K., Srinivasa T M
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block A', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2a_sc@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block A', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2a_nk@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block A', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2a_st@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- Block B: Suresh Kumar N.
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block B', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2b_sn@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- Block C&F: Ravindra Kumar
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block C&F', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2cf_rk@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- Block D&E: Madhavan K
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block D&E', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2de_mk@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- Block G: Sharu B K + Allen Anilkumar
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block G', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2g_sb@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Block G', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBH-2' AND h.tenantid = tid
                  AND u.email = 'warden_mhb2g_aa@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- LH (Ladies Hostel): Lintu Rajan (primary) + T. Veni
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'LH' AND h.tenantid = tid
                  AND u.email = 'warden_lh_lr@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'LH' AND h.tenantid = tid
                  AND u.email = 'warden_lh_tv@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- MHL (Mega Ladies Hostel): Seethalakshmi P (primary) + Shreelakshmi M P
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MHL' AND h.tenantid = tid
                  AND u.email = 'warden_mhl_sp@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MHL' AND h.tenantid = tid
                  AND u.email = 'warden_mhl_sm@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                -- MBA-HOSTEL: Manju Mahipalan (primary) + Shreelakshmi M P (shared with MHL)
                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', true, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBA-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_mba_mm@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

                INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
                SELECT gen_random_uuid(), h.hostelid, u.userid, 'Warden', false, NOW(), NOW()
                FROM hostels h, users u
                WHERE h.hostelcode = 'MBA-HOSTEL' AND h.tenantid = tid
                  AND u.email = 'warden_mhl_sm@nitc.ac.in' AND u.tenantid = tid
                ON CONFLICT (hostelid, userid) DO NOTHING;

            END $$;
        ");

        var totalWardens = await db.HostelWardens.CountAsync();
        Console.WriteLine($"  [HostelSeed] HostelWardens junction table populated: {totalWardens} assignments");
    }

    // ===================================================================
    // ROOM GENERATION
    // ===================================================================
    private static async Task SeedRooms(HostelDbContext db, Guid tenantId)
    {
        var hostelRoomPlans = GetHostelRoomPlans();

        foreach (var plan in hostelRoomPlans)
        {
            var hostel = await db.Hostels.FirstOrDefaultAsync(h => h.Code == plan.HostelCode && h.TenantId == tenantId);
            if (hostel == null)
            {
                Console.WriteLine($"  [HostelSeed] {plan.HostelCode}: hostel not found in DB, skipping");
                continue;
            }

            var existingRoomCount = await db.Rooms.CountAsync(r => r.HostelId == hostel.Id);
            if (existingRoomCount >= plan.TotalExpectedRooms / 2)
            {
                Console.WriteLine($"  [HostelSeed] {plan.HostelCode}: already has {existingRoomCount} rooms, skipping");
                continue;
            }

            // Delete old placeholder rooms (if they're test data)
            if (existingRoomCount > 0 && existingRoomCount < plan.TotalExpectedRooms / 2)
            {
                await db.Database.ExecuteSqlRawAsync($@"
                    DELETE FROM rooms
                    WHERE hostelid = '{hostel.Id}'
                      AND roomid NOT IN (SELECT roomid FROM bookingrooms);
                ");
            }

            // Generate rooms per floor
            foreach (var floor in plan.Floors)
            {
                var roomTypeId = await GetRoomTypeId(db, tenantId, floor.RoomTypeCode);
                if (roomTypeId == Guid.Empty)
                {
                    Console.WriteLine($"  [HostelSeed] WARNING: Room type {floor.RoomTypeCode} not found");
                    continue;
                }

                var prefix = string.IsNullOrEmpty(floor.Block)
                    ? $"{plan.HostelCode}-"
                    : $"{floor.Block}-";

                await db.Database.ExecuteSqlRawAsync($@"
                    INSERT INTO rooms (roomid, tenantid, hostelid, roomtypeid, roomnumber, floornumber, blockname, bedcount, currentoccupancy, status, amenities, isactive, createdat, updatedat)
                    SELECT
                        gen_random_uuid(),
                        '{tenantId}',
                        '{hostel.Id}',
                        '{roomTypeId}',
                        '{prefix}' || {floor.FloorNumber} || LPAD(s::text, 2, '0'),
                        {floor.FloorNumber},
                        {(floor.Block != null ? $"'{floor.Block}'" : "NULL")},
                        {floor.BedCount},
                        0,
                        'Available',
                        '{floor.Amenities ?? "[]"}',
                        true,
                        NOW(),
                        NOW()
                    FROM generate_series(1, {floor.Count}) AS s
                    WHERE NOT EXISTS (
                        SELECT 1 FROM rooms r2
                        WHERE r2.hostelid = '{hostel.Id}'
                          AND r2.roomnumber = '{prefix}' || {floor.FloorNumber} || LPAD(s::text, 2, '0')
                    );
                ");
            }

            // Special rooms
            foreach (var special in plan.SpecialRooms)
            {
                var roomTypeId = await GetRoomTypeId(db, tenantId, special.RoomTypeCode);
                if (roomTypeId == Guid.Empty) continue;

                await db.Database.ExecuteSqlRawAsync($@"
                    INSERT INTO rooms (roomid, tenantid, hostelid, roomtypeid, roomnumber, floornumber, blockname, bedcount, currentoccupancy, status, notes, isreservedforwarden, isactive, createdat, updatedat)
                    SELECT
                        gen_random_uuid(), '{tenantId}', '{hostel.Id}', '{roomTypeId}',
                        '{special.RoomNumber}', {special.Floor},
                        {(special.Block != null ? $"'{special.Block}'" : "NULL")},
                        {special.BedCount}, 0, 'Available', '{special.Notes}', {(special.IsWardenRoom ? "true" : "false")}, true, NOW(), NOW()
                    WHERE NOT EXISTS (
                        SELECT 1 FROM rooms r2
                        WHERE r2.hostelid = '{hostel.Id}'
                          AND r2.roomnumber = '{special.RoomNumber}'
                    );
                ");
            }

            var newCount = await db.Rooms.CountAsync(r => r.HostelId == hostel.Id);
            Console.WriteLine($"  [HostelSeed] {plan.HostelCode}: {newCount} rooms created");
        }
    }

    private static async Task<Guid> GetRoomTypeId(HostelDbContext db, Guid tenantId, string code)
    {
        var rt = await db.RoomTypes.FirstOrDefaultAsync(r => r.Code == code && r.TenantId == tenantId);
        return rt?.Id ?? Guid.Empty;
    }

    // ===================================================================
    // HOSTEL FLOORS
    // ===================================================================
    private static async Task SeedHostelFloors(HostelDbContext db, Guid tenantId)
    {
        var floorData = new (string Code, int Floors)[]
        {
            ("GH", 4), ("A-HOSTEL", 3), ("B-HOSTEL", 3), ("C-HOSTEL", 3),
            ("D-HOSTEL", 3), ("E-HOSTEL", 3), ("F-HOSTEL", 3), ("PG-I", 3), ("PG-II", 3),
            ("MBH-1", 7), ("MBH-2", 9), ("LH", 4), ("MHL", 9), ("MBA-HOSTEL", 4)
        };

        foreach (var (code, floors) in floorData)
        {
            var hostel = await db.Hostels.FirstOrDefaultAsync(h => h.Code == code && h.TenantId == tenantId);
            if (hostel == null) continue;

            // hostelfloors uses 'id' not a custom pk name
            for (int f = 0; f <= floors; f++)
            {
                var floorName = f == 0 ? "Ground Floor" : $"Floor {f}";
                await db.Database.ExecuteSqlRawAsync($@"
                    INSERT INTO hostelfloors (id, tenantid, hostelid, floornumber, floorname, displayorder, isactive, createdat, updatedat)
                    SELECT gen_random_uuid(), '{tenantId}', '{hostel.Id}', {f}, '{floorName}', {f}, true, NOW(), NOW()
                    WHERE NOT EXISTS (
                        SELECT 1 FROM hostelfloors WHERE hostelid = '{hostel.Id}' AND floornumber = {f}
                    );
                ");
            }
        }
        Console.WriteLine("  [HostelSeed] Hostel floors seeded");
    }

    // ====================================================================
    // ROOM PLAN DATA
    // ====================================================================

    private record FloorPlan(int FloorNumber, int Count, string RoomTypeCode, int BedCount, string? Block = null, string? Amenities = null);
    private record SpecialRoom(string RoomNumber, string RoomTypeCode, int Floor, int BedCount, string Notes, bool IsWardenRoom = false, string? Block = null);
    private record HostelRoomPlan(string HostelCode, int TotalExpectedRooms, FloorPlan[] Floors, SpecialRoom[] SpecialRooms);

    private static HostelRoomPlan[] GetHostelRoomPlans()
    {
        var std = @"[""Bed"",""Cupboard"",""Study Table"",""Chair"",""Fan"",""Light"",""Plug Point""]";
        var lan = @"[""Bed"",""Cupboard"",""Study Table"",""Chair"",""Fan"",""Light"",""Plug Point"",""LAN""]";
        var mhb = @"[""Cot"",""Cupboard"",""Study Table"",""Chair"",""Ceiling Fan"",""Lights"",""Plug Points"",""WiFi Router""]";

        return new[]
        {
            // G Hostel: 4 floors, 229 rooms (213 student + 16 special)
            new HostelRoomPlan("GH", 229, new[]
            {
                new FloorPlan(0, 35, "SINGLE", 1, Amenities: std),
                new FloorPlan(1, 67, "SINGLE", 1, Amenities: std),
                new FloorPlan(2, 68, "SINGLE", 1, Amenities: std),
                new FloorPlan(3, 43, "SINGLE", 1, Amenities: std),
            }, new[]
            {
                new SpecialRoom("GH-WDN", "WARDEN", 0, 1, "Warden Room", true),
                new SpecialRoom("GH-STF", "SPECIAL", 0, 0, "Staff Room"),
                new SpecialRoom("GH-SICK", "SPECIAL", 0, 0, "Sick Room"),
                new SpecialRoom("GH-STR1", "SPECIAL", 0, 0, "Store Room 1"),
                new SpecialRoom("GH-STR2", "SPECIAL", 0, 0, "Store Room 2"),
                new SpecialRoom("GH-STR3", "SPECIAL", 0, 0, "Store Room 3"),
                new SpecialRoom("GH-OFC", "SPECIAL", 0, 0, "Office Room"),
                new SpecialRoom("GH-ELEC", "SPECIAL", 0, 0, "Electrical Room"),
                new SpecialRoom("GH-GST1", "GUEST", 0, 2, "Guest Room GF"),
                new SpecialRoom("GH-GST2", "GUEST-AC", 1, 2, "Guest Room G2 (AC)"),
                new SpecialRoom("GH-GST3", "GUEST", 1, 4, "Guest Room G3 (4-bedded)"),
                new SpecialRoom("GH-GST7", "GUEST", 1, 1, "Guest Room G7 (single)"),
                new SpecialRoom("GH-CMN", "SPECIAL", 2, 0, "Common Room"),
                new SpecialRoom("GH-GST8", "GUEST", 2, 1, "Guest Room G8 (single)"),
                new SpecialRoom("GH-GST4", "GUEST", 2, 3, "Guest Room G4 (triple)"),
                new SpecialRoom("GH-GST5", "GUEST", 2, 4, "Guest Room G5 (4-bedded)"),
            }),

            // A Hostel: 3 floors, 141 rooms (GF:48, 1F:47, 2F:46)
            new HostelRoomPlan("A-HOSTEL", 141, new[]
            {
                new FloorPlan(0, 43, "TRIPLE", 3, Amenities: std),
                new FloorPlan(0,  3, "DOUBLE", 2, Amenities: std),
                new FloorPlan(0,  2, "ATTACHED", 1, Amenities: std),
                new FloorPlan(1, 43, "TRIPLE", 3, Amenities: std),
                new FloorPlan(1,  2, "DOUBLE", 2, Amenities: std),
                new FloorPlan(1,  2, "ATTACHED", 1, Amenities: std),
                new FloorPlan(2, 43, "TRIPLE", 3, Amenities: std),
                new FloorPlan(2,  2, "DOUBLE", 2, Amenities: std),
                new FloorPlan(2,  1, "ATTACHED", 1, Amenities: std),
            }, new[]
            {
                new SpecialRoom("A-WDN", "WARDEN", 0, 1, "Warden Room", true),
            }),

            // B Hostel: 3 floors, 141 rooms
            new HostelRoomPlan("B-HOSTEL", 141, new[]
            {
                new FloorPlan(0, 38, "TRIPLE", 3, Amenities: std),
                new FloorPlan(0,  3, "DOUBLE", 2, Amenities: std),
                new FloorPlan(0,  2, "ATTACHED", 1, Amenities: std),
                new FloorPlan(1, 42, "TRIPLE", 3, Amenities: std),
                new FloorPlan(1,  1, "DOUBLE", 2, Amenities: std),
                new FloorPlan(1,  1, "ATTACHED", 1, Amenities: std),
                new FloorPlan(2, 39, "TRIPLE", 3, Amenities: std),
                new FloorPlan(2,  1, "DOUBLE", 2, Amenities: std),
            }, new[]
            {
                new SpecialRoom("B-WDN", "WARDEN", 0, 1, "Warden Room", true),
                new SpecialRoom("B-CMN", "SPECIAL", 0, 0, "Common Room"),
                new SpecialRoom("B-VIS", "GUEST", 0, 1, "Visitors Room"),
                new SpecialRoom("B-CMP", "SPECIAL", 0, 0, "Computer Room"),
                new SpecialRoom("B-OFC", "SPECIAL", 0, 0, "Office Room"),
            }),

            // C Hostel: 3 floors, 141 rooms
            new HostelRoomPlan("C-HOSTEL", 141, new[]
            {
                new FloorPlan(0, 38, "TRIPLE", 3, Amenities: std),
                new FloorPlan(0,  3, "DOUBLE", 2, Amenities: std),
                new FloorPlan(0,  2, "ATTACHED", 1, Amenities: std),
                new FloorPlan(1, 43, "TRIPLE", 3, Amenities: std),
                new FloorPlan(1,  1, "DOUBLE", 2, Amenities: std),
                new FloorPlan(1,  2, "ATTACHED", 1, Amenities: std),
                new FloorPlan(2, 42, "TRIPLE", 3, Amenities: std),
                new FloorPlan(2,  1, "DOUBLE", 2, Amenities: std),
            }, new[]
            {
                new SpecialRoom("C-WDN", "WARDEN", 0, 1, "Warden Room", true),
                new SpecialRoom("C-CMN", "SPECIAL", 0, 0, "Common Room"),
                new SpecialRoom("C-VIS", "GUEST", 0, 1, "Visitors Room"),
                new SpecialRoom("C-OFC", "SPECIAL", 0, 0, "Office Room"),
            }),

            // D Hostel: 3 floors, 190 rooms (GF:60, 1F:66, 2F:64)
            new HostelRoomPlan("D-HOSTEL", 190, new[]
            {
                new FloorPlan(0, 58, "SINGLE", 1, Amenities: std),
                new FloorPlan(0,  2, "ATTACHED", 1, Amenities: std),
                new FloorPlan(1, 65, "SINGLE", 1, Amenities: std),
                new FloorPlan(1,  1, "ATTACHED", 1, Amenities: std),
                new FloorPlan(2, 63, "SINGLE", 1, Amenities: std),
                new FloorPlan(2,  1, "ATTACHED", 1, Amenities: std),
            }, new[]
            {
                new SpecialRoom("D-WDN", "WARDEN", 0, 1, "Warden Room", true),
                new SpecialRoom("D-CMN", "SPECIAL", 0, 0, "Common Room"),
                new SpecialRoom("D-OFC", "SPECIAL", 0, 0, "Office Room"),
            }),

            // E Hostel: 3 floors, 189 rooms (GF:57, 1F:66, 2F:66)
            new HostelRoomPlan("E-HOSTEL", 189, new[]
            {
                new FloorPlan(0, 56, "SINGLE", 1, Amenities: std),
                new FloorPlan(0,  1, "ATTACHED", 1, Amenities: std),
                new FloorPlan(1, 65, "SINGLE", 1, Amenities: std),
                new FloorPlan(1,  1, "ATTACHED", 1, Amenities: std),
                new FloorPlan(2, 66, "SINGLE", 1, Amenities: std),
            }, new[]
            {
                new SpecialRoom("E-WDN", "WARDEN", 0, 1, "Warden Room", true),
                new SpecialRoom("E-OFC", "SPECIAL", 0, 0, "Office Room"),
                new SpecialRoom("E-CMN", "SPECIAL", 0, 0, "Common Room"),
            }),

            // F Hostel: 2 buildings, 210 rooms (F1:104, F2:106)
            new HostelRoomPlan("F-HOSTEL", 210, new[]
            {
                new FloorPlan(0, 33, "SINGLE", 1, Block: "F1", Amenities: lan),
                new FloorPlan(1, 36, "SINGLE", 1, Block: "F1", Amenities: lan),
                new FloorPlan(2, 35, "SINGLE", 1, Block: "F1", Amenities: lan),
                new FloorPlan(0, 34, "SINGLE", 1, Block: "F2", Amenities: lan),
                new FloorPlan(1, 36, "SINGLE", 1, Block: "F2", Amenities: lan),
                new FloorPlan(2, 36, "SINGLE", 1, Block: "F2", Amenities: lan),
            }, new[]
            {
                new SpecialRoom("F-WDN", "WARDEN", 0, 1, "Warden Room", true, "F1"),
                new SpecialRoom("F-STF", "SPECIAL", 0, 0, "Staff Room", Block: "F1"),
                new SpecialRoom("F-SICK", "SPECIAL", 0, 0, "Sick Room", Block: "F1"),
                new SpecialRoom("F-OFC", "SPECIAL", 0, 0, "Office Room", Block: "F1"),
                new SpecialRoom("F-GST1", "GUEST", 2, 2, "Guest Room (F1 2F)", Block: "F1"),
                new SpecialRoom("F-GST2", "GUEST", 0, 2, "Guest Room (F2 GF)", Block: "F2"),
            }),

            // PG-I: 3 floors, 170 rooms (GF:59, 1F:56, 2F:55)
            new HostelRoomPlan("PG-I", 170, new[]
            {
                new FloorPlan(0, 58, "SINGLE", 1, Amenities: std),
                new FloorPlan(0,  1, "ATTACHED", 1, Amenities: std),
                new FloorPlan(1, 55, "SINGLE", 1, Amenities: std),
                new FloorPlan(1,  1, "ATTACHED", 1, Amenities: std),
                new FloorPlan(2, 54, "SINGLE", 1, Amenities: std),
                new FloorPlan(2,  1, "ATTACHED", 1, Amenities: std),
            }, new[]
            {
                new SpecialRoom("PG1-WDN", "WARDEN", 0, 1, "Warden Room", true),
                new SpecialRoom("PG1-CMN", "SPECIAL", 0, 0, "Common Room"),
                new SpecialRoom("PG1-OFC", "SPECIAL", 0, 0, "Office Room"),
                new SpecialRoom("PG1-VIS", "GUEST", 0, 1, "Visitors Room"),
            }),

            // PG-II: 3 floors, 129 rooms (GF:42, 1F:44, 2F:43)
            new HostelRoomPlan("PG-II", 129, new[]
            {
                new FloorPlan(0, 40, "SINGLE", 1, Amenities: std),
                new FloorPlan(0,  2, "ATTACHED", 1, Amenities: std),
                new FloorPlan(1, 41, "SINGLE", 1, Amenities: std),
                new FloorPlan(1,  1, "ATTACHED-AC", 1, Amenities: std),
                new FloorPlan(1,  1, "ATTACHED", 1, Amenities: std),
                new FloorPlan(2, 41, "SINGLE", 1, Amenities: std),
                new FloorPlan(2,  1, "ATTACHED-AC", 1, Amenities: std),
                new FloorPlan(2,  1, "ATTACHED", 1, Amenities: std),
            }, new[]
            {
                new SpecialRoom("PG2-WDN", "WARDEN", 0, 1, "Warden Room", true),
                new SpecialRoom("PG2-CMN", "SPECIAL", 0, 0, "Common Room"),
                new SpecialRoom("PG2-OFC", "SPECIAL", 0, 0, "Office Room"),
                new SpecialRoom("PG2-GST", "GUEST", 0, 2, "Guest Room"),
            }),

            // MBH-1: 3 blocks, 8 floors each, 435 rooms (B1:149, B2:145, B3:141)
            new HostelRoomPlan("MBH-1", 435, new[]
            {
                // Block 1: 149 rooms
                new FloorPlan(0, 19, "SINGLE", 1, Block: "B1", Amenities: lan),
                new FloorPlan(1, 19, "SINGLE", 1, Block: "B1", Amenities: lan),
                new FloorPlan(2, 23, "SINGLE", 1, Block: "B1", Amenities: lan),
                new FloorPlan(3, 26, "SINGLE", 1, Block: "B1", Amenities: lan),
                new FloorPlan(4, 28, "SINGLE", 1, Block: "B1", Amenities: lan),
                new FloorPlan(5, 22, "SINGLE", 1, Block: "B1", Amenities: lan),
                new FloorPlan(6,  8, "SINGLE", 1, Block: "B1", Amenities: lan),
                new FloorPlan(7,  4, "SINGLE", 1, Block: "B1", Amenities: lan),
                // Block 2: 145 rooms
                new FloorPlan(0, 17, "SINGLE", 1, Block: "B2", Amenities: lan),
                new FloorPlan(1, 19, "SINGLE", 1, Block: "B2", Amenities: lan),
                new FloorPlan(2, 23, "SINGLE", 1, Block: "B2", Amenities: lan),
                new FloorPlan(3, 26, "SINGLE", 1, Block: "B2", Amenities: lan),
                new FloorPlan(4, 28, "SINGLE", 1, Block: "B2", Amenities: lan),
                new FloorPlan(5, 22, "SINGLE", 1, Block: "B2", Amenities: lan),
                new FloorPlan(6,  7, "SINGLE", 1, Block: "B2", Amenities: lan),
                new FloorPlan(7,  3, "SINGLE", 1, Block: "B2", Amenities: lan),
                // Block 3: 141 rooms
                new FloorPlan(0, 13, "SINGLE", 1, Block: "B3", Amenities: lan),
                new FloorPlan(1, 17, "SINGLE", 1, Block: "B3", Amenities: lan),
                new FloorPlan(2, 22, "SINGLE", 1, Block: "B3", Amenities: lan),
                new FloorPlan(2,  4, "ATTACHED", 1, Block: "B3", Amenities: lan),
                new FloorPlan(3, 27, "SINGLE", 1, Block: "B3", Amenities: lan),
                new FloorPlan(4, 27, "SINGLE", 1, Block: "B3", Amenities: lan),
                new FloorPlan(5, 22, "SINGLE", 1, Block: "B3", Amenities: lan),
                new FloorPlan(6,  7, "SINGLE", 1, Block: "B3", Amenities: lan),
                new FloorPlan(7,  2, "SINGLE", 1, Block: "B3", Amenities: lan),
            }, new[]
            {
                new SpecialRoom("MBH1-WDN", "WARDEN", 0, 1, "Warden Room", true, "B1"),
                new SpecialRoom("MBH1-B1-CMN1", "SPECIAL", 0, 0, "Common Room 1", Block: "B1"),
                new SpecialRoom("MBH1-B1-CMN2", "SPECIAL", 0, 0, "Common Room 2", Block: "B1"),
                new SpecialRoom("MBH1-B3-CMN", "SPECIAL", 3, 0, "Common Room (B3)", Block: "B3"),
            }),

            // MBH-2: 7 blocks, 1602 rooms (all double)
            new HostelRoomPlan("MBH-2", 1602, new[]
            {
                // Block A: 9 floors ≈ 590
                new FloorPlan(0, 64, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(1, 64, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(2, 66, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(3, 66, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(4, 66, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(5, 66, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(6, 66, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(7, 66, "DOUBLE", 2, Block: "A", Amenities: mhb),
                new FloorPlan(8, 66, "DOUBLE", 2, Block: "A", Amenities: mhb),
                // Block B: 7 floors ≈ 112
                new FloorPlan(0, 16, "DOUBLE", 2, Block: "B", Amenities: mhb),
                new FloorPlan(1, 16, "DOUBLE", 2, Block: "B", Amenities: mhb),
                new FloorPlan(2, 16, "DOUBLE", 2, Block: "B", Amenities: mhb),
                new FloorPlan(3, 16, "DOUBLE", 2, Block: "B", Amenities: mhb),
                new FloorPlan(4, 16, "DOUBLE", 2, Block: "B", Amenities: mhb),
                new FloorPlan(5, 16, "DOUBLE", 2, Block: "B", Amenities: mhb),
                new FloorPlan(6, 16, "DOUBLE", 2, Block: "B", Amenities: mhb),
                // Block C: 6 floors ≈ 96
                new FloorPlan(0, 16, "DOUBLE", 2, Block: "C", Amenities: mhb),
                new FloorPlan(1, 16, "DOUBLE", 2, Block: "C", Amenities: mhb),
                new FloorPlan(2, 16, "DOUBLE", 2, Block: "C", Amenities: mhb),
                new FloorPlan(3, 16, "DOUBLE", 2, Block: "C", Amenities: mhb),
                new FloorPlan(4, 16, "DOUBLE", 2, Block: "C", Amenities: mhb),
                new FloorPlan(5, 16, "DOUBLE", 2, Block: "C", Amenities: mhb),
                // Block D: 7 floors ≈ 190
                new FloorPlan(0, 22, "DOUBLE", 2, Block: "D", Amenities: mhb),
                new FloorPlan(1, 24, "DOUBLE", 2, Block: "D", Amenities: mhb),
                new FloorPlan(2, 24, "DOUBLE", 2, Block: "D", Amenities: mhb),
                new FloorPlan(3, 24, "DOUBLE", 2, Block: "D", Amenities: mhb),
                new FloorPlan(4, 24, "DOUBLE", 2, Block: "D", Amenities: mhb),
                new FloorPlan(5, 24, "DOUBLE", 2, Block: "D", Amenities: mhb),
                new FloorPlan(6, 24, "DOUBLE", 2, Block: "D", Amenities: mhb),
                new FloorPlan(7, 24, "DOUBLE", 2, Block: "D", Amenities: mhb),
                // Block E: 6 floors ≈ 96
                new FloorPlan(0, 16, "DOUBLE", 2, Block: "E", Amenities: mhb),
                new FloorPlan(1, 16, "DOUBLE", 2, Block: "E", Amenities: mhb),
                new FloorPlan(2, 16, "DOUBLE", 2, Block: "E", Amenities: mhb),
                new FloorPlan(3, 16, "DOUBLE", 2, Block: "E", Amenities: mhb),
                new FloorPlan(4, 16, "DOUBLE", 2, Block: "E", Amenities: mhb),
                new FloorPlan(5, 16, "DOUBLE", 2, Block: "E", Amenities: mhb),
                // Block F: 6 floors ≈ 96
                new FloorPlan(0, 16, "DOUBLE", 2, Block: "F", Amenities: mhb),
                new FloorPlan(1, 16, "DOUBLE", 2, Block: "F", Amenities: mhb),
                new FloorPlan(2, 16, "DOUBLE", 2, Block: "F", Amenities: mhb),
                new FloorPlan(3, 16, "DOUBLE", 2, Block: "F", Amenities: mhb),
                new FloorPlan(4, 16, "DOUBLE", 2, Block: "F", Amenities: mhb),
                new FloorPlan(5, 16, "DOUBLE", 2, Block: "F", Amenities: mhb),
                // Block G: 7 floors ≈ 422
                new FloorPlan(0, 59, "DOUBLE", 2, Block: "G", Amenities: mhb),
                new FloorPlan(1, 67, "DOUBLE", 2, Block: "G", Amenities: mhb),
                new FloorPlan(2, 70, "DOUBLE", 2, Block: "G", Amenities: mhb),
                new FloorPlan(3, 70, "DOUBLE", 2, Block: "G", Amenities: mhb),
                new FloorPlan(4, 70, "DOUBLE", 2, Block: "G", Amenities: mhb),
                new FloorPlan(5, 70, "DOUBLE", 2, Block: "G", Amenities: mhb),
                new FloorPlan(6, 16, "DOUBLE", 2, Block: "G", Amenities: mhb),
            }, new[]
            {
                new SpecialRoom("MBH2-D-WDN", "WARDEN", 1, 1, "D Block Warden Room", true, "D"),
                new SpecialRoom("MBH2-G-WDN", "WARDEN", 1, 1, "G Block Warden Room", true, "G"),
                new SpecialRoom("MBH2-D-GST1", "GUEST", 0, 2, "D Block Guest Room 1", Block: "D"),
                new SpecialRoom("MBH2-D-GST2", "GUEST", 0, 2, "D Block Guest Room 2", Block: "D"),
                new SpecialRoom("MBH2-G-SICK", "SPECIAL", 1, 0, "G Block Sick Room", Block: "G"),
                new SpecialRoom("MBH2-D-DOC", "SPECIAL", 0, 0, "D Block Doctor Consulting Room", Block: "D"),
                new SpecialRoom("MBH2-B-NURSE", "SPECIAL", 1, 0, "B Block Male Nurse Room", Block: "B"),
            }),

            // LH: 5 blocks, 345 rooms (B1:44, B2:74, B3:172, B4:48, REC:7)
            new HostelRoomPlan("LH", 345, new[]
            {
                // Block 1: Double + Four-Seated (44 rooms)
                new FloorPlan(0,  3, "DOUBLE", 2, Block: "B1", Amenities: std),
                new FloorPlan(0,  8, "FOUR-SEATED", 4, Block: "B1", Amenities: std),
                new FloorPlan(1,  6, "DOUBLE", 2, Block: "B1", Amenities: std),
                new FloorPlan(1,  1, "TRIPLE", 3, Block: "B1", Amenities: std),
                new FloorPlan(1,  7, "FOUR-SEATED", 4, Block: "B1", Amenities: std),
                new FloorPlan(2,  6, "DOUBLE", 2, Block: "B1", Amenities: std),
                new FloorPlan(2,  8, "FOUR-SEATED", 4, Block: "B1", Amenities: std),
                // Block 2: Single (74 rooms)
                new FloorPlan(0, 23, "SINGLE", 1, Block: "B2", Amenities: std),
                new FloorPlan(1, 24, "SINGLE", 1, Block: "B2", Amenities: std),
                new FloorPlan(2, 25, "SINGLE", 1, Block: "B2", Amenities: std),
                // Block 3: Single + mixed (172 rooms)
                new FloorPlan(0, 15, "SINGLE", 1, Block: "B3", Amenities: std),
                new FloorPlan(1, 47, "SINGLE", 1, Block: "B3", Amenities: std),
                new FloorPlan(2, 48, "SINGLE", 1, Block: "B3", Amenities: std),
                new FloorPlan(3, 52, "SINGLE", 1, Block: "B3", Amenities: std),
                // Block 4: Four-Seated (48 rooms)
                new FloorPlan(1,  8, "FOUR-SEATED", 4, Block: "B4", Amenities: std),
                new FloorPlan(2, 12, "FOUR-SEATED", 4, Block: "B4", Amenities: std),
                new FloorPlan(3, 12, "FOUR-SEATED", 4, Block: "B4", Amenities: std),
            }, new[]
            {
                new SpecialRoom("LH-B1-OFC", "SPECIAL", 0, 0, "Office Room (B1)", Block: "B1"),
                new SpecialRoom("LH-B1-RT", "SPECIAL", 0, 0, "RT Room (B1)", Block: "B1"),
                new SpecialRoom("LH-B1-CMN", "SPECIAL", 1, 0, "Common Room (B1)", Block: "B1"),
                new SpecialRoom("LH-B1-TV", "SPECIAL", 1, 0, "TV Room (B1)", Block: "B1"),
                new SpecialRoom("LH-B1-CMP", "SPECIAL", 2, 0, "Computer Room (B1)", Block: "B1"),
                new SpecialRoom("LH-B2-SICK", "SPECIAL", 0, 0, "Sick Room (B2)", Block: "B2"),
                new SpecialRoom("LH-B2-RT", "SPECIAL", 1, 0, "RT Room (B2)", Block: "B2"),
                new SpecialRoom("LH-B3-DORM", "SPECIAL", 0, 8, "Dormitory (8-seated, B3)", Block: "B3"),
                new SpecialRoom("LH-B3-CMP", "SPECIAL", 0, 0, "Computer Room (B3)", Block: "B3"),
                new SpecialRoom("LH-B3-ELEC", "SPECIAL", 0, 0, "Electrical Room (B3)", Block: "B3"),
                new SpecialRoom("LH-B3-SICK", "SPECIAL", 1, 0, "Sick Room (B3)", Block: "B3"),
                new SpecialRoom("LH-B3-OFC", "SPECIAL", 1, 0, "Office Room (B3)", Block: "B3"),
                new SpecialRoom("LH-B3-LIB", "SPECIAL", 2, 0, "Library (B3)", Block: "B3"),
                new SpecialRoom("LH-B4-STR", "SPECIAL", 0, 0, "Store Room (B4)", Block: "B4"),
                new SpecialRoom("LH-B4-LAUN", "SPECIAL", 0, 0, "Laundry (B4)", Block: "B4"),
                new SpecialRoom("LH-WDN", "WARDEN", 1, 1, "Warden Room (B4)", true, "B4"),
                new SpecialRoom("LH-B4-GST1", "GUEST", 1, 2, "Guest Room 1 (B4)", Block: "B4"),
                new SpecialRoom("LH-B4-GST2", "GUEST", 1, 2, "Guest Room 2 (B4)", Block: "B4"),
                new SpecialRoom("LH-B4-GST3", "GUEST", 1, 2, "Guest Room 3 (B4)", Block: "B4"),
                new SpecialRoom("LH-B4-OFC", "SPECIAL", 1, 0, "Office Room (B4)", Block: "B4"),
                new SpecialRoom("LH-B4-CONV", "SPECIAL", 1, 0, "Convener Office (B4)", Block: "B4"),
                new SpecialRoom("LH-B4-STF", "SPECIAL", 1, 0, "Staff Room (B4)", Block: "B4"),
                new SpecialRoom("LH-B4-SICK", "SPECIAL", 1, 0, "Sick Room (B4)", Block: "B4"),
                new SpecialRoom("LH-REC-GYM", "SPECIAL", 0, 0, "GYM (Recreation)", Block: "REC"),
                new SpecialRoom("LH-REC-TT", "SPECIAL", 1, 0, "Table Tennis (Recreation)", Block: "REC"),
                new SpecialRoom("LH-REC-CARROM", "SPECIAL", 1, 0, "Carrom Board (Recreation)", Block: "REC"),
                new SpecialRoom("LH-REC-CHESS", "SPECIAL", 1, 0, "Chess Room (Recreation)", Block: "REC"),
            }),

            // MHL: 9 floors, 516 rooms (494 student double + 22 special)
            new HostelRoomPlan("MHL", 516, new[]
            {
                new FloorPlan(0, 36, "DOUBLE", 2, Amenities: std),
                new FloorPlan(1, 54, "DOUBLE", 2, Amenities: std),
                new FloorPlan(2, 58, "DOUBLE", 2, Amenities: std),
                new FloorPlan(3, 66, "DOUBLE", 2, Amenities: std),
                new FloorPlan(4, 66, "DOUBLE", 2, Amenities: std),
                new FloorPlan(5, 66, "DOUBLE", 2, Amenities: std),
                new FloorPlan(6, 66, "DOUBLE", 2, Amenities: std),
                new FloorPlan(7, 66, "DOUBLE", 2, Amenities: std),
                new FloorPlan(8, 16, "DOUBLE", 2, Amenities: std),
            }, new[]
            {
                // GF special (4): store + 3 office
                new SpecialRoom("MHL-STR-GF", "SPECIAL", 0, 0, "Store Room (GF)"),
                new SpecialRoom("MHL-OFC1", "SPECIAL", 0, 0, "Office Room 1"),
                new SpecialRoom("MHL-OFC2", "SPECIAL", 0, 0, "Office Room 2"),
                new SpecialRoom("MHL-OFC3", "SPECIAL", 0, 0, "Office Room 3"),
                // 1F special (8): 3 sick + 1 store + 1 elec + 3 guest
                new SpecialRoom("MHL-SICK1", "SPECIAL", 1, 2, "Sick Room 1"),
                new SpecialRoom("MHL-SICK2", "SPECIAL", 1, 2, "Sick Room 2"),
                new SpecialRoom("MHL-SICK3", "SPECIAL", 1, 2, "Sick Room 3"),
                new SpecialRoom("MHL-STR-1F", "SPECIAL", 1, 0, "Store Room (1F)"),
                new SpecialRoom("MHL-ELEC", "SPECIAL", 1, 0, "Electrical Room"),
                new SpecialRoom("MHL-GST1", "GUEST", 1, 4, "Guest Room 1 (4-seated)"),
                new SpecialRoom("MHL-GST2", "GUEST", 1, 4, "Guest Room 2 (4-seated)"),
                new SpecialRoom("MHL-GST3", "GUEST", 1, 2, "Guest Room 3 (2-seated)"),
                // 2F special (5): 4 guest + 1 store
                new SpecialRoom("MHL-GST4", "GUEST", 2, 2, "Guest Room 4 (2-seated)"),
                new SpecialRoom("MHL-GST5", "GUEST", 2, 2, "Guest Room 5 (2-seated)"),
                new SpecialRoom("MHL-GST6", "GUEST", 2, 4, "Guest Room 6 (4-seated)"),
                new SpecialRoom("MHL-GST7", "GUEST", 2, 4, "Guest Room 7 (4-seated)"),
                new SpecialRoom("MHL-STR-2F", "SPECIAL", 2, 0, "Store Room (2F)"),
                // 3F-7F: 1 store each (5 total)
                new SpecialRoom("MHL-STR-3F", "SPECIAL", 3, 0, "Store Room (3F)"),
                new SpecialRoom("MHL-STR-4F", "SPECIAL", 4, 0, "Store Room (4F)"),
                new SpecialRoom("MHL-STR-5F", "SPECIAL", 5, 0, "Store Room (5F)"),
                new SpecialRoom("MHL-STR-6F", "SPECIAL", 6, 0, "Store Room (6F)"),
                new SpecialRoom("MHL-STR-7F", "SPECIAL", 7, 0, "Store Room (7F)"),
            }),

            // MBA Hostel: 4 buildings (Entrance:19, A:64, B:64, C:72), 219 rooms
            new HostelRoomPlan("MBA-HOSTEL", 219, new[]
            {
                // A Block: GF=laundry (0 rooms), F1-F3=double 16/floor, F4=single 16 (intl)
                new FloorPlan(1, 16, "DOUBLE", 2, Block: "A", Amenities: std),
                new FloorPlan(2, 16, "DOUBLE", 2, Block: "A", Amenities: std),
                new FloorPlan(3, 16, "DOUBLE", 2, Block: "A", Amenities: std),
                new FloorPlan(4, 16, "SINGLE", 1, Block: "A", Amenities: std),
                // B Block: 4 floors x 16 double
                new FloorPlan(0, 16, "DOUBLE", 2, Block: "B", Amenities: std),
                new FloorPlan(1, 16, "DOUBLE", 2, Block: "B", Amenities: std),
                new FloorPlan(2, 16, "DOUBLE", 2, Block: "B", Amenities: std),
                new FloorPlan(3, 16, "DOUBLE", 2, Block: "B", Amenities: std),
                // C Block: 4 floors x 18 double
                new FloorPlan(0, 18, "DOUBLE", 2, Block: "C", Amenities: std),
                new FloorPlan(1, 18, "DOUBLE", 2, Block: "C", Amenities: std),
                new FloorPlan(2, 18, "DOUBLE", 2, Block: "C", Amenities: std),
                new FloorPlan(3, 18, "DOUBLE", 2, Block: "C", Amenities: std),
                // Entrance Building: 1F guest rooms
                new FloorPlan(1, 10, "GUEST", 2, Block: "ENT", Amenities: std),
            }, new[]
            {
                // Entrance GF
                new SpecialRoom("MBA-MESS", "SPECIAL", 0, 0, "Mess", Block: "ENT"),
                new SpecialRoom("MBA-STR-GF", "SPECIAL", 0, 0, "Store Room", Block: "ENT"),
                // Entrance 1F
                new SpecialRoom("MBA-WDN", "WARDEN", 1, 1, "Warden Room", true, "ENT"),
                new SpecialRoom("MBA-OFC", "SPECIAL", 1, 0, "Office Room", Block: "ENT"),
                new SpecialRoom("MBA-STF", "SPECIAL", 1, 0, "Staff Room", Block: "ENT"),
                // Entrance 2F
                new SpecialRoom("MBA-STD", "SPECIAL", 2, 0, "Study Room", Block: "ENT"),
                new SpecialRoom("MBA-REC", "SPECIAL", 2, 0, "Recreation Room", Block: "ENT"),
                new SpecialRoom("MBA-STR-2F", "SPECIAL", 2, 0, "Store Room (2F)", Block: "ENT"),
                new SpecialRoom("MBA-CMN", "SPECIAL", 2, 0, "Common Room", Block: "ENT"),
                // A Block
                new SpecialRoom("MBA-A-LAUN", "SPECIAL", 0, 0, "Laundry/Drying Area", Block: "A"),
                new SpecialRoom("MBA-A-SICK1", "SPECIAL", 1, 0, "Sick Room 1 (A)", Block: "A"),
                new SpecialRoom("MBA-A-SICK2", "SPECIAL", 1, 0, "Sick Room 2 (A)", Block: "A"),
                new SpecialRoom("MBA-A-KITCHEN", "SPECIAL", 4, 0, "Kitchen (International)", Block: "A"),
            }),
        };
    }

    /// <summary>
    /// Copies warden photos from NITC-Hostels-Data/Wardens/ to wwwroot/uploads/wardens/
    /// and sets profileimageurl on each warden user record. Idempotent.
    /// </summary>
    private static async Task SeedWardenProfileImages(HostelDbContext db)
    {
        // Mapping: email → source image filename (from NITC-Hostels-Data/Wardens/)
        var wardenImageMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["chiefwarden@nitc.ac.in"]        = "Dr. K. Haribabu.png",
            ["warden_ahostel_sm@nitc.ac.in"] = "subashish mandal.jpg",
            ["warden_ahostel_sf@nitc.ac.in"] = "95905 - Dr Shareef M.jpg",
            ["warden_bhostel_pd@nitc.ac.in"] = "Pranesh Das.jpg",
            ["warden_chostel_ms@nitc.ac.in"] = "Sankaralingam 01.jpg",
            ["warden_chostel_ds@nitc.ac.in"] = "Photo_v1 - Devesh Shukla.jpg",
            ["warden_dhostel_sd@nitc.ac.in"] = "Sudev das.jpeg",
            ["warden_ehostel_lk@nitc.ac.in"] = "Lalit_pic - Lalit Kumar.jpg",
            ["warden_fhostel_kk@nitc.ac.in"] = "Kiruthiga K.jpeg",
            ["warden_ghl_ss@nitc.ac.in"]     = "Samiksha.jpg",
            ["warden_pg1_nt@nitc.ac.in"]     = "Nehem Tudu.png",
            ["warden_pg2_bk@nitc.ac.in"]     = "Basil kuriachen.jpg",
            ["warden_mhb1_rv@nitc.ac.in"]    = "Vijayakumar Ramakrishnan.jpg",
            ["warden_mhb2a_sc@nitc.ac.in"]   = "DSC_0871 (1) - Sudarshan Annadanam.JPG",
            ["warden_mhb2a_nk@nitc.ac.in"]   = "Passport photo - Dr Noel Jacob K.jpg",
            ["warden_mhb2a_st@nitc.ac.in"]   = "Srinivasa T.M.jpg",
            ["warden_mhb2b_sn@nitc.ac.in"]   = "suresh - Dr Suresh Kumar Nadupuri (2).jpg",
            ["warden_mhb2de_mk@nitc.ac.in"]  = "Madhavan - Madhavan K.jpg",
            ["warden_mhb2g_sb@nitc.ac.in"]   = "7L5A1959 - Copy - Sharu B K.JPG",
            ["warden_mhb2g_aa@nitc.ac.in"]   = "photo_NITC_joining - Allen Anilkumar (1).jpg",
            ["warden_lh_tv@nitc.ac.in"]       = "Veni - Veni T.png",
            ["warden_mhl_sp@nitc.ac.in"]      = "Seethalakshmi P.jpg",
            ["warden_mhl_sm@nitc.ac.in"]      = "Shreelakshmi.jfif",
            ["warden_mba_mm@nitc.ac.in"]      = "Manju Mahipalan.png",
        };

        // Ensure all wardens exist in DB (handles case where main seed already ran before a warden was added)
        var tenantId = await GetNitcTenantId(db);
        if (tenantId != Guid.Empty)
        {
            // Wardens that might be missing from initial seed
            var missingWardens = new[]
            {
                new { Email = "warden_bhostel_am@nitc.ac.in", First = "Ashiq Muhammed", Last = "P E", Phone = "9483910501", Dept = "EED", Designation = "Warden - B Hostel" },
            };
            foreach (var w in missingWardens)
            {
                var userExists = await db.Users.AnyAsync(u => u.Email == w.Email);
                if (!userExists)
                {
                    var wardenRoleId = await db.Roles.Where(r => r.Code == "WARDEN").Select(r => r.Id).FirstOrDefaultAsync();
                    if (wardenRoleId != Guid.Empty)
                    {
                        var pwHash = "$2a$11$placeholder";
                        await db.Database.ExecuteSqlAsync(
                            $@"INSERT INTO users (userid, tenantid, email, firstname, lastname, passwordhash, department, designation, phone, isactive, createdat, updatedat)
                               VALUES (gen_random_uuid(), {tenantId}, {w.Email}, {w.First}, {w.Last}, {pwHash}, {w.Dept}, {w.Designation}, {w.Phone}, true, NOW(), NOW())");
                        // Get the newly created user ID and assign warden role
                        var newUserId = await db.Users.Where(u => u.Email == w.Email).Select(u => u.Id).FirstOrDefaultAsync();
                        if (newUserId != Guid.Empty)
                        {
                            await db.Database.ExecuteSqlAsync(
                                $@"INSERT INTO userroles (userroleid, userid, roleid, assignedat, assignedby)
                                   SELECT gen_random_uuid(), {newUserId}, {wardenRoleId}, NOW(), {newUserId}
                                   WHERE NOT EXISTS (SELECT 1 FROM userroles WHERE userid = {newUserId} AND roleid = {wardenRoleId})");
                        }
                        Console.WriteLine($"[WardenImages] Inserted missing warden: {w.Email}");
                    }
                }
            }
        }

        // Resolve paths: source folder is relative to solution root
        // At runtime, ContentRootPath is the HostelMS.Api folder, so go up to find NITC-Hostels-Data
        var apiDir = AppContext.BaseDirectory; // e.g. .../bin/Debug/net10.0/
        // Walk up to find the workspace root (contains NITC-Hostels-Data)
        var searchDir = new DirectoryInfo(apiDir);
        string? sourceFolder = null;
        for (int i = 0; i < 10; i++)
        {
            if (searchDir == null) break;
            var candidate = Path.Combine(searchDir.FullName, "NITC-Hostels-Data", "Wardens");
            if (Directory.Exists(candidate))
            {
                sourceFolder = candidate;
                break;
            }
            searchDir = searchDir.Parent;
        }

        if (sourceFolder == null)
        {
            Console.WriteLine("[WardenImages] NITC-Hostels-Data/Wardens folder not found, skipping image seed.");
            return;
        }

        // Destination: wwwroot/uploads/wardens/ (relative to content root)
        // We need to find the wwwroot folder similarly
        var wwwrootSearch = new DirectoryInfo(apiDir);
        string? wwwrootPath = null;
        for (int i = 0; i < 10; i++)
        {
            if (wwwrootSearch == null) break;
            // Look for the HostelMS.Api/wwwroot folder
            var candidate = Path.Combine(wwwrootSearch.FullName, "wwwroot");
            if (Directory.Exists(candidate))
            {
                wwwrootPath = candidate;
                break;
            }
            wwwrootSearch = wwwrootSearch.Parent;
        }

        if (wwwrootPath == null)
        {
            // Create wwwroot in the project directory (walk up from bin to find .csproj)
            var projSearch = new DirectoryInfo(apiDir);
            for (int i = 0; i < 10; i++)
            {
                if (projSearch == null) break;
                if (projSearch.GetFiles("*.csproj").Length > 0)
                {
                    wwwrootPath = Path.Combine(projSearch.FullName, "wwwroot");
                    Directory.CreateDirectory(wwwrootPath);
                    break;
                }
                projSearch = projSearch.Parent;
            }
        }

        if (wwwrootPath == null)
        {
            Console.WriteLine("[WardenImages] Could not locate wwwroot, skipping image seed.");
            return;
        }

        var destFolder = Path.Combine(wwwrootPath, "uploads", "wardens");
        Directory.CreateDirectory(destFolder);

        int copied = 0, updated = 0;

        foreach (var (email, sourceFile) in wardenImageMap)
        {
            var sourcePath = Path.Combine(sourceFolder, sourceFile);
            if (!File.Exists(sourcePath))
            {
                Console.WriteLine($"[WardenImages] Source not found: {sourceFile}");
                continue;
            }

            // Clean destination filename: email prefix + original extension
            var emailSlug = email.Replace("@nitc.ac.in", "").Replace("@", "_");
            var ext = Path.GetExtension(sourceFile).ToLowerInvariant();
            // Normalize jfif to jpg
            if (ext == ".jfif") ext = ".jpg";
            var destFileName = $"{emailSlug}{ext}";
            var destPath = Path.Combine(destFolder, destFileName);

            // Copy if not already there or size differs
            var srcInfo = new FileInfo(sourcePath);
            var dstInfo = new FileInfo(destPath);
            if (!dstInfo.Exists || dstInfo.Length != srcInfo.Length)
            {
                File.Copy(sourcePath, destPath, overwrite: true);
                copied++;
            }

            // Update DB: set profileimageurl
            var urlPath = $"/uploads/wardens/{destFileName}";
            var emailLower = email.ToLowerInvariant();
            var rowsAffected = await db.Database.ExecuteSqlAsync(
                $"UPDATE users SET profileimageurl = {urlPath} WHERE LOWER(email) = {emailLower} AND (profileimageurl IS NULL OR profileimageurl != {urlPath})");
            if (rowsAffected > 0) updated++;
        }

        Console.WriteLine($"[WardenImages] Done: {copied} images copied, {updated} DB records updated (of {wardenImageMap.Count} mapped).");
    }
}
