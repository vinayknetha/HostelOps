// =====================================================
// Application Layer - Data Transfer Objects (DTOs)
// =====================================================

namespace HostelMS.Application.DTOs.Common
{
    /// <summary>
    /// Standard API response wrapper
    /// </summary>
    public class ApiResponse<T>
    {
        public bool Success { get; set; }
        public string? Message { get; set; }
        public T? Data { get; set; }
        public List<string>? Errors { get; set; }
        public Dictionary<string, object>? Meta { get; set; }

        public static ApiResponse<T> SuccessResponse(T data, string? message = null)
        {
            return new ApiResponse<T>
            {
                Success = true,
                Message = message ?? "Operation successful",
                Data = data
            };
        }

        public static ApiResponse<T> FailureResponse(string message, List<string>? errors = null)
        {
            return new ApiResponse<T>
            {
                Success = false,
                Message = message,
                Errors = errors
            };
        }
    }

    /// <summary>
    /// Paginated response
    /// </summary>
    public class PagedResponse<T>
    {
        public List<T> Items { get; set; } = new();
        public int Page { get; set; }
        public int PageSize { get; set; }
        public int TotalCount { get; set; }
        public int TotalPages => (int)Math.Ceiling(TotalCount / (double)PageSize);
        public bool HasPrevious => Page > 1;
        public bool HasNext => Page < TotalPages;
    }

    /// <summary>
    /// Pagination request parameters
    /// </summary>
    public class PaginationParams
    {
        private const int MaxPageSize = 100;
        private int _pageSize = 10;

        public int Page { get; set; } = 1;
        
        public int PageSize
        {
            get => _pageSize;
            set => _pageSize = value > MaxPageSize ? MaxPageSize : value;
        }

        public string? SortBy { get; set; }
        public bool SortDescending { get; set; }
        public string? SearchTerm { get; set; }
    }

    /// <summary>
    /// Select option for dropdowns
    /// </summary>
    public class SelectOption
    {
        public string Value { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public bool IsDisabled { get; set; }
        public object? Extra { get; set; }
    }
}

namespace HostelMS.Application.DTOs.Auth
{
    using System.ComponentModel.DataAnnotations;

    /// <summary>
    /// Login request
    /// </summary>
    public class LoginRequest
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MinLength(6)]
        public string Password { get; set; } = string.Empty;

        public bool RememberMe { get; set; }
    }

    /// <summary>
    /// Login response
    /// </summary>
    public class LoginResponse
    {
        public string AccessToken { get; set; } = string.Empty;
        public string RefreshToken { get; set; } = string.Empty;
        public DateTime ExpiresAt { get; set; }
        public UserDto User { get; set; } = new();
    }

    /// <summary>
    /// Register request
    /// </summary>
    public class RegisterRequest
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MinLength(6)]
        public string Password { get; set; } = string.Empty;

        [Required]
        [Compare("Password")]
        public string ConfirmPassword { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        public string FirstName { get; set; } = string.Empty;

        [StringLength(100)]
        public string? LastName { get; set; }

        [Phone]
        public string? Phone { get; set; }
    }

    /// <summary>
    /// Refresh token request
    /// </summary>
    public class RefreshTokenRequest
    {
        [Required]
        public string AccessToken { get; set; } = string.Empty;

        [Required]
        public string RefreshToken { get; set; } = string.Empty;
    }

    /// <summary>
    /// Password reset request
    /// </summary>
    public class ForgotPasswordRequest
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;
    }

    /// <summary>
    /// Reset password with token
    /// </summary>
    public class ResetPasswordRequest
    {
        [Required]
        public string Token { get; set; } = string.Empty;

        [Required]
        [MinLength(6)]
        public string NewPassword { get; set; } = string.Empty;

        [Required]
        [Compare("NewPassword")]
        public string ConfirmPassword { get; set; } = string.Empty;
    }

    /// <summary>
    /// Change password
    /// </summary>
    public class ChangePasswordRequest
    {
        [Required]
        public string CurrentPassword { get; set; } = string.Empty;

        [Required]
        [MinLength(6)]
        public string NewPassword { get; set; } = string.Empty;

        [Required]
        [Compare("NewPassword")]
        public string ConfirmPassword { get; set; } = string.Empty;
    }
}

namespace HostelMS.Application.DTOs
{
    using System.ComponentModel.DataAnnotations;
    using HostelMS.Domain.Enums;

