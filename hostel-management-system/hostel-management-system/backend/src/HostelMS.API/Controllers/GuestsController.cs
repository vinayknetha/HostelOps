// ============================================================================
// NITC Hostel Management System - Guests Controller
// Version: 1.0.0
// Description: REST API endpoints for guest management, profiles, and history
// ============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.ComponentModel.DataAnnotations;

namespace HostelMS.API.Controllers;

#region DTOs

/// <summary>
/// Complete guest information
/// </summary>
public record GuestDto
{
    public long GuestId { get; init; }
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string FullName => $"{FirstName} {LastName}";
    public string Email { get; init; } = string.Empty;
    public string Phone { get; init; } = string.Empty;
    public string? AlternatePhone { get; init; }
    public string? Organization { get; init; }
    public string? Designation { get; init; }
    public string? Address { get; init; }
    public string? City { get; init; }
    public string? State { get; init; }
    public string? Country { get; init; }
    public string? PostalCode { get; init; }
    public string? IdProofType { get; init; }
    public string? IdProofNumber { get; init; }
    public string? IdProofImageUrl { get; init; }
    public string? ProfileImageUrl { get; init; }
    public string GuestType { get; init; } = string.Empty;
    public string? Remarks { get; init; }
    public bool IsBlacklisted { get; init; }
    public string? BlacklistReason { get; init; }
    public DateTime? BlacklistedAt { get; init; }
    public int TotalVisits { get; init; }
    public DateTime? LastVisitDate { get; init; }
    public bool IsActive { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? ModifiedAt { get; init; }
}

/// <summary>
/// Guest list item for grids
/// </summary>
public record GuestListDto
{
    public long GuestId { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string Phone { get; init; } = string.Empty;
    public string? Organization { get; init; }
    public string GuestType { get; init; } = string.Empty;
    public int TotalVisits { get; init; }
    public DateTime? LastVisitDate { get; init; }
    public bool IsBlacklisted { get; init; }
    public bool IsActive { get; init; }
}

/// <summary>
/// Create guest request
/// </summary>
public record CreateGuestRequest
{
    [Required, StringLength(100)]
    public string FirstName { get; init; } = string.Empty;
    
    [Required, StringLength(100)]
    public string LastName { get; init; } = string.Empty;
    
    [Required, EmailAddress, StringLength(255)]
    public string Email { get; init; } = string.Empty;
    
    [Required, Phone, StringLength(20)]
    public string Phone { get; init; } = string.Empty;
    
    [Phone, StringLength(20)]
    public string? AlternatePhone { get; init; }
    
    [StringLength(200)]
    public string? Organization { get; init; }
    
    [StringLength(100)]
    public string? Designation { get; init; }
    
    [StringLength(500)]
    public string? Address { get; init; }
    
    [StringLength(100)]
    public string? City { get; init; }
    
    [StringLength(100)]
    public string? State { get; init; }
    
    [StringLength(100)]
    public string? Country { get; init; }
    
    [StringLength(20)]
    public string? PostalCode { get; init; }
    
    [StringLength(50)]
    public string? IdProofType { get; init; }
    
    [StringLength(100)]
    public string? IdProofNumber { get; init; }
    
    [Url]
    public string? IdProofImageUrl { get; init; }
    
    [Url]
    public string? ProfileImageUrl { get; init; }
    
    [Required, StringLength(50)]
    public string GuestType { get; init; } = "Regular";
    
    [StringLength(1000)]
    public string? Remarks { get; init; }
}

/// <summary>
/// Update guest request
/// </summary>
public record UpdateGuestRequest
{
    [Required, StringLength(100)]
    public string FirstName { get; init; } = string.Empty;
    
    [Required, StringLength(100)]
    public string LastName { get; init; } = string.Empty;
    
    [Phone, StringLength(20)]
    public string? AlternatePhone { get; init; }
    
    [StringLength(200)]
    public string? Organization { get; init; }
    
    [StringLength(100)]
    public string? Designation { get; init; }
    
    [StringLength(500)]
    public string? Address { get; init; }
    
    [StringLength(100)]
    public string? City { get; init; }
    
    [StringLength(100)]
    public string? State { get; init; }
    
    [StringLength(100)]
    public string? Country { get; init; }
    
