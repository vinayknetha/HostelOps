// =============================================================================
// NITC Hostel Management System - API Entry Point
// Version: 1.0.0
// Description: Main entry point with complete DI, middleware, and configuration
// =============================================================================

using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using HostelMS.API.Configuration;
using HostelMS.API.Middleware;
using HostelMS.Application.Interfaces;
using HostelMS.Infrastructure.Persistence;
using HostelMS.Infrastructure.Repositories;
using HostelMS.Infrastructure.Services;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// =============================================================================
// LOGGING CONFIGURATION (Serilog)
// =============================================================================
Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .Enrich.FromLogContext()
    .Enrich.WithProperty("Application", "HostelMS.API")
    .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {Message:lj}{NewLine}{Exception}")
    .WriteTo.File(
        path: "logs/hostelms-.log",
        rollingInterval: RollingInterval.Day,
        retainedFileCountLimit: 30,
        outputTemplate: "{Timestamp:yyyy-MM-dd HH:mm:ss.fff zzz} [{Level:u3}] [{CorrelationId}] {Message:lj}{NewLine}{Exception}")
    .CreateLogger();

builder.Host.UseSerilog();

// =============================================================================
// CONFIGURATION
// =============================================================================
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("JwtSettings"));
builder.Services.Configure<EmailSettings>(builder.Configuration.GetSection("EmailSettings"));
builder.Services.Configure<PaymentGatewaySettings>(builder.Configuration.GetSection("PaymentGateway"));
builder.Services.Configure<StorageSettings>(builder.Configuration.GetSection("Storage"));
builder.Services.Configure<TenantSettings>(builder.Configuration.GetSection("TenantSettings"));

// =============================================================================
// DATABASE CONFIGURATION
// =============================================================================
builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        npgsqlOptions =>
        {
            npgsqlOptions.EnableRetryOnFailure(
                maxRetryCount: 3,
                maxRetryDelay: TimeSpan.FromSeconds(30),
                errorCodesToAdd: null);
            npgsqlOptions.CommandTimeout(60);
            npgsqlOptions.MigrationsAssembly("HostelMS.Infrastructure");
        })
;

    if (builder.Environment.IsDevelopment())
    {
        options.EnableSensitiveDataLogging();
        options.EnableDetailedErrors();
    }
});

// =============================================================================
// CACHING (Redis/In-Memory)
// =============================================================================
var redisConnectionString = builder.Configuration.GetConnectionString("Redis");
if (!string.IsNullOrEmpty(redisConnectionString))
{
    builder.Services.AddStackExchangeRedisCache(options =>
    {
        options.Configuration = redisConnectionString;
        options.InstanceName = "HostelMS_";
    });
}
else
{
    builder.Services.AddDistributedMemoryCache();
}

// =============================================================================
// AUTHENTICATION & AUTHORIZATION
// =============================================================================
var jwtSettings = builder.Configuration.GetSection("JwtSettings").Get<JwtSettings>()!;

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.SaveToken = true;
    options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ClockSkew = TimeSpan.Zero,
        ValidIssuer = jwtSettings.Issuer,
        ValidAudience = jwtSettings.Audience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.SecretKey))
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
            Log.Debug("Token validated for user: {User}", context.Principal?.Identity?.Name);
            return Task.CompletedTask;
        }
    };
});

