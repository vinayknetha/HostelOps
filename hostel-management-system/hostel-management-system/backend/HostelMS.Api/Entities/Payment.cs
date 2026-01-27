using HostelMS.Api.Entities.Common;
using HostelMS.Api.Enums;

namespace HostelMS.Api.Entities;

public class Payment : TenantEntity
{
    public Guid BookingId { get; set; }
    public string PaymentNumber { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "INR";
    public PaymentMethod? PaymentMethod { get; set; }
    public PaymentType PaymentType { get; set; }
    public string? GatewayName { get; set; }
    public string? GatewayOrderId { get; set; }
    public string? GatewayTransactionId { get; set; }
    public string? GatewaySignature { get; set; }
    public string? GatewayResponse { get; set; }
    public TransactionStatus TransactionStatus { get; set; } = TransactionStatus.Initiated;
    public string? SettlementDepartment { get; set; }
    public Guid? SettlementApprovedBy { get; set; }
    public string? SettlementReference { get; set; }
    public DateTime InitiatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
    public DateTime? FailedAt { get; set; }
    public string? FailureReason { get; set; }
    public decimal? RefundAmount { get; set; }
    public string? RefundReason { get; set; }
    public string? ReceiptNumber { get; set; }
    public string? ReceiptUrl { get; set; }

    public virtual Tenant? Tenant { get; set; }
    public virtual Booking? Booking { get; set; }
}

public class PaymentLink : TenantEntity
{
    public Guid BookingId { get; set; }
    public string LinkToken { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Description { get; set; }
    public string? RecipientEmail { get; set; }
    public string? RecipientPhone { get; set; }
    public DateTime ExpiresAt { get; set; }
    public bool IsUsed { get; set; }
    public DateTime? UsedAt { get; set; }
    public Guid? PaymentId { get; set; }
    public string? SentVia { get; set; }
    public DateTime? SentAt { get; set; }

    public bool IsExpired => DateTime.UtcNow >= ExpiresAt;
    public bool IsValid => !IsUsed && !IsExpired;

    public virtual Booking? Booking { get; set; }
    public virtual Payment? Payment { get; set; }
}
