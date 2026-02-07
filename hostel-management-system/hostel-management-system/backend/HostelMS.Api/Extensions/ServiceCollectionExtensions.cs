using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using HostelMS.Api.Data;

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
}