    [StringLength(20)]
    public string? PostalCode { get; init; }
    
    [StringLength(50)]
    public string? IdProofType { get; init; }
    
    [StringLength(100)]
    public string? IdProofNumber { get; init; }
    
    [Url]
    public string? IdProofImageUrl { get; init; }
    
    [Url]
    public string? ProfileImageUrl { get; init; }
    
    [StringLength(50)]
    public string? GuestType { get; init; }
    
    [StringLength(1000)]
    public string? Remarks { get; init; }
}

/// <summary>
/// Guest filter parameters
/// </summary>
public record GuestFilterRequest : PaginationParams
{
    public string? GuestType { get; init; }
    public bool? IsBlacklisted { get; init; }
    public bool? IsActive { get; init; }
    public string? Organization { get; init; }
    public DateTime? LastVisitFrom { get; init; }
    public DateTime? LastVisitTo { get; init; }
    public int? MinVisits { get; init; }
}

/// <summary>
/// Blacklist guest request
/// </summary>
public record BlacklistGuestRequest
{
    [Required, StringLength(1000)]
    public string Reason { get; init; } = string.Empty;
}

/// <summary>
/// Guest visit history
/// </summary>
public record GuestVisitDto
{
    public long BookingId { get; init; }
    public string BookingNumber { get; init; } = string.Empty;
    public long HostelId { get; init; }
    public string HostelName { get; init; } = string.Empty;
    public string? RoomNumber { get; init; }
    public DateTime CheckInDate { get; init; }
    public DateTime CheckOutDate { get; init; }
    public DateTime? ActualCheckIn { get; init; }
    public DateTime? ActualCheckOut { get; init; }
    public string BookingStatus { get; init; } = string.Empty;
    public decimal TotalAmount { get; init; }
    public string PaymentStatus { get; init; } = string.Empty;
    public string? Purpose { get; init; }
    public string? InvitedBy { get; init; }
}

/// <summary>
/// Guest statistics
/// </summary>
public record GuestStatisticsDto
{
    public int TotalGuests { get; init; }
    public int ActiveGuests { get; init; }
    public int BlacklistedGuests { get; init; }
    public int NewGuestsThisMonth { get; init; }
    public int TotalVisitsThisMonth { get; init; }
    public Dictionary<string, int> GuestsByType { get; init; } = new();
    public Dictionary<string, int> TopOrganizations { get; init; } = new();
    public List<GuestListDto> FrequentGuests { get; init; } = new();
    public List<GuestListDto> RecentGuests { get; init; } = new();
}

/// <summary>
/// Merge guests request
/// </summary>
public record MergeGuestsRequest
{
    [Required]
    public long PrimaryGuestId { get; init; }
    
    [Required, MinLength(1)]
    public List<long> DuplicateGuestIds { get; init; } = new();
}

/// <summary>
/// Guest merge result
/// </summary>
public record GuestMergeResultDto
{
    public long PrimaryGuestId { get; init; }
    public int MergedCount { get; init; }
    public int VisitsTransferred { get; init; }
    public string Message { get; init; } = string.Empty;
}

#endregion

/// <summary>
/// Guest management API endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/[controller]")]
[Authorize]
public class GuestsController : BaseController
{
    private readonly IGuestService _guestService;
    private readonly IBookingService _bookingService;
    private readonly ILogger<GuestsController> _logger;

