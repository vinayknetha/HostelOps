// =============================================================================
// NITC Hostel Management System - Authentication Controller
// Version: 1.0.0
// Description: Handles all authentication operations including login, logout, 
//              password management, and token refresh
// =============================================================================

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using HostelMS.API.Filters;
using HostelMS.Application.Common;
using HostelMS.Application.DTOs;
using HostelMS.Application.Interfaces;

namespace HostelMS.API.Controllers;

/// <summary>
/// Authentication and authorization endpoints
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/auth")]
[Produces("application/json")]
public class AuthController : BaseController
{
    private readonly IAuthService _authService;
    private readonly ILogger<AuthController> _logger;

    public AuthController(IAuthService authService, ILogger<AuthController> logger)
    {
        _authService = authService;
        _logger = logger;
    }

    /// <summary>
    /// Authenticate user and get access token
    /// </summary>
    /// <param name="request">Login credentials</param>
    /// <returns>Access token and user information</returns>
    /// <response code="200">Login successful</response>
    /// <response code="400">Invalid credentials</response>
    /// <response code="401">Account locked or disabled</response>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("AuthPolicy")]
    [ProducesResponseType(typeof(ApiResponse<LoginResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<ApiResponse<LoginResponse>>> Login([FromBody] LoginRequest request)
    {
        _logger.LogInformation("Login attempt for user: {Email}", request.Email);
        
        var result = await _authService.LoginAsync(request);
        
        if (!result.Success)
        {
            _logger.LogWarning("Login failed for user: {Email}. Reason: {Reason}", 
                request.Email, result.Message);
            return BadRequest(new ApiResponse<LoginResponse>
            {
                Success = false,
                Message = result.Message
            });
        }

        _logger.LogInformation("Login successful for user: {Email}", request.Email);
        return Success(result.Data!, "Login successful");
    }

    /// <summary>
    /// Refresh access token using refresh token
    /// </summary>
    /// <param name="request">Refresh token request</param>
    /// <returns>New access and refresh tokens</returns>
    [HttpPost("refresh-token")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<LoginResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<ApiResponse<LoginResponse>>> RefreshToken([FromBody] RefreshTokenRequest request)
    {
        var result = await _authService.RefreshTokenAsync(request);
        
        if (!result.Success)
        {
            return Unauthorized(new ApiResponse<LoginResponse>
            {
                Success = false,
                Message = result.Message
            });
        }

        return Success(result.Data!, "Token refreshed successfully");
    }

    /// <summary>
    /// Logout and invalidate refresh token
    /// </summary>
    [HttpPost("logout")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> Logout()
    {
        await _authService.LogoutAsync(CurrentUserId);
        
        _logger.LogInformation("User logged out: {UserId}", CurrentUserId);
        return Success<object>(null!, "Logged out successfully");
    }

    /// <summary>
    /// Request password reset email
    /// </summary>
    /// <param name="request">Email address</param>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting("AuthPolicy")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> ForgotPassword([FromBody] ForgotPasswordRequest request)
    {
        await _authService.ForgotPasswordAsync(request);
        
        // Always return success to prevent email enumeration
        return Success<object>(null!, 
            "If an account exists with this email, you will receive password reset instructions.");
    }

    /// <summary>
    /// Reset password using token from email
    /// </summary>
    /// <param name="request">Reset token and new password</param>
    [HttpPost("reset-password")]
    [AllowAnonymous]
    [EnableRateLimiting("AuthPolicy")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<object>>> ResetPassword([FromBody] ResetPasswordRequest request)
    {
        var result = await _authService.ResetPasswordAsync(request);
        
        if (!result.Success)
        {
            return BadRequest(new ApiResponse<object>
            {
                Success = false,
                Message = result.Message
            });
        }

        return Success<object>(null!, "Password has been reset successfully. Please login with your new password.");
    }

    /// <summary>
    /// Change password for authenticated user
    /// </summary>
    /// <param name="request">Current and new password</param>
    [HttpPost("change-password")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<object>>> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        var result = await _authService.ChangePasswordAsync(CurrentUserId, request);
        
        if (!result.Success)
        {
            return BadRequest(new ApiResponse<object>
            {
                Success = false,
                Message = result.Message
            });
        }

        _logger.LogInformation("Password changed for user: {UserId}", CurrentUserId);
        return Success<object>(null!, "Password changed successfully");
    }

    /// <summary>
    /// Verify email address
    /// </summary>
    /// <param name="token">Email verification token</param>
    [HttpGet("verify-email")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ApiResponse<object>>> VerifyEmail([FromQuery] string token)
    {
        var result = await _authService.VerifyEmailAsync(token);
        
        if (!result.Success)
        {
            return BadRequest(new ApiResponse<object>
            {
                Success = false,
                Message = result.Message
            });
        }

        return Success<object>(null!, "Email verified successfully");
    }

    /// <summary>
    /// Resend email verification link
    /// </summary>
    [HttpPost("resend-verification")]
    [Authorize]
    [EnableRateLimiting("AuthPolicy")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<object>>> ResendVerification()
    {
        await _authService.ResendVerificationEmailAsync(CurrentUserId);
        return Success<object>(null!, "Verification email has been sent");
    }

    /// <summary>
    /// Get current user profile
    /// </summary>
    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<UserDto>>> GetCurrentUser()
    {
        var user = await _authService.GetCurrentUserAsync(CurrentUserId);
        
        if (user == null)
        {
            return NotFoundResponse<UserDto>("User", CurrentUserId);
        }

        return Success(user);
    }

    /// <summary>
    /// Update current user profile
    /// </summary>
    [HttpPut("me")]
    [Authorize]
    [AuditLog("UPDATE", "User")]
    [ProducesResponseType(typeof(ApiResponse<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApiResponse<UserDto>>> UpdateProfile([FromBody] UpdateProfileRequest request)
    {
        var result = await _authService.UpdateProfileAsync(CurrentUserId, request);
        
        if (!result.Success)
        {
            return Error<UserDto>(result.Message);
        }

        return Success(result.Data!);
    }

    /// <summary>
    /// Validate token (for client-side token validation)
    /// </summary>
    [HttpGet("validate-token")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<TokenValidationResponse>), StatusCodes.Status200OK)]
    public ActionResult<ApiResponse<TokenValidationResponse>> ValidateToken()
    {
        return Success(new TokenValidationResponse
        {
            IsValid = true,
            UserId = CurrentUserId,
            Email = CurrentUserEmail,
            Roles = CurrentUserRoles.ToList(),
            TenantId = CurrentTenantId
        });
    }
}

/// <summary>
/// Token validation response DTO
/// </summary>
public class TokenValidationResponse
{
    public bool IsValid { get; set; }
    public long UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public List<string> Roles { get; set; } = new();
    public string TenantId { get; set; } = string.Empty;
}

/// <summary>
/// Update profile request DTO
/// </summary>
public class UpdateProfileRequest
{
    public string? FirstName { get; set; }
    public string? LastName { get; set; }
    public string? Phone { get; set; }
    public string? ProfileImageUrl { get; set; }
}
