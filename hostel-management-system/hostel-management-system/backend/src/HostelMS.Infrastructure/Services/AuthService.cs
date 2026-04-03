using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using HostelMS.Application.DTOs;
using HostelMS.Application.DTOs.Auth;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.Interfaces;
using HostelMS.Domain.Entities;
using HostelMS.Domain.Enums;
using HostelMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using BCrypt.Net;

namespace HostelMS.Infrastructure.Services;

/// <summary>
/// JWT Token generation and validation service
/// </summary>
public class JwtTokenService : IJwtTokenService
{
    private readonly IConfiguration _configuration;
    private readonly string _secretKey;
    private readonly string _issuer;
    private readonly string _audience;
    private readonly int _accessTokenExpiryMinutes;
    private readonly int _refreshTokenExpiryDays;

    public JwtTokenService(IConfiguration configuration)
    {
        _configuration = configuration;
        _secretKey = configuration["JwtSettings:SecretKey"] ?? configuration["Jwt:SecretKey"] ?? "YourSuperSecretKeyThatIsAtLeast32CharactersLong!";
        _issuer = configuration["JwtSettings:Issuer"] ?? configuration["Jwt:Issuer"] ?? "HostelMS";
        _audience = configuration["JwtSettings:Audience"] ?? configuration["Jwt:Audience"] ?? "HostelMS.API";
        _accessTokenExpiryMinutes = int.Parse(configuration["JwtSettings:AccessTokenExpirationMinutes"] ?? configuration["Jwt:AccessTokenExpiryMinutes"] ?? "60");
        _refreshTokenExpiryDays = int.Parse(configuration["JwtSettings:RefreshTokenExpirationDays"] ?? configuration["Jwt:RefreshTokenExpiryDays"] ?? "7");
    }

    public string GenerateAccessToken(Guid userId, string email, string tenantId, IEnumerable<string> roles)
    {
        return GenerateAccessToken(userId, email, tenantId, roles, null);
    }