    /// <summary>
    /// User DTO
    /// </summary>
    public class UserDto
    {
        public Guid Id { get; set; }
        public string Email { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string? LastName { get; set; }
        public string FullName => $"{FirstName} {LastName}".Trim();
        public string? Phone { get; set; }
        public string? EmployeeId { get; set; }
        public string? Department { get; set; }
        public string? Designation { get; set; }
        public string? ProfileImageUrl { get; set; }
        public bool IsActive { get; set; }
        public List<string> Roles { get; set; } = new();
        public DateTime? LastLoginAt { get; set; }

        // Hostel assignment for Warden/Caretaker roles (NITC requirement)
        public Guid? AssignedHostelId { get; set; }
        public string? AssignedHostelName { get; set; }
    }

    /// <summary>
    /// Create user request
    /// </summary>
    public class CreateUserRequest
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        public string FirstName { get; set; } = string.Empty;

        [StringLength(100)]
        public string? LastName { get; set; }

        [Phone]
        public string? Phone { get; set; }

        public string? EmployeeId { get; set; }
        public string? Department { get; set; }
        public string? Designation { get; set; }

        [Required]
        public List<Guid> RoleIds { get; set; } = new();

        // Hostel assignment for Warden/Caretaker roles
        public Guid? AssignedHostelId { get; set; }
    }

    /// <summary>
    /// Update user request
    /// </summary>
    public class UpdateUserRequest
    {
        [StringLength(100)]
        public string? FirstName { get; set; }

        [StringLength(100)]
        public string? LastName { get; set; }

        [Phone]
        public string? Phone { get; set; }

        public string? EmployeeId { get; set; }
        public string? Department { get; set; }
        public string? Designation { get; set; }
        public bool? IsActive { get; set; }
        public List<Guid>? RoleIds { get; set; }

        // Hostel assignment for Warden/Caretaker roles
        public Guid? AssignedHostelId { get; set; }
    }

    /// <summary>
    /// Hostel DTO
    /// </summary>
    public class HostelDto
    {
        public Guid Id { get; set; }
        public string HostelCode { get; set; } = string.Empty;
        public string HostelName { get; set; } = string.Empty;
        public string HostelType { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? Address { get; set; }
        public int TotalRooms { get; set; }
        public int TotalBeds { get; set; }
        public int AvailableRooms { get; set; }
        public int AvailableBeds { get; set; }
        public UserDto? Warden { get; set; }
        public UserDto? Caretaker { get; set; }
        public string? ContactPhone { get; set; }
        public string? ContactEmail { get; set; }
        public bool IsActive { get; set; }
    }

    /// <summary>
    /// Create hostel request
    /// </summary>
    public class CreateHostelRequest
    {
        [Required]
        [StringLength(20)]
        public string HostelCode { get; set; } = string.Empty;

        [Required]
        [StringLength(200)]
        public string HostelName { get; set; } = string.Empty;

        [Required]
        public HostelType HostelType { get; set; }

        public string? Description { get; set; }
        public string? Address { get; set; }
        public Guid? WardenId { get; set; }
        public Guid? CaretakerId { get; set; }

        [Phone]
        public string? ContactPhone { get; set; }

        [EmailAddress]
        public string? ContactEmail { get; set; }
    }

    /// <summary>
    /// Room DTO
    /// </summary>
    public class RoomDto
    {
        public Guid Id { get; set; }
        public Guid HostelId { get; set; }
        public string HostelName { get; set; } = string.Empty;
        public string RoomNumber { get; set; } = string.Empty;
        public int? FloorNumber { get; set; }
        public string? BlockName { get; set; }
        public RoomTypeDto? RoomType { get; set; }
        public int BedCount { get; set; }
        public int CurrentOccupancy { get; set; }
        public int AvailableBeds => BedCount - CurrentOccupancy;
        public string Status { get; set; } = string.Empty;
        public List<string>? Amenities { get; set; }
        public decimal? DailyRate { get; set; }
        public bool IsActive { get; set; }
    }

    /// <summary>
    /// Room Type DTO
    /// </summary>
    public class RoomTypeDto
    {
        public Guid Id { get; set; }
        public string TypeName { get; set; } = string.Empty;
        public string TypeCode { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int MaxOccupancy { get; set; }
        public decimal? DefaultTariff { get; set; }
        public List<string>? Amenities { get; set; }
    }

    /// <summary>
    /// Create room request
    /// </summary>
    public class CreateRoomRequest
    {
        [Required]
        public Guid HostelId { get; set; }

