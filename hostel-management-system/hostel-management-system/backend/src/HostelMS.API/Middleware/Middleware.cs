// =============================================================================
// NITC Hostel Management System - Middleware Components
// Version: 1.0.0
// Description: Request pipeline middleware for cross-cutting concerns
// =============================================================================

using System.Diagnostics;
using System.Net;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using HostelMS.API.Configuration;
using HostelMS.Application.DTOs.Common;
using HostelMS.Application.Interfaces;
using Serilog.Context;

namespace HostelMS.API.Middleware;

// =============================================================================
// GLOBAL EXCEPTION HANDLING MIDDLEWARE
// =============================================================================
public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;
    private readonly IHostEnvironment _environment;

    public GlobalExceptionMiddleware(
        RequestDelegate next,
        ILogger<GlobalExceptionMiddleware> logger,
        IHostEnvironment environment)
    {
        _next = next;
        _logger = logger;
        _environment = environment;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var correlationId = context.Items["CorrelationId"]?.ToString() ?? Guid.NewGuid().ToString();
        
        _logger.LogError(exception, 
            "Unhandled exception occurred. CorrelationId: {CorrelationId}, Path: {Path}, Method: {Method}",
            correlationId, context.Request.Path, context.Request.Method);

        context.Response.ContentType = "application/json";

        var (statusCode, message, errorCode) = exception switch
        {
            ValidationException validationEx => (
                HttpStatusCode.BadRequest,
                validationEx.Message,
                "VALIDATION_ERROR"),
            
            UnauthorizedAccessException => (
                HttpStatusCode.Unauthorized,
                "You are not authorized to access this resource.",
                "UNAUTHORIZED"),
            
            ForbiddenException => (
                HttpStatusCode.Forbidden,
                "You do not have permission to perform this action.",
                "FORBIDDEN"),
            
            NotFoundException notFoundEx => (
                HttpStatusCode.NotFound,
                notFoundEx.Message,
                "NOT_FOUND"),
            
            ConflictException conflictEx => (
                HttpStatusCode.Conflict,
                conflictEx.Message,
                "CONFLICT"),
            
            BusinessRuleException businessEx => (
                HttpStatusCode.UnprocessableEntity,
                businessEx.Message,
                "BUSINESS_RULE_VIOLATION"),
            
            TenantNotFoundException => (
                HttpStatusCode.BadRequest,
                "Invalid or missing tenant identifier.",
                "INVALID_TENANT"),
            
            PaymentException paymentEx => (
                HttpStatusCode.PaymentRequired,
                paymentEx.Message,
                "PAYMENT_ERROR"),
            
            ExternalServiceException externalEx => (
                HttpStatusCode.ServiceUnavailable,
                "An external service is currently unavailable. Please try again later.",
                "EXTERNAL_SERVICE_ERROR"),
            
            _ => (
                HttpStatusCode.InternalServerError,
                "An unexpected error occurred. Please try again later.",
                "INTERNAL_ERROR")
        };

        context.Response.StatusCode = (int)statusCode;

        var response = new
        {
            success = false,
            error = new
            {
                code = errorCode,
                message = message,
                correlationId = correlationId,
                details = _environment.IsDevelopment() ? exception.ToString() : null,
                validationErrors = exception is ValidationException validationException 
                    ? validationException.Errors 
                    : null
            }
        };

        var jsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull
        };

        await context.Response.WriteAsJsonAsync(response, jsonOptions);
    }
}

// =============================================================================
// CORRELATION ID MIDDLEWARE
// =============================================================================
public class CorrelationIdMiddleware
{
    private readonly RequestDelegate _next;
    private const string CorrelationIdHeader = "X-Correlation-Id";

    public CorrelationIdMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var correlationId = context.Request.Headers[CorrelationIdHeader].FirstOrDefault()
            ?? Guid.NewGuid().ToString("N");

        context.Items["CorrelationId"] = correlationId;
        context.Response.Headers[CorrelationIdHeader] = correlationId;

        using (LogContext.PushProperty("CorrelationId", correlationId))
        {
            await _next(context);
        }
    }
}

