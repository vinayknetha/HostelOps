// =====================================================
// Application Layer - Service Interfaces
// =====================================================

namespace HostelMS.Application.Interfaces
{
    using HostelMS.Application.DTOs;
    using HostelMS.Application.DTOs.Auth;
    using HostelMS.Application.DTOs.Common;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// Authentication service interface
    /// </summary>
    public interface IAuthService
    {
        Task<ApiResponse<LoginResponse>> LoginAsync(LoginRequest request);
        Task<ApiResponse<LoginResponse>> RefreshTokenAsync(RefreshTokenRequest request);
        Task<ApiResponse<bool>> LogoutAsync(string refreshToken);
        Task<ApiResponse<bool>> RevokeAllTokensAsync(Guid userId);
        Task<ApiResponse<UserDto>> RegisterAsync(RegisterRequest request);
        Task<ApiResponse<bool>> ForgotPasswordAsync(ForgotPasswordRequest request);
        Task<ApiResponse<bool>> ResetPasswordAsync(ResetPasswordRequest request);
        Task<ApiResponse<bool>> ChangePasswordAsync(Guid userId, ChangePasswordRequest request);
        Task<ApiResponse<bool>> VerifyEmailAsync(string token);
        Task<ApiResponse<bool>> ResendVerificationEmailAsync(string email);
    }

    /// <summary>
    /// User management service interface
    /// </summary>
    public interface IUserService
    {
        Task<ApiResponse<UserDto>> GetByIdAsync(Guid id);
        Task<ApiResponse<UserDto>> GetByEmailAsync(string email);
        Task<ApiResponse<PagedResponse<UserDto>>> GetAllAsync(PaginationParams pagination, string? department = null, string? role = null);
        Task<ApiResponse<UserDto>> CreateAsync(CreateUserRequest request);
        Task<ApiResponse<UserDto>> UpdateAsync(Guid id, UpdateUserRequest request);
        Task<ApiResponse<bool>> DeleteAsync(Guid id);
        Task<ApiResponse<bool>> ActivateAsync(Guid id);
        Task<ApiResponse<bool>> DeactivateAsync(Guid id);
        Task<ApiResponse<List<SelectOption>>> GetDepartmentsAsync();
        Task<ApiResponse<List<UserDto>>> GetByRoleAsync(string roleCode);
    }

    /// <summary>
    /// Role management service interface
    /// </summary>
    public interface IRoleService
    {
        Task<ApiResponse<List<SelectOption>>> GetAllRolesAsync();
        Task<ApiResponse<List<string>>> GetUserRolesAsync(Guid userId);
        Task<ApiResponse<bool>> AssignRoleAsync(Guid userId, Guid roleId);
        Task<ApiResponse<bool>> RemoveRoleAsync(Guid userId, Guid roleId);
    }

    /// <summary>
    /// Hostel management service interface
    /// </summary>
    public interface IHostelService
    {
        Task<ApiResponse<HostelDto>> GetByIdAsync(Guid id);
        Task<ApiResponse<PagedResponse<HostelDto>>> GetAllAsync(PaginationParams pagination);
        Task<ApiResponse<List<SelectOption>>> GetHostelOptionsAsync();
        Task<ApiResponse<HostelDto>> CreateAsync(CreateHostelRequest request);
        Task<ApiResponse<HostelDto>> UpdateAsync(Guid id, CreateHostelRequest request);
        Task<ApiResponse<bool>> DeleteAsync(Guid id);
        Task<ApiResponse<DashboardStatsDto>> GetHostelStatsAsync(Guid hostelId);
    }

    /// <summary>
    /// Room management service interface
    /// </summary>
    public interface IRoomService
    {
        Task<ApiResponse<RoomDto>> GetByIdAsync(Guid id);
        Task<ApiResponse<PagedResponse<RoomDto>>> GetAllAsync(PaginationParams pagination, Guid? hostelId = null, RoomStatus? status = null);
        Task<ApiResponse<List<RoomAvailabilityDto>>> CheckAvailabilityAsync(RoomAvailabilityRequest request);
        Task<ApiResponse<RoomDto>> CreateAsync(CreateRoomRequest request);
        Task<ApiResponse<RoomDto>> UpdateAsync(Guid id, CreateRoomRequest request);
        Task<ApiResponse<bool>> DeleteAsync(Guid id);
        Task<ApiResponse<bool>> UpdateStatusAsync(Guid id, RoomStatus status, string? reason = null);
        Task<ApiResponse<bool>> BlockRoomAsync(Guid id, DateTime fromDate, DateTime toDate, string reason);
        Task<ApiResponse<bool>> UnblockRoomAsync(Guid id, DateTime fromDate, DateTime toDate);
    }