    /// <summary>
    /// Generates an access token with optional assigned hostel ID for Warden/Caretaker roles (NITC requirement)
    /// </summary>
    public string GenerateAccessToken(Guid userId, string email, string tenantId, IEnumerable<string> roles, Guid? assignedHostelId)
    {
        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secretKey));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Email, email),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new("tenant_id", tenantId)
        };

        // Add assigned hostel ID claim if present (for Warden/Caretaker hostel-scoped access)
        if (assignedHostelId.HasValue)
        {
            claims.Add(new Claim("assigned_hostel_id", assignedHostelId.Value.ToString()));
        }

        // Add role claims
        foreach (var role in roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var token = new JwtSecurityToken(
            issuer: _issuer,
            audience: _audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_accessTokenExpiryMinutes),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public string GenerateRefreshToken()
    {
        var randomNumber = new byte[64];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(randomNumber);
        return Convert.ToBase64String(randomNumber);
    }

    public ClaimsPrincipal? ValidateToken(string token, bool validateLifetime = true)
    {
        try
        {
            var tokenHandler = new JwtSecurityTokenHandler();
            var key = Encoding.UTF8.GetBytes(_secretKey);
            
            var validationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = validateLifetime,
                ValidateIssuerSigningKey = true,
                ValidIssuer = _issuer,
                ValidAudience = _audience,
                IssuerSigningKey = new SymmetricSecurityKey(key),
                ClockSkew = TimeSpan.Zero
            };

            var principal = tokenHandler.ValidateToken(token, validationParameters, out var validatedToken);
            
            if (validatedToken is not JwtSecurityToken jwtToken ||
                !jwtToken.Header.Alg.Equals(SecurityAlgorithms.HmacSha256, StringComparison.InvariantCultureIgnoreCase))
            {
                return null;
            }

            return principal;
        }
        catch
        {
            return null;
        }
    }

    public DateTime GetAccessTokenExpiry()
    {
        return DateTime.UtcNow.AddMinutes(_accessTokenExpiryMinutes);
    }

    /// <summary>
    /// Generates an impersonation access token with additional claims for tracking
    /// </summary>
    public string GenerateImpersonationToken(
        Guid targetUserId,
        string targetEmail,
        string targetTenantId,
        IEnumerable<string> targetRoles,
        Guid? targetAssignedHostelId,
        Guid originalUserId,
        Guid sessionId,
        Domain.Enums.ImpersonationMode mode)
    {
        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secretKey));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, targetUserId.ToString()),
            new(ClaimTypes.Email, targetEmail),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new("tenant_id", targetTenantId),
            // Impersonation-specific claims
            new("original_user_id", originalUserId.ToString()),
            new("impersonation_session_id", sessionId.ToString()),
            new("impersonation_mode", mode.ToString())
        };

        // Add assigned hostel ID claim if present
        if (targetAssignedHostelId.HasValue)
        {
            claims.Add(new Claim("assigned_hostel_id", targetAssignedHostelId.Value.ToString()));
        }

        // Add role claims
        foreach (var role in targetRoles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var token = new JwtSecurityToken(
            issuer: _issuer,
            audience: _audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_accessTokenExpiryMinutes),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

/// <summary>
/// Authentication service implementation
/// </summary>
public class AuthService : IAuthService
{
    private readonly ApplicationDbContext _context;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IConfiguration _configuration;
    private readonly ITenantContextService _tenantContext;

    public AuthService(
        ApplicationDbContext context,
        IJwtTokenService jwtTokenService,
        IConfiguration configuration,
        ITenantContextService tenantContext)
    {
        _context = context;
        _jwtTokenService = jwtTokenService;
        _configuration = configuration;
        _tenantContext = tenantContext;
    }

    public async Task<ApiResponse<LoginResponse>> LoginAsync(LoginRequest request)
    {
        var tenantId = _tenantContext.GetCurrentTenantId();

        // For development: Allow test login when tenant is not identified
        if (tenantId == Guid.Empty)
        {
            // Check for test credentials
            // SuperAdmin - cross-tenant access
            if (request.Email.ToLower() == "superadmin@hostelops.in" && request.Password == "SuperAdmin@123")
            {
                return CreateTestLoginResponse(request.Email, new[] { "SUPER_ADMIN" });
            }
            if (request.Email.ToLower() == "admin@nitc.ac.in" && request.Password == "Admin@123")
            {
                return CreateTestLoginResponse(request.Email, new[] { "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN" });
            }
            if (request.Email.ToLower() == "staff@nitc.ac.in" && request.Password == "Staff@123")
            {
                return CreateTestLoginResponse(request.Email, new[] { "STAFF" });
            }
            if (request.Email.ToLower() == "warden@nitc.ac.in" && request.Password == "Warden@123")
            {
                // Warden is hostel-scoped - assign a test hostel ID
                var testHostelId = Guid.Parse("11111111-1111-1111-1111-111111111111");
                return CreateTestLoginResponse(request.Email, new[] { "WARDEN" }, testHostelId, "NITC Guest House");
            }
            if (request.Email.ToLower() == "guest@nitc.ac.in" && request.Password == "Guest@123")
            {
                return CreateTestLoginResponse(request.Email, new[] { "GUEST" });
            }
            if (request.Email.ToLower() == "caretaker@nitc.ac.in" && request.Password == "Caretaker@123")
            {
                // Caretaker is hostel-scoped - assign a test hostel ID
                var testHostelId = Guid.Parse("11111111-1111-1111-1111-111111111111");
                return CreateTestLoginResponse(request.Email, new[] { "CARETAKER" }, testHostelId, "NITC Guest House");
            }
            if (request.Email.ToLower() == "faculty@nitc.ac.in" && request.Password == "Faculty@123")
            {
                return CreateTestLoginResponse(request.Email, new[] { "FACULTY" });
            }
            if (request.Email.ToLower() == "student@nitc.ac.in" && request.Password == "Student@123")
            {
                return CreateTestLoginResponse(request.Email, new[] { "STUDENT" });
            }
            return ApiResponse<LoginResponse>.FailureResponse("Tenant not identified. Use test credentials: superadmin@hostelops.in / SuperAdmin@123 or admin@nitc.ac.in / Admin@123");
        }

        var user = await _context.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(u => u.AssignedHostel)
            .FirstOrDefaultAsync(u => u.TenantId == tenantId &&
                                      u.Email.ToLower() == request.Email.ToLower());

        if (user == null)
        {
            // For development: Allow test login when no users exist
            if (request.Email.ToLower() == "admin@nitc.ac.in" && request.Password == "Admin@123")
            {
                return CreateTestLoginResponse(request.Email, new[] { "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN" });
            }
            return ApiResponse<LoginResponse>.FailureResponse("Invalid email or password");
        }

        if (!user.IsActive)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Account is deactivated");
        }

        if (!user.IsEmailVerified)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Email not verified. Please verify your email first.");
        }

        if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            return ApiResponse<LoginResponse>.FailureResponse("Invalid email or password");
        }

        if (!user.CanLogin)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Account not enabled for login");
        }

        // Generate tokens (include assigned hostel ID for hostel-scoped access)
        var roles = user.UserRoles.Select(ur => ur.Role!.Code).ToList();
        var accessToken = ((JwtTokenService)_jwtTokenService).GenerateAccessToken(
            user.Id, user.Email, tenantId.ToString(), roles, user.AssignedHostelId);
        var refreshToken = _jwtTokenService.GenerateRefreshToken();

        // Save refresh token
        var refreshTokenEntity = new RefreshToken
        {
            UserId = user.Id,
            Token = refreshToken,
            ExpiresAt = DateTime.UtcNow.AddDays(int.Parse(_configuration["Jwt:RefreshTokenExpiryDays"] ?? "7")),
            IpAddress = null, // Set from controller
            UserAgent = null  // Set from controller
        };

        _context.RefreshTokens.Add(refreshTokenEntity);

        // Update last login
        user.LastLoginAt = DateTime.UtcNow;
        
        await _context.SaveChangesAsync();

        var response = new LoginResponse
        {
            AccessToken = accessToken,
            RefreshToken = refreshToken,
            ExpiresAt = _jwtTokenService.GetAccessTokenExpiry(),
            User = new UserDto
            {
                Id = user.Id,
                Email = user.Email,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Phone = user.Phone,
                EmployeeId = user.EmployeeId,
                Department = user.Department,
                Designation = user.Designation,
                Roles = roles,
                IsActive = user.IsActive,
                AssignedHostelId = user.AssignedHostelId,
                AssignedHostelName = user.AssignedHostel?.Name
            }
        };

        return ApiResponse<LoginResponse>.SuccessResponse(response);
    }

    public async Task<ApiResponse<LoginResponse>> RefreshTokenAsync(RefreshTokenRequest request)
    {
        // Validate the expired access token to get user info
        var principal = _jwtTokenService.ValidateToken(request.AccessToken, validateLifetime: false);
        if (principal == null)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Invalid access token");
        }

        var userIdClaim = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            return ApiResponse<LoginResponse>.FailureResponse("Invalid access token");
        }

        // Find the refresh token
        var storedToken = await _context.RefreshTokens
            .Include(rt => rt.User)
            .ThenInclude(u => u!.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(rt => rt.Token == request.RefreshToken && rt.UserId == userId);

        if (storedToken == null)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Invalid refresh token");
        }

        if (storedToken.IsRevoked)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Refresh token has been revoked");
        }

        if (storedToken.IsExpired)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Refresh token has expired");
        }

        var user = storedToken.User!;
        if (!user.IsActive)
        {
            return ApiResponse<LoginResponse>.FailureResponse("Account is deactivated");
        }

        // Revoke old refresh token
        storedToken.RevokedAt = DateTime.UtcNow;

        // Generate new tokens
        var roles = user.UserRoles.Select(ur => ur.Role!.Code).ToList();
        var newAccessToken = _jwtTokenService.GenerateAccessToken(user.Id, user.Email, user.TenantId.ToString(), roles);
        var newRefreshToken = _jwtTokenService.GenerateRefreshToken();

        // Save new refresh token
        var refreshTokenEntity = new RefreshToken
        {
            UserId = user.Id,
            Token = newRefreshToken,
            ExpiresAt = DateTime.UtcNow.AddDays(int.Parse(_configuration["Jwt:RefreshTokenExpiryDays"] ?? "7"))
        };

        _context.RefreshTokens.Add(refreshTokenEntity);
        await _context.SaveChangesAsync();

        var response = new LoginResponse
        {
            AccessToken = newAccessToken,
            RefreshToken = newRefreshToken,
            ExpiresAt = _jwtTokenService.GetAccessTokenExpiry(),
            User = new UserDto
            {
                Id = user.Id,
                Email = user.Email,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Phone = user.Phone,
                EmployeeId = user.EmployeeId,
                Department = user.Department,
                Designation = user.Designation,
                Roles = roles,
                IsActive = user.IsActive
            }
        };

        return ApiResponse<LoginResponse>.SuccessResponse(response);
    }

    public async Task<ApiResponse<bool>> LogoutAsync(string refreshToken)
    {
        var token = await _context.RefreshTokens
            .FirstOrDefaultAsync(rt => rt.Token == refreshToken);

        if (token != null)
        {
            token.RevokedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        return ApiResponse<bool>.SuccessResponse(true, "Logged out successfully");
    }

    public async Task<ApiResponse<bool>> RevokeAllTokensAsync(Guid userId)
    {
        var tokens = await _context.RefreshTokens
            .Where(rt => rt.UserId == userId && !rt.IsRevoked)
            .ToListAsync();

        foreach (var token in tokens)
        {
            token.RevokedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
        return ApiResponse<bool>.SuccessResponse(true, "All tokens revoked successfully");
    }

    public async Task<ApiResponse<UserDto>> RegisterAsync(RegisterRequest request)
    {
        var tenantId = _tenantContext.GetCurrentTenantId();
        if (tenantId == Guid.Empty)
        {
            return ApiResponse<UserDto>.FailureResponse("Tenant not identified");
        }

        // Check if email already exists
        var existingUser = await _context.Users
            .AnyAsync(u => u.TenantId == tenantId && u.Email.ToLower() == request.Email.ToLower());

        if (existingUser)
        {
            return ApiResponse<UserDto>.FailureResponse("Email already registered");
        }

        // Get default role (Guest)
        var guestRole = await _context.Roles
            .FirstOrDefaultAsync(r => r.TenantId == tenantId && r.Code == RoleCodes.Guest);

        if (guestRole == null)
        {
            return ApiResponse<UserDto>.FailureResponse("Default role not configured for this tenant");
        }

        var user = new User
        {
            TenantId = tenantId,
            Email = request.Email.ToLower(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            FirstName = request.FirstName,
            LastName = request.LastName,
            Phone = request.Phone,
            IsActive = true,
            IsEmailVerified = false, // Requires verification
            EmailVerificationToken = Guid.NewGuid().ToString()
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        // Assign guest role
        var userRole = new UserRole
        {
            UserId = user.Id,
            RoleId = guestRole.Id
        };

        _context.UserRoles.Add(userRole);
        await _context.SaveChangesAsync();

        // TODO: Send verification email

        return ApiResponse<UserDto>.SuccessResponse(new UserDto
        {
            Id = user.Id,
            Email = user.Email,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Phone = user.Phone,
            Roles = new List<string> { RoleCodes.Guest },
            IsActive = user.IsActive
        }, "Registration successful. Please verify your email.");
    }

    public async Task<ApiResponse<bool>> ForgotPasswordAsync(ForgotPasswordRequest request)
    {
        var tenantId = _tenantContext.GetCurrentTenantId();
        if (tenantId == Guid.Empty)
        {
            return ApiResponse<bool>.FailureResponse("Tenant not identified");
        }

        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.TenantId == tenantId && u.Email.ToLower() == request.Email.ToLower());

        // Always return success to prevent email enumeration
        if (user == null)
        {
            return ApiResponse<bool>.SuccessResponse(true, "If the email exists, password reset instructions have been sent.");
        }

        user.PasswordResetToken = Guid.NewGuid().ToString();
        user.PasswordResetTokenExpiry = DateTime.UtcNow.AddHours(24);

        await _context.SaveChangesAsync();

        // TODO: Send password reset email

        return ApiResponse<bool>.SuccessResponse(true, "If the email exists, password reset instructions have been sent.");
    }

    public async Task<ApiResponse<bool>> ResetPasswordAsync(ResetPasswordRequest request)
    {
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.PasswordResetToken == request.Token);

        if (user == null)
        {
            return ApiResponse<bool>.FailureResponse("Invalid or expired reset token");
        }

        if (user.PasswordResetTokenExpiry < DateTime.UtcNow)
        {
            return ApiResponse<bool>.FailureResponse("Reset token has expired");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        user.PasswordResetToken = null;
        user.PasswordResetTokenExpiry = null;

        await _context.SaveChangesAsync();

        // Revoke all refresh tokens for security
        await RevokeAllTokensAsync(user.Id);

        return ApiResponse<bool>.SuccessResponse(true, "Password reset successfully");
    }

    public async Task<ApiResponse<bool>> ChangePasswordAsync(Guid userId, ChangePasswordRequest request)
    {
        var user = await _context.Users.FindAsync(userId);

        if (user == null)
        {
            return ApiResponse<bool>.FailureResponse("User not found");
        }

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
        {
            return ApiResponse<bool>.FailureResponse("Current password is incorrect");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        await _context.SaveChangesAsync();

        return ApiResponse<bool>.SuccessResponse(true, "Password changed successfully");
    }

    public async Task<ApiResponse<bool>> VerifyEmailAsync(string token)
    {
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.EmailVerificationToken == token);

        if (user == null)
        {
            return ApiResponse<bool>.FailureResponse("Invalid verification token");
        }

        if (user.IsEmailVerified)
        {
            return ApiResponse<bool>.SuccessResponse(true, "Email already verified");
        }

        user.IsEmailVerified = true;
        user.EmailVerificationToken = null;
        user.EmailVerifiedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return ApiResponse<bool>.SuccessResponse(true, "Email verified successfully");
    }

    public async Task<ApiResponse<bool>> ResendVerificationEmailAsync(string email)
    {
        var tenantId = _tenantContext.GetCurrentTenantId();
        if (tenantId == Guid.Empty)
        {
            return ApiResponse<bool>.FailureResponse("Tenant not identified");
        }

        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.TenantId == tenantId && u.Email.ToLower() == email.ToLower());

        if (user == null || user.IsEmailVerified)
        {
            return ApiResponse<bool>.SuccessResponse(true, "If the email exists and is not verified, a verification email has been sent.");
        }

        user.EmailVerificationToken = Guid.NewGuid().ToString();
        await _context.SaveChangesAsync();

        // TODO: Send verification email

        return ApiResponse<bool>.SuccessResponse(true, "Verification email sent");
    }

    /// <summary>
    /// Creates a test login response for development purposes
    /// </summary>
    private ApiResponse<LoginResponse> CreateTestLoginResponse(string email, string[] roles, Guid? assignedHostelId = null, string? assignedHostelName = null)
    {
        var userId = Guid.NewGuid();
        var tenantId = Guid.NewGuid();
        var accessToken = ((JwtTokenService)_jwtTokenService).GenerateAccessToken(
            userId, email, tenantId.ToString(), roles, assignedHostelId);
        var refreshToken = _jwtTokenService.GenerateRefreshToken();

        var nameParts = email.Split('@')[0].Split('.');
        var firstName = nameParts.Length > 0 ? char.ToUpper(nameParts[0][0]) + nameParts[0].Substring(1) : "Test";
        var lastName = nameParts.Length > 1 ? char.ToUpper(nameParts[1][0]) + nameParts[1].Substring(1) : "User";

        var response = new LoginResponse
        {
            AccessToken = accessToken,
            RefreshToken = refreshToken,
            ExpiresAt = _jwtTokenService.GetAccessTokenExpiry(),
            User = new UserDto
            {
                Id = userId,
                Email = email,
                FirstName = firstName,
                LastName = lastName,
                Roles = roles.ToList(),
                IsActive = true,
                AssignedHostelId = assignedHostelId,
                AssignedHostelName = assignedHostelName
            }
        };

        return ApiResponse<LoginResponse>.SuccessResponse(response, "Login successful (test mode)");
    }
}
