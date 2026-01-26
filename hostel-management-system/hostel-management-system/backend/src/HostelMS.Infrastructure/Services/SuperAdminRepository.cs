using Dapper;
using HostelMS.Application.DTOs.SuperAdmin;
using HostelMS.Application.DTOs.Common;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace HostelMS.Infrastructure.Services;

/// <summary>
/// Repository for SuperAdmin queries using raw SQL via Dapper.
/// Bypasses EF Core to avoid entity configuration conflicts with PostgreSQL schema.
/// </summary>
public class SuperAdminRepository
{
    private readonly string _connectionString;
    private readonly ILogger<SuperAdminRepository> _logger;

    public SuperAdminRepository(IConfiguration configuration, ILogger<SuperAdminRepository> logger)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("DefaultConnection connection string not found");
        _logger = logger;
    }

    /// <summary>
    /// Get global analytics with simple count queries
    /// </summary>
    public async Task<GlobalAnalyticsDto> GetGlobalAnalyticsAsync()
    {
        using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync();

        var analytics = new GlobalAnalyticsDto();

        // Basic counts - simple queries that won't fail
        var countsSql = @"
            SELECT
                (SELECT COUNT(*) FROM tenants) as TotalTenants,
                (SELECT COUNT(*) FROM tenants WHERE isactive = true) as ActiveTenants,
                (SELECT COUNT(*) FROM users) as TotalUsers,
                (SELECT COUNT(*) FROM users WHERE isactive = true) as ActiveUsers,
                (SELECT COUNT(*) FROM hostels WHERE isactive = true) as TotalHostels,
                (SELECT COUNT(*) FROM rooms WHERE isactive = true) as TotalRooms,
                (SELECT COUNT(*) FROM bookings) as TotalBookings,
                (SELECT COUNT(*) FROM bookings WHERE status IN ('Confirmed', 'CheckedIn')) as ActiveBookings
        ";

        var counts = await conn.QuerySingleAsync<dynamic>(countsSql);
        analytics.TotalTenants = (int)(counts.totaltenants ?? 0);
        analytics.ActiveTenants = (int)(counts.activetenants ?? 0);
        analytics.TotalUsers = (int)(counts.totalusers ?? 0);
        analytics.ActiveUsers = (int)(counts.activeusers ?? 0);
        analytics.TotalHostels = (int)(counts.totalhostels ?? 0);
        analytics.TotalRooms = (int)(counts.totalrooms ?? 0);
        analytics.TotalBookings = (int)(counts.totalbookings ?? 0);
        analytics.ActiveBookings = (int)(counts.activebookings ?? 0);

        // Revenue stats - with error handling
        try
        {
            var revenueSql = @"
                SELECT COALESCE(SUM(amount), 0) as TotalRevenue
                FROM payments
                WHERE completedat IS NOT NULL
            ";
            analytics.TotalRevenue = await conn.QuerySingleAsync<decimal>(revenueSql);

            var monthStart = new DateTime(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1, 0, 0, 0, DateTimeKind.Utc);
            var monthlyRevenueSql = @"
                SELECT COALESCE(SUM(amount), 0) as MonthlyRevenue
                FROM payments
                WHERE completedat IS NOT NULL AND completedat >= @monthStart
            ";
            analytics.MonthlyRevenue = await conn.QuerySingleAsync<decimal>(monthlyRevenueSql, new { monthStart });
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to calculate revenue stats");
            analytics.TotalRevenue = 0;
            analytics.MonthlyRevenue = 0;
        }

        // Bookings by status
        try
        {
            var statusSql = @"
                SELECT status, COUNT(*) as count
                FROM bookings
                GROUP BY status
            ";
            var statusResults = await conn.QueryAsync<dynamic>(statusSql);
            analytics.BookingsByStatus = statusResults.ToDictionary(
                r => (string)r.status,
                r => (int)r.count
            );
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to calculate bookings by status");
            analytics.BookingsByStatus = new Dictionary<string, int>();
        }

        // Users by role
        try
        {
            var rolesSql = @"
                SELECT r.rolecode, COUNT(*) as count
                FROM userroles ur
                JOIN roles r ON ur.roleid = r.roleid
                GROUP BY r.rolecode
            ";
            var rolesResults = await conn.QueryAsync<dynamic>(rolesSql);
            analytics.UsersByRole = rolesResults.ToDictionary(
                r => (string)r.rolecode,
                r => (int)r.count
            );
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to calculate users by role");
            analytics.UsersByRole = new Dictionary<string, int>();
        }

        // Bookings by tenant
        try
        {
            var tenantBookingsSql = @"
                SELECT t.tenantname, COUNT(b.bookingid) as count
                FROM tenants t
                LEFT JOIN bookings b ON t.tenantid = b.tenantid
                GROUP BY t.tenantname
            ";
            var tenantResults = await conn.QueryAsync<dynamic>(tenantBookingsSql);
            analytics.BookingsByTenant = tenantResults.ToDictionary(
                r => (string)(r.tenantname ?? "Unknown"),
                r => (int)r.count
            );
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to calculate bookings by tenant");
            analytics.BookingsByTenant = new Dictionary<string, int>();
        }

        // Revenue by tenant
        try
        {
            var revenueByTenantSql = @"
                SELECT
                    t.tenantid as TenantId,
                    t.tenantname as TenantName,
                    COALESCE(SUM(p.amount), 0) as Revenue,
                    COUNT(DISTINCT p.bookingid) as BookingCount
                FROM tenants t
                LEFT JOIN payments p ON t.tenantid = p.tenantid AND p.completedat IS NOT NULL
                GROUP BY t.tenantid, t.tenantname
            ";
            analytics.RevenueByTenant = (await conn.QueryAsync<TenantRevenueDto>(revenueByTenantSql)).ToList();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to calculate revenue by tenant");
            analytics.RevenueByTenant = new List<TenantRevenueDto>();
        }

        // Daily trend (last 30 days)
        try
        {
            var now = DateTime.UtcNow;
            var thirtyDaysAgo = now.Date.AddDays(-30);
            var today = now.Date;

            // Generate date series and get bookings
            var dailyTrendSql = @"
                WITH date_series AS (
                    SELECT generate_series(@startDate::date, @endDate::date, '1 day'::interval)::date as date
                ),
                daily_bookings AS (
                    SELECT DATE(createdat) as date, COUNT(*) as count
                    FROM bookings
                    WHERE createdat >= @startDate
                    GROUP BY DATE(createdat)
                ),
                daily_checkins AS (
                    SELECT DATE(checkedinat) as date, COUNT(*) as count
                    FROM bookings
                    WHERE checkedinat >= @startDate
                    GROUP BY DATE(checkedinat)
                ),
                daily_checkouts AS (
                    SELECT DATE(checkedoutat) as date, COUNT(*) as count
                    FROM bookings
                    WHERE checkedoutat >= @startDate
                    GROUP BY DATE(checkedoutat)
                ),
                daily_revenue AS (
                    SELECT DATE(completedat) as date, COALESCE(SUM(amount), 0) as revenue
                    FROM payments
                    WHERE completedat >= @startDate AND completedat IS NOT NULL
                    GROUP BY DATE(completedat)
                )
                SELECT
                    ds.date as Date,
                    COALESCE(db.count, 0) as NewBookings,
                    COALESCE(dci.count, 0) as Checkins,
                    COALESCE(dco.count, 0) as Checkouts,
                    COALESCE(dr.revenue, 0) as Revenue
                FROM date_series ds
                LEFT JOIN daily_bookings db ON ds.date = db.date
                LEFT JOIN daily_checkins dci ON ds.date = dci.date
                LEFT JOIN daily_checkouts dco ON ds.date = dco.date
                LEFT JOIN daily_revenue dr ON ds.date = dr.date
                ORDER BY ds.date
            ";

            analytics.DailyTrend = (await conn.QueryAsync<DailyAnalyticsDto>(dailyTrendSql, new { startDate = thirtyDaysAgo, endDate = today })).ToList();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to calculate daily trend");
            analytics.DailyTrend = new List<DailyAnalyticsDto>();
        }

        return analytics;
    }

    /// <summary>
    /// Get all tenants with summary statistics
    /// </summary>
    public async Task<List<TenantSummaryDto>> GetAllTenantsAsync()
    {
        using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync();

        var sql = @"
            SELECT
                t.tenantid as Id,
                t.tenantname as Name,
                t.tenantcode as Code,
                t.subdomain,
                t.domain,
                t.contactemail as ContactEmail,
                t.isactive as IsActive,
                t.createdat as CreatedAt,
                (SELECT COUNT(*) FROM users WHERE tenantid = t.tenantid AND isactive = true) as UserCount,
                (SELECT COUNT(*) FROM hostels WHERE tenantid = t.tenantid AND isactive = true) as HostelCount,
                (SELECT COUNT(*) FROM bookings WHERE tenantid = t.tenantid) as BookingCount
            FROM tenants t
            WHERE t.isactive = true
            ORDER BY t.tenantname
        ";

        return (await conn.QueryAsync<TenantSummaryDto>(sql)).ToList();
    }

    /// <summary>
    /// Get tenant details by ID
    /// </summary>
    public async Task<TenantDetailDto?> GetTenantDetailAsync(Guid tenantId)
    {
        using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync();

        var sql = @"
            SELECT
                t.tenantid as Id,
                t.tenantname as Name,
                t.tenantcode as Code,
                t.subdomain,
                t.domain,
                t.contactemail as ContactEmail,
                t.contactphone as ContactPhone,
                t.address,
                t.logourl as LogoUrl,
                t.isactive as IsActive,
                t.createdat as CreatedAt,
                (SELECT COUNT(*) FROM users WHERE tenantid = t.tenantid AND isactive = true) as UserCount,
                (SELECT COUNT(*) FROM hostels WHERE tenantid = t.tenantid AND isactive = true) as HostelCount,
                (SELECT COUNT(*) FROM bookings WHERE tenantid = t.tenantid) as BookingCount,
                (SELECT COUNT(*) FROM bookings WHERE tenantid = t.tenantid AND status IN ('Confirmed', 'CheckedIn')) as ActiveBookings,
                (SELECT COUNT(*) FROM rooms WHERE tenantid = t.tenantid AND isactive = true) as TotalRooms,
                (SELECT COUNT(*) FROM rooms WHERE tenantid = t.tenantid AND isactive = true AND status = 'Available') as AvailableRooms
            FROM tenants t
            WHERE t.tenantid = @tenantId
        ";

        var tenant = await conn.QuerySingleOrDefaultAsync<TenantDetailDto>(sql, new { tenantId });
        if (tenant == null) return null;

        // Get total revenue
        try
        {
            var revenueSql = @"
                SELECT COALESCE(SUM(amount), 0)
                FROM payments
                WHERE tenantid = @tenantId AND completedat IS NOT NULL
            ";
            tenant.TotalRevenue = await conn.QuerySingleAsync<decimal>(revenueSql, new { tenantId });
        }
        catch
        {
            tenant.TotalRevenue = 0;
        }

        // Get recent users
        var usersSql = @"
            SELECT
                u.userid as Id,
                u.email,
                u.firstname as FirstName,
                u.lastname as LastName,
                u.phone,
                u.department,
                u.isactive as IsActive,
                u.lastloginat as LastLoginAt,
                u.tenantid as TenantId
            FROM users u
            WHERE u.tenantid = @tenantId
            ORDER BY u.createdat DESC
            LIMIT 5
        ";
        var users = (await conn.QueryAsync<UserSummaryDto>(usersSql, new { tenantId })).ToList();

        // Get roles for each user
        foreach (var user in users)
        {
            var rolesSql = @"
                SELECT r.rolecode
                FROM userroles ur
                JOIN roles r ON ur.roleid = r.roleid
                WHERE ur.userid = @userId
            ";
            user.Roles = (await conn.QueryAsync<string>(rolesSql, new { userId = user.Id })).ToList();
            user.TenantName = tenant.Name;
            user.CanImpersonate = !user.Roles.Contains("SUPER_ADMIN");
        }

        tenant.RecentUsers = users;

        // Get hostels
        var hostelsSql = @"
            SELECT
                h.hostelid as Id,
                h.hostelname as Name,
                h.hostelcode as Code,
                h.hosteltype as Type,
                h.totalrooms as TotalRooms,
                (SELECT COUNT(*) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true AND r.status = 'Available') as AvailableRooms,
                h.isactive as IsActive
            FROM hostels h
            WHERE h.tenantid = @tenantId
        ";
        tenant.Hostels = (await conn.QueryAsync<HostelSummaryDto>(hostelsSql, new { tenantId })).ToList();

        return tenant;
    }

    /// <summary>
    /// Get paginated user list with filters
    /// </summary>
    public async Task<PagedResponse<UserSummaryDto>> GetAllUsersAsync(UserSearchParams searchParams)
    {
        using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync();

        var offset = (searchParams.Page - 1) * searchParams.PageSize;

        // Build WHERE clause
        var whereConditions = new List<string>();
        var parameters = new DynamicParameters();

        if (!string.IsNullOrWhiteSpace(searchParams.SearchTerm))
        {
            whereConditions.Add(@"(
                LOWER(u.email) LIKE @searchTerm OR
                LOWER(u.firstname) LIKE @searchTerm OR
                LOWER(COALESCE(u.lastname, '')) LIKE @searchTerm OR
                LOWER(COALESCE(u.department, '')) LIKE @searchTerm
            )");
            parameters.Add("searchTerm", $"%{searchParams.SearchTerm.ToLower()}%");
        }

        if (searchParams.TenantId.HasValue)
        {
            whereConditions.Add("u.tenantid = @tenantId");
            parameters.Add("tenantId", searchParams.TenantId.Value);
        }

        if (searchParams.IsActive.HasValue)
        {
            whereConditions.Add("u.isactive = @isActive");
            parameters.Add("isActive", searchParams.IsActive.Value);
        }

        if (!string.IsNullOrWhiteSpace(searchParams.Role))
        {
            whereConditions.Add("EXISTS (SELECT 1 FROM userroles ur JOIN roles r ON ur.roleid = r.roleid WHERE ur.userid = u.userid AND r.rolecode = @role)");
            parameters.Add("role", searchParams.Role);
        }

        var whereClause = whereConditions.Count > 0 ? "WHERE " + string.Join(" AND ", whereConditions) : "";

        // Determine sort column
        var sortColumn = searchParams.SortBy?.ToLower() switch
        {
            "email" => "u.email",
            "firstname" => "u.firstname",
            "createdat" => "u.createdat",
            _ => "u.lastloginat"
        };
        var sortDirection = searchParams.SortDescending ? "DESC NULLS LAST" : "ASC NULLS LAST";

        // Count query
        var countSql = $@"
            SELECT COUNT(*)
            FROM users u
            {whereClause}
        ";
        var totalCount = await conn.QuerySingleAsync<int>(countSql, parameters);

        // Main query
        var sql = $@"
            SELECT
                u.userid as Id,
                u.email,
                u.firstname as FirstName,
                u.lastname as LastName,
                u.phone,
                u.department,
                u.isactive as IsActive,
                u.lastloginat as LastLoginAt,
                u.tenantid as TenantId,
                t.tenantname as TenantName
            FROM users u
            LEFT JOIN tenants t ON u.tenantid = t.tenantid
            {whereClause}
            ORDER BY {sortColumn} {sortDirection}
            LIMIT @pageSize OFFSET @offset
        ";

        parameters.Add("pageSize", searchParams.PageSize);
        parameters.Add("offset", offset);

        var users = (await conn.QueryAsync<UserSummaryDto>(sql, parameters)).ToList();

        // Get roles for each user
        foreach (var user in users)
        {
            var rolesSql = @"
                SELECT r.rolecode
                FROM userroles ur
                JOIN roles r ON ur.roleid = r.roleid
                WHERE ur.userid = @userId
            ";
            user.Roles = (await conn.QueryAsync<string>(rolesSql, new { userId = user.Id })).ToList();
            user.CanImpersonate = !user.Roles.Contains("SUPER_ADMIN");
        }

        return new PagedResponse<UserSummaryDto>
        {
            Items = users,
            Page = searchParams.Page,
            PageSize = searchParams.PageSize,
            TotalCount = totalCount
        };
    }

    /// <summary>
    /// Get user detail by ID
    /// </summary>
    public async Task<UserDetailDto?> GetUserDetailAsync(Guid userId)
    {
        using var conn = new NpgsqlConnection(_connectionString);
        await conn.OpenAsync();

        var sql = @"
            SELECT
                u.userid as Id,
                u.email,
                u.firstname as FirstName,
                u.lastname as LastName,
                u.phone,
                u.department,
                u.employeeid as EmployeeId,
                u.designation,
                u.profileimageurl as ProfileImageUrl,
                u.isactive as IsActive,
                u.lastloginat as LastLoginAt,
                u.createdat as CreatedAt,
                u.tenantid as TenantId,
                t.tenantname as TenantName
            FROM users u
            LEFT JOIN tenants t ON u.tenantid = t.tenantid
            WHERE u.userid = @userId
        ";

        var user = await conn.QuerySingleOrDefaultAsync<UserDetailDto>(sql, new { userId });
        if (user == null) return null;

        // Get roles
        var rolesSql = @"
            SELECT r.rolecode
            FROM userroles ur
            JOIN roles r ON ur.roleid = r.roleid
            WHERE ur.userid = @userId
        ";
        user.Roles = (await conn.QueryAsync<string>(rolesSql, new { userId })).ToList();
        user.CanImpersonate = !user.Roles.Contains("SUPER_ADMIN");

        // Get booking count
        var bookingCountSql = @"
            SELECT COUNT(*)
            FROM bookings
            WHERE requestedbyid = @userId
        ";
        user.BookingCount = await conn.QuerySingleAsync<int>(bookingCountSql, new { userId });

        // Get recent activity from audit logs
        try
        {
            var activitySql = @"
                SELECT
                    action as Action,
                    entityname as EntityType,
                    entityid as EntityId,
                    newvalues as Description,
                    timestamp as Timestamp
                FROM auditlogs
                WHERE userid = @userId
                ORDER BY timestamp DESC
                LIMIT 10
            ";
            user.RecentActivity = (await conn.QueryAsync<UserActivityDto>(activitySql, new { userId })).ToList();
        }
        catch
        {
            user.RecentActivity = new List<UserActivityDto>();
        }

        return user;
    }
}
