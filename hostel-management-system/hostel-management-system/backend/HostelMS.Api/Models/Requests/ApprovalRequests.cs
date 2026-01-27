namespace HostelMS.Api.Models.Requests;

public record ApproveRequest(string? Comments);

public record RejectRequest(string Reason);
