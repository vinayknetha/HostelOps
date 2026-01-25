using HostelMS.Domain.Entities;
using HostelMS.Domain.Entities.Common;
using HostelMS.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using System.Linq.Expressions;

namespace HostelMS.Infrastructure.Persistence;

/// <summary>
/// Main database context with multi-tenant support
/// </summary>
public class ApplicationDbContext : DbContext
{
    private readonly ITenantContextService _tenantContext;
    private readonly ICurrentUserService _currentUser;

    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options,
        ITenantContextService tenantContext,
        ICurrentUserService currentUser) : base(options)
    {
        _tenantContext = tenantContext;
        _currentUser = currentUser;
    }

    #region DbSets

    // Tenant
    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<SystemConfiguration> SystemConfigurations => Set<SystemConfiguration>();

    // Users
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    // Hostels
    public DbSet<Hostel> Hostels => Set<Hostel>();
    public DbSet<RoomType> RoomTypes => Set<RoomType>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<RoomTariff> RoomTariffs => Set<RoomTariff>();
    public DbSet<RoomAvailability> RoomAvailabilities => Set<RoomAvailability>();

    // Bookings
    public DbSet<Guest> Guests => Set<Guest>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<BookingGuest> BookingGuests => Set<BookingGuest>();
    public DbSet<BookingRoom> BookingRooms => Set<BookingRoom>();

    // Approvals
    public DbSet<ApprovalWorkflow> ApprovalWorkflows => Set<ApprovalWorkflow>();
    public DbSet<ApprovalLevel> ApprovalLevels => Set<ApprovalLevel>();
    public DbSet<ApprovalHistory> ApprovalHistories => Set<ApprovalHistory>();

    // Payments
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<PaymentLink> PaymentLinks => Set<PaymentLink>();

    // Notifications
    public DbSet<NotificationTemplate> NotificationTemplates => Set<NotificationTemplate>();
    public DbSet<Notification> Notifications => Set<Notification>();

    // Website
    public DbSet<WebsiteSection> WebsiteSections => Set<WebsiteSection>();
    public DbSet<GalleryImage> GalleryImages => Set<GalleryImage>();
    public DbSet<Banner> Banners => Set<Banner>();
    public DbSet<Facility> Facilities => Set<Facility>();
    public DbSet<ContactPoint> ContactPoints => Set<ContactPoint>();

    // Audit
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    #endregion

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Apply all configurations
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);

        // Apply global tenant filter
        ApplyTenantQueryFilters(modelBuilder);

        // Apply soft delete filter
        ApplySoftDeleteFilter(modelBuilder);
    }

    private void ApplyTenantQueryFilters(ModelBuilder modelBuilder)
    {
        var tenantId = _tenantContext?.GetCurrentTenantId();

        // Apply filter to all TenantEntity derived entities
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            if (typeof(TenantEntity).IsAssignableFrom(entityType.ClrType))
            {
                var parameter = Expression.Parameter(entityType.ClrType, "e");
                var property = Expression.Property(parameter, nameof(TenantEntity.TenantId));
                var constant = Expression.Constant(tenantId);
                var comparison = Expression.Equal(property, constant);
                var lambda = Expression.Lambda(comparison, parameter);

                modelBuilder.Entity(entityType.ClrType).HasQueryFilter(lambda);
            }
        }
    }

    private void ApplySoftDeleteFilter(ModelBuilder modelBuilder)
    {
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            if (typeof(ISoftDeletable).IsAssignableFrom(entityType.ClrType))
            {
                var parameter = Expression.Parameter(entityType.ClrType, "e");
                var property = Expression.Property(parameter, nameof(ISoftDeletable.IsDeleted));
                var constant = Expression.Constant(false);
                var comparison = Expression.Equal(property, constant);
                var lambda = Expression.Lambda(comparison, parameter);

                modelBuilder.Entity(entityType.ClrType).HasQueryFilter(lambda);
            }
        }
    }

    public override int SaveChanges()
    {
        OnBeforeSaving();
        return base.SaveChanges();
    }

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        OnBeforeSaving();
        return await base.SaveChangesAsync(cancellationToken);
    }

    private void OnBeforeSaving()
    {
        var entries = ChangeTracker.Entries();
        var now = DateTime.UtcNow;
        var currentUserId = _currentUser?.GetUserId();
        var tenantId = _tenantContext?.GetCurrentTenantId() ?? Guid.Empty;

        foreach (var entry in entries)
        {
            // Handle TenantEntity
            if (entry.Entity is TenantEntity tenantEntity && entry.State == EntityState.Added)
            {
                if (tenantEntity.TenantId == Guid.Empty && tenantId != Guid.Empty)
                {
                    tenantEntity.TenantId = tenantId;
                }
            }

            // Handle BaseEntity timestamps
            if (entry.Entity is BaseEntity baseEntity)
            {
                switch (entry.State)
                {
                    case EntityState.Added:
                        baseEntity.CreatedAt = now;
                        baseEntity.CreatedBy = currentUserId;
                        baseEntity.UpdatedAt = now;
                        baseEntity.UpdatedBy = currentUserId;
                        break;

                    case EntityState.Modified:
                        baseEntity.UpdatedAt = now;
                        baseEntity.UpdatedBy = currentUserId;
                        // Prevent CreatedAt/CreatedBy from being modified
                        entry.Property(nameof(BaseEntity.CreatedAt)).IsModified = false;
                        entry.Property(nameof(BaseEntity.CreatedBy)).IsModified = false;
                        break;
                }
            }

            // Handle soft delete
            if (entry.Entity is ISoftDeletable deletable && entry.State == EntityState.Deleted)
            {
                entry.State = EntityState.Modified;
                deletable.IsDeleted = true;
                deletable.DeletedAt = now;
                deletable.DeletedBy = currentUserId;
            }
        }
    }

    /// <summary>
    /// Get entity set ignoring tenant filter (for admin operations)
    /// </summary>
    public IQueryable<T> GetAllTenantsSet<T>() where T : class
    {
        return Set<T>().IgnoreQueryFilters();
    }

    /// <summary>
    /// Get entity set including soft-deleted records
    /// </summary>
    public IQueryable<T> GetWithDeletedSet<T>() where T : class
    {
        return Set<T>().IgnoreQueryFilters();
    }
}
