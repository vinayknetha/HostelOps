using HostelMS.Application.DTOs;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.DTOs.SuperAdmin;
using HostelMS.Application.Interfaces;
using HostelMS.Domain.Entities;
using HostelMS.Domain.Enums;
using HostelMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace HostelMS.Infrastructure.Services;

/// <summary>
/// Service for managing SuperAdmin user impersonation sessions
/// </summary>
public class ImpersonationService : IImpersonationService
{
    private readonly ApplicationDbContext _context;
    private readonly JwtTokenService _jwtTokenService;
    private readonly IConfiguration _configuration;
    private readonly ILogger<ImpersonationService> _logger;
    private const int DefaultSessionDurationMinutes = 60;

    public ImpersonationService(
        ApplicationDbContext context,
        IJwtTokenService jwtTokenService,
        IConfiguration configuration,
        ILogger<ImpersonationService> logger)
    {
        _context = context;
        _jwtTokenService = (JwtTokenService)jwtTokenService;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<ApiResponse<ImpersonationStartResponse>> StartImpersonationAsync(
        Guid adminUserId,
        Guid targetUserId,
        ImpersonationMode mode)
    {
        // Get the admin user to verify they are a SuperAdmin
        var adminUser = await _context.GetAllTenantsSet<User>()
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == adminUserId);

        if (adminUser == null)
        {
            return ApiResponse<ImpersonationStartResponse>.FailureResponse("Admin user not found");
        }

        var adminRoles = adminUser.UserRoles.Select(ur => ur.Role?.Code ?? "").ToList();
        if (!adminRoles.Contains(RoleCodes.SuperAdmin))
        {
            _logger.LogWarning("Non-SuperAdmin user {UserId} attempted to impersonate", adminUserId);
            return ApiResponse<ImpersonationStartResponse>.FailureResponse("Only SuperAdmin can impersonate users");
        }

        // Get the target user
        var targetUser = await _context.GetAllTenantsSet<User>()
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(u => u.Tenant)
            .Include(u => u.AssignedHostel)
            .FirstOrDefaultAsync(u => u.Id == targetUserId);

        if (targetUser == null)
        {
            return ApiResponse<ImpersonationStartResponse>.FailureResponse("Target user not found");
        }

        // Prevent impersonating another SuperAdmin
        var targetRoles = targetUser.UserRoles.Select(ur => ur.Role?.Code ?? "").ToList();
        if (targetRoles.Contains(RoleCodes.SuperAdmin))
        {
            _logger.LogWarning("SuperAdmin {AdminId} attempted to impersonate another SuperAdmin {TargetId}",
                adminUserId, targetUserId);
            return ApiResponse<ImpersonationStartResponse>.FailureResponse("Cannot impersonate another SuperAdmin");
        }

        if (!targetUser.IsActive)
        {
            return ApiResponse<ImpersonationStartResponse>.FailureResponse("Cannot impersonate inactive user");
        }

        // End any existing active session for this admin
        var existingSessions = await _context.ImpersonationSessions
            .Where(s => s.AdminUserId == adminUserId && s.EndedAt == null && s.ExpiresAt > DateTime.UtcNow)
            .ToListAsync();

        foreach (var session in existingSessions)
        {
            session.EndedAt = DateTime.UtcNow;
            session.EndReason = "new_session";
        }

        // Create new impersonation session
        var sessionDuration = int.Parse(_configuration["Impersonation:SessionDurationMinutes"] ??
            DefaultSessionDurationMinutes.ToString());

        var newSession = new ImpersonationSession
        {
            AdminUserId = adminUserId,
            TargetUserId = targetUserId,
            TargetTenantId = targetUser.TenantId,
            Mode = mode,
            StartedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddMinutes(sessionDuration)
        };

        _context.ImpersonationSessions.Add(newSession);
        await _context.SaveChangesAsync();

        // Generate impersonation token
        var accessToken = _jwtTokenService.GenerateImpersonationToken(
            targetUser.Id,
            targetUser.Email,
            targetUser.TenantId.ToString(),
            targetRoles,
            targetUser.AssignedHostelId,
            adminUserId,
            newSession.Id,
            mode);

        var refreshToken = _jwtTokenService.GenerateRefreshToken();

        // Log the impersonation start
        _logger.LogInformation(
            "SuperAdmin {AdminId} ({AdminEmail}) started impersonating user {TargetId} ({TargetEmail}) in {Mode} mode. Session: {SessionId}",
            adminUserId, adminUser.Email, targetUserId, targetUser.Email, mode, newSession.Id);

        // Create audit log
        var auditLog = new AuditLog
        {
            TenantId = targetUser.TenantId,
            UserId = adminUserId,
            Action = "ImpersonationStarted",
            EntityName = "User",
            EntityId = targetUserId.ToString(),
            NewValues = System.Text.Json.JsonSerializer.Serialize(new
            {
                TargetUserId = targetUserId,
                TargetEmail = targetUser.Email,
                Mode = mode.ToString(),
                SessionId = newSession.Id
            }),
            Timestamp = DateTime.UtcNow
        };
        _context.AuditLogs.Add(auditLog);
        await _context.SaveChangesAsync();

        var response = new ImpersonationStartResponse
        {
            Session = MapToDto(newSession, adminUser, targetUser),
            AccessToken = accessToken,
            RefreshToken = refreshToken,
            ExpiresAt = _jwtTokenService.GetAccessTokenExpiry(),
            ImpersonatedUser = new UserDto
            {
                Id = targetUser.Id,
                Email = targetUser.Email,
                FirstName = targetUser.FirstName,
                LastName = targetUser.LastName,
                Phone = targetUser.Phone,
                EmployeeId = targetUser.EmployeeId,
                Department = targetUser.Department,
                Designation = targetUser.Designation,
                Roles = targetRoles,
                IsActive = targetUser.IsActive,
                AssignedHostelId = targetUser.AssignedHostelId,
                AssignedHostelName = targetUser.AssignedHostel?.Name
            }
        };

        return ApiResponse<ImpersonationStartResponse>.SuccessResponse(response,
            $"Now impersonating {targetUser.FullName} in {mode} mode");
    }