builder.Services.AddAuthorization(options =>
{
    // ==========================================================================
    // NITC Role-based Policies (as per NITC Role Matrix)
    // ==========================================================================

    // System admin roles
    options.AddPolicy("SuperAdmin", policy => policy.RequireRole("SUPER_ADMIN"));
    options.AddPolicy("SuperAdminOnly", policy => policy.RequireRole("SUPER_ADMIN"));
    options.AddPolicy("TenantAdmin", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN"));

    // NITC-specific role policies
    options.AddPolicy("HostelAdmin", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));
    options.AddPolicy("Warden", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN"));
    options.AddPolicy("Caretaker", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER"));
    options.AddPolicy("Faculty", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "FACULTY"));
    options.AddPolicy("Staff", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER", "STAFF", "FACULTY"));

    // ==========================================================================
    // NITC Permission-based Policies (matching Role Matrix exactly)
    // ==========================================================================

    // Create/Modify Hostel Policies - Admin only
    options.AddPolicy("CanManageHostelPolicies", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));

    // Add/Remove Hostels - Admin only
    options.AddPolicy("CanManageHostels", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));

    // Enable/Disable Guest Booking - Admin only
    options.AddPolicy("CanToggleBookingSystem", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));

    // View All Bookings (Hostel-wide) - Admin only
    options.AddPolicy("CanViewAllBookings", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));

    // View Hostel-Specific Bookings - Admin, Warden, Caretaker, Faculty
    options.AddPolicy("CanViewHostelBookings", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER", "FACULTY"));

    // Approve/Reject Guest Booking - Admin, Warden only (NOT Caretaker)
    options.AddPolicy("CanApproveBookings", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN"));

    // Modify Booking Dates/Details - Admin, Warden, Faculty
    options.AddPolicy("CanModifyBookings", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "FACULTY"));

    // Assign Rooms to Guests - Admin, Warden, Caretaker
    options.AddPolicy("CanAssignRooms", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER"));

    // Check-in/Check-out Confirmation - All roles (including Student, Guest)
    options.AddPolicy("CanConfirmCheckInOut", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER", "FACULTY", "STUDENT", "GUEST"));

    // Update Room Availability Status - Admin, Warden, Caretaker
    options.AddPolicy("CanUpdateRoomStatus", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER"));

    // Generate Reports (Usage/Revenue) - Admin, Warden, Caretaker
    options.AddPolicy("CanGenerateReports", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER"));

    // User Management (Add/Remove Staff) - Admin only
    options.AddPolicy("CanManageUsers", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));

    // Bulk Bookings - Admin, Faculty
    options.AddPolicy("CanCreateBulkBookings", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "FACULTY"));

    // Block Rooms - Admin only
    options.AddPolicy("CanBlockRooms", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));

    // ==========================================================================
    // Legacy feature-based policies (kept for compatibility)
    // ==========================================================================
    options.AddPolicy("CanManageBookings", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN"));

    options.AddPolicy("CanManagePayments", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));

    options.AddPolicy("CanViewReports", policy =>
        policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "CARETAKER"));
});

