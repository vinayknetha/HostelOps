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
        builder.ToTable("tenants");
        builder.HasKey(t => t.Id);

        // Map to actual database column names
        builder.Property(t => t.Id).HasColumnName("tenantid");
        builder.Property(t => t.Code).HasColumnName("tenantcode").HasMaxLength(50).IsRequired();
        builder.Property(t => t.Name).HasColumnName("tenantname").HasMaxLength(200).IsRequired();
        builder.Property(t => t.Subdomain).HasMaxLength(100);
        builder.Property(t => t.LogoUrl).HasColumnName("logourl").HasMaxLength(500);
        builder.Property(t => t.PrimaryColor).HasColumnName("primarycolor").HasMaxLength(20);
        builder.Property(t => t.ContactEmail).HasColumnName("contactemail").HasMaxLength(100);
        builder.Property(t => t.ContactPhone).HasColumnName("contactphone").HasMaxLength(20);
        builder.Property(t => t.Address).HasMaxLength(500);
        builder.Property(t => t.IsActive).HasColumnName("isactive");
        builder.Property(t => t.CreatedAt).HasColumnName("createdat");
        builder.Property(t => t.UpdatedAt).HasColumnName("updatedat");

        // Ignore properties that don't exist in the database
        builder.Ignore(t => t.Domain);
        builder.Ignore(t => t.SecondaryColor);
        builder.Ignore(t => t.CreatedBy);
        builder.Ignore(t => t.UpdatedBy);

        builder.HasIndex(t => t.Code).IsUnique();
        builder.HasIndex(t => t.Subdomain).IsUnique();
    }
}

public class SystemConfigurationConfiguration : IEntityTypeConfiguration<SystemConfiguration>
{
    public void Configure(EntityTypeBuilder<SystemConfiguration> builder)
    {
        builder.ToTable("systemconfigurations");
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
        builder.ToTable("users");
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

        // Ignore properties that don't exist in production DB schema
        builder.Ignore(u => u.AssignedHostelId);
        builder.Ignore(u => u.AssignedHostel);
        builder.Ignore(u => u.EmailVerificationToken);
        builder.Ignore(u => u.EmailVerifiedAt);
        builder.Ignore(u => u.PasswordResetToken);
        builder.Ignore(u => u.PasswordResetTokenExpiry);
    }
}

