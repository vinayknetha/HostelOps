// =============================================================================
// NITC Hostel Management System - Configuration Settings
// Version: 1.0.0
// Description: Strongly-typed configuration classes for all application settings
// =============================================================================

namespace HostelMS.API.Configuration;

/// <summary>
/// JWT authentication settings
/// </summary>
public class JwtSettings
{
    public string SecretKey { get; set; } = string.Empty;
    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public int AccessTokenExpirationMinutes { get; set; } = 60;
    public int RefreshTokenExpirationDays { get; set; } = 7;
    public bool ValidateIssuerSigningKey { get; set; } = true;
    public bool ValidateIssuer { get; set; } = true;
    public bool ValidateAudience { get; set; } = true;
    public bool ValidateLifetime { get; set; } = true;
}

/// <summary>
/// Email service settings (SMTP/SendGrid)
/// </summary>
public class EmailSettings
{
    public string Provider { get; set; } = "SMTP"; // SMTP, SendGrid, AmazonSES
    public string SmtpHost { get; set; } = string.Empty;
    public int SmtpPort { get; set; } = 587;
    public string SmtpUsername { get; set; } = string.Empty;
    public string SmtpPassword { get; set; } = string.Empty;
    public bool EnableSsl { get; set; } = true;
    public string FromEmail { get; set; } = string.Empty;
    public string FromName { get; set; } = "NITC Hostel Management";
    public string SendGridApiKey { get; set; } = string.Empty;
    public int MaxRetries { get; set; } = 3;
    public int TimeoutSeconds { get; set; } = 30;
}

/// <summary>
/// SMS service settings (MSG91/Twilio)
/// </summary>
public class SmsSettings
{
    public string Provider { get; set; } = "MSG91"; // MSG91, Twilio
    public string ApiKey { get; set; } = string.Empty;
    public string SenderId { get; set; } = "NITCHM";
    public string TemplateId { get; set; } = string.Empty;
    public string TwilioAccountSid { get; set; } = string.Empty;
    public string TwilioAuthToken { get; set; } = string.Empty;
    public string TwilioPhoneNumber { get; set; } = string.Empty;
    public bool EnableOtp { get; set; } = true;
    public int OtpExpiryMinutes { get; set; } = 10;
}

/// <summary>
/// Payment gateway settings (Razorpay/PayU)
/// </summary>
public class PaymentGatewaySettings
{
    public string Provider { get; set; } = "Razorpay"; // Razorpay, PayU, Paytm
    public string BaseUrl { get; set; } = "https://api.razorpay.com/v1";
    public string KeyId { get; set; } = string.Empty;
    public string KeySecret { get; set; } = string.Empty;
    public string WebhookSecret { get; set; } = string.Empty;
    public string MerchantId { get; set; } = string.Empty;
    public string Salt { get; set; } = string.Empty;
    public bool TestMode { get; set; } = true;
    public string Currency { get; set; } = "INR";
    public int PaymentLinkExpiryHours { get; set; } = 24;
    public string CallbackUrl { get; set; } = string.Empty;
    public string WebhookUrl { get; set; } = string.Empty;
}

/// <summary>
/// File storage settings (Local/Azure Blob/S3)
/// </summary>
public class StorageSettings
{
    public string Provider { get; set; } = "Local"; // Local, AzureBlob, S3
    public string LocalBasePath { get; set; } = "wwwroot/uploads";
    public string AzureConnectionString { get; set; } = string.Empty;
    public string AzureContainerName { get; set; } = "hostelms";
    public string AwsAccessKey { get; set; } = string.Empty;
    public string AwsSecretKey { get; set; } = string.Empty;
    public string AwsRegion { get; set; } = "ap-south-1";
    public string AwsBucketName { get; set; } = string.Empty;
    public long MaxFileSizeBytes { get; set; } = 10 * 1024 * 1024; // 10MB
    public string[] AllowedExtensions { get; set; } = { ".jpg", ".jpeg", ".png", ".pdf", ".xlsx", ".xls", ".doc", ".docx" };
}

