using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Entities;
using HostelMS.Api.Entities.Common;

namespace HostelMS.Api.Data;

public class HostelDbContext : DbContext
{
    public HostelDbContext(DbContextOptions<HostelDbContext> options) : base(options) { }

    // === ALL DbSets ===
    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<SystemConfiguration> SystemConfigurations => Set<SystemConfiguration>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Hostel> Hostels => Set<Hostel>();
    public DbSet<RoomType> RoomTypes => Set<RoomType>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<RoomTariff> RoomTariffs => Set<RoomTariff>();
    public DbSet<RoomAvailability> RoomAvailabilities => Set<RoomAvailability>();
    public DbSet<Guest> Guests => Set<Guest>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<BookingGuest> BookingGuests => Set<BookingGuest>();
    public DbSet<BookingRoom> BookingRooms => Set<BookingRoom>();
    public DbSet<ApprovalWorkflow> ApprovalWorkflows => Set<ApprovalWorkflow>();
    public DbSet<ApprovalLevel> ApprovalLevels => Set<ApprovalLevel>();
    public DbSet<ApprovalHistory> ApprovalHistories => Set<ApprovalHistory>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<PaymentLink> PaymentLinks => Set<PaymentLink>();
    public DbSet<NotificationTemplate> NotificationTemplates => Set<NotificationTemplate>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<WebsiteSection> WebsiteSections => Set<WebsiteSection>();
    public DbSet<GalleryImage> GalleryImages => Set<GalleryImage>();
    public DbSet<Banner> Banners => Set<Banner>();
    public DbSet<Facility> Facilities => Set<Facility>();
    public DbSet<ContactPoint> ContactPoints => Set<ContactPoint>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<ImpersonationSession> ImpersonationSessions => Set<ImpersonationSession>();
    public DbSet<Amenity> Amenities => Set<Amenity>();
    public DbSet<HostelAmenity> HostelAmenities => Set<HostelAmenity>();
    public DbSet<HostelGallery> HostelGalleries => Set<HostelGallery>();
    public DbSet<HostelNotice> HostelNotices => Set<HostelNotice>();
    public DbSet<HostelFloor> HostelFloors => Set<HostelFloor>();
    public DbSet<HostelWarden> HostelWardens => Set<HostelWarden>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // 1. Ignore missing columns (MUST do first)
        IgnoreMissingColumns(modelBuilder);

        // 2. Configure entity-specific settings (table names, enum conversions)
        ConfigureEntities(modelBuilder);

        // 3. Configure relationships
        ConfigureRelationships(modelBuilder);

