using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;
using HostelMS.Api.Models;
using HostelMS.Api.Models.Requests;
using HostelMS.Api.Extensions;
using HostelMS.Api.Services;
using ClosedXML.Excel;
using System.Data.Common;

namespace HostelMS.Api.Endpoints;

public static class RoomEndpoints
{
    public static RouteGroupBuilder MapRoomEndpoints(this RouteGroupBuilder group)
    {
        // GET /api/v1/rooms
        group.MapGet("/", async (HostelDbContext db, HostelAuthorizationService hostelAuth, [AsParameters] PaginationParams p, Guid? hostelId, string? status) =>
        {
            var query = db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .AsQueryable();

            // Apply hostel-scoped filtering (Warden/Caretaker see only their hostels)
            query = await hostelAuth.ApplyHostelScopeAsync(query);

            if (hostelId.HasValue)
                query = query.Where(r => r.HostelId == hostelId);

            if (!string.IsNullOrEmpty(status) && Enum.TryParse<RoomStatus>(status, true, out var statusEnum))
                query = query.Where(r => r.Status == statusEnum);

            if (!string.IsNullOrEmpty(p.Search))
                query = query.Where(r => r.RoomNumber.Contains(p.Search) ||
                    (r.Block != null && r.Block.Contains(p.Search)));

            query = query.OrderBy(r => r.RoomNumber);

            var result = await query.ToPagedResponseAsync(p);
            return Results.Ok(new { success = true, data = result.Data.Select(r => r.ToDto()), pagination = result.Pagination });
        }).AllowAnonymous();

        // GET /api/v1/rooms/{id}
        group.MapGet("/{id:guid}", async (Guid id, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .FirstOrDefaultAsync(r => r.Id == id);

            return room is null
                ? Results.NotFound(ApiResponse<object>.Error("Room not found"))
                : Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        }).AllowAnonymous();

        // POST /api/v1/rooms
        group.MapPost("/", async (CreateRoomRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var room = req.ToEntity(tenantId);

            db.Rooms.Add(room);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/rooms/{room.Id}", ApiResponse<object>.Ok(room.ToDto()));
        });

        // PUT /api/v1/rooms/{id}
        group.MapPut("/{id:guid}", async (Guid id, UpdateRoomRequest req, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            if (req.RoomTypeId.HasValue) room.RoomTypeId = req.RoomTypeId.Value;
            if (req.RoomNumber != null) room.RoomNumber = req.RoomNumber;
            if (req.Floor != null) room.Floor = req.Floor;
            if (req.Block != null) room.Block = req.Block;
            if (req.Description != null) room.Description = req.Description;
            if (req.ImageUrl != null) room.ImageUrl = req.ImageUrl;
            if (req.BedCount.HasValue) room.BedCount = req.BedCount.Value;
            if (req.DailyRate.HasValue) room.DailyRate = req.DailyRate.Value;
            if (req.Amenities != null) room.Amenities = req.Amenities;
            if (req.Notes != null) room.Notes = req.Notes;
            if (req.IsReservedForWarden.HasValue) room.IsReservedForWarden = req.IsReservedForWarden.Value;
            if (req.IsActive.HasValue) room.IsActive = req.IsActive.Value;

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        });

        // DELETE /api/v1/rooms/{id}
        group.MapDelete("/{id:guid}", async (Guid id, HostelDbContext db) =>
        {
            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            db.Rooms.Remove(room);
            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<bool>.Ok(true));
        });

        // POST /api/v1/rooms/availability/check
        group.MapPost("/availability/check", async (CheckAvailabilityRequest req, HostelDbContext db) =>
        {
            var query = db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .Where(r => r.IsActive && r.Status == RoomStatus.Available);

            if (req.HostelId.HasValue)
                query = query.Where(r => r.HostelId == req.HostelId);

            query = query.Where(r => (r.BedCount - r.CurrentOccupancy) >= req.NumberOfBeds);

            var availableRooms = await query.ToListAsync();

            // Check for date conflicts in booking rooms
            var conflictingRoomIds = await db.BookingRooms
                .Where(br => br.Status != BookingRoomStatus.Cancelled && br.Status != BookingRoomStatus.Vacated)
                .Where(br => br.CheckInDate < req.CheckOutDate && br.CheckOutDate > req.CheckInDate)
                .Select(br => br.RoomId)
                .Distinct()
                .ToListAsync();

            var result = availableRooms
                .Where(r => !conflictingRoomIds.Contains(r.Id))
                .Select(r => r.ToDto());

            return Results.Ok(ApiResponse<object>.Ok(result));
        }).AllowAnonymous();