    /// <summary>
    /// Room type management service interface
    /// </summary>
    public interface IRoomTypeService
    {
        Task<ApiResponse<RoomTypeDto>> GetByIdAsync(Guid id);
        Task<ApiResponse<List<RoomTypeDto>>> GetAllAsync();
        Task<ApiResponse<List<SelectOption>>> GetRoomTypeOptionsAsync();
        Task<ApiResponse<RoomTypeDto>> CreateAsync(RoomTypeDto request);
        Task<ApiResponse<RoomTypeDto>> UpdateAsync(Guid id, RoomTypeDto request);
        Task<ApiResponse<bool>> DeleteAsync(Guid id);
    }

    /// <summary>
    /// Guest management service interface
    /// </summary>
    public interface IGuestService
    {
        Task<ApiResponse<GuestDto>> GetByIdAsync(Guid id);
        Task<ApiResponse<GuestDto>> GetByEmailAsync(string email);
        Task<ApiResponse<PagedResponse<GuestDto>>> GetAllAsync(PaginationParams pagination);
        Task<ApiResponse<PagedResponse<GuestDto>>> SearchAsync(string searchTerm, PaginationParams pagination);
        Task<ApiResponse<GuestDto>> CreateAsync(CreateGuestRequest request);
        Task<ApiResponse<GuestDto>> UpdateAsync(Guid id, CreateGuestRequest request);
        Task<ApiResponse<GuestDto>> CreateOrUpdateAsync(CreateGuestRequest request);
        Task<ApiResponse<List<BookingDto>>> GetGuestBookingsAsync(Guid guestId);
    }

    /// <summary>
    /// Booking management service interface
    /// </summary>
    public interface IBookingService
    {
        Task<ApiResponse<BookingDto>> GetByIdAsync(Guid id);
        Task<ApiResponse<BookingDto>> GetByBookingNumberAsync(string bookingNumber);
        Task<ApiResponse<PagedResponse<BookingDto>>> GetAllAsync(PaginationParams pagination, BookingStatus? status = null, DateTime? fromDate = null, DateTime? toDate = null);
        Task<ApiResponse<PagedResponse<BookingDto>>> GetByDepartmentAsync(string department, PaginationParams pagination);
        Task<ApiResponse<PagedResponse<BookingDto>>> GetByInvitedUserAsync(Guid userId, PaginationParams pagination);
        Task<ApiResponse<BookingDto>> CreateAsync(CreateBookingRequest request);
        Task<ApiResponse<BookingDto>> UpdateAsync(Guid id, CreateBookingRequest request);
        Task<ApiResponse<bool>> CancelAsync(Guid id, string reason);
        Task<ApiResponse<bool>> CheckInAsync(Guid id);
        Task<ApiResponse<bool>> CheckOutAsync(Guid id);
        Task<ApiResponse<bool>> AllocateRoomAsync(Guid bookingId, Guid roomId, int beds = 1);
        Task<ApiResponse<bool>> DeallocateRoomAsync(Guid bookingId, Guid roomId);
        Task<ApiResponse<decimal>> CalculateTotalAsync(CreateBookingRequest request);
    }

    /// <summary>
    /// Bulk booking service interface
    /// </summary>
    public interface IBulkBookingService
    {
        Task<ApiResponse<BookingDto>> CreateBulkBookingAsync(CreateBookingRequest request);
        Task<ApiResponse<bool>> UploadGuestListAsync(Guid bookingId, Stream excelStream);
        Task<ApiResponse<List<GuestDto>>> ValidateGuestListAsync(Stream excelStream);
        Task<ApiResponse<byte[]>> DownloadGuestTemplateAsync();
    }

    /// <summary>
    /// Approval workflow service interface
    /// </summary>
    public interface IApprovalService
    {
        Task<ApiResponse<PagedResponse<BookingDto>>> GetPendingApprovalsAsync(Guid approverId, PaginationParams pagination);
        Task<ApiResponse<BookingDto>> ApproveAsync(Guid bookingId, Guid approverId, string? comments = null);
        Task<ApiResponse<BookingDto>> RejectAsync(Guid bookingId, Guid approverId, string reason);
        Task<ApiResponse<BookingDto>> EscalateAsync(Guid bookingId, Guid approverId, string reason);
        Task<ApiResponse<List<ApprovalHistoryDto>>> GetApprovalHistoryAsync(Guid bookingId);
        Task<ApiResponse<int>> GetPendingCountAsync(Guid approverId);
    }