    public async Task<ApiResponse<bool>> EndImpersonationAsync(Guid sessionId, string reason = "manual")
    {
        var session = await _context.ImpersonationSessions
            .Include(s => s.AdminUser)
            .Include(s => s.TargetUser)
            .FirstOrDefaultAsync(s => s.Id == sessionId);

        if (session == null)
        {
            return ApiResponse<bool>.FailureResponse("Session not found");
        }

        if (session.EndedAt != null)
        {
            return ApiResponse<bool>.SuccessResponse(true, "Session already ended");
        }

        session.EndedAt = DateTime.UtcNow;
        session.EndReason = reason;

        // Create audit log
        var auditLog = new AuditLog
        {
            TenantId = session.TargetTenantId,
            UserId = session.AdminUserId,
            Action = "ImpersonationEnded",
            EntityName = "User",
            EntityId = session.TargetUserId.ToString(),
            NewValues = System.Text.Json.JsonSerializer.Serialize(new
            {
                SessionId = sessionId,
                Reason = reason,
                Duration = (session.EndedAt.Value - session.StartedAt).TotalMinutes
            }),
            Timestamp = DateTime.UtcNow
        };
        _context.AuditLogs.Add(auditLog);

        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Impersonation session {SessionId} ended. Admin: {AdminId}, Target: {TargetId}, Reason: {Reason}",
            sessionId, session.AdminUserId, session.TargetUserId, reason);