// =============================================================================
// HTTP CLIENT FACTORY
// =============================================================================
builder.Services.AddHttpClient("PaymentGateway", client =>
{
    client.BaseAddress = new Uri(builder.Configuration["PaymentGateway:BaseUrl"] ?? "https://api.razorpay.com");
    client.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddHttpClient("SMSGateway", client =>
{
    client.BaseAddress = new Uri(builder.Configuration["SMSGateway:BaseUrl"] ?? "https://api.msg91.com");
    client.Timeout = TimeSpan.FromSeconds(15);
});

// =============================================================================
// DEPENDENCY INJECTION - REPOSITORIES
// =============================================================================
builder.Services.AddScoped(typeof(IRepository<>), typeof(Repository<>));
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();

// =============================================================================
// HTTP CONTEXT ACCESSOR
// =============================================================================
builder.Services.AddHttpContextAccessor();

// =============================================================================
// DEPENDENCY INJECTION - SERVICES
// =============================================================================
// Core Services
builder.Services.AddScoped<ITenantContextService, TenantContextService>();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();

// Auth & User Services
builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IRoleService, RoleService>();

// Domain Services
builder.Services.AddScoped<IHostelService, HostelService>();
builder.Services.AddScoped<IRoomService, RoomService>();
builder.Services.AddScoped<IRoomTypeService, RoomTypeService>();
builder.Services.AddScoped<IGuestService, GuestService>();
builder.Services.AddScoped<IBookingService, BookingService>();
builder.Services.AddScoped<IBulkBookingService, BulkBookingService>();
builder.Services.AddScoped<IApprovalService, ApprovalService>();
builder.Services.AddScoped<IPaymentService, PaymentService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IReportingService, ReportingService>();
builder.Services.AddScoped<IWebsiteContentService, WebsiteContentService>();

// Infrastructure Services
builder.Services.AddScoped<IEmailService, EmailService>();
builder.Services.AddScoped<ISmsService, SmsService>();
builder.Services.AddScoped<IFileStorageService, FileStorageService>();

// SuperAdmin Services
builder.Services.AddScoped<SuperAdminRepository>();
builder.Services.AddScoped<IImpersonationService, ImpersonationService>();
builder.Services.AddScoped<ISuperAdminService, SuperAdminService>();

// =============================================================================
// CORS CONFIGURATION
// =============================================================================
builder.Services.AddCors(options =>
{
    options.AddPolicy("Development", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
    
    options.AddPolicy("Production", policy =>
    {
        var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
            ?? new[] { "https://hostel.nitc.ac.in", "http://localhost:3000", "http://localhost:3001", "http://localhost:3002", "http://localhost:5173" };

        policy.WithOrigins(allowedOrigins)
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials()
              .SetPreflightMaxAge(TimeSpan.FromMinutes(10));
    });
});

// =============================================================================
// CONTROLLERS & JSON CONFIGURATION
// =============================================================================
builder.Services.AddControllers(options =>
{
    options.SuppressAsyncSuffixInActionNames = true;
    // Add global filter to enforce view-only mode for impersonation
    options.Filters.Add<HostelMS.API.Filters.EnforceViewOnlyModeAttribute>();
})
.AddJsonOptions(options =>
{
    options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.JsonSerializerOptions.DictionaryKeyPolicy = JsonNamingPolicy.CamelCase;
    options.JsonSerializerOptions.WriteIndented = false;
    options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
    options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
});

builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.SuppressModelStateInvalidFilter = true;
});

// =============================================================================
// API VERSIONING
// =============================================================================
builder.Services.AddApiVersioning(options =>
{
    options.DefaultApiVersion = new ApiVersion(1, 0);
    options.AssumeDefaultVersionWhenUnspecified = true;
    options.ReportApiVersions = true;
});

builder.Services.AddVersionedApiExplorer(options =>
{
    options.GroupNameFormat = "'v'VVV";
    options.SubstituteApiVersionInUrl = true;
});

// =============================================================================
// SWAGGER / OPENAPI CONFIGURATION
// =============================================================================
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "NITC Hostel Management System API",
        Version = "v1",
        Description = "Comprehensive API for hostel room booking, approval workflows, payment processing, and reporting.",
        Contact = new OpenApiContact
        {
            Name = "NITC IT Support",
            Email = "hostel-support@nitc.ac.in",
            Url = new Uri("https://nitc.ac.in")
        },
        License = new OpenApiLicense
        {
            Name = "Proprietary",
            Url = new Uri("https://nitc.ac.in/terms")
        }
    });
    
    // JWT Authentication
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Enter 'Bearer' [space] and then your token.",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer",
        BearerFormat = "JWT"
    });
    
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
    
    // Tenant Header
    options.AddSecurityDefinition("TenantId", new OpenApiSecurityScheme
    {
        Description = "Tenant identifier header for multi-tenant operations",
        Name = "X-Tenant-Id",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey
    });
    
    // Include XML comments
    var xmlFile = $"{System.Reflection.Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
    if (File.Exists(xmlPath))
    {
        options.IncludeXmlComments(xmlPath);
    }
    
});

// =============================================================================
// HEALTH CHECKS
// =============================================================================
builder.Services.AddHealthChecks();

// =============================================================================
// RATE LIMITING
// =============================================================================
builder.Services.AddRateLimiter(options =>
{
    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        await context.HttpContext.Response.WriteAsJsonAsync(new
        {
            success = false,
            message = "Too many requests. Please try again later.",
            retryAfter = 60
        }, cancellationToken: token);
    };

    // Auth endpoints - stricter rate limiting (5 requests per minute)
    options.AddPolicy("AuthPolicy", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
            factory: _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst,
                QueueLimit = 2
            }));

    // General API endpoints (100 requests per minute)
    options.AddPolicy("ApiPolicy", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
            factory: _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = 100,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst,
                QueueLimit = 10
            }));
});

