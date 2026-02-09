using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using HostelMS.Api.Data;
using HostelMS.Api.Enums;
using HostelMS.Api.Configuration;

namespace HostelMS.Api.Extensions;

/// <summary>
/// Extension methods for configuring application services in DI.
/// Extracted from Program.cs for maintainability.
/// </summary>
public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddApplicationDatabase(
        this IServiceCollection services, IConfiguration configuration)
    {
        services.AddDbContext<HostelDbContext>(options =>
            options.UseNpgsql(configuration.GetConnectionString("DefaultConnection"),
                npgsqlOptions =>
                {
                    npgsqlOptions.EnableRetryOnFailure(
                        maxRetryCount: 5,
                        maxRetryDelay: TimeSpan.FromSeconds(10),
                        errorCodesToAdd: null);
                    npgsqlOptions.CommandTimeout(30);
                }));

        // Dev Auth Context (fetches real user from DB, bypasses password validation)
        services.AddScoped<DevAuthContext>();
        
        // Hostel-scoped authorization service
        services.AddScoped<Services.HostelAuthorizationService>();

        return services;
    }

    public static IServiceCollection AddApplicationCors(
        this IServiceCollection services, IConfiguration configuration)
    {
        services.AddCors(options => options.AddDefaultPolicy(policy =>
            policy.WithOrigins(
                    configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
                    ?? Array.Empty<string>())
                .AllowAnyMethod()
                .AllowAnyHeader()
                .AllowCredentials()));

        return services;
    }

    public static IServiceCollection AddApplicationSwagger(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(c =>
        {
            c.SwaggerDoc("v1", new() { Title = "HostelMS API", Version = "v1" });
        });

        return services;
    }

    public static IServiceCollection AddApplicationJsonOptions(this IServiceCollection services)
    {
        services.ConfigureHttpJsonOptions(opt =>
        {
            opt.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
            opt.SerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
            opt.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
        });

        return services;
    }

    /// <summary>
    /// Configure JWT Bearer authentication for production.
    /// Uses JwtSettings from configuration.
    /// </summary>
    public static IServiceCollection AddApplicationAuthentication(
        this IServiceCollection services, IConfiguration configuration)
    {
        var jwtSettings = configuration.GetSection("JwtSettings").Get<JwtSettings>()
            ?? throw new InvalidOperationException("JwtSettings configuration is missing");

        services.AddSingleton(jwtSettings);

        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.SaveToken = true;
            options.RequireHttpsMetadata = false; // Set to true in production with HTTPS
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = jwtSettings.ValidateIssuer,
                ValidateAudience = jwtSettings.ValidateAudience,
                ValidateLifetime = jwtSettings.ValidateLifetime,
                ValidateIssuerSigningKey = jwtSettings.ValidateIssuerSigningKey,
                ClockSkew = TimeSpan.Zero,
                ValidIssuer = jwtSettings.Issuer,
                ValidAudience = jwtSettings.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(jwtSettings.SecretKey))
            };

            options.Events = new JwtBearerEvents
            {
                OnAuthenticationFailed = context =>
                {
                    if (context.Exception.GetType() == typeof(SecurityTokenExpiredException))
                    {
                        context.Response.Headers.Append("Token-Expired", "true");
                    }
                    return Task.CompletedTask;
                },
                OnTokenValidated = context =>
                {
                    Console.WriteLine($"Token validated for user: {context.Principal?.Identity?.Name}");
                    return Task.CompletedTask;
                }
            };
        });

        return services;
    }

    /// <summary>
    /// Configure authorization policies for the three business roles:
    /// - HostelAdmin: Full access to hostel operations
    /// - Warden: Can approve bookings, manage rooms and check-ins
    /// - Caretaker: Can manage rooms and check-ins only (no approval/modification rights)
    /// </summary>
    public static IServiceCollection AddApplicationAuthorization(this IServiceCollection services)
    {
        services.AddAuthorization(options =>
        {
            // Policy 1: Create/Modify Hostel Policies - Admin only
            options.AddPolicy("CanManageHostelPolicies", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin));

            // Policy 2: Add/Remove Hostels - Admin only
            options.AddPolicy("CanManageHostels", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin));

            // Policy 3: Enable/Disable Guest Booking - Admin only
            options.AddPolicy("CanToggleGuestBooking", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin));

            // Policy 4: View All Bookings (Hostel-wide) - Admin only
            options.AddPolicy("CanViewAllBookings", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin));

            // Policy 5: View Hostel-Specific Bookings - Admin, Warden, Caretaker
            options.AddPolicy("CanViewHostelBookings", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));

            // Policy 6: Approve/Reject Bookings - Admin, Warden only
            options.AddPolicy("CanApproveBookings", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden));

            // Policy 7: Modify Booking Dates/Details - Admin, Warden only
            options.AddPolicy("CanModifyBookings", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden));

            // Policy 8: Assign Rooms to Guests - Admin, Warden, Caretaker
            options.AddPolicy("CanAssignRooms", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));

            // Policy 9: Check-in/Check-out Confirmation - Admin, Warden, Caretaker
            options.AddPolicy("CanManageCheckInOut", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));

            // Policy 10: Update Room Availability Status - Admin, Warden, Caretaker
            options.AddPolicy("CanUpdateRoomStatus", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));

            // Policy 11: Generate Reports - Admin, Warden, Caretaker
            options.AddPolicy("CanGenerateReports", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));

            // Policy 12: User Management (Add/Remove Staff) - Admin only
            options.AddPolicy("CanManageUsers", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin));

            // Policy 13: Bulk Bookings - Admin only
            options.AddPolicy("CanBulkBook", policy =>
                policy.RequireRole(RoleCodes.HostelAdmin));
        });

        return services;
    }
}