        // POST /api/v1/rooms/{id}/block
        group.MapPost("/{id:guid}/block", async (Guid id, BlockRoomRequest req, HostelDbContext db, DevAuthContext auth, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            var userId = await auth.GetUserIdAsync();
            var tenantId = await auth.GetTenantIdAsync();

            room.Status = RoomStatus.Blocked;
            room.Notes = req.Reason;

            // Create availability records for the blocked period
            for (var date = req.StartDate.Date; date <= req.EndDate.Date; date = date.AddDays(1))
            {
                var availability = new RoomAvailability
                {
                    TenantId = tenantId,
                    RoomId = id,
                    Date = date,
                    Status = AvailabilityStatus.Blocked,
                    BlockReason = req.Reason,
                    BlockedBy = userId
                };
                db.RoomAvailabilities.Add(availability);
            }

            await db.SaveChangesAsync();
            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        })
        .RequireAuthorization("CanUpdateRoomStatus");

        // POST /api/v1/rooms/{id}/unblock
        group.MapPost("/{id:guid}/unblock", async (Guid id, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms.FindAsync(id);
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            room.Status = RoomStatus.Available;
            room.Notes = null;

            // Remove future blocked availability records
            var blockedRecords = await db.RoomAvailabilities
                .Where(ra => ra.RoomId == id && ra.Status == AvailabilityStatus.Blocked && ra.Date >= DateTime.UtcNow.Date)
                .ToListAsync();

            db.RoomAvailabilities.RemoveRange(blockedRecords);
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        })
        .RequireAuthorization("CanUpdateRoomStatus");

        // PUT /api/v1/rooms/{id}/amenities
        group.MapPut("/{id:guid}/amenities", async (Guid id, UpdateRoomAmenitiesRequest req, HostelDbContext db, HostelAuthorizationService hostelAuth) =>
        {
            // Check if user has access to this room's hostel
            await hostelAuth.EnsureCanAccessRoomAsync(id);

            var room = await db.Rooms
                .Include(r => r.Hostel)
                .Include(r => r.RoomType)
                .FirstOrDefaultAsync(r => r.Id == id);
            
            if (room is null) return Results.NotFound(ApiResponse<object>.Error("Room not found"));

            // Convert array to JSON string for storage
            room.Amenities = req.Amenities != null && req.Amenities.Count > 0 
                ? System.Text.Json.JsonSerializer.Serialize(req.Amenities) 
                : null;
            await db.SaveChangesAsync();

            return Results.Ok(ApiResponse<object>.Ok(room.ToDto()));
        });

        // GET /api/v1/rooms/types
        group.MapGet("/types", async (HostelDbContext db) =>
        {
            var types = await db.RoomTypes.Where(rt => rt.IsActive).ToListAsync();
            return Results.Ok(ApiResponse<object>.Ok(types.Select(rt => rt.ToDto())));
        }).AllowAnonymous();

        // POST /api/v1/rooms/types
        group.MapPost("/types", async (CreateRoomTypeRequest req, HostelDbContext db, DevAuthContext auth) =>
        {
            var tenantId = await auth.GetTenantIdAsync();
            var roomType = req.ToEntity(tenantId);

            db.RoomTypes.Add(roomType);
            await db.SaveChangesAsync();

            return Results.Created($"/api/v1/rooms/types/{roomType.Id}", ApiResponse<object>.Ok(roomType.ToDto()));
        });

