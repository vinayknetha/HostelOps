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

    // SuperAdmin / Impersonation
    public DbSet<ImpersonationSession> ImpersonationSessions => Set<ImpersonationSession>();

    #endregion

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Ignore CreatedBy/UpdatedBy for entities that don't have them in the database
        // Only User and ImpersonationSession have CreatedBy
        // Only WebsiteSection and ImpersonationSession have UpdatedBy
        IgnoreMissingAuditColumns(modelBuilder);

        // Apply all configurations
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);

        // Apply lowercase naming convention for PostgreSQL
        ApplyLowercaseNamingConvention(modelBuilder);

        // Apply global tenant filter
        ApplyTenantQueryFilters(modelBuilder);

        // Apply soft delete filter
        ApplySoftDeleteFilter(modelBuilder);
    }

    private void IgnoreMissingAuditColumns(ModelBuilder modelBuilder)
    {
        // Entities that have CreatedBy column in database
        var entitiesWithCreatedBy = new HashSet<string> { "User", "ImpersonationSession" };
        // Entities that have UpdatedBy column in database
        var entitiesWithUpdatedBy = new HashSet<string> { "WebsiteSection", "ImpersonationSession" };

        // Ignore CreatedBy for all entities except those that have it
        modelBuilder.Entity<Tenant>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<SystemConfiguration>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Role>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy).Ignore(e => e.Permissions);
        modelBuilder.Entity<UserRole>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy).Ignore(e => e.CreatedAt).Ignore(e => e.UpdatedAt);
        modelBuilder.Entity<RefreshToken>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Hostel>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<RoomType>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Room>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<RoomTariff>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<RoomAvailability>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Guest>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Booking>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<BookingGuest>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<BookingRoom>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<ApprovalWorkflow>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<ApprovalLevel>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<ApprovalHistory>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Payment>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<PaymentLink>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<NotificationTemplate>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Notification>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<GalleryImage>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Banner>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<Facility>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        modelBuilder.Entity<ContactPoint>().Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
        // Note: AuditLog doesn't inherit from BaseEntity, so no CreatedBy/UpdatedBy

        // User has CreatedBy but not UpdatedBy
        modelBuilder.Entity<User>().Ignore(e => e.UpdatedBy);

        // WebsiteSection has UpdatedBy but not CreatedBy
        modelBuilder.Entity<WebsiteSection>().Ignore(e => e.CreatedBy);
    }

    private void ApplyLowercaseNamingConvention(ModelBuilder modelBuilder)
    {
        // Map entity-specific ID column names (legacy database schema)
        var entityIdMappings = new Dictionary<string, string>
        {
            { "User", "userid" },
            { "Tenant", "tenantid" },
            { "Booking", "bookingid" },
            { "Role", "roleid" },
            { "UserRole", "userroleid" },
            { "Hostel", "hostelid" },
            { "Room", "roomid" },
            { "RoomType", "roomtypeid" },
            { "Guest", "guestid" },
            { "Payment", "paymentid" },
            { "BookingGuest", "bookingguestid" },
            { "BookingRoom", "bookingroomid" },
            { "RoomTariff", "tariffid" },
            { "RoomAvailability", "availabilityid" },
            { "ApprovalWorkflow", "workflowid" },
            { "ApprovalLevel", "levelid" },
            { "ApprovalHistory", "approvalid" },
            { "PaymentLink", "linkid" },
            { "NotificationTemplate", "templateid" },
            { "Notification", "notificationid" },
            { "WebsiteSection", "websitesectionid" },
            { "GalleryImage", "galleryimageid" },
            { "Banner", "bannerid" },
            { "Facility", "facilityid" },
            { "ContactPoint", "contactpointid" },
            { "AuditLog", "auditlogid" },
            { "RefreshToken", "refreshtokenid" },
            { "SystemConfiguration", "systemconfigurationid" },
            { "ImpersonationSession", "impersonationsessionid" }
        };

        // Map property names to legacy column names
        var columnMappings = new Dictionary<string, string>
        {
            // Tenant
            { "Tenant.Code", "tenantcode" },
            { "Tenant.Name", "tenantname" },
            // User - standard columns are already lowercase
            // Role
            { "Role.Code", "rolecode" },
            { "Role.Name", "rolename" },
            // Hostel
            { "Hostel.Code", "hostelcode" },
            { "Hostel.Name", "hostelname" },
            { "Hostel.Type", "hosteltype" },
            // Booking
            { "Booking.PrimaryGuestId", "guestid" },
            { "Booking.RequestedById", "bookedbyuserid" },
            // Guest
            { "Guest.IdProofImageUrl", "idproofdocurl" },
        };

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            var entityName = entity.ClrType.Name;

            foreach (var property in entity.GetProperties())
            {
                var propertyName = property.Name;
                var fullKey = $"{entityName}.{propertyName}";

                // Check for specific column mapping first
                if (columnMappings.TryGetValue(fullKey, out var mappedName))
                {
                    property.SetColumnName(mappedName);
                }
                // Check if it's the primary key Id
                else if (propertyName == "Id" && entityIdMappings.TryGetValue(entityName, out var idColumnName))
                {
                    property.SetColumnName(idColumnName);
                }
                // For other columns, just lowercase
                else
                {
                    property.SetColumnName(propertyName.ToLower());
                }
            }
        }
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
