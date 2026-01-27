using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Entities;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Data;

/// <summary>
/// Development auth context - fetches real user from DB, bypasses password validation
/// </summary>
public class DevAuthContext
{
    private readonly HostelDbContext _db;
    private User? _cachedUser;

    public DevAuthContext(HostelDbContext db) => _db = db;

    /// <summary>
    /// Gets first SuperAdmin or TenantAdmin from the real database
    /// </summary>
    public async Task<User> GetCurrentUserAsync()
    {
        if (_cachedUser != null) return _cachedUser;

        _cachedUser = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .Where(u => u.IsActive)
            .FirstOrDefaultAsync(u => u.UserRoles.Any(ur =>
                ur.Role!.Code == RoleCodes.SuperAdmin || ur.Role!.Code == RoleCodes.TenantAdmin));

        if (_cachedUser == null)
        {
            // Fallback: get any active user
            _cachedUser = await _db.Users
                .Include(u => u.UserRoles)
                    .ThenInclude(ur => ur.Role)
                .Where(u => u.IsActive)
                .FirstOrDefaultAsync();
        }

        if (_cachedUser == null)
            throw new Exception("No active user found in database. Please seed the database.");

        return _cachedUser;
    }

    public async Task<Guid> GetUserIdAsync() => (await GetCurrentUserAsync()).Id;
    public async Task<Guid> GetTenantIdAsync() => (await GetCurrentUserAsync()).TenantId;
}
