using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;
using HostelMS.Application.Interfaces;

namespace HostelMS.Infrastructure.Persistence;

/// <summary>
/// Design-time factory for creating ApplicationDbContext during migrations
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<ApplicationDbContext>
{
    public ApplicationDbContext CreateDbContext(string[] args)
    {
        // Build configuration
        var configuration = new ConfigurationBuilder()
            .SetBasePath(Path.Combine(Directory.GetCurrentDirectory(), "../HostelMS.API"))
            .AddJsonFile("appsettings.json", optional: false)
            .AddJsonFile("appsettings.Development.json", optional: true)
            .Build();

        var optionsBuilder = new DbContextOptionsBuilder<ApplicationDbContext>();

        optionsBuilder.UseNpgsql(
            configuration.GetConnectionString("DefaultConnection"),
            npgsqlOptions =>
            {
                npgsqlOptions.MigrationsAssembly("HostelMS.Infrastructure");
            });

        // Use stub services for design-time
        return new ApplicationDbContext(
            optionsBuilder.Options,
            new DesignTimeTenantContextService(),
            new DesignTimeCurrentUserService());
    }
}

/// <summary>
/// Design-time stub for ITenantContextService
/// </summary>
internal class DesignTimeTenantContextService : ITenantContextService
{
    public Guid GetCurrentTenantId() => Guid.Empty;
    public string? GetCurrentTenantCode() => null;
    public void SetTenant(Guid tenantId) { }
    public void SetTenantByCode(string tenantCode) { }
    public void SetTenantBySubdomain(string subdomain) { }
    public Task<TenantDto?> GetTenantAsync(string tenantId) => Task.FromResult<TenantDto?>(null);
    public void SetCurrentTenant(TenantDto tenant) { }
}

/// <summary>
/// Design-time stub for ICurrentUserService
/// </summary>
internal class DesignTimeCurrentUserService : ICurrentUserService
{
    public Guid? GetUserId() => null;
    public string? GetUserEmail() => null;
    public List<string> GetUserRoles() => new List<string>();
    public bool IsInRole(string role) => false;
    public bool IsAuthenticated() => false;
    public Guid? GetAssignedHostelId() => null;
    public bool IsHostelScoped() => false;
}