/// <summary>
/// Multi-tenant configuration settings
/// </summary>
public class TenantSettings
{
    public string DefaultTenantId { get; set; } = "NITC";
    public string TenantHeaderName { get; set; } = "X-Tenant-Id";
    public bool EnableSubdomainResolution { get; set; } = true;
    public bool RequireTenantForAllRequests { get; set; } = false;
    public string[] PublicEndpoints { get; set; } = { "/api/v1/auth/login", "/api/v1/website", "/health" };
    public int TenantCacheMinutes { get; set; } = 60;
}

/// <summary>
/// Booking configuration settings
/// </summary>
public class BookingSettings
{
    public int MaxAdvanceBookingDays { get; set; } = 90;
    public int MinAdvanceBookingHours { get; set; } = 24;
    public int DefaultCheckInHour { get; set; } = 14; // 2 PM
    public int DefaultCheckOutHour { get; set; } = 11; // 11 AM
    public int MaxGuestsPerBooking { get; set; } = 50;
    public int BookingExpiryMinutes { get; set; } = 30;
    public bool AutoConfirmAfterPayment { get; set; } = true;
    public bool RequireIdProof { get; set; } = true;
    public int MaxStayDays { get; set; } = 30;
}

/// <summary>
/// Approval workflow settings
/// </summary>
public class ApprovalSettings
{
    public int DefaultApprovalLevels { get; set; } = 2;
    public int ApprovalExpiryHours { get; set; } = 48;
    public bool AutoRejectOnExpiry { get; set; } = false;
    public bool SendReminders { get; set; } = true;
    public int ReminderBeforeExpiryHours { get; set; } = 12;
    public bool AllowSkipLevel { get; set; } = false;
    public bool RequireCommentsOnReject { get; set; } = true;
}

/// <summary>
/// Notification settings
/// </summary>
public class NotificationSettings
{
    public bool EnableEmail { get; set; } = true;
    public bool EnableSms { get; set; } = true;
    public bool EnablePushNotifications { get; set; } = false;
    public bool EnableInAppNotifications { get; set; } = true;
    public int NotificationRetentionDays { get; set; } = 90;
    public int MaxNotificationsPerUser { get; set; } = 100;
}

/// <summary>
/// Reporting settings
/// </summary>
public class ReportingSettings
{
    public int DashboardCacheMinutes { get; set; } = 5;
    public int MaxExportRecords { get; set; } = 10000;
    public string[] AvailableExportFormats { get; set; } = { "xlsx", "csv", "pdf" };
    public bool EnableScheduledReports { get; set; } = true;
    public string ReportStoragePath { get; set; } = "reports";
}

/// <summary>
/// Security settings
/// </summary>
public class SecuritySettings
{
    public int MaxLoginAttempts { get; set; } = 5;
    public int LockoutMinutes { get; set; } = 30;
    public int PasswordMinLength { get; set; } = 8;
    public bool RequireUppercase { get; set; } = true;
    public bool RequireLowercase { get; set; } = true;
    public bool RequireDigit { get; set; } = true;
    public bool RequireSpecialChar { get; set; } = true;
    public int PasswordExpiryDays { get; set; } = 90;
    public int SessionTimeoutMinutes { get; set; } = 60;
    public bool EnableTwoFactor { get; set; } = false;
    public bool EnableAuditLogging { get; set; } = true;
}

/// <summary>
/// CORS settings
/// </summary>
public class CorsSettings
{
    public string[] AllowedOrigins { get; set; } = Array.Empty<string>();
    public string[] AllowedMethods { get; set; } = { "GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS" };
    public string[] AllowedHeaders { get; set; } = { "Content-Type", "Authorization", "X-Tenant-Id", "X-Correlation-Id" };
    public bool AllowCredentials { get; set; } = true;
    public int PreflightMaxAgeSeconds { get; set; } = 600;
}