        [Required]
        public Guid RoomTypeId { get; set; }

        [Required]
        [StringLength(20)]
        public string RoomNumber { get; set; } = string.Empty;

        public int? FloorNumber { get; set; }
        public string? BlockName { get; set; }

        [Range(1, 20)]
        public int BedCount { get; set; } = 1;

        public List<string>? Amenities { get; set; }
        public string? Notes { get; set; }
        public bool IsReservedForWarden { get; set; }
    }

    /// <summary>
    /// Guest DTO
    /// </summary>
    public class GuestDto
    {
        public Guid Id { get; set; }
        public string FirstName { get; set; } = string.Empty;
        public string? LastName { get; set; }
        public string FullName => $"{FirstName} {LastName}".Trim();
        public string Email { get; set; } = string.Empty;
        public string Phone { get; set; } = string.Empty;
        public string? Gender { get; set; }
        public string? IdProofType { get; set; }
        public string? IdProofNumber { get; set; }
        public string? Organization { get; set; }
        public string? Designation { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string Country { get; set; } = "India";
    }

    /// <summary>
    /// Create guest request
    /// </summary>
    public class CreateGuestRequest
    {
        [Required]
        [StringLength(100)]
        public string FirstName { get; set; } = string.Empty;

        [StringLength(100)]
        public string? LastName { get; set; }

        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        [Phone]
        public string Phone { get; set; } = string.Empty;

        public string? AlternatePhone { get; set; }
        public string? Gender { get; set; }
        public DateTime? DateOfBirth { get; set; }
        public IdProofType? IdProofType { get; set; }
        public string? IdProofNumber { get; set; }
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string Country { get; set; } = "India";
        public string? PinCode { get; set; }
        public string? Organization { get; set; }
        public string? Designation { get; set; }
    }

    /// <summary>
    /// Booking DTO
    /// </summary>
    public class BookingDto
    {
        public Guid Id { get; set; }
        public string BookingNumber { get; set; } = string.Empty;
        public string BookingType { get; set; } = string.Empty;
        public GuestDto? Guest { get; set; }
        public UserDto? BookedBy { get; set; }
        public UserDto? InvitedBy { get; set; }
        public string? InvitedByDepartment { get; set; }

        // Stay Details
        public DateTime CheckInDate { get; set; }
        public DateTime CheckOutDate { get; set; }
        public int NumberOfNights { get; set; }
        public TimeSpan? ExpectedArrivalTime { get; set; }
        public string Purpose { get; set; } = string.Empty;
        public int NumberOfGuests { get; set; }
        public string? SpecialRequests { get; set; }

        // Status
        public string Status { get; set; } = string.Empty;
        public int CurrentApprovalLevel { get; set; }

        // Financial
        public decimal? TotalAmount { get; set; }
        public decimal PaidAmount { get; set; }
        public string PaymentStatus { get; set; } = string.Empty;

        // Event info
        public string? EventName { get; set; }

        // Rooms
        public List<BookingRoomDto> Rooms { get; set; } = new();

        // Timestamps
        public DateTime CreatedAt { get; set; }
        public DateTime? ApprovedAt { get; set; }
        public DateTime? CheckedInAt { get; set; }
        public DateTime? CheckedOutAt { get; set; }
    }

    /// <summary>
    /// Booking Room DTO
    /// </summary>
    public class BookingRoomDto
    {
        public Guid Id { get; set; }
        public RoomDto Room { get; set; } = new();
        public DateTime CheckInDate { get; set; }
        public DateTime CheckOutDate { get; set; }
        public int NumberOfBeds { get; set; }
        public decimal DailyRate { get; set; }
        public decimal TotalAmount { get; set; }
        public string Status { get; set; } = string.Empty;
    }

    /// <summary>
    /// Create booking request
    /// </summary>
    public class CreateBookingRequest
    {
        [Required]
        public BookingType BookingType { get; set; }

        // Guest details (for individual booking or new guest)
        public Guid? GuestId { get; set; }
        public CreateGuestRequest? NewGuest { get; set; }

        [Required]
        public Guid InvitedByUserId { get; set; }

        public string? InvitedByDepartment { get; set; }

        [Required]
        public DateTime CheckInDate { get; set; }

        [Required]
        public DateTime CheckOutDate { get; set; }

        public TimeSpan? ExpectedArrivalTime { get; set; }

        [Required]
        [StringLength(500)]
        public string Purpose { get; set; } = string.Empty;