// =============================================================================
// REQUEST LOGGING MIDDLEWARE
// =============================================================================
public class RequestLoggingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<RequestLoggingMiddleware> _logger;
    private readonly HashSet<string> _sensitiveHeaders = new(StringComparer.OrdinalIgnoreCase)
    {
        "Authorization", "X-Api-Key", "Cookie", "Set-Cookie"
    };
    private readonly HashSet<string> _sensitiveFields = new(StringComparer.OrdinalIgnoreCase)
    {
        "password", "token", "secret", "apikey", "creditcard", "cvv", "otp"
    };

    public RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var stopwatch = Stopwatch.StartNew();
        var requestBody = string.Empty;

        // Log request
        if (context.Request.ContentLength > 0 && context.Request.ContentLength < 10240) // < 10KB
        {
            context.Request.EnableBuffering();
            using var reader = new StreamReader(
                context.Request.Body, 
                Encoding.UTF8, 
                detectEncodingFromByteOrderMarks: false, 
                leaveOpen: true);
            requestBody = await reader.ReadToEndAsync();
            context.Request.Body.Position = 0;
            requestBody = MaskSensitiveData(requestBody);
        }

        var requestHeaders = GetSafeHeaders(context.Request.Headers);

        _logger.LogInformation(
            "HTTP Request: {Method} {Path}{QueryString} | Headers: {Headers} | Body: {Body}",
            context.Request.Method,
            context.Request.Path,
            context.Request.QueryString,
            requestHeaders,
            requestBody.Length > 500 ? requestBody[..500] + "..." : requestBody);

        // Capture response
        var originalBodyStream = context.Response.Body;
        using var responseBody = new MemoryStream();
        context.Response.Body = responseBody;

        try
        {
            await _next(context);
        }
        finally
        {
            stopwatch.Stop();

            responseBody.Seek(0, SeekOrigin.Begin);
            var responseText = await new StreamReader(responseBody).ReadToEndAsync();
            responseBody.Seek(0, SeekOrigin.Begin);

            await responseBody.CopyToAsync(originalBodyStream);
            context.Response.Body = originalBodyStream;

            var logLevel = context.Response.StatusCode >= 500 ? LogLevel.Error
                : context.Response.StatusCode >= 400 ? LogLevel.Warning
                : LogLevel.Information;

            _logger.Log(logLevel,
                "HTTP Response: {StatusCode} | Duration: {Duration}ms | Path: {Path} | Size: {Size} bytes",
                context.Response.StatusCode,
                stopwatch.ElapsedMilliseconds,
                context.Request.Path,
                responseText.Length);
        }
    }

    private string GetSafeHeaders(IHeaderDictionary headers)
    {
        var safeHeaders = new Dictionary<string, string>();
        foreach (var header in headers)
        {
            if (_sensitiveHeaders.Contains(header.Key))
            {
                safeHeaders[header.Key] = "[REDACTED]";
            }
            else
            {
                safeHeaders[header.Key] = header.Value.ToString();
            }
        }
        return JsonSerializer.Serialize(safeHeaders);
    }

    private string MaskSensitiveData(string json)
    {
        if (string.IsNullOrEmpty(json)) return json;
        
        try
        {
            var doc = JsonDocument.Parse(json);
            using var stream = new MemoryStream();
            using var writer = new Utf8JsonWriter(stream);
            MaskElement(doc.RootElement, writer);
            writer.Flush();
            return Encoding.UTF8.GetString(stream.ToArray());
        }
        catch
        {
            return json;
        }
    }

    private void MaskElement(JsonElement element, Utf8JsonWriter writer)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Object:
                writer.WriteStartObject();
                foreach (var property in element.EnumerateObject())
                {
                    writer.WritePropertyName(property.Name);
                    if (_sensitiveFields.Any(f => property.Name.Contains(f, StringComparison.OrdinalIgnoreCase)))
                    {
                        writer.WriteStringValue("[REDACTED]");
                    }
                    else
                    {
                        MaskElement(property.Value, writer);
                    }
                }
                writer.WriteEndObject();
                break;
            case JsonValueKind.Array:
                writer.WriteStartArray();
                foreach (var item in element.EnumerateArray())
                {
                    MaskElement(item, writer);
                }
                writer.WriteEndArray();
                break;
            default:
                element.WriteTo(writer);
                break;
        }
    }
}

// =============================================================================
// SECURITY HEADERS MIDDLEWARE
// =============================================================================
public class SecurityHeadersMiddleware
{
    private readonly RequestDelegate _next;

    public SecurityHeadersMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        // Remove server identification headers
        context.Response.Headers.Remove("Server");
        context.Response.Headers.Remove("X-Powered-By");
        
        // Security headers
        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        context.Response.Headers["X-Frame-Options"] = "DENY";
        context.Response.Headers["X-XSS-Protection"] = "1; mode=block";
        context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        context.Response.Headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()";
        
        // Content Security Policy
        context.Response.Headers["Content-Security-Policy"] = 
            "default-src 'self'; " +
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
            "style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data: https:; " +
            "font-src 'self' https://fonts.gstatic.com; " +
            "connect-src 'self' https://api.razorpay.com;";
        
