using HostelMS.Domain.Entities;
using HostelMS.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HostelMS.Infrastructure.Persistence.Configurations;

#region Tenant Configurations

public class TenantConfiguration : IEntityTypeConfiguration<Tenant>
{
    public void Configure(EntityTypeBuilder<Tenant> builder)
    {
        builder.ToTable("Tenants");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Code).HasMaxLength(50).IsRequired();
        builder.Property(t => t.Name).HasMaxLength(200).IsRequired();
        builder.Property(t => t.Subdomain).HasMaxLength(100);
        builder.Property(t => t.Domain).HasMaxLength(200);
        builder.Property(t => t.LogoUrl).HasMaxLength(500);
        builder.Property(t => t.PrimaryColor).HasMaxLength(20);
        builder.Property(t => t.SecondaryColor).HasMaxLength(20);
        builder.Property(t => t.ContactEmail).HasMaxLength(100);
        builder.Property(t => t.ContactPhone).HasMaxLength(20);
        builder.Property(t => t.Address).HasMaxLength(500);

        builder.HasIndex(t => t.Code).IsUnique();
        builder.HasIndex(t => t.Subdomain).IsUnique();
    }
}

public class SystemConfigurationConfiguration : IEntityTypeConfiguration<SystemConfiguration>
{
    public void Configure(EntityTypeBuilder<SystemConfiguration> builder)
    {
        builder.ToTable("SystemConfigurations");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(s => s.ConfigKey).HasMaxLength(100).IsRequired();
        builder.Property(s => s.ConfigValue).IsRequired();
        builder.Property(s => s.Category).HasMaxLength(50);
        builder.Property(s => s.Description).HasMaxLength(500);

        builder.HasIndex(s => new { s.TenantId, s.ConfigKey }).IsUnique();
    }
}

#endregion