        // GET /api/v1/rooms/export — Download all rooms as xlsx (same format as Hostel-Room-Collection.xlsx)
        group.MapGet("/export", async (HostelDbContext db) =>
        {
            var conn = db.Database.GetDbConnection();
            await conn.OpenAsync();

            try
            {
                // Same query as generate-room-collection-sheet.mjs
                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    SELECT h.hostelname, h.hostelcode, h.hostelid,
                           b.buildingname, b.buildingcode, b.buildingid,
                           hf.floorname, r.floornumber,
                           r.roomnumber, r.roomcategory, r.bedcount, r.dailyrate, r.status
                    FROM rooms r
                    JOIN hostels h ON r.hostelid = h.hostelid
                    LEFT JOIN buildings b ON r.buildingid = b.buildingid
                    LEFT JOIN hostelfloors hf ON hf.buildingid = r.buildingid AND hf.floornumber = r.floornumber
                    ORDER BY h.hostelname, b.buildingname, r.floornumber, r.roomnumber";

                using var reader = await cmd.ExecuteReaderAsync();
                var rows = new List<Dictionary<string, object?>>();
                while (await reader.ReadAsync())
                {
                    rows.Add(new Dictionary<string, object?>
                    {
                        ["hostelname"] = reader.IsDBNull(reader.GetOrdinal("hostelname")) ? null : reader.GetString(reader.GetOrdinal("hostelname")),
                        ["hostelcode"] = reader.IsDBNull(reader.GetOrdinal("hostelcode")) ? null : reader.GetString(reader.GetOrdinal("hostelcode")),
                        ["buildingname"] = reader.IsDBNull(reader.GetOrdinal("buildingname")) ? null : reader.GetString(reader.GetOrdinal("buildingname")),
                        ["floorname"] = reader.IsDBNull(reader.GetOrdinal("floorname")) ? null : reader.GetString(reader.GetOrdinal("floorname")),
                        ["floornumber"] = reader.IsDBNull(reader.GetOrdinal("floornumber")) ? (int?)null : reader.GetInt32(reader.GetOrdinal("floornumber")),
                        ["roomnumber"] = reader.IsDBNull(reader.GetOrdinal("roomnumber")) ? null : reader.GetString(reader.GetOrdinal("roomnumber")),
                        ["bedcount"] = reader.IsDBNull(reader.GetOrdinal("bedcount")) ? (int?)null : reader.GetInt32(reader.GetOrdinal("bedcount")),
                        ["dailyrate"] = reader.IsDBNull(reader.GetOrdinal("dailyrate")) ? (decimal?)null : reader.GetDecimal(reader.GetOrdinal("dailyrate")),
                        ["status"] = reader.IsDBNull(reader.GetOrdinal("status")) ? null : reader.GetString(reader.GetOrdinal("status")),
                    });
                }

                // Group by hostel
                var byHostel = rows.GroupBy(r => r["hostelname"]?.ToString() ?? "Unknown")
                    .OrderBy(g => g.Key)
                    .ToDictionary(g => g.Key, g => new {
                        Code = g.First()["hostelcode"]?.ToString() ?? "",
                        Rooms = g.ToList()
                    });

                const string defaultAmenities = "Wi-Fi, Bed, Mattress, Pillow, Study Table, Chair, Cupboard, Fan, Tubelight, Power Socket, Mirror, Dustbin";

                var campusMap = new Dictionary<string, string>
                {
                    ["A-HOSTEL"] = "Central", ["B-HOSTEL"] = "Central", ["C-HOSTEL"] = "Central",
                    ["D-HOSTEL"] = "Central", ["E-HOSTEL"] = "Central", ["F-HOSTEL"] = "Central",
                    ["GH"] = "Central", ["ATITHI"] = "Central", ["PGI"] = "Central", ["PGII"] = "Central",
                    ["PG-I"] = "Central", ["PG-II"] = "Central", ["RSH"] = "Central", ["GHL"] = "Central",
                    ["MBH1"] = "West", ["MBH2"] = "West", ["MBH-1"] = "West", ["MBH-2"] = "West",
                    ["LH"] = "West Ladies", ["MHL"] = "West Ladies", ["MBA"] = "West Ladies", ["MBA-HOSTEL"] = "West Ladies",
                };

                using var workbook = new XLWorkbook();

                // ── Main summary sheet ──
                var mainSheet = workbook.Worksheets.Add("Main");
                mainSheet.Cell(1, 1).Value = "NITC Hostels - Room Data Collection Sheet";
                mainSheet.Cell(1, 1).Style.Font.Bold = true;
                mainSheet.Cell(1, 1).Style.Font.FontSize = 14;
                mainSheet.Range(1, 1, 1, 6).Merge();

                mainSheet.Cell(3, 1).Value = "Instructions:";
                mainSheet.Cell(3, 1).Style.Font.Bold = true;
                mainSheet.Cell(4, 1).Value = "1. Each hostel has its own tab — click the tab at the bottom to navigate";
                mainSheet.Cell(5, 1).Value = "2. For each room, fill in: Room Type, Daily Rate (₹), and Amenities";
                mainSheet.Cell(6, 1).Value = "3. Room Types: Single / Double / Triple / Four-Seated / Suite / Dormitory / Attached AC / Attached Non-AC";
                mainSheet.Cell(7, 1).Value = "4. Amenities: Default amenities are pre-filled. Add/remove as needed (comma-separated)";
                mainSheet.Cell(8, 1).Value = "5. Common: " + defaultAmenities;
                mainSheet.Cell(9, 1).Value = "6. Additional: AC, Geyser, Attached Bathroom, Balcony, TV, Refrigerator, Washing Machine, Water Purifier";

                var mainHeaders = new[] { "Hostel Name", "Code", "Campus", "Total Rooms", "Rooms Filled", "Status" };
                for (int i = 0; i < mainHeaders.Length; i++)
                {
                    mainSheet.Cell(11, i + 1).Value = mainHeaders[i];
                    mainSheet.Cell(11, i + 1).Style.Font.Bold = true;
                    mainSheet.Cell(11, i + 1).Style.Fill.BackgroundColor = XLColor.LightGray;
                }

                int mainRow = 12;
                foreach (var (hostelName, data) in byHostel)
                {
                    mainSheet.Cell(mainRow, 1).Value = hostelName;
                    mainSheet.Cell(mainRow, 2).Value = data.Code;
                    mainSheet.Cell(mainRow, 3).Value = campusMap.GetValueOrDefault(data.Code, "");
                    mainSheet.Cell(mainRow, 4).Value = data.Rooms.Count;
                    mainSheet.Cell(mainRow, 6).Value = "Pending";
                    mainRow++;
                }

                mainSheet.Column(1).Width = 30;
                mainSheet.Column(2).Width = 14;
                mainSheet.Column(3).Width = 14;
                mainSheet.Column(4).Width = 14;
                mainSheet.Column(5).Width = 14;
                mainSheet.Column(6).Width = 12;

                // ── Per-hostel sheets ──
                foreach (var (hostelName, data) in byHostel)
                {
                    // Sheet name max 31 chars, strip invalid chars
                    var sheetName = hostelName.Length > 31 ? hostelName[..31] : hostelName;
                    sheetName = sheetName.Replace("/", "-").Replace("\\", "-").Replace("*", "").Replace("?", "").Replace("[", "").Replace("]", "");

                    var ws = workbook.Worksheets.Add(sheetName);

                    // Header rows
                    ws.Cell(1, 1).Value = hostelName;
                    ws.Cell(1, 1).Style.Font.Bold = true;
                    ws.Cell(1, 1).Style.Font.FontSize = 14;
                    ws.Range(1, 1, 1, 5).Merge();

                    ws.Cell(2, 1).Value = $"Code: {data.Code}";
                    ws.Cell(2, 4).Value = $"Total Rooms: {data.Rooms.Count}";

                    ws.Cell(4, 1).Value = "Fill in the yellow columns (Room Type, Daily Rate, Amenities) for each room.";
                    ws.Cell(4, 1).Style.Font.Italic = true;
                    ws.Range(4, 1, 4, 9).Merge();

                    ws.Cell(5, 1).Value = "Room Types: Single / Double / Triple / Four-Seated / Suite / Dormitory / Attached AC / Attached Non-AC";
                    ws.Range(5, 1, 5, 9).Merge();

                    // Column headers (row 7)
                    var colHeaders = new[] { "S.No", "Building", "Floor", "Floor No.", "Room Number", "Current Beds", "Room Type (Fill)", "Daily Rate ₹ (Fill)", "Amenities (Fill)", "Status", "Notes" };
                    for (int i = 0; i < colHeaders.Length; i++)
                    {
                        ws.Cell(7, i + 1).Value = colHeaders[i];
                        ws.Cell(7, i + 1).Style.Font.Bold = true;
                        ws.Cell(7, i + 1).Style.Fill.BackgroundColor = XLColor.LightGray;
                        ws.Cell(7, i + 1).Style.Border.BottomBorder = XLBorderStyleValues.Thin;
                    }
                    // Highlight fillable columns header
                    for (int i = 6; i <= 8; i++) // cols G, H, I (1-indexed 7,8,9)
                    {
                        ws.Cell(7, i + 1).Style.Fill.BackgroundColor = XLColor.LightYellow;
                    }

                    // Group rooms by building → floor
                    var byBuilding = data.Rooms
                        .GroupBy(r => r["buildingname"]?.ToString() ?? hostelName)
                        .OrderBy(g => g.Key);

                    int sno = 0;
                    int dataRow = 8;
                    foreach (var buildingGroup in byBuilding)
                    {
                        var byFloor = buildingGroup
                            .GroupBy(r => new { Floor = r["floorname"]?.ToString() ?? $"Floor {r["floornumber"] ?? 0}", Num = (int)(r["floornumber"] ?? 0) })
                            .OrderBy(g => g.Key.Num);

                        foreach (var floorGroup in byFloor)
                        {
                            var sortedRooms = floorGroup.OrderBy(r => r["roomnumber"]?.ToString(), StringComparer.OrdinalIgnoreCase);
                            foreach (var rm in sortedRooms)
                            {
                                sno++;
                                ws.Cell(dataRow, 1).Value = sno;
                                ws.Cell(dataRow, 2).Value = buildingGroup.Key;
                                ws.Cell(dataRow, 3).Value = floorGroup.Key.Floor;
                                ws.Cell(dataRow, 4).Value = (int)(rm["floornumber"] ?? 0);
                                ws.Cell(dataRow, 5).Value = rm["roomnumber"]?.ToString() ?? "";
                                ws.Cell(dataRow, 6).Value = (int)(rm["bedcount"] ?? 0);
                                // Columns G, H are empty (user fills)
                                ws.Cell(dataRow, 9).Value = defaultAmenities; // Pre-filled amenities
                                ws.Cell(dataRow, 10).Value = rm["status"]?.ToString() ?? "Available";

                                // Yellow background for fillable cells
                                ws.Cell(dataRow, 7).Style.Fill.BackgroundColor = XLColor.LightYellow;
                                ws.Cell(dataRow, 8).Style.Fill.BackgroundColor = XLColor.LightYellow;
                                ws.Cell(dataRow, 9).Style.Fill.BackgroundColor = XLColor.LightYellow;

                                dataRow++;
                            }
                        }
                    }

                    // Footer
                    dataRow++;
                    ws.Cell(dataRow, 1).Value = "Total Rooms:";
                    ws.Cell(dataRow, 1).Style.Font.Bold = true;
                    ws.Cell(dataRow, 2).Value = sno;
                    ws.Cell(dataRow, 2).Style.Font.Bold = true;

                    // Column widths
                    ws.Column(1).Width = 6;
                    ws.Column(2).Width = 22;
                    ws.Column(3).Width = 18;
                    ws.Column(4).Width = 10;
                    ws.Column(5).Width = 14;
                    ws.Column(6).Width = 12;
                    ws.Column(7).Width = 20;
                    ws.Column(8).Width = 16;
                    ws.Column(9).Width = 60;
                    ws.Column(10).Width = 12;
                    ws.Column(11).Width = 25;
                }

                // Write to memory stream
                using var ms = new MemoryStream();
                workbook.SaveAs(ms);
                ms.Position = 0;
                var bytes = ms.ToArray();

                var timestamp = DateTime.UtcNow.ToString("yyyyMMdd-HHmmss");
                return Results.File(bytes,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    $"Hostel-Room-Collection-{timestamp}.xlsx");
            }
            finally
            {
                await conn.CloseAsync();
            }
        }).AllowAnonymous();

        return group;
    }
}