        return ApiResponse<bool>.SuccessResponse(true, "Impersonation session ended");
    }

    public async Task<ApiResponse<ImpersonationSessionDto?>> GetActiveSessionAsync(Guid adminUserId)
    {
        var session = await _context.ImpersonationSessions
            .Include(s => s.AdminUser)
            .Include(s => s.TargetUser)
            .ThenInclude(u => u!.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(s => s.TargetTenant)
            .Where(s => s.AdminUserId == adminUserId && s.EndedAt == null && s.ExpiresAt > DateTime.UtcNow)
            .OrderByDescending(s => s.StartedAt)
            .FirstOrDefaultAsync();

        if (session == null)
        {
            return ApiResponse<ImpersonationSessionDto?>.SuccessResponse(null, "No active session");
        }

        return ApiResponse<ImpersonationSessionDto?>.SuccessResponse(
            MapToDto(session, session.AdminUser!, session.TargetUser!));
    }

    public async Task<ApiResponse<ImpersonationSessionDto?>> GetSessionByIdAsync(Guid sessionId)
    {
        var session = await _context.ImpersonationSessions
            .Include(s => s.AdminUser)
            .Include(s => s.TargetUser)
            .ThenInclude(u => u!.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(s => s.TargetTenant)
            .FirstOrDefaultAsync(s => s.Id == sessionId);

        if (session == null)
        {
            return ApiResponse<ImpersonationSessionDto?>.FailureResponse("Session not found");
        }

        return ApiResponse<ImpersonationSessionDto?>.SuccessResponse(
            MapToDto(session, session.AdminUser!, session.TargetUser!));
    }

    public async Task<bool> ValidateSessionAsync(Guid sessionId)
    {
        var session = await _context.ImpersonationSessions
            .FirstOrDefaultAsync(s => s.Id == sessionId);

        if (session == null)
        {
            return false;
        }

        return session.EndedAt == null && session.ExpiresAt > DateTime.UtcNow;
    }

    public async Task<int> ExpireStaleSessionsAsync()
    {
        var staleSessions = await _context.ImpersonationSessions
            .Where(s => s.EndedAt == null && s.ExpiresAt <= DateTime.UtcNow)
            .ToListAsync();

        foreach (var session in staleSessions)
        {
            session.EndedAt = DateTime.UtcNow;
            session.EndReason = "expired";
        }

        await _context.SaveChangesAsync();

        if (staleSessions.Count > 0)
        {
            _logger.LogInformation("Expired {Count} stale impersonation sessions", staleSessions.Count);
        }

        return staleSessions.Count;
    }

    public async Task<ApiResponse<PagedResponse<ImpersonationSessionDto>>> GetHistoryAsync(
        ImpersonationHistoryParams historyParams)
    {
        var query = _context.ImpersonationSessions
            .Include(s => s.AdminUser)
            .Include(s => s.TargetUser)
            .ThenInclude(u => u!.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(s => s.TargetTenant)
            .AsQueryable();

        if (historyParams.AdminUserId.HasValue)
        {
            query = query.Where(s => s.AdminUserId == historyParams.AdminUserId.Value);
        }

        if (historyParams.TargetUserId.HasValue)
        {
            query = query.Where(s => s.TargetUserId == historyParams.TargetUserId.Value);
        }

        if (historyParams.FromDate.HasValue)
        {
            query = query.Where(s => s.StartedAt >= historyParams.FromDate.Value);
        }

        if (historyParams.ToDate.HasValue)
        {
            query = query.Where(s => s.StartedAt <= historyParams.ToDate.Value);
        }

        if (historyParams.ActiveOnly == true)
        {
            query = query.Where(s => s.EndedAt == null && s.ExpiresAt > DateTime.UtcNow);
        }

        var totalCount = await query.CountAsync();

        var sessions = await query
            .OrderByDescending(s => s.StartedAt)
            .Skip((historyParams.Page - 1) * historyParams.PageSize)
            .Take(historyParams.PageSize)
            .ToListAsync();

        var items = sessions.Select(s => MapToDto(s, s.AdminUser!, s.TargetUser!)).ToList();

        var response = new PagedResponse<ImpersonationSessionDto>
        {
            Items = items,
            Page = historyParams.Page,
            PageSize = historyParams.PageSize,
            TotalCount = totalCount
        };

        return ApiResponse<PagedResponse<ImpersonationSessionDto>>.SuccessResponse(response);
    }

    private static ImpersonationSessionDto MapToDto(ImpersonationSession session, User adminUser, User targetUser)
    {
        var targetRoles = targetUser.UserRoles?.Select(ur => ur.Role?.Code ?? "").ToList() ?? new List<string>();

        return new ImpersonationSessionDto
        {
            Id = session.Id,
            AdminUserId = session.AdminUserId,
            AdminUserName = adminUser.FullName,
            AdminUserEmail = adminUser.Email,
            TargetUserId = session.TargetUserId,
            TargetUserName = targetUser.FullName,
            TargetUserEmail = targetUser.Email,
            TargetUserRoles = targetRoles,
            TargetTenantId = session.TargetTenantId,
            TargetTenantName = session.TargetTenant?.Name,
            Mode = session.Mode,
            StartedAt = session.StartedAt,
            ExpiresAt = session.ExpiresAt,
            EndedAt = session.EndedAt,
            EndReason = session.EndReason,
            IsActive = session.IsActive
        };
    }
}
