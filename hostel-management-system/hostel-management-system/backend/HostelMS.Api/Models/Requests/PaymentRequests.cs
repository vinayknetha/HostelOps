using HostelMS.Api.Enums;

namespace HostelMS.Api.Models.Requests;

public record InitiatePaymentRequest(
    Guid BookingId,
    decimal Amount,
    PaymentType PaymentType,
    PaymentMethod? PaymentMethod
);

public record VerifyPaymentRequest(
    string GatewayOrderId,
    string GatewayTransactionId,
    string? GatewaySignature
);

public record CreatePaymentLinkRequest(
    Guid BookingId,
    decimal Amount,
    string? Description,
    string? RecipientEmail,
    string? RecipientPhone,
    int ExpiryHours = 48
);

public record RecordOfflinePaymentRequest(
    Guid BookingId,
    decimal Amount,
    PaymentMethod PaymentMethod,
    string? ReceiptNumber,
    string? Notes
);