    /// <summary>
    /// Approval history DTO
    /// </summary>
    public class ApprovalHistoryDto
    {
        public Guid Id { get; set; }
        public int LevelOrder { get; set; }
        public string LevelName { get; set; } = string.Empty;
        public UserDto Approver { get; set; } = new();
        public string Action { get; set; } = string.Empty;
        public string? Comments { get; set; }
        public DateTime ActionAt { get; set; }
    }

    /// <summary>
    /// Payment service interface
    /// </summary>
    public interface IPaymentService
    {
        Task<ApiResponse<PaymentInitiationResponse>> InitiatePaymentAsync(InitiatePaymentRequest request);
        Task<ApiResponse<bool>> ProcessCallbackAsync(PaymentCallbackRequest request);
        Task<ApiResponse<PaymentDto>> GetByIdAsync(Guid id);
        Task<ApiResponse<List<PaymentDto>>> GetByBookingAsync(Guid bookingId);
        Task<ApiResponse<bool>> RefundAsync(Guid paymentId, decimal amount, string reason);
        Task<ApiResponse<string>> GeneratePaymentLinkAsync(Guid bookingId, decimal amount, int expiryHours = 24);
        Task<ApiResponse<byte[]>> DownloadReceiptAsync(Guid paymentId);
    }

    /// <summary>
    /// Payment DTO
    /// </summary>
    public class PaymentDto
    {
        public Guid Id { get; set; }
        public string PaymentNumber { get; set; } = string.Empty;
        public Guid BookingId { get; set; }
        public string BookingNumber { get; set; } = string.Empty;
        public decimal Amount { get; set; }
        public string Currency { get; set; } = "INR";
        public string? PaymentMethod { get; set; }
        public string PaymentType { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string? GatewayPaymentId { get; set; }
        public string? ReceiptNumber { get; set; }
        public string? ReceiptUrl { get; set; }
        public DateTime InitiatedAt { get; set; }
        public DateTime? CompletedAt { get; set; }
    }

    /// <summary>
    /// Notification service interface
    /// </summary>
    public interface INotificationService
    {
        Task<ApiResponse<bool>> SendEmailAsync(string to, string subject, string body);
        Task<ApiResponse<bool>> SendSmsAsync(string to, string message);
        Task<ApiResponse<bool>> SendNotificationAsync(Guid userId, string title, string message, string? referenceType = null, Guid? referenceId = null);
        Task<ApiResponse<bool>> SendTemplateNotificationAsync(string templateCode, Dictionary<string, string> placeholders, string recipient, NotificationChannel channel);
        Task<ApiResponse<List<NotificationDto>>> GetUserNotificationsAsync(Guid userId, bool unreadOnly = false);
        Task<ApiResponse<bool>> MarkAsReadAsync(Guid notificationId);
        Task<ApiResponse<int>> GetUnreadCountAsync(Guid userId);
    }

    /// <summary>
    /// Notification DTO
    /// </summary>
    public class NotificationDto
    {
        public Guid Id { get; set; }
        public string Channel { get; set; } = string.Empty;
        public string? Subject { get; set; }
        public string Body { get; set; } = string.Empty;
        public string? ReferenceType { get; set; }
        public Guid? ReferenceId { get; set; }
        public bool IsRead { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? ReadAt { get; set; }
    }

    /// <summary>
    /// Reporting service interface
    /// </summary>
    public interface IReportingService
    {
        Task<ApiResponse<DashboardStatsDto>> GetDashboardStatsAsync();
        Task<ApiResponse<List<OccupancyTrendDto>>> GetOccupancyTrendAsync(DateTime fromDate, DateTime toDate, Guid? hostelId = null);
        Task<ApiResponse<List<BookingsByDepartmentDto>>> GetBookingsByDepartmentAsync(DateTime fromDate, DateTime toDate);
        Task<ApiResponse<byte[]>> ExportBookingsReportAsync(DateTime fromDate, DateTime toDate, string format = "xlsx");
        Task<ApiResponse<byte[]>> ExportOccupancyReportAsync(DateTime fromDate, DateTime toDate, Guid? hostelId = null, string format = "xlsx");
        Task<ApiResponse<byte[]>> ExportRevenueReportAsync(DateTime fromDate, DateTime toDate, string format = "xlsx");
        Task<ApiResponse<List<AuditLogDto>>> GetAuditLogsAsync(PaginationParams pagination, string? entityType = null, Guid? userId = null);
    }