#region User Configurations

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users");
        builder.HasKey(u => u.Id);
        builder.Property(u => u.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(u => u.Email).HasMaxLength(100).IsRequired();
        builder.Property(u => u.PasswordHash).HasMaxLength(255).IsRequired();
        builder.Property(u => u.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(u => u.LastName).HasMaxLength(100);
        builder.Property(u => u.Phone).HasMaxLength(20);
        builder.Property(u => u.EmployeeId).HasMaxLength(50);
        builder.Property(u => u.Department).HasMaxLength(100);
        builder.Property(u => u.Designation).HasMaxLength(100);
        builder.Property(u => u.ProfileImageUrl).HasMaxLength(500);

        builder.HasIndex(u => new { u.TenantId, u.Email }).IsUnique();
        builder.HasIndex(u => new { u.TenantId, u.EmployeeId });

        builder.HasMany(u => u.UserRoles)
            .WithOne(ur => ur.User)
            .HasForeignKey(ur => ur.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class RoleConfiguration : IEntityTypeConfiguration<Role>
{
    public void Configure(EntityTypeBuilder<Role> builder)
    {
        builder.ToTable("Roles");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(r => r.Code).HasMaxLength(50).IsRequired();
        builder.Property(r => r.Name).HasMaxLength(100).IsRequired();
        builder.Property(r => r.Description).HasMaxLength(500);
        builder.Property(r => r.Permissions);

        builder.HasIndex(r => new { r.TenantId, r.Code }).IsUnique();
    }
}

public class UserRoleConfiguration : IEntityTypeConfiguration<UserRole>
{
    public void Configure(EntityTypeBuilder<UserRole> builder)
    {
        builder.ToTable("UserRoles");
        builder.HasKey(ur => ur.Id);

        builder.HasOne(ur => ur.User)
            .WithMany(u => u.UserRoles)
            .HasForeignKey(ur => ur.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(ur => ur.Role)
            .WithMany(r => r.UserRoles)
            .HasForeignKey(ur => ur.RoleId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(ur => new { ur.UserId, ur.RoleId }).IsUnique();
    }
}

public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Token).HasMaxLength(500).IsRequired();
        builder.Property(r => r.IpAddress).HasMaxLength(50);
        builder.Property(r => r.UserAgent).HasMaxLength(500);

        builder.HasOne(r => r.User)
            .WithMany(u => u.RefreshTokens)
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(r => r.Token);
    }
}

#endregion

#region Hostel Configurations

public class HostelConfiguration : IEntityTypeConfiguration<Hostel>
{
    public void Configure(EntityTypeBuilder<Hostel> builder)
    {
        builder.ToTable("Hostels");
        builder.HasKey(h => h.Id);
        builder.Property(h => h.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(h => h.Code).HasMaxLength(20).IsRequired();
        builder.Property(h => h.Name).HasMaxLength(200).IsRequired();
        builder.Property(h => h.Description).HasMaxLength(1000);
        builder.Property(h => h.Address).HasMaxLength(500);
        builder.Property(h => h.ContactPhone).HasMaxLength(20);
        builder.Property(h => h.ContactEmail).HasMaxLength(100);
        builder.Property(h => h.ImageUrl).HasMaxLength(500);
        builder.Property(h => h.Type).HasConversion<string>().HasMaxLength(50);

        builder.HasIndex(h => new { h.TenantId, h.Code }).IsUnique();
    }
}

public class RoomTypeConfiguration : IEntityTypeConfiguration<RoomType>
{
    public void Configure(EntityTypeBuilder<RoomType> builder)
    {
        builder.ToTable("RoomTypes");
        builder.HasKey(rt => rt.Id);
        builder.Property(rt => rt.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(rt => rt.Code).HasMaxLength(20).IsRequired();
        builder.Property(rt => rt.Name).HasMaxLength(100).IsRequired();
        builder.Property(rt => rt.Description).HasMaxLength(500);
        builder.Property(rt => rt.BasePrice).HasColumnType("decimal(18,2)");
        builder.Property(rt => rt.Amenities).HasMaxLength(1000);

        builder.HasIndex(rt => new { rt.TenantId, rt.Code }).IsUnique();
    }
}

public class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> builder)
    {
        builder.ToTable("Rooms");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(r => r.RoomNumber).HasMaxLength(20).IsRequired();
        builder.Property(r => r.Floor).HasMaxLength(20);
        builder.Property(r => r.Block).HasMaxLength(20);
        builder.Property(r => r.Description).HasMaxLength(500);
        builder.Property(r => r.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(r => r.ImageUrl).HasMaxLength(500);

        builder.HasOne(r => r.Hostel)
            .WithMany(h => h.Rooms)
            .HasForeignKey(r => r.HostelId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.RoomType)
            .WithMany(rt => rt.Rooms)
            .HasForeignKey(r => r.RoomTypeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(r => new { r.TenantId, r.HostelId, r.RoomNumber }).IsUnique();
    }
}

public class RoomTariffConfiguration : IEntityTypeConfiguration<RoomTariff>
{
    public void Configure(EntityTypeBuilder<RoomTariff> builder)
    {
        builder.ToTable("RoomTariffs");
        builder.HasKey(rt => rt.Id);
        builder.Property(rt => rt.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(rt => rt.TariffName).HasMaxLength(100).IsRequired();
        builder.Property(rt => rt.TariffType).HasConversion<string>().HasMaxLength(50);
        builder.Property(rt => rt.PricePerNight).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(rt => rt.Description).HasMaxLength(500);

        builder.HasOne(rt => rt.RoomType)
            .WithMany(r => r.RoomTariffs)
            .HasForeignKey(rt => rt.RoomTypeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class RoomAvailabilityConfiguration : IEntityTypeConfiguration<RoomAvailability>
{
    public void Configure(EntityTypeBuilder<RoomAvailability> builder)
    {
        builder.ToTable("RoomAvailability");
        builder.HasKey(ra => ra.Id);
        builder.Property(ra => ra.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(ra => ra.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(ra => ra.BlockReason).HasMaxLength(500);

        builder.HasOne(ra => ra.Room)
            .WithMany(r => r.Availabilities)
            .HasForeignKey(ra => ra.RoomId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(ra => new { ra.RoomId, ra.Date }).IsUnique();
    }
}

#endregion

#region Guest & Booking Configurations

public class GuestConfiguration : IEntityTypeConfiguration<Guest>
{
    public void Configure(EntityTypeBuilder<Guest> builder)
    {
        builder.ToTable("Guests");
        builder.HasKey(g => g.Id);
        builder.Property(g => g.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(g => g.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(g => g.LastName).HasMaxLength(100);
        builder.Property(g => g.Email).HasMaxLength(100);
        builder.Property(g => g.Phone).HasMaxLength(20).IsRequired();
        builder.Property(g => g.Organization).HasMaxLength(200);
        builder.Property(g => g.Designation).HasMaxLength(100);
        builder.Property(g => g.Address).HasMaxLength(500);
        builder.Property(g => g.IdProofType).HasConversion<string>().HasMaxLength(50);
        builder.Property(g => g.IdProofNumber).HasMaxLength(50);
        builder.Property(g => g.IdProofImageUrl).HasMaxLength(500);

        builder.HasIndex(g => new { g.TenantId, g.Email });
        builder.HasIndex(g => new { g.TenantId, g.Phone });
    }
}

public class BookingConfiguration : IEntityTypeConfiguration<Booking>
{
    public void Configure(EntityTypeBuilder<Booking> builder)
    {
        builder.ToTable("Bookings");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(b => b.BookingNumber).HasMaxLength(50).IsRequired();
        builder.Property(b => b.BookingType).HasConversion<string>().HasMaxLength(50);
        builder.Property(b => b.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(b => b.Purpose).HasMaxLength(500);
        builder.Property(b => b.EventName).HasMaxLength(200);
        builder.Property(b => b.Department).HasMaxLength(100);
        builder.Property(b => b.InvitedBy).HasMaxLength(200);
        builder.Property(b => b.SpecialRequirements).HasMaxLength(1000);
        builder.Property(b => b.TotalAmount).HasColumnType("decimal(18,2)");
        builder.Property(b => b.PaidAmount).HasColumnType("decimal(18,2)");
        builder.Property(b => b.CancellationReason).HasMaxLength(500);
        builder.Property(b => b.InternalNotes).HasMaxLength(1000);

        builder.HasOne(b => b.PrimaryGuest)
            .WithMany(g => g.PrimaryBookings)
            .HasForeignKey(b => b.PrimaryGuestId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Hostel)
            .WithMany(h => h.Bookings)
            .HasForeignKey(b => b.HostelId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.RequestedBy)
            .WithMany()
            .HasForeignKey(b => b.RequestedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(b => new { b.TenantId, b.BookingNumber }).IsUnique();
        builder.HasIndex(b => new { b.TenantId, b.Status });
        builder.HasIndex(b => new { b.TenantId, b.CheckInDate, b.CheckOutDate });
    }
}

public class BookingGuestConfiguration : IEntityTypeConfiguration<BookingGuest>
{
    public void Configure(EntityTypeBuilder<BookingGuest> builder)
    {
        builder.ToTable("BookingGuests");
        builder.HasKey(bg => bg.Id);
        builder.Property(bg => bg.Status).HasConversion<string>().HasMaxLength(50);

        builder.HasOne(bg => bg.Booking)
            .WithMany(b => b.BookingGuests)
            .HasForeignKey(bg => bg.BookingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(bg => bg.Guest)
            .WithMany(g => g.BookingGuests)
            .HasForeignKey(bg => bg.GuestId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(bg => new { bg.BookingId, bg.GuestId }).IsUnique();
    }
}

public class BookingRoomConfiguration : IEntityTypeConfiguration<BookingRoom>
{
    public void Configure(EntityTypeBuilder<BookingRoom> builder)
    {
        builder.ToTable("BookingRooms");
        builder.HasKey(br => br.Id);
        builder.Property(br => br.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(br => br.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(br => br.RatePerNight).HasColumnType("decimal(18,2)");
        builder.Property(br => br.TotalAmount).HasColumnType("decimal(18,2)");

        builder.HasOne(br => br.Booking)
            .WithMany(b => b.BookingRooms)
            .HasForeignKey(br => br.BookingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(br => br.Room)
            .WithMany(r => r.BookingRooms)
            .HasForeignKey(br => br.RoomId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(br => br.Guest)
            .WithMany()
            .HasForeignKey(br => br.GuestId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

#endregion

#region Approval Configurations

public class ApprovalWorkflowConfiguration : IEntityTypeConfiguration<ApprovalWorkflow>
{
    public void Configure(EntityTypeBuilder<ApprovalWorkflow> builder)
    {
        builder.ToTable("ApprovalWorkflows");
        builder.HasKey(aw => aw.Id);
        builder.Property(aw => aw.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(aw => aw.BookingType).HasConversion<string>().HasMaxLength(50);
        builder.Property(aw => aw.Name).HasMaxLength(100).IsRequired();
        builder.Property(aw => aw.Description).HasMaxLength(500);

        builder.HasIndex(aw => new { aw.TenantId, aw.BookingType }).IsUnique();
    }
}

public class ApprovalLevelConfiguration : IEntityTypeConfiguration<ApprovalLevel>
{
    public void Configure(EntityTypeBuilder<ApprovalLevel> builder)
    {
        builder.ToTable("ApprovalLevels");
        builder.HasKey(al => al.Id);
        builder.Property(al => al.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(al => al.LevelName).HasMaxLength(100).IsRequired();
        builder.Property(al => al.ApproverRoleCode).HasMaxLength(50);

        builder.HasOne(al => al.Workflow)
            .WithMany(aw => aw.Levels)
            .HasForeignKey(al => al.WorkflowId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(al => al.ApproverUser)
            .WithMany()
            .HasForeignKey(al => al.ApproverUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ApprovalHistoryConfiguration : IEntityTypeConfiguration<ApprovalHistory>
{
    public void Configure(EntityTypeBuilder<ApprovalHistory> builder)
    {
        builder.ToTable("ApprovalHistory");
        builder.HasKey(ah => ah.Id);
        builder.Property(ah => ah.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(ah => ah.Action).HasConversion<string>().HasMaxLength(50);
        builder.Property(ah => ah.Comments).HasMaxLength(1000);

        builder.HasOne(ah => ah.Booking)
            .WithMany(b => b.ApprovalHistory)
            .HasForeignKey(ah => ah.BookingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(ah => ah.ApprovalLevel)
            .WithMany()
            .HasForeignKey(ah => ah.ApprovalLevelId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(ah => ah.ApprovedBy)
            .WithMany()
            .HasForeignKey(ah => ah.ApprovedById)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

#endregion

#region Payment Configurations

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("Payments");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(p => p.PaymentNumber).HasMaxLength(50).IsRequired();
        builder.Property(p => p.PaymentMethod).HasConversion<string>().HasMaxLength(50);
        builder.Property(p => p.PaymentType).HasConversion<string>().HasMaxLength(50);
        builder.Property(p => p.Amount).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(p => p.Currency).HasMaxLength(10).HasDefaultValue("INR");
        builder.Property(p => p.TransactionStatus).HasConversion<string>().HasMaxLength(50);
        builder.Property(p => p.GatewayTransactionId).HasMaxLength(100);
        builder.Property(p => p.GatewayOrderId).HasMaxLength(100);
        builder.Property(p => p.GatewayResponse);
        builder.Property(p => p.ReceiptNumber).HasMaxLength(50);
        builder.Property(p => p.ReceiptUrl).HasMaxLength(500);
        builder.Property(p => p.FailureReason).HasMaxLength(500);
        builder.Property(p => p.RefundReason).HasMaxLength(500);
        builder.Property(p => p.RefundAmount).HasColumnType("decimal(18,2)");

        builder.HasOne(p => p.Booking)
            .WithMany(b => b.Payments)
            .HasForeignKey(p => p.BookingId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(p => new { p.TenantId, p.PaymentNumber }).IsUnique();
        builder.HasIndex(p => p.GatewayTransactionId);
    }
}

public class PaymentLinkConfiguration : IEntityTypeConfiguration<PaymentLink>
{
    public void Configure(EntityTypeBuilder<PaymentLink> builder)
    {
        builder.ToTable("PaymentLinks");
        builder.HasKey(pl => pl.Id);
        builder.Property(pl => pl.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(pl => pl.LinkToken).HasMaxLength(200).IsRequired();
        builder.Property(pl => pl.Amount).HasColumnType("decimal(18,2)").IsRequired();
        builder.Property(pl => pl.Description).HasMaxLength(500);
        builder.Property(pl => pl.RecipientEmail).HasMaxLength(100);
        builder.Property(pl => pl.RecipientPhone).HasMaxLength(20);

        builder.HasOne(pl => pl.Booking)
            .WithMany(b => b.PaymentLinks)
            .HasForeignKey(pl => pl.BookingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(pl => pl.LinkToken).IsUnique();
    }
}

#endregion

#region Notification Configurations

public class NotificationTemplateConfiguration : IEntityTypeConfiguration<NotificationTemplate>
{
    public void Configure(EntityTypeBuilder<NotificationTemplate> builder)
    {
        builder.ToTable("NotificationTemplates");
        builder.HasKey(nt => nt.Id);
        builder.Property(nt => nt.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(nt => nt.TemplateCode).HasMaxLength(50).IsRequired();
        builder.Property(nt => nt.Name).HasMaxLength(100).IsRequired();
        builder.Property(nt => nt.Channel).HasConversion<string>().HasMaxLength(50);
        builder.Property(nt => nt.Subject).HasMaxLength(200);
        builder.Property(nt => nt.Body).IsRequired();

        builder.HasIndex(nt => new { nt.TenantId, nt.TemplateCode, nt.Channel }).IsUnique();
    }
}

public class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("Notifications");
        builder.HasKey(n => n.Id);
        builder.Property(n => n.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(n => n.Channel).HasConversion<string>().HasMaxLength(50);
        builder.Property(n => n.Recipient).HasMaxLength(200).IsRequired();
        builder.Property(n => n.Subject).HasMaxLength(200);
        builder.Property(n => n.Body).IsRequired();
        builder.Property(n => n.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(n => n.ErrorMessage).HasMaxLength(1000);
        builder.Property(n => n.ExternalId).HasMaxLength(100);

        builder.HasOne(n => n.User)
            .WithMany()
            .HasForeignKey(n => n.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(n => n.Booking)
            .WithMany()
            .HasForeignKey(n => n.BookingId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(n => new { n.TenantId, n.Status });
    }
}

#endregion

#region Website Content Configurations

public class WebsiteSectionConfiguration : IEntityTypeConfiguration<WebsiteSection>
{
    public void Configure(EntityTypeBuilder<WebsiteSection> builder)
    {
        builder.ToTable("WebsiteSections");
        builder.HasKey(ws => ws.Id);
        builder.Property(ws => ws.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(ws => ws.SectionKey).HasMaxLength(50).IsRequired();
        builder.Property(ws => ws.Title).HasMaxLength(200);
        builder.Property(ws => ws.Content);

        builder.HasIndex(ws => new { ws.TenantId, ws.SectionKey }).IsUnique();
    }
}

public class GalleryImageConfiguration : IEntityTypeConfiguration<GalleryImage>
{
    public void Configure(EntityTypeBuilder<GalleryImage> builder)
    {
        builder.ToTable("GalleryImages");
        builder.HasKey(gi => gi.Id);
        builder.Property(gi => gi.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(gi => gi.ImageUrl).HasMaxLength(500).IsRequired();
        builder.Property(gi => gi.ThumbnailUrl).HasMaxLength(500);
        builder.Property(gi => gi.Title).HasMaxLength(200);
        builder.Property(gi => gi.Description).HasMaxLength(500);
        builder.Property(gi => gi.Category).HasMaxLength(50);
    }
}

public class BannerConfiguration : IEntityTypeConfiguration<Banner>
{
    public void Configure(EntityTypeBuilder<Banner> builder)
    {
        builder.ToTable("Banners");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(b => b.ImageUrl).HasMaxLength(500).IsRequired();
        builder.Property(b => b.Title).HasMaxLength(200);
        builder.Property(b => b.Subtitle).HasMaxLength(500);
        builder.Property(b => b.ButtonText).HasMaxLength(50);
        builder.Property(b => b.ButtonUrl).HasMaxLength(500);
    }
}

public class FacilityConfiguration : IEntityTypeConfiguration<Facility>
{
    public void Configure(EntityTypeBuilder<Facility> builder)
    {
        builder.ToTable("Facilities");
        builder.HasKey(f => f.Id);
        builder.Property(f => f.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(f => f.Name).HasMaxLength(100).IsRequired();
        builder.Property(f => f.Description).HasMaxLength(500);
        builder.Property(f => f.IconClass).HasMaxLength(100);
        builder.Property(f => f.ImageUrl).HasMaxLength(500);
    }
}

public class ContactPointConfiguration : IEntityTypeConfiguration<ContactPoint>
{
    public void Configure(EntityTypeBuilder<ContactPoint> builder)
    {
        builder.ToTable("ContactPoints");
        builder.HasKey(cp => cp.Id);
        builder.Property(cp => cp.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(cp => cp.Title).HasMaxLength(100).IsRequired();
        builder.Property(cp => cp.Name).HasMaxLength(100);
        builder.Property(cp => cp.Designation).HasMaxLength(100);
        builder.Property(cp => cp.Email).HasMaxLength(100);
        builder.Property(cp => cp.Phone).HasMaxLength(20);
        builder.Property(cp => cp.Address).HasMaxLength(500);
        builder.Property(cp => cp.ImageUrl).HasMaxLength(500);
    }
}

#endregion

#region Audit Configuration

public class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<AuditLog> builder)
    {
        builder.ToTable("AuditLogs");
        builder.HasKey(al => al.Id);
        builder.Property(al => al.TenantId).HasMaxLength(50);
        builder.Property(al => al.EntityName).HasMaxLength(100).IsRequired();
        builder.Property(al => al.EntityId).HasMaxLength(50).IsRequired();
        builder.Property(al => al.Action).HasMaxLength(50).IsRequired();
        builder.Property(al => al.OldValues);
        builder.Property(al => al.NewValues);
        builder.Property(al => al.IpAddress).HasMaxLength(50);
        builder.Property(al => al.UserAgent).HasMaxLength(500);

        builder.HasIndex(al => new { al.TenantId, al.EntityName, al.EntityId });
        builder.HasIndex(al => al.Timestamp);
    }
}

#endregion
