// =====================================================
// Application Layer - SuperAdmin Data Transfer Objects
// =====================================================

using System.ComponentModel.DataAnnotations;
using HostelMS.Domain.Enums;

namespace HostelMS.Application.DTOs.SuperAdmin
{
    /// <summary>
    /// Impersonation session details
    /// </summary>
    public class ImpersonationSessionDto
    {
        public Guid Id { get; set; }
        public Guid AdminUserId { get; set; }
        public string AdminUserName { get; set; } = string.Empty;
        public string AdminUserEmail { get; set; } = string.Empty;
        public Guid TargetUserId { get; set; }
        public string TargetUserName { get; set; } = string.Empty;
        public string TargetUserEmail { get; set; } = string.Empty;
        public List<string> TargetUserRoles { get; set; } = new();
        public Guid? TargetTenantId { get; set; }
        public string? TargetTenantName { get; set; }
        public ImpersonationMode Mode { get; set; }
        public string ModeDisplay => Mode == ImpersonationMode.ViewOnly ? "View Only" : "Full Access";
        public DateTime StartedAt { get; set; }
        public DateTime ExpiresAt { get; set; }
        public DateTime? EndedAt { get; set; }
        public string? EndReason { get; set; }
        public bool IsActive { get; set; }
        public int RemainingMinutes => IsActive ? (int)Math.Max(0, (ExpiresAt - DateTime.UtcNow).TotalMinutes) : 0;
    }

    /// <summary>
    /// Request to start impersonation
    /// </summary>
    public class StartImpersonationRequest
    {
        [Required]
        public Guid TargetUserId { get; set; }

        [Required]
        public ImpersonationMode Mode { get; set; } = ImpersonationMode.ViewOnly;
    }

    /// <summary>
    /// Response when impersonation starts
    /// </summary>
    public class ImpersonationStartResponse
    {
        public ImpersonationSessionDto Session { get; set; } = new();
        public string AccessToken { get; set; } = string.Empty;
        public string RefreshToken { get; set; } = string.Empty;
        public DateTime ExpiresAt { get; set; }
        public UserDto ImpersonatedUser { get; set; } = new();
    }

    /// <summary>
    /// Request to end impersonation
    /// </summary>
    public class EndImpersonationRequest
    {
        public string Reason { get; set; } = "manual";
    }

    /// <summary>
    /// Tenant summary for SuperAdmin dashboard
    /// </summary>
    public class TenantSummaryDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Code { get; set; } = string.Empty;
        public string? Subdomain { get; set; }
        public string? Domain { get; set; }
        public string? ContactEmail { get; set; }
        public int UserCount { get; set; }
        public int HostelCount { get; set; }
        public int BookingCount { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>
    /// Detailed tenant information
    /// </summary>
    public class TenantDetailDto : TenantSummaryDto
    {
        public string? ContactPhone { get; set; }
        public string? Address { get; set; }
        public string? LogoUrl { get; set; }
        public decimal TotalRevenue { get; set; }
        public int ActiveBookings { get; set; }
        public int TotalRooms { get; set; }
        public int AvailableRooms { get; set; }
        public List<UserSummaryDto> RecentUsers { get; set; } = new();
        public List<HostelSummaryDto> Hostels { get; set; } = new();
    }

    /// <summary>
    /// Hostel summary for tenant details
    /// </summary>
    public class HostelSummaryDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Code { get; set; } = string.Empty;
        public string Type { get; set; } = string.Empty;
        public int TotalRooms { get; set; }
        public int AvailableRooms { get; set; }
        public bool IsActive { get; set; }
    }

    /// <summary>
    /// User summary for cross-tenant user browser
    /// </summary>
    public class UserSummaryDto
    {
        public Guid Id { get; set; }
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string? LastName { get; set; }
        public string FullName => $"{FirstName} {LastName}".Trim();
        public string? Phone { get; set; }
        public string? Department { get; set; }
        public List<string> Roles { get; set; } = new();
        public Guid? TenantId { get; set; }
        public string? TenantName { get; set; }
        public Guid? AssignedHostelId { get; set; }
        public string? AssignedHostelName { get; set; }
        public bool IsActive { get; set; }
        public DateTime? LastLoginAt { get; set; }
        public bool CanImpersonate { get; set; } = true;
    }

    /// <summary>
    /// Detailed user information for SuperAdmin
    /// </summary>
    public class UserDetailDto : UserSummaryDto
    {
        public string? EmployeeId { get; set; }
        public string? Designation { get; set; }
        public string? ProfileImageUrl { get; set; }
        public DateTime CreatedAt { get; set; }
        public int BookingCount { get; set; }
        public List<UserActivityDto> RecentActivity { get; set; } = new();
    }

    /// <summary>
    /// User activity log entry
    /// </summary>
    public class UserActivityDto
    {
        public string Action { get; set; } = string.Empty;
        public string EntityType { get; set; } = string.Empty;
        public string? EntityId { get; set; }
        public string? Description { get; set; }
        public DateTime Timestamp { get; set; }
    }

    /// <summary>
    /// Search parameters for cross-tenant user search
    /// </summary>
    public class UserSearchParams
    {
        public string? SearchTerm { get; set; }
        public Guid? TenantId { get; set; }
        public string? Role { get; set; }
        public bool? IsActive { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;
        public string SortBy { get; set; } = "LastLoginAt";
        public bool SortDescending { get; set; } = true;
    }

    /// <summary>
    /// Global analytics for SuperAdmin dashboard
    /// </summary>
    public class GlobalAnalyticsDto
    {
        public int TotalTenants { get; set; }
        public int ActiveTenants { get; set; }
        public int TotalUsers { get; set; }
        public int ActiveUsers { get; set; }
        public int TotalHostels { get; set; }
        public int TotalRooms { get; set; }
        public int TotalBookings { get; set; }
        public int ActiveBookings { get; set; }
        public decimal TotalRevenue { get; set; }
        public decimal MonthlyRevenue { get; set; }
        public Dictionary<string, int> BookingsByStatus { get; set; } = new();
        public Dictionary<string, int> UsersByRole { get; set; } = new();
        public Dictionary<string, int> BookingsByTenant { get; set; } = new();
        public List<TenantRevenueDto> RevenueByTenant { get; set; } = new();
        public List<DailyAnalyticsDto> DailyTrend { get; set; } = new();
    }

    /// <summary>
    /// Revenue per tenant
    /// </summary>
    public class TenantRevenueDto
    {
        public Guid TenantId { get; set; }
        public string TenantName { get; set; } = string.Empty;
        public decimal Revenue { get; set; }
        public int BookingCount { get; set; }
    }

    /// <summary>
    /// Daily analytics data point
    /// </summary>
    public class DailyAnalyticsDto
    {
        public DateTime Date { get; set; }
        public int NewBookings { get; set; }
        public int Checkins { get; set; }
        public int Checkouts { get; set; }
        public decimal Revenue { get; set; }
    }

    /// <summary>
    /// Impersonation session search/filter params
    /// </summary>
    public class ImpersonationHistoryParams
    {
        public Guid? AdminUserId { get; set; }
        public Guid? TargetUserId { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
        public bool? ActiveOnly { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;
    }

    /// <summary>
    /// System health check response
    /// </summary>
    public class SystemHealthDto
    {
        public string Status { get; set; } = "Healthy";
        public DateTime CheckedAt { get; set; } = DateTime.UtcNow;
        public Dictionary<string, string> Services { get; set; } = new();
        public long DatabaseLatencyMs { get; set; }
        public long MemoryUsageMb { get; set; }
        public double CpuUsagePercent { get; set; }
    }
}