    /// <summary>
    /// Audit log DTO
    /// </summary>
    public class AuditLogDto
    {
        public Guid Id { get; set; }
        public UserDto? User { get; set; }
        public string Action { get; set; } = string.Empty;
        public string EntityType { get; set; } = string.Empty;
        public string? EntityId { get; set; }
        public string? OldValues { get; set; }
        public string? NewValues { get; set; }
        public string? IpAddress { get; set; }
        public DateTime Timestamp { get; set; }
    }

    /// <summary>
    /// Website content service interface
    /// </summary>
    public interface IWebsiteContentService
    {
        Task<ApiResponse<WebsiteSectionDto>> GetSectionAsync(string sectionCode);
        Task<ApiResponse<List<WebsiteSectionDto>>> GetAllSectionsAsync();
        Task<ApiResponse<WebsiteSectionDto>> UpdateSectionAsync(string sectionCode, WebsiteSectionDto content);
        Task<ApiResponse<List<BannerDto>>> GetBannersAsync();
        Task<ApiResponse<BannerDto>> CreateBannerAsync(BannerDto banner);
        Task<ApiResponse<bool>> DeleteBannerAsync(Guid id);
        Task<ApiResponse<List<GalleryImageDto>>> GetGalleryImagesAsync(string? category = null);
        Task<ApiResponse<GalleryImageDto>> UploadGalleryImageAsync(Stream imageStream, string fileName, string? category, string? title);
        Task<ApiResponse<bool>> DeleteGalleryImageAsync(Guid id);
        Task<ApiResponse<List<FacilityDto>>> GetFacilitiesAsync();
        Task<ApiResponse<List<ContactPointDto>>> GetContactPointsAsync();
    }

    /// <summary>
    /// Website section DTO
    /// </summary>
    public class WebsiteSectionDto
    {
        public Guid Id { get; set; }
        public string SectionCode { get; set; } = string.Empty;
        public string? SectionTitle { get; set; }
        public string? Content { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsVisible { get; set; }
    }

    /// <summary>
    /// Banner DTO
    /// </summary>
    public class BannerDto
    {
        public Guid Id { get; set; }
        public string? Title { get; set; }
        public string? Subtitle { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string? LinkUrl { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
    }

    /// <summary>
    /// Gallery image DTO
    /// </summary>
    public class GalleryImageDto
    {
        public Guid Id { get; set; }
        public string? Category { get; set; }
        public string? Title { get; set; }
        public string? Description { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string? ThumbnailUrl { get; set; }
    }

    /// <summary>
    /// Facility DTO
    /// </summary>
    public class FacilityDto
    {
        public Guid Id { get; set; }
        public string FacilityName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? IconClass { get; set; }
        public string? IconUrl { get; set; }
    }

    /// <summary>
    /// Contact point DTO
    /// </summary>
    public class ContactPointDto
    {
        public Guid Id { get; set; }
        public string ContactType { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Designation { get; set; }
        public string? Email { get; set; }
        public string? Phone { get; set; }
        public string? HostelName { get; set; }
        public string? OfficeLocation { get; set; }
        public string? OfficeHours { get; set; }
    }

    /// <summary>
    /// Tenant DTO for tenant context operations
    /// </summary>
    public class TenantDto
    {
        public Guid TenantId { get; set; }
        public string Code { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
    }

    /// <summary>
    /// Tenant context service for multi-tenancy
    /// </summary>
    public interface ITenantContextService
    {
        Guid GetCurrentTenantId();
        string? GetCurrentTenantCode();
        void SetTenant(Guid tenantId);
        void SetTenantByCode(string tenantCode);
        void SetTenantBySubdomain(string subdomain);
        Task<TenantDto?> GetTenantAsync(string tenantId);
        void SetCurrentTenant(TenantDto tenant);
    }

    /// <summary>
    /// Current user context service
    /// </summary>
    public interface ICurrentUserService
    {
        Guid? GetUserId();
        string? GetUserEmail();
        List<string> GetUserRoles();
        bool IsInRole(string role);
        bool IsAuthenticated();
    }

    /// <summary>
    /// File storage service interface
    /// </summary>
    public interface IFileStorageService
    {
        Task<string> UploadAsync(Stream stream, string fileName, string folder);
        Task<Stream> DownloadAsync(string filePath);
        Task<bool> DeleteAsync(string filePath);
        string GetPublicUrl(string filePath);
    }
}
