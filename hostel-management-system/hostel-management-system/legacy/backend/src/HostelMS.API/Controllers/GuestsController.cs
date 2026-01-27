// ============================================================================
// NITC Hostel Management System - Guests Controller
// Version: 1.0.0
// Description: REST API endpoints for guest management, profiles, and history
// ============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HostelMS.API.Filters;
using HostelMS.Application.DTOs;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.Interfaces;
using System.ComponentModel.DataAnnotations;

namespace HostelMS.API.Controllers;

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
    private readonly ILogger<GuestsController> _logger;

    public GuestsController(
        IGuestService guestService,
        ILogger<GuestsController> logger)
    {
        _guestService = guestService;
        _logger = logger;
    }

    /// <summary>
    /// Get paginated list of guests
    /// </summary>
    [HttpGet]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<GuestDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetGuests([FromQuery] PaginationParams pagination)
    {
        _logger.LogInformation("Fetching guests with pagination: Page={Page}, PageSize={PageSize}",
            pagination.Page, pagination.PageSize);

        try
        {
            var result = await _guestService.GetAllAsync(pagination);

            if (!result.Success)
            {
                _logger.LogError("Guest service failed: {Message}", result.Message);
                return BadRequest(new { success = false, error = result.Message });
            }

            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception in GetGuests");
            return BadRequest(new { success = false, error = ex.Message, inner = ex.InnerException?.Message });
        }
    }

    /// <summary>
    /// Get guest by ID
    /// </summary>
    [HttpGet("{id:guid}")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetGuest(Guid id)
    {
        var result = await _guestService.GetByIdAsync(id);

        if (!result.Success || result.Data == null)
            return NotFound(ApiResponse<GuestDto>.FailureResponse($"Guest with ID '{id}' was not found."));

        return Ok(result);
    }

    /// <summary>
    /// Get guest by email
    /// </summary>
    [HttpGet("by-email")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetGuestByEmail([FromQuery, Required] string email)
    {
        var result = await _guestService.GetByEmailAsync(email);

        if (!result.Success || result.Data == null)
            return NotFound(ApiResponse<GuestDto>.FailureResponse($"Guest with email '{email}' was not found."));

        return Ok(result);
    }

    /// <summary>
    /// Search guests by search term
    /// </summary>
    [HttpGet("search")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<GuestDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> SearchGuests(
        [FromQuery, Required] string searchTerm,
        [FromQuery] PaginationParams pagination)
    {
        if (string.IsNullOrWhiteSpace(searchTerm))
            return BadRequest(ApiResponse<PagedResponse<GuestDto>>.FailureResponse("Search term is required"));

        var result = await _guestService.SearchAsync(searchTerm, pagination);

        if (!result.Success)
            return BadRequest(ApiResponse<PagedResponse<GuestDto>>.FailureResponse(result.Message ?? "Search failed"));

        return Ok(result);
    }

    /// <summary>
    /// Create new guest
    /// </summary>
    [HttpPost]
    [Authorize(Policy = "Staff")]
    [AuditLog("CREATE", "Guest")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateGuest([FromBody] CreateGuestRequest request)
    {
        _logger.LogInformation("Creating guest: {Email}", request.Email);

        // Check for existing guest with same email
        var existing = await _guestService.GetByEmailAsync(request.Email);
        if (existing.Success && existing.Data != null)
            return BadRequest(ApiResponse<GuestDto>.FailureResponse("A guest with this email already exists"));

        var result = await _guestService.CreateAsync(request);

        if (!result.Success)
            return BadRequest(ApiResponse<GuestDto>.FailureResponse(result.Message ?? "Failed to create guest"));

        _logger.LogInformation("Guest created: {GuestId}", result.Data?.Id);

        return CreatedAtAction(nameof(GetGuest), new { id = result.Data!.Id }, ApiResponse<GuestDto>.SuccessResponse(result.Data));
    }

    /// <summary>
    /// Update guest
    /// </summary>
    [HttpPut("{id:guid}")]
    [Authorize(Policy = "Staff")]
    [AuditLog("UPDATE", "Guest")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateGuest(Guid id, [FromBody] CreateGuestRequest request)
    {
        _logger.LogInformation("Updating guest: {GuestId}", id);

        var result = await _guestService.UpdateAsync(id, request);

        if (!result.Success || result.Data == null)
            return NotFound(ApiResponse<GuestDto>.FailureResponse($"Guest with ID '{id}' was not found."));

        return Ok(ApiResponse<GuestDto>.SuccessResponse(result.Data, "Guest updated successfully"));
    }

    /// <summary>
    /// Create or update guest (upsert based on email)
    /// </summary>
    [HttpPost("upsert")]
    [Authorize(Policy = "Staff")]
    [AuditLog("UPSERT", "Guest")]
    [ProducesResponseType(typeof(ApiResponse<GuestDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateOrUpdateGuest([FromBody] CreateGuestRequest request)
    {
        _logger.LogInformation("Creating or updating guest: {Email}", request.Email);

        var result = await _guestService.CreateOrUpdateAsync(request);

        if (!result.Success)
            return BadRequest(ApiResponse<GuestDto>.FailureResponse(result.Message ?? "Failed to create or update guest"));

        return Ok(ApiResponse<GuestDto>.SuccessResponse(result.Data!, "Guest saved successfully"));
    }

    /// <summary>
    /// Get guest bookings
    /// </summary>
    [HttpGet("{id:guid}/bookings")]
    [Authorize(Policy = "Staff")]
    [ProducesResponseType(typeof(ApiResponse<List<BookingDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetGuestBookings(Guid id)
    {
        // First verify the guest exists
        var guest = await _guestService.GetByIdAsync(id);
        if (!guest.Success || guest.Data == null)
            return NotFound(ApiResponse<List<BookingDto>>.FailureResponse($"Guest with ID '{id}' was not found."));

        var result = await _guestService.GetGuestBookingsAsync(id);

        if (!result.Success)
            return BadRequest(ApiResponse<List<BookingDto>>.FailureResponse(result.Message ?? "Failed to retrieve guest bookings"));

        return Ok(result);
    }
}