    public GuestsController(
        IGuestService guestService,
        IBookingService bookingService,
        ILogger<GuestsController> logger)
    {
        _guestService = guestService;
        _bookingService = bookingService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of guests with filtering
    /// </summary>
    [HttpGet]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(PagedResponse<GuestListDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGuests([FromQuery] GuestFilterRequest filter)
    {
        _logger.LogInformation("Fetching guests with filter: {@Filter}", filter);
        
        var result = await _guestService.GetAllAsync(CurrentTenantId, filter);
        
        return PagedSuccess(
            result.Items,
            result.TotalCount,
            filter.Page,
            filter.PageSize
        );
    }

    /// <summary>
    /// Get guest by ID
    /// </summary>
    [HttpGet("{id:long}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetGuest(long id)
    {
        var guest = await _guestService.GetByIdAsync(CurrentTenantId, id);
        
        if (guest == null)
            return NotFoundResponse<GuestDto>($"Guest with ID {id} not found");
        
        return Success(guest);
    }

    /// <summary>
    /// Search guests by email or phone
    /// </summary>
    [HttpGet("search")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<GuestListDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SearchGuests(
        [FromQuery] string? email = null,
        [FromQuery] string? phone = null)
    {
        if (string.IsNullOrWhiteSpace(email) && string.IsNullOrWhiteSpace(phone))
            return Error<List<GuestListDto>>("Either email or phone is required for search");
        
        var guests = await _guestService.SearchAsync(CurrentTenantId, email, phone);
        
        return Success(guests);
    }

    /// <summary>
    /// Create new guest
    /// </summary>
    [HttpPost]
    [Authorize(Policy = "Staff")]
    [AuditLog(EntityType = "Guest", Action = "CREATE")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateGuest([FromBody] CreateGuestRequest request)
    {
        _logger.LogInformation("Creating guest: {Email}", request.Email);
        
        // Check for existing guest with same email
        var existing = await _guestService.GetByEmailAsync(CurrentTenantId, request.Email);
        if (existing != null)
            return Error<GuestDto>("A guest with this email already exists");
        
        var guest = await _guestService.CreateAsync(CurrentTenantId, CurrentUserId, request);
        
        _logger.LogInformation("Guest created: {GuestId}", guest.GuestId);
        
        return Created(guest, $"Guest {guest.FullName} created successfully");
    }

    /// <summary>
    /// Update guest
    /// </summary>
    [HttpPut("{id:long}")]
    [Authorize(Policy = "Staff")]
    [AuditLog(EntityType = "Guest", Action = "UPDATE")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateGuest(long id, [FromBody] UpdateGuestRequest request)
    {
        _logger.LogInformation("Updating guest: {GuestId}", id);
        
        var guest = await _guestService.UpdateAsync(CurrentTenantId, id, CurrentUserId, request);
        
        if (guest == null)
            return NotFoundResponse<GuestDto>($"Guest with ID {id} not found");
        
        return Success(guest, "Guest updated successfully");
    }

    /// <summary>
    /// Delete guest (soft delete)
    /// </summary>
    [HttpDelete("{id:long}")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog(EntityType = "Guest", Action = "DELETE")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteGuest(long id)
    {
        _logger.LogInformation("Deleting guest: {GuestId}", id);
        
        var result = await _guestService.DeleteAsync(CurrentTenantId, id, CurrentUserId);
        
        if (!result)
            return NotFoundResponse<object>($"Guest with ID {id} not found");
        
        return NoContent();
    }

    /// <summary>
    /// Get guest visit history
    /// </summary>
    [HttpGet("{id:long}/visits")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<GuestVisitDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetGuestVisits(
        long id,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        var guest = await _guestService.GetByIdAsync(CurrentTenantId, id);
        if (guest == null)
            return NotFoundResponse<List<GuestVisitDto>>($"Guest with ID {id} not found");
        
        var visits = await _guestService.GetVisitHistoryAsync(CurrentTenantId, id, page, pageSize);
        
        return Success(visits);
    }

    /// <summary>
    /// Blacklist a guest
    /// </summary>
    [HttpPost("{id:long}/blacklist")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog(EntityType = "Guest", Action = "BLACKLIST")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> BlacklistGuest(long id, [FromBody] BlacklistGuestRequest request)
    {
        _logger.LogWarning("Blacklisting guest {GuestId}: {Reason}", id, request.Reason);
        
        var guest = await _guestService.BlacklistAsync(CurrentTenantId, id, CurrentUserId, request.Reason);
        
        if (guest == null)
            return NotFoundResponse<GuestDto>($"Guest with ID {id} not found");
        
        return Success(guest, "Guest has been blacklisted");
    }

    /// <summary>
    /// Remove guest from blacklist
    /// </summary>
    [HttpPost("{id:long}/unblacklist")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog(EntityType = "Guest", Action = "UNBLACKLIST")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UnblacklistGuest(long id)
    {
        _logger.LogInformation("Removing guest {GuestId} from blacklist", id);
        
        var guest = await _guestService.UnblacklistAsync(CurrentTenantId, id, CurrentUserId);
        
        if (guest == null)
            return NotFoundResponse<GuestDto>($"Guest with ID {id} not found");
        
        return Success(guest, "Guest has been removed from blacklist");
    }

    /// <summary>
    /// Get blacklisted guests
    /// </summary>
    [HttpGet("blacklisted")]
    [Authorize(Policy = "Warden")]
    [ProducesResponseType(typeof(ApiResponse<List<GuestListDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBlacklistedGuests()
    {
        var guests = await _guestService.GetBlacklistedAsync(CurrentTenantId);
        
        return Success(guests);
    }

    /// <summary>
    /// Get guest statistics
    /// </summary>
    [HttpGet("statistics")]
    [Authorize(Policy = "Warden")]
    [ProducesResponseType(typeof(ApiResponse<GuestStatisticsDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGuestStatistics()
    {
        var stats = await _guestService.GetStatisticsAsync(CurrentTenantId);
        
        return Success(stats);
    }

    /// <summary>
    /// Get potential duplicate guests
    /// </summary>
    [HttpGet("duplicates")]
    [Authorize(Policy = "HostelAdmin")]
    [ProducesResponseType(typeof(ApiResponse<List<List<GuestListDto>>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPotentialDuplicates()
    {
        var duplicates = await _guestService.FindPotentialDuplicatesAsync(CurrentTenantId);
        
        return Success(duplicates, $"Found {duplicates.Count} potential duplicate groups");
    }

    /// <summary>
    /// Merge duplicate guests
    /// </summary>
    [HttpPost("merge")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog(EntityType = "Guest", Action = "MERGE")]
    [ProducesResponseType(typeof(ApiResponse<GuestMergeResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> MergeGuests([FromBody] MergeGuestsRequest request)
    {
        _logger.LogInformation(
            "Merging guests: Primary={PrimaryId}, Duplicates={@Duplicates}",
            request.PrimaryGuestId,
            request.DuplicateGuestIds);
        
        var result = await _guestService.MergeGuestsAsync(
            CurrentTenantId,
            CurrentUserId,
            request.PrimaryGuestId,
            request.DuplicateGuestIds);
        
        if (result == null)
            return Error<GuestMergeResultDto>("Failed to merge guests. Ensure all guest IDs are valid.");
        
        return Success(result);
    }

    /// <summary>
    /// Export guests to Excel
    /// </summary>
    [HttpGet("export")]
    [Authorize(Policy = "HostelAdmin")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportGuests([FromQuery] GuestFilterRequest filter)
    {
        _logger.LogInformation("Exporting guests with filter: {@Filter}", filter);
        
        var fileBytes = await _guestService.ExportToExcelAsync(CurrentTenantId, filter);
        
        return File(
            fileBytes,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"guests-export-{DateTime.UtcNow:yyyyMMddHHmmss}.xlsx"
        );
    }

    /// <summary>
    /// Import guests from Excel
    /// </summary>
    [HttpPost("import")]
    [Authorize(Policy = "HostelAdmin")]
    [AuditLog(EntityType = "Guest", Action = "IMPORT")]
    [ProducesResponseType(typeof(ApiResponse<GuestImportResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ImportGuests(IFormFile file)
    {
        if (file == null || file.Length == 0)
            return Error<GuestImportResultDto>("Please upload a file");
        
        if (!file.FileName.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase))
            return Error<GuestImportResultDto>("Only Excel files (.xlsx) are supported");
        
        _logger.LogInformation("Importing guests from file: {FileName}", file.FileName);
        
        using var stream = file.OpenReadStream();
        var result = await _guestService.ImportFromExcelAsync(CurrentTenantId, CurrentUserId, stream);
        
        return Success(result);
    }

    /// <summary>
    /// Get guest import template
    /// </summary>
    [HttpGet("templates/import")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetImportTemplate()
    {
        var fileBytes = await _guestService.GetImportTemplateAsync();
        
        return File(
            fileBytes,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "guest-import-template.xlsx"
        );
    }

    /// <summary>
    /// Validate guest for booking
    /// </summary>
    [HttpPost("{id:long}/validate")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<GuestValidationResultDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> ValidateGuestForBooking(long id)
    {
        var result = await _guestService.ValidateForBookingAsync(CurrentTenantId, id);
        
        return Success(result);
    }

    /// <summary>
    /// Update guest ID proof
    /// </summary>
    [HttpPut("{id:long}/id-proof")]
    [Authorize(Policy = "Warden")]
    [AuditLog(EntityType = "Guest", Action = "UPDATE_ID_PROOF")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateIdProof(
        long id,
        [FromBody] UpdateIdProofRequest request)
    {
        var guest = await _guestService.UpdateIdProofAsync(
            CurrentTenantId,
            id,
            CurrentUserId,
            request.IdProofType,
            request.IdProofNumber,
            request.IdProofImageUrl);
        
        if (guest == null)
            return NotFoundResponse<GuestDto>($"Guest with ID {id} not found");
        
        return Success(guest, "ID proof updated successfully");
    }
}

#region Additional DTOs

/// <summary>
/// Guest import result
/// </summary>
public record GuestImportResultDto
{
    public int TotalRows { get; init; }
    public int SuccessCount { get; init; }
    public int FailedCount { get; init; }
    public int SkippedCount { get; init; }
    public List<GuestImportError> Errors { get; init; } = new();
}

/// <summary>
/// Guest import error
/// </summary>
public record GuestImportError
{
    public int RowNumber { get; init; }
    public string Email { get; init; } = string.Empty;
    public string ErrorMessage { get; init; } = string.Empty;
}

/// <summary>
/// Guest validation result
/// </summary>
public record GuestValidationResultDto
{
    public bool IsValid { get; init; }
    public bool IsBlacklisted { get; init; }
    public bool HasActiveBooking { get; init; }
    public bool HasIdProof { get; init; }
    public bool HasOutstandingDues { get; init; }
    public decimal OutstandingAmount { get; init; }
    public List<string> Warnings { get; init; } = new();
    public List<string> Errors { get; init; } = new();
}

/// <summary>
/// Update ID proof request
/// </summary>
public record UpdateIdProofRequest
{
    [Required, StringLength(50)]
    public string IdProofType { get; init; } = string.Empty;
    
    [Required, StringLength(100)]
    public string IdProofNumber { get; init; } = string.Empty;
    
    [Url]
    public string? IdProofImageUrl { get; init; }
}

#endregion

#region Service Interface

/// <summary>
/// Guest service interface
/// </summary>
public interface IGuestService
{
    Task<PagedResult<GuestListDto>> GetAllAsync(long tenantId, GuestFilterRequest filter);
    Task<GuestDto?> GetByIdAsync(long tenantId, long guestId);
    Task<GuestDto?> GetByEmailAsync(long tenantId, string email);
    Task<List<GuestListDto>> SearchAsync(long tenantId, string? email, string? phone);
    Task<GuestDto> CreateAsync(long tenantId, long userId, CreateGuestRequest request);
    Task<GuestDto?> UpdateAsync(long tenantId, long guestId, long userId, UpdateGuestRequest request);
    Task<bool> DeleteAsync(long tenantId, long guestId, long userId);
    Task<List<GuestVisitDto>> GetVisitHistoryAsync(long tenantId, long guestId, int page, int pageSize);
    Task<GuestDto?> BlacklistAsync(long tenantId, long guestId, long userId, string reason);
    Task<GuestDto?> UnblacklistAsync(long tenantId, long guestId, long userId);
    Task<List<GuestListDto>> GetBlacklistedAsync(long tenantId);
    Task<GuestStatisticsDto> GetStatisticsAsync(long tenantId);
    Task<List<List<GuestListDto>>> FindPotentialDuplicatesAsync(long tenantId);
    Task<GuestMergeResultDto?> MergeGuestsAsync(long tenantId, long userId, long primaryGuestId, List<long> duplicateGuestIds);
    Task<byte[]> ExportToExcelAsync(long tenantId, GuestFilterRequest filter);
    Task<GuestImportResultDto> ImportFromExcelAsync(long tenantId, long userId, Stream fileStream);
    Task<byte[]> GetImportTemplateAsync();
    Task<GuestValidationResultDto> ValidateForBookingAsync(long tenantId, long guestId);
    Task<GuestDto?> UpdateIdProofAsync(long tenantId, long guestId, long userId, string idProofType, string idProofNumber, string? imageUrl);
}

#endregion