        // 4. Apply lowercase naming convention
        ApplyNamingConvention(modelBuilder);
    }

    private void ConfigureEntities(ModelBuilder modelBuilder)
    {
        // === Table Names ===
        modelBuilder.Entity<Tenant>().ToTable("tenants");
        modelBuilder.Entity<SystemConfiguration>().ToTable("systemconfigurations");
        modelBuilder.Entity<User>().ToTable("users");
        modelBuilder.Entity<Role>().ToTable("roles");
        modelBuilder.Entity<UserRole>().ToTable("userroles");
        modelBuilder.Entity<RefreshToken>().ToTable("refreshtokens");
        modelBuilder.Entity<Hostel>().ToTable("hostels");
        modelBuilder.Entity<RoomType>().ToTable("roomtypes");
        modelBuilder.Entity<Room>().ToTable("rooms");
        modelBuilder.Entity<RoomTariff>().ToTable("roomtariffs");
        modelBuilder.Entity<RoomAvailability>().ToTable("roomavailability");
        modelBuilder.Entity<Guest>().ToTable("guests");
        modelBuilder.Entity<Booking>().ToTable("bookings");
        modelBuilder.Entity<BookingGuest>().ToTable("bookingguests");
        modelBuilder.Entity<BookingRoom>().ToTable("bookingrooms");
        modelBuilder.Entity<ApprovalWorkflow>().ToTable("approvalworkflows");
        modelBuilder.Entity<ApprovalLevel>().ToTable("approvallevels");
        modelBuilder.Entity<ApprovalHistory>().ToTable("approvalhistory");
        modelBuilder.Entity<Payment>().ToTable("payments");
        modelBuilder.Entity<PaymentLink>().ToTable("paymentlinks");
        modelBuilder.Entity<NotificationTemplate>().ToTable("notificationtemplates");
        modelBuilder.Entity<Notification>().ToTable("notifications");
        modelBuilder.Entity<WebsiteSection>().ToTable("websitesections");
        modelBuilder.Entity<GalleryImage>().ToTable("galleryimages");
        modelBuilder.Entity<Banner>().ToTable("banners");
        modelBuilder.Entity<Facility>().ToTable("facilities");
        modelBuilder.Entity<ContactPoint>().ToTable("contactpoints");
        modelBuilder.Entity<AuditLog>().ToTable("auditlogs");
        modelBuilder.Entity<ImpersonationSession>().ToTable("impersonationsessions");
        modelBuilder.Entity<Amenity>().ToTable("amenities");
        modelBuilder.Entity<HostelAmenity>().ToTable("hostelamenities");
        modelBuilder.Entity<HostelGallery>().ToTable("hostelgallery");
        modelBuilder.Entity<HostelNotice>().ToTable("hostelnotices");
        modelBuilder.Entity<HostelFloor>().ToTable("hostelfloors");
        modelBuilder.Entity<HostelWarden>().ToTable("hostelwardens");

        // === HostelGallery - store image as TEXT (Base64) ===
        modelBuilder.Entity<HostelGallery>()
            .Property(hg => hg.ImageData).HasColumnType("text");

        // === HostelNotice - store attachment image as TEXT (Base64) ===
        modelBuilder.Entity<HostelNotice>()
            .Property(hn => hn.ImageUrl).HasColumnType("text");

        // === Enum Conversions (stored as strings in database) ===
        modelBuilder.Entity<Hostel>()
            .Property(h => h.Type).HasConversion<string>().HasMaxLength(50);

        // Campus is stored as integer in the production DB (enum numeric values)
        modelBuilder.Entity<Hostel>()
            .Property(h => h.Campus);

        modelBuilder.Entity<Room>()
            .Property(r => r.Status).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<RoomTariff>()
            .Property(rt => rt.TariffType).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<RoomAvailability>()
            .Property(ra => ra.Status).HasConversion<string>().HasMaxLength(50);

        // Guest.IdProofType is now a string since DB values don't match enum names

        modelBuilder.Entity<Booking>()
            .Property(b => b.BookingType).HasConversion<string>().HasMaxLength(50);
        modelBuilder.Entity<Booking>()
            .Property(b => b.Status).HasConversion<string>().HasMaxLength(50);
        modelBuilder.Entity<Booking>()
            .Property(b => b.PaymentStatus).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<BookingGuest>()
            .Property(bg => bg.Status).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<BookingRoom>()
            .Property(br => br.Status).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<ApprovalWorkflow>()
            .Property(aw => aw.BookingType).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<ApprovalHistory>()
            .Property(ah => ah.Action).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<Payment>()
            .Property(p => p.PaymentMethod).HasConversion<string>().HasMaxLength(50);
        modelBuilder.Entity<Payment>()
            .Property(p => p.PaymentType).HasConversion<string>().HasMaxLength(50);
        modelBuilder.Entity<Payment>()
            .Property(p => p.TransactionStatus).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<NotificationTemplate>()
            .Property(nt => nt.Channel).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<Notification>()
            .Property(n => n.Channel).HasConversion<string>().HasMaxLength(50);
        modelBuilder.Entity<Notification>()
            .Property(n => n.Status).HasConversion<string>().HasMaxLength(50);

        modelBuilder.Entity<ImpersonationSession>()
            .Property(i => i.Mode).HasConversion<string>().HasMaxLength(50);

        // === Additional Ignores for Guest ===
        modelBuilder.Entity<Guest>().Ignore(g => g.FullName);

        // === Additional Ignores for ImpersonationSession ===
        modelBuilder.Entity<ImpersonationSession>().Ignore(i => i.IsActive);
    }

    private void ConfigureRelationships(ModelBuilder modelBuilder)
    {
        // Hostel -> User (Warden and Caretaker)
        modelBuilder.Entity<Hostel>()
            .HasOne(h => h.Warden)
            .WithMany()
            .HasForeignKey(h => h.WardenId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<Hostel>()
            .HasOne(h => h.Caretaker)
            .WithMany()
            .HasForeignKey(h => h.CaretakerId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<Hostel>()
            .HasOne(h => h.Convener)
            .WithMany()
            .HasForeignKey(h => h.ConvenerId)
            .OnDelete(DeleteBehavior.SetNull);

        // Map ConvenerId to convener_id column (with underscore)
        modelBuilder.Entity<Hostel>()
            .Property(h => h.ConvenerId)
            .HasColumnName("convener_id");

        // User -> Hostel (AssignedHostel) is IGNORED because column doesn't exist in DB

        // ImpersonationSession -> User (AdminUser and TargetUser)
        modelBuilder.Entity<ImpersonationSession>()
            .HasOne(i => i.AdminUser)
            .WithMany()
            .HasForeignKey(i => i.AdminUserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ImpersonationSession>()
            .HasOne(i => i.TargetUser)
            .WithMany()
            .HasForeignKey(i => i.TargetUserId)
            .OnDelete(DeleteBehavior.Cascade);

        // Booking relationships
        modelBuilder.Entity<Booking>()
            .HasOne(b => b.PrimaryGuest)
            .WithMany(g => g.PrimaryBookings)
            .HasForeignKey(b => b.PrimaryGuestId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<Booking>()
            .HasOne(b => b.RequestedBy)
            .WithMany()
            .HasForeignKey(b => b.RequestedById)
            .OnDelete(DeleteBehavior.SetNull);

        // ApprovalLevel -> User (ApproverUser)
        modelBuilder.Entity<ApprovalLevel>()
            .HasOne(a => a.ApproverUser)
            .WithMany()
            .HasForeignKey(a => a.ApproverUserId)
            .OnDelete(DeleteBehavior.SetNull);

        // ApprovalHistory -> User (ApprovedBy)
        modelBuilder.Entity<ApprovalHistory>()
            .HasOne(a => a.ApprovedBy)
            .WithMany()
            .HasForeignKey(a => a.ApprovedById)
            .OnDelete(DeleteBehavior.SetNull);

        // Notification -> User
        modelBuilder.Entity<Notification>()
            .HasOne(n => n.User)
            .WithMany()
            .HasForeignKey(n => n.UserId)
            .OnDelete(DeleteBehavior.SetNull);

        // HostelAmenity -> Hostel and Amenity (Many-to-Many)
        modelBuilder.Entity<HostelAmenity>()
            .HasOne(ha => ha.Hostel)
            .WithMany(h => h.HostelAmenities)
            .HasForeignKey(ha => ha.HostelId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<HostelAmenity>()
            .HasOne(ha => ha.Amenity)
            .WithMany(a => a.HostelAmenities)
            .HasForeignKey(ha => ha.AmenityId)
            .OnDelete(DeleteBehavior.Cascade);

        // HostelGallery -> Hostel (One-to-Many)
        modelBuilder.Entity<HostelGallery>()
            .HasOne(hg => hg.Hostel)
            .WithMany()
            .HasForeignKey(hg => hg.HostelId)
            .OnDelete(DeleteBehavior.Cascade);

        // HostelNotice -> Hostel (One-to-Many)
        modelBuilder.Entity<HostelNotice>()
            .HasOne(hn => hn.Hostel)
            .WithMany()
            .HasForeignKey(hn => hn.HostelId)
            .OnDelete(DeleteBehavior.Cascade);

        // HostelFloor -> Hostel (One-to-Many)
        modelBuilder.Entity<HostelFloor>()
            .HasOne(hf => hf.Hostel)
            .WithMany(h => h.Floors)
            .HasForeignKey(hf => hf.HostelId)
            .OnDelete(DeleteBehavior.Cascade);

        // HostelWarden -> Hostel and User (Many-to-Many junction)
        modelBuilder.Entity<HostelWarden>()
            .HasOne(hw => hw.Hostel)
            .WithMany(h => h.HostelWardens)
            .HasForeignKey(hw => hw.HostelId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<HostelWarden>()
            .HasOne(hw => hw.User)
            .WithMany()
            .HasForeignKey(hw => hw.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    private void IgnoreMissingColumns(ModelBuilder modelBuilder)
    {
        // === Tenant ===
        modelBuilder.Entity<Tenant>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Domain).Ignore(e => e.SecondaryColor);

        // === SystemConfiguration ===
        modelBuilder.Entity<SystemConfiguration>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Category);

        // === User ===
        modelBuilder.Entity<User>()
            .Ignore(e => e.UpdatedBy)
            .Ignore(e => e.AssignedHostelId).Ignore(e => e.AssignedHostel)
            .Ignore(e => e.EmailVerificationToken).Ignore(e => e.EmailVerifiedAt)
            .Ignore(e => e.PasswordResetToken).Ignore(e => e.PasswordResetTokenExpiry)
            .Ignore(e => e.Tenant);

        // === Role ===
        modelBuilder.Entity<Role>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy).Ignore(e => e.Permissions)
            .Ignore(e => e.UpdatedAt);  // DB only has createdat, not updatedat

        // === UserRole ===
        modelBuilder.Entity<UserRole>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.CreatedAt).Ignore(e => e.UpdatedAt);

        // === RefreshToken ===
        modelBuilder.Entity<RefreshToken>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === Hostel ===
        modelBuilder.Entity<Hostel>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Bookings);
        
        // Configure ImageUrl to handle large Base64 strings
        modelBuilder.Entity<Hostel>()
            .Property(e => e.ImageUrl)
            .HasColumnName("imageurl")
            .HasColumnType("TEXT");

        // === RoomType ===
        modelBuilder.Entity<RoomType>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.UpdatedAt);  // DB only has createdat, not updatedat

        // === Room ===
        modelBuilder.Entity<Room>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Description).Ignore(e => e.ImageUrl);

        // === RoomTariff ===
        modelBuilder.Entity<RoomTariff>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Description);

        // === RoomAvailability ===
        modelBuilder.Entity<RoomAvailability>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === Guest ===
        modelBuilder.Entity<Guest>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Tenant).Ignore(e => e.PrimaryBookings).Ignore(e => e.BookingGuests);

        // === Booking ===
        modelBuilder.Entity<Booking>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.HostelId).Ignore(e => e.Hostel);

        // === BookingGuest ===
        modelBuilder.Entity<BookingGuest>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === BookingRoom ===
        modelBuilder.Entity<BookingRoom>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === ApprovalWorkflow ===
        modelBuilder.Entity<ApprovalWorkflow>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.UpdatedAt);  // DB does not have updatedat column

        // === ApprovalLevel ===
        modelBuilder.Entity<ApprovalLevel>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.UpdatedAt)  // DB does not have updatedat column
            .Ignore(e => e.TenantId);  // DB does not have tenantid - uses workflow.tenantid

        // === ApprovalHistory ===
        modelBuilder.Entity<ApprovalHistory>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.CreatedAt).Ignore(e => e.UpdatedAt)
            .Ignore(e => e.TenantId);

        // === Payment ===
        modelBuilder.Entity<Payment>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === PaymentLink ===
        modelBuilder.Entity<PaymentLink>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Description).Ignore(e => e.RecipientEmail).Ignore(e => e.RecipientPhone);

        // === NotificationTemplate ===
        modelBuilder.Entity<NotificationTemplate>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === Notification ===
        modelBuilder.Entity<Notification>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.BookingId).Ignore(e => e.Booking)
            .Ignore(e => e.ErrorMessage).Ignore(e => e.ExternalId)
            .Ignore(e => e.UpdatedAt);  // DB does not have updatedat column

        // === WebsiteSection ===
        modelBuilder.Entity<WebsiteSection>()
            .Ignore(e => e.CreatedBy);

        // === GalleryImage ===
        modelBuilder.Entity<GalleryImage>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === Banner ===
        modelBuilder.Entity<Banner>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === Facility ===
        modelBuilder.Entity<Facility>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === ContactPoint ===
        modelBuilder.Entity<ContactPoint>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === ImpersonationSession ===
        // No CreatedBy/UpdatedBy to ignore, but IsActive is computed

        // === Amenity ===
        modelBuilder.Entity<Amenity>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy)
            .Ignore(e => e.Tenant);

        // === HostelAmenity ===
        modelBuilder.Entity<HostelAmenity>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === HostelNotice ===
        modelBuilder.Entity<HostelNotice>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === HostelFloor ===
        modelBuilder.Entity<HostelFloor>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);

        // === HostelWarden ===
        modelBuilder.Entity<HostelWarden>()
            .Ignore(e => e.CreatedBy).Ignore(e => e.UpdatedBy);
    }

    private void ApplyNamingConvention(ModelBuilder modelBuilder)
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
            { "SystemConfiguration", "configid" },
            { "ImpersonationSession", "impersonationsessionid" },
            { "HostelWarden", "hostelwardenid" }
        };

        // Map property names to legacy column names
        var columnMappings = new Dictionary<string, string>
        {
            // Tenant
            { "Tenant.Code", "tenantcode" },
            { "Tenant.Name", "tenantname" },
            { "Tenant.LogoUrl", "logourl" },
            { "Tenant.PrimaryColor", "primarycolor" },
            { "Tenant.ContactEmail", "contactemail" },
            { "Tenant.ContactPhone", "contactphone" },
            { "Tenant.IsActive", "isactive" },
            { "Tenant.CreatedAt", "createdat" },
            { "Tenant.UpdatedAt", "updatedat" },
            // Role
            { "Role.Code", "rolecode" },
            { "Role.Name", "rolename" },
            // Hostel
            { "Hostel.Code", "hostelcode" },
            { "Hostel.Name", "hostelname" },
            { "Hostel.Type", "hosteltype" },
            { "Hostel.ConvenerId", "convener_id" },
            // RoomType
            { "RoomType.Code", "typecode" },
            { "RoomType.Name", "typename" },
            { "RoomType.BasePrice", "defaulttariff" },
            // Room
            { "Room.Floor", "floornumber" },
            { "Room.Block", "blockname" },
            // RoomTariff
            { "RoomTariff.PricePerNight", "dailyrate" },
            // RoomAvailability
            { "RoomAvailability.Date", "availabilitydate" },
            { "RoomAvailability.BlockReason", "blockedreason" },
            // Guest
            { "Guest.IdProofImageUrl", "idproofdocurl" },
            { "Guest.AlternatePhone", "alternatephone" },
            { "Guest.DateOfBirth", "dateofbirth" },
            { "Guest.IdProofType", "idprooftype" },
            { "Guest.IdProofNumber", "idproofnumber" },
            { "Guest.PinCode", "pincode" },
            // Booking
            { "Booking.PrimaryGuestId", "guestid" },
            { "Booking.RequestedById", "bookedbyuserid" },
            { "Booking.SpecialRequirements", "specialrequests" },
            // BookingGuest
            { "BookingGuest.ActualCheckInAt", "actualcheckimat" },
            { "BookingGuest.ActualCheckOutAt", "actualcheckoutat" },
            // BookingRoom
            { "BookingRoom.RatePerNight", "dailyrate" },
            // ApprovalWorkflow
            { "ApprovalWorkflow.Name", "workflowname" },
            // ApprovalHistory
            { "ApprovalHistory.ApprovalLevelId", "levelid" },
            { "ApprovalHistory.ApprovedById", "approveruserid" },
            // PaymentLink
            { "PaymentLink.LinkToken", "linkcode" },
            // NotificationTemplate
            { "NotificationTemplate.TemplateCode", "templatecode" },
            { "NotificationTemplate.Name", "templatename" },
            // Notification
            { "Notification.Recipient", "recipientemail" },
            { "Notification.UserId", "recipientuserid" },
        };

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            var entityName = entity.ClrType.Name;

            // Set table name to lowercase (use existing table name and lowercase it)
            var tableName = entity.GetTableName();
            if (tableName != null)
            {
                entity.SetTableName(tableName.ToLower());
            }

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

        foreach (var entry in entries)
        {
            if (entry.Entity is BaseEntity baseEntity)
            {
                switch (entry.State)
                {
                    case EntityState.Added:
                        baseEntity.CreatedAt = now;
                        baseEntity.UpdatedAt = now;
                        break;

                    case EntityState.Modified:
                        baseEntity.UpdatedAt = now;
                        entry.Property(nameof(BaseEntity.CreatedAt)).IsModified = false;
                        break;
                }
            }
        }
    }
}