// =============================================================================
// BUILD APPLICATION
// =============================================================================
var app = builder.Build();

// =============================================================================
// MIDDLEWARE PIPELINE
// =============================================================================

// 1. Global Exception Handler (first)
app.UseMiddleware<GlobalExceptionMiddleware>();

// 2. Correlation ID
app.UseMiddleware<CorrelationIdMiddleware>();

// 3. Request/Response Logging
app.UseMiddleware<RequestLoggingMiddleware>();

// 4. Swagger (Development/Staging only)
if (app.Environment.IsDevelopment() || app.Environment.IsStaging())
{
    app.UseSwagger(options =>
    {
        options.RouteTemplate = "api-docs/{documentName}/swagger.json";
    });
    
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/api-docs/v1/swagger.json", "HostelMS API v1");
        options.RoutePrefix = "api-docs";
        options.DocumentTitle = "NITC Hostel Management System API";
        options.DefaultModelsExpandDepth(-1);
        options.DocExpansion(Swashbuckle.AspNetCore.SwaggerUI.DocExpansion.None);
    });
}

// 5. Security Headers
app.UseMiddleware<SecurityHeadersMiddleware>();

// 6. HTTPS Redirection (Production)
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

// 7. CORS
app.UseCors(app.Environment.IsDevelopment() ? "Development" : "Production");

// 8. Rate Limiting
app.UseRateLimiter();

// 9. Authentication & Authorization
app.UseAuthentication();
app.UseAuthorization();

// 10. Tenant Resolution (after auth, needs user context)
app.UseMiddleware<TenantResolutionMiddleware>();

// 11. Health Checks
app.MapHealthChecks("/health", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        var result = new
        {
            status = report.Status.ToString(),
            checks = report.Entries.Select(e => new
            {
                name = e.Key,
                status = e.Value.Status.ToString(),
                description = e.Value.Description,
                duration = e.Value.Duration.TotalMilliseconds
            }),
            totalDuration = report.TotalDuration.TotalMilliseconds
        };
        await context.Response.WriteAsJsonAsync(result);
    }
});

app.MapHealthChecks("/health/ready", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
});

app.MapHealthChecks("/health/live", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = _ => false
});

// 12. Map Controllers
app.MapControllers();

// 13. Default route
app.MapGet("/", () => Results.Redirect("/api-docs"));

// =============================================================================
// DATABASE INITIALIZATION (Development Only)
// =============================================================================
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

    try
    {
        // Ensure database is created and migrations applied
        await dbContext.Database.MigrateAsync();
        Log.Information("Database migration completed successfully");
    }
    catch (Exception ex)
    {
        Log.Error(ex, "An error occurred while initializing the database");
    }
}

// =============================================================================
// SCHEMA GUARDS (all environments)
// EF migrations are Development-only above, and the live database is also
// managed by the Node.js server / manual SQL migrations. Ensure columns the
// code depends on exist so production startup is self-healing. Idempotent.
// =============================================================================
{
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

    try
    {
        // canlogin: required by AuthService login check (FALSE = external staff, lookup-only)
        await dbContext.Database.ExecuteSqlRawAsync(
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS canlogin BOOLEAN DEFAULT TRUE;");
        Log.Information("Schema guards applied successfully");
    }
    catch (Exception ex)
    {
        Log.Error(ex, "An error occurred while applying schema guards");
    }
}

// =============================================================================
// RUN APPLICATION
// =============================================================================
try
{
    Log.Information("Starting NITC Hostel Management System API");
    Log.Information("Environment: {Environment}", app.Environment.EnvironmentName);
    Log.Information("Listening on: {Urls}", string.Join(", ", app.Urls));
    
    await app.RunAsync();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}

// =============================================================================
// PARTIAL CLASSES FOR MINIMAL API SUPPORT
// =============================================================================
public partial class Program { }
