// =============================================================================
// NITC Hostel Management System - API Entry Point
// Version: 1.0.0
// Description: Main entry point with complete DI, middleware, and configuration
// =============================================================================

using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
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
    .Enrich.WithMachineName()
    .Enrich.WithEnvironmentName()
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
builder.Services.AddDbContext<HostelMSDbContext>(options =>
{
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sqlOptions =>
        {
            sqlOptions.EnableRetryOnFailure(
                maxRetryCount: 3,
                maxRetryDelay: TimeSpan.FromSeconds(30),
                errorNumbersToAdd: null);
            sqlOptions.CommandTimeout(60);
            sqlOptions.MigrationsAssembly("HostelMS.Infrastructure");
        });
    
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
    // Role-based policies
    options.AddPolicy("SuperAdmin", policy => policy.RequireRole("SUPER_ADMIN"));
    options.AddPolicy("TenantAdmin", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN"));
    options.AddPolicy("HostelAdmin", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN"));
    options.AddPolicy("Warden", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN"));
    options.AddPolicy("Staff", policy => policy.RequireRole("SUPER_ADMIN", "TENANT_ADMIN", "HOSTEL_ADMIN", "WARDEN", "STAFF", "DEPARTMENT_HEAD"));
    
    // Feature-based policies
    options.AddPolicy("CanManageBookings", policy => 
        policy.RequireAssertion(context =>
            context.User.HasClaim(c => c.Type == "Permission" && 
                (c.Value == "booking.manage" || c.Value == "booking.full"))));
    
    options.AddPolicy("CanApproveBookings", policy =>
        policy.RequireAssertion(context =>
            context.User.HasClaim(c => c.Type == "Permission" && 
                (c.Value == "approval.approve" || c.Value == "approval.full"))));
    
    options.AddPolicy("CanManagePayments", policy =>
        policy.RequireAssertion(context =>
            context.User.HasClaim(c => c.Type == "Permission" && 
                (c.Value == "payment.manage" || c.Value == "payment.full"))));
    
    options.AddPolicy("CanViewReports", policy =>
        policy.RequireAssertion(context =>
            context.User.HasClaim(c => c.Type == "Permission" && 
                (c.Value == "report.view" || c.Value == "report.full"))));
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
builder.Services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IRoomRepository, RoomRepository>();
builder.Services.AddScoped<IBookingRepository, BookingRepository>();
builder.Services.AddScoped<IPaymentRepository, PaymentRepository>();

// =============================================================================
// DEPENDENCY INJECTION - SERVICES
// =============================================================================
// Core Services
builder.Services.AddScoped<ITenantContextService, TenantContextService>();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();

// Auth & User Services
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
            ?? new[] { "https://hostel.nitc.ac.in" };
        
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
    options.Filters.Add<ValidateModelAttribute>();
    options.SuppressAsyncSuffixInActionNames = true;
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
    
    // Custom operation filters
    options.OperationFilter<SwaggerTenantHeaderOperationFilter>();
});

// =============================================================================
// HEALTH CHECKS
// =============================================================================
builder.Services.AddHealthChecks()
    .AddDbContextCheck<HostelMSDbContext>("database")
    .AddCheck<PaymentGatewayHealthCheck>("payment-gateway")
    .AddCheck<EmailServiceHealthCheck>("email-service");

// =============================================================================
// RATE LIMITING
// =============================================================================
builder.Services.AddRateLimiter(options =>
{
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
    {
        var tenantId = context.Request.Headers["X-Tenant-Id"].FirstOrDefault() ?? "global";
        var userId = context.User?.FindFirst("sub")?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "anonymous";
        
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"{tenantId}:{userId}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                AutoReplenishment = true,
                PermitLimit = 100,
                Window = TimeSpan.FromMinutes(1)
            });
    });
    
    options.AddPolicy("AuthPolicy", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                AutoReplenishment = true,
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1)
            }));
    
    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        await context.HttpContext.Response.WriteAsJsonAsync(new
        {
            success = false,
            message = "Too many requests. Please try again later.",
            retryAfter = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter) 
                ? retryAfter.TotalSeconds 
                : 60
        }, cancellationToken: token);
    };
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
    var dbContext = scope.ServiceProvider.GetRequiredService<HostelMSDbContext>();
    
    try
    {
        // Ensure database is created and migrations applied
        await dbContext.Database.MigrateAsync();
        Log.Information("Database migration completed successfully");
        
        // Seed initial data if needed
        await DatabaseSeeder.SeedAsync(dbContext);
        Log.Information("Database seeding completed successfully");
    }
    catch (Exception ex)
    {
        Log.Error(ex, "An error occurred while initializing the database");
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