        // HSTS (only in production, handled separately)
        if (!context.Request.IsHttps)
        {
            context.Response.Headers["Strict-Transport-Security"] = 
                "max-age=31536000; includeSubDomains; preload";
        }

        await _next(context);
    }
}

// =============================================================================
// TENANT RESOLUTION MIDDLEWARE
// =============================================================================
public class TenantResolutionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<TenantResolutionMiddleware> _logger;
    private readonly TenantSettings _tenantSettings;

    public TenantResolutionMiddleware(
        RequestDelegate next,
        ILogger<TenantResolutionMiddleware> logger,
        IOptions<TenantSettings> tenantSettings)
    {
        _next = next;
        _logger = logger;
        _tenantSettings = tenantSettings.Value;
    }

    public async Task InvokeAsync(HttpContext context, ITenantContextService tenantContextService)
    {
        var path = context.Request.Path.Value?.ToLower() ?? "";
        
        // Skip tenant resolution for public endpoints
        if (_tenantSettings.PublicEndpoints.Any(ep => path.StartsWith(ep.ToLower())))
        {
            await _next(context);
            return;
        }

        string? tenantId = null;

        // 1. Try to get tenant from JWT claims
        if (context.User.Identity?.IsAuthenticated == true)
        {
            tenantId = context.User.FindFirst("tenant_id")?.Value;
        }

        // 2. Try to get from header
        if (string.IsNullOrEmpty(tenantId))
        {
            tenantId = context.Request.Headers[_tenantSettings.TenantHeaderName].FirstOrDefault();
        }

        // 3. Try to get from subdomain
        if (string.IsNullOrEmpty(tenantId) && _tenantSettings.EnableSubdomainResolution)
        {
            var host = context.Request.Host.Host;
            var parts = host.Split('.');
            if (parts.Length >= 3) // subdomain.domain.tld
            {
                tenantId = parts[0].ToUpper();
            }
        }

        // 4. Use default tenant if none found
        if (string.IsNullOrEmpty(tenantId))
        {
            tenantId = _tenantSettings.DefaultTenantId;
        }

        // Validate and set tenant context
        if (!string.IsNullOrEmpty(tenantId))
        {
            var tenant = await tenantContextService.GetTenantAsync(tenantId);
            if (tenant == null && _tenantSettings.RequireTenantForAllRequests)
            {
                throw new TenantNotFoundException($"Tenant '{tenantId}' not found");
            }
            
            if (tenant != null)
            {
                tenantContextService.SetCurrentTenant(tenant);
                context.Items["TenantId"] = tenant.TenantId;
                context.Items["TenantCode"] = tenant.Code;
                
                _logger.LogDebug("Tenant resolved: {TenantId} ({TenantCode})", tenant.TenantId, tenant.Code);
            }
        }

        await _next(context);
    }
}

// =============================================================================
// CUSTOM EXCEPTIONS
// =============================================================================
public class ValidationException : Exception
{
    public IDictionary<string, string[]> Errors { get; }

    public ValidationException(string message) : base(message)
    {
        Errors = new Dictionary<string, string[]>();
    }

    public ValidationException(IDictionary<string, string[]> errors) 
        : base("One or more validation errors occurred.")
    {
        Errors = errors;
    }
}

public class NotFoundException : Exception
{
    public NotFoundException(string message) : base(message) { }
    public NotFoundException(string entityName, object key) 
        : base($"{entityName} with key '{key}' was not found.") { }
}

public class ForbiddenException : Exception
{
    public ForbiddenException(string message = "You do not have permission to perform this action.") 
        : base(message) { }
}

public class ConflictException : Exception
{
    public ConflictException(string message) : base(message) { }
}

public class BusinessRuleException : Exception
{
    public string RuleCode { get; }
    
    public BusinessRuleException(string message, string ruleCode = "BUSINESS_RULE") 
        : base(message)
    {
        RuleCode = ruleCode;
    }
}

public class TenantNotFoundException : Exception
{
    public TenantNotFoundException(string message) : base(message) { }
}

public class PaymentException : Exception
{
    public string TransactionId { get; }
    
    public PaymentException(string message, string transactionId = "") : base(message)
    {
        TransactionId = transactionId;
    }
}

public class ExternalServiceException : Exception
{
    public string ServiceName { get; }
    
    public ExternalServiceException(string serviceName, string message) 
        : base($"External service '{serviceName}' error: {message}")
    {
        ServiceName = serviceName;
    }
}