        [Range(1, 100)]
        public int NumberOfGuests { get; set; } = 1;

        public string? SpecialRequests { get; set; }

        // Room selection
        public List<RoomSelectionDto>? RoomSelections { get; set; }

        // For bulk/event booking
        public string? EventName { get; set; }
        public string? EventDescription { get; set; }

        // Bulk guest list (for bulk bookings)
        public List<CreateGuestRequest>? Guests { get; set; }
    }

    /// <summary>
    /// Room selection for booking
    /// </summary>
    public class RoomSelectionDto
    {
        public Guid RoomId { get; set; }
        public int NumberOfBeds { get; set; } = 1;
    }

    /// <summary>
    /// Room availability search request
    /// </summary>
    public class RoomAvailabilityRequest
    {
        [Required]
        public DateTime CheckInDate { get; set; }

        [Required]
        public DateTime CheckOutDate { get; set; }

        public Guid? HostelId { get; set; }
        public Guid? RoomTypeId { get; set; }
        public int? MinBeds { get; set; }
    }

    /// <summary>
    /// Room availability response
    /// </summary>
    public class RoomAvailabilityDto
    {
        public Guid RoomId { get; set; }
        public string RoomNumber { get; set; } = string.Empty;
        public string HostelName { get; set; } = string.Empty;
        public string RoomTypeName { get; set; } = string.Empty;
        public int? FloorNumber { get; set; }
        public string? BlockName { get; set; }
        public int BedCount { get; set; }
        public int AvailableBeds { get; set; }
        public decimal DailyRate { get; set; }
        public decimal TotalAmount { get; set; }
        public List<string>? Amenities { get; set; }
    }

    /// <summary>
    /// Approval action request
    /// </summary>
    public class ApprovalActionRequest
    {
        [Required]
        public ApprovalAction Action { get; set; }

        [StringLength(1000)]
        public string? Comments { get; set; }
    }

    /// <summary>
    /// Payment initiation request
    /// </summary>
    public class InitiatePaymentRequest
    {
        [Required]
        public Guid BookingId { get; set; }

        [Required]
        [Range(0.01, double.MaxValue)]
        public decimal Amount { get; set; }

        public PaymentType PaymentType { get; set; } = PaymentType.Full;
    }

    /// <summary>
    /// Payment response with gateway details
    /// </summary>
    public class PaymentInitiationResponse
    {
        public string PaymentId { get; set; } = string.Empty;
        public string OrderId { get; set; } = string.Empty;
        public decimal Amount { get; set; }
        public string Currency { get; set; } = "INR";
        public string GatewayName { get; set; } = string.Empty;
        public string? GatewayKey { get; set; }
        public string? PaymentUrl { get; set; }
        public Dictionary<string, string>? AdditionalData { get; set; }
    }

    /// <summary>
    /// Payment callback from gateway
    /// </summary>
    public class PaymentCallbackRequest
    {
        public string OrderId { get; set; } = string.Empty;
        public string PaymentId { get; set; } = string.Empty;
        public string? Signature { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? RawResponse { get; set; }
    }

    /// <summary>
    /// Dashboard statistics
    /// </summary>
    public class DashboardStatsDto
    {
        public int TotalBookings { get; set; }
        public int PendingApprovals { get; set; }
        public int TodayCheckIns { get; set; }
        public int TodayCheckOuts { get; set; }
        public int TotalRooms { get; set; }
        public int AvailableRooms { get; set; }
        public int OccupiedRooms { get; set; }
        public decimal OccupancyRate { get; set; }
        public decimal TotalRevenue { get; set; }
        public decimal MonthlyRevenue { get; set; }
        public List<OccupancyTrendDto> OccupancyTrend { get; set; } = new();
        public List<BookingsByDepartmentDto> BookingsByDepartment { get; set; } = new();
    }

    /// <summary>
    /// Occupancy trend data point
    /// </summary>
    public class OccupancyTrendDto
    {
        public DateTime Date { get; set; }
        public int TotalRooms { get; set; }
        public int OccupiedRooms { get; set; }
        public decimal OccupancyRate { get; set; }
    }

    /// <summary>
    /// Bookings by department summary
    /// </summary>
    public class BookingsByDepartmentDto
    {
        public string Department { get; set; } = string.Empty;
        public int BookingCount { get; set; }
        public int GuestCount { get; set; }
        public decimal TotalAmount { get; set; }
    }
}