public class RoleConfiguration : IEntityTypeConfiguration<Role>
{
    public void Configure(EntityTypeBuilder<Role> builder)
    {
        builder.ToTable("roles");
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
        builder.ToTable("userroles");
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
        builder.ToTable("refreshtokens");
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
        builder.ToTable("hostels");
        builder.HasKey(h => h.Id);
        builder.Property(h => h.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(h => h.Code).HasMaxLength(20).IsRequired();
        builder.Property(h => h.Name).HasMaxLength(200).IsRequired();
        builder.Property(h => h.Description).HasMaxLength(1000);
        builder.Property(h => h.Address).HasMaxLength(500);
        builder.Property(h => h.ContactPhone).HasMaxLength(20);
        builder.Property(h => h.ContactEmail).HasMaxLength(100);
        builder.Property(h => h.Type).HasConversion<string>().HasMaxLength(50);

        // Ignore properties that don't exist in database
        builder.Ignore(h => h.ImageUrl);
        builder.Ignore(h => h.Bookings); // HostelId doesn't exist in bookings table

        // Configure Warden relationship
        builder.HasOne(h => h.Warden)
            .WithMany()
            .HasForeignKey(h => h.WardenId)
            .OnDelete(DeleteBehavior.SetNull);

        // Configure Caretaker relationship
        builder.HasOne(h => h.Caretaker)
            .WithMany()
            .HasForeignKey(h => h.CaretakerId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(h => new { h.TenantId, h.Code }).IsUnique();
    }
}

public class RoomTypeConfiguration : IEntityTypeConfiguration<RoomType>
{
    public void Configure(EntityTypeBuilder<RoomType> builder)
    {
        builder.ToTable("roomtypes");
        builder.HasKey(rt => rt.Id);
        builder.Property(rt => rt.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(rt => rt.Code).HasColumnName("typecode").HasMaxLength(20).IsRequired();
        builder.Property(rt => rt.Name).HasColumnName("typename").HasMaxLength(100).IsRequired();
        builder.Property(rt => rt.Description).HasMaxLength(500);
        builder.Property(rt => rt.BasePrice).HasColumnName("defaulttariff").HasColumnType("decimal(18,2)");
        builder.Property(rt => rt.Amenities).HasMaxLength(1000);

        builder.HasIndex(rt => new { rt.TenantId, rt.Code }).IsUnique();
    }
}

public class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> builder)
    {
        builder.ToTable("rooms");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(r => r.RoomNumber).HasMaxLength(20).IsRequired();
        builder.Property(r => r.Floor).HasColumnName("floornumber").HasMaxLength(20);
        builder.Property(r => r.Block).HasColumnName("blockname").HasMaxLength(20);
        builder.Property(r => r.Status).HasConversion<string>().HasMaxLength(50);

        // Ignore properties that don't exist in database
        builder.Ignore(r => r.Description);
        builder.Ignore(r => r.ImageUrl);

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
        builder.ToTable("roomtariffs");
        builder.HasKey(rt => rt.Id);
        builder.Property(rt => rt.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(rt => rt.TariffName).HasMaxLength(100).IsRequired();
        builder.Property(rt => rt.TariffType).HasConversion<string>().HasMaxLength(50);
        builder.Property(rt => rt.PricePerNight).HasColumnName("dailyrate").HasColumnType("decimal(18,2)").IsRequired();

        // Ignore properties that don't exist in database
        builder.Ignore(rt => rt.Description);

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
        builder.ToTable("roomavailability");
        builder.HasKey(ra => ra.Id);
        builder.Property(ra => ra.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(ra => ra.Date).HasColumnName("availabilitydate");
        builder.Property(ra => ra.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(ra => ra.BlockReason).HasColumnName("blockedreason").HasMaxLength(500);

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
        builder.ToTable("guests");
        builder.HasKey(g => g.Id);
        builder.Property(g => g.Id).HasColumnName("guestid");
        builder.Property(g => g.TenantId).HasColumnName("tenantid").HasMaxLength(50).IsRequired();
        builder.Property(g => g.FirstName).HasColumnName("firstname").HasMaxLength(100).IsRequired();
        builder.Property(g => g.LastName).HasColumnName("lastname").HasMaxLength(100);
        builder.Property(g => g.Email).HasColumnName("email").HasMaxLength(100);
        builder.Property(g => g.Phone).HasColumnName("phone").HasMaxLength(20).IsRequired();
        builder.Property(g => g.AlternatePhone).HasColumnName("alternatephone").HasMaxLength(20);
        builder.Property(g => g.Gender).HasColumnName("gender").HasMaxLength(20);
        builder.Property(g => g.DateOfBirth).HasColumnName("dateofbirth");
        builder.Property(g => g.Organization).HasColumnName("organization").HasMaxLength(200);
        builder.Property(g => g.Designation).HasColumnName("designation").HasMaxLength(100);
        builder.Property(g => g.Address).HasColumnName("address").HasMaxLength(500);
        builder.Property(g => g.City).HasColumnName("city").HasMaxLength(100);
        builder.Property(g => g.State).HasColumnName("state").HasMaxLength(100);
        builder.Property(g => g.Country).HasColumnName("country").HasMaxLength(100);
        builder.Property(g => g.PinCode).HasColumnName("pincode").HasMaxLength(20);
        builder.Property(g => g.IdProofType).HasColumnName("idprooftype").HasConversion<string>().HasMaxLength(50);
        builder.Property(g => g.IdProofNumber).HasColumnName("idproofnumber").HasMaxLength(50);
        builder.Property(g => g.IdProofImageUrl).HasColumnName("idproofdocurl").HasMaxLength(500);
        builder.Property(g => g.CreatedAt).HasColumnName("createdat");
        builder.Property(g => g.UpdatedAt).HasColumnName("updatedat");

        // Ignore properties that don't exist in the database
        builder.Ignore(g => g.CreatedBy);
        builder.Ignore(g => g.UpdatedBy);
        builder.Ignore(g => g.FullName);
        builder.Ignore(g => g.Tenant);
        builder.Ignore(g => g.PrimaryBookings);
        builder.Ignore(g => g.BookingGuests);
    }
}

public class BookingConfiguration : IEntityTypeConfiguration<Booking>
{
    public void Configure(EntityTypeBuilder<Booking> builder)
    {
        builder.ToTable("bookings");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(b => b.BookingNumber).HasMaxLength(50).IsRequired();
        builder.Property(b => b.BookingType).HasConversion<string>().HasMaxLength(50);
        builder.Property(b => b.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(b => b.Purpose).HasMaxLength(500);
        builder.Property(b => b.EventName).HasMaxLength(200);
        builder.Property(b => b.SpecialRequirements).HasColumnName("specialrequests").HasMaxLength(1000);
        builder.Property(b => b.TotalAmount).HasColumnType("decimal(18,2)");
        builder.Property(b => b.PaidAmount).HasColumnType("decimal(18,2)");
        builder.Property(b => b.CancellationReason).HasMaxLength(500);
        builder.Property(b => b.RequestedById).HasColumnName("bookedbyuserid");

        // Ignore properties that don't exist in the database
        builder.Ignore(b => b.HostelId);
        builder.Ignore(b => b.Hostel);
        builder.Ignore(b => b.Department);
        builder.Ignore(b => b.InvitedBy);
        builder.Ignore(b => b.InternalNotes);

        builder.HasOne(b => b.PrimaryGuest)
            .WithMany(g => g.PrimaryBookings)
            .HasForeignKey(b => b.PrimaryGuestId)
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
        builder.ToTable("bookingguests");
        builder.HasKey(bg => bg.Id);
        builder.Property(bg => bg.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(bg => bg.ActualCheckInAt).HasColumnName("actualcheckimat");
        builder.Property(bg => bg.ActualCheckOutAt).HasColumnName("actualcheckoutat");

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
        builder.ToTable("bookingrooms");
        builder.HasKey(br => br.Id);
        builder.Property(br => br.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(br => br.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(br => br.RatePerNight).HasColumnName("dailyrate").HasColumnType("decimal(18,2)");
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
        builder.ToTable("approvalworkflows");
        builder.HasKey(aw => aw.Id);
        builder.Property(aw => aw.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(aw => aw.BookingType).HasConversion<string>().HasMaxLength(50);
        builder.Property(aw => aw.Name).HasColumnName("workflowname").HasMaxLength(100).IsRequired();
        builder.Property(aw => aw.Description).HasMaxLength(500);

        builder.HasIndex(aw => new { aw.TenantId, aw.BookingType }).IsUnique();
    }
}

public class ApprovalLevelConfiguration : IEntityTypeConfiguration<ApprovalLevel>
{
    public void Configure(EntityTypeBuilder<ApprovalLevel> builder)
    {
        builder.ToTable("approvallevels");
        builder.HasKey(al => al.Id);
        builder.Property(al => al.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(al => al.LevelName).HasMaxLength(100).IsRequired();

        // Ignore ApproverRoleCode - DB has approverroleid which is a different type
        builder.Ignore(al => al.ApproverRoleCode);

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
        builder.ToTable("approvalhistory");
        builder.HasKey(ah => ah.Id);
        builder.Property(ah => ah.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(ah => ah.Action).HasConversion<string>().HasMaxLength(50);
        builder.Property(ah => ah.Comments).HasMaxLength(1000);
        builder.Property(ah => ah.ApprovalLevelId).HasColumnName("levelid");
        builder.Property(ah => ah.ApprovedById).HasColumnName("approveruserid");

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
        builder.ToTable("payments");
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
        builder.ToTable("paymentlinks");
        builder.HasKey(pl => pl.Id);
        builder.Property(pl => pl.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(pl => pl.LinkToken).HasColumnName("linkcode").HasMaxLength(200).IsRequired();
        builder.Property(pl => pl.Amount).HasColumnType("decimal(18,2)").IsRequired();

        // Ignore properties that don't exist in database
        builder.Ignore(pl => pl.Description);
        builder.Ignore(pl => pl.RecipientEmail);
        builder.Ignore(pl => pl.RecipientPhone);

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
        builder.ToTable("notificationtemplates");
        builder.HasKey(nt => nt.Id);
        builder.Property(nt => nt.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(nt => nt.TemplateCode).HasColumnName("templatecode").HasMaxLength(50).IsRequired();
        builder.Property(nt => nt.Name).HasColumnName("templatename").HasMaxLength(100).IsRequired();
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
        builder.ToTable("notifications");
        builder.HasKey(n => n.Id);
        builder.Property(n => n.TenantId).HasMaxLength(50).IsRequired();
        builder.Property(n => n.Channel).HasConversion<string>().HasMaxLength(50);
        builder.Property(n => n.Recipient).HasColumnName("recipientemail").HasMaxLength(200).IsRequired();
        builder.Property(n => n.Subject).HasMaxLength(200);
        builder.Property(n => n.Body).IsRequired();
        builder.Property(n => n.Status).HasConversion<string>().HasMaxLength(50);
        builder.Property(n => n.UserId).HasColumnName("recipientuserid");

        // Ignore properties that don't exist in database
        builder.Ignore(n => n.BookingId);
        builder.Ignore(n => n.Booking);
        builder.Ignore(n => n.ErrorMessage);
        builder.Ignore(n => n.ExternalId);

        builder.HasOne(n => n.User)
            .WithMany()
            .HasForeignKey(n => n.UserId)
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
        builder.ToTable("websitesections");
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
        builder.ToTable("galleryimages");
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
        builder.ToTable("banners");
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
        builder.ToTable("facilities");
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
        builder.ToTable("contactpoints");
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
        builder.ToTable("auditlogs");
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

#region Impersonation Configuration

public class ImpersonationSessionConfiguration : IEntityTypeConfiguration<ImpersonationSession>
{
    public void Configure(EntityTypeBuilder<ImpersonationSession> builder)
    {
        builder.ToTable("impersonationsessions");
        builder.HasKey(i => i.Id);
        builder.Property(i => i.Mode).HasConversion<string>().HasMaxLength(50);
        builder.Property(i => i.EndReason).HasMaxLength(500);
        builder.Property(i => i.IpAddress).HasMaxLength(50);
        builder.Property(i => i.UserAgent).HasMaxLength(500);

        // Ignore computed property
        builder.Ignore(i => i.IsActive);

        builder.HasOne(i => i.AdminUser)
            .WithMany()
            .HasForeignKey(i => i.AdminUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.TargetUser)
            .WithMany()
            .HasForeignKey(i => i.TargetUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.TargetTenant)
            .WithMany()
            .HasForeignKey(i => i.TargetTenantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(i => i.AdminUserId);
    }
}

#endregion
