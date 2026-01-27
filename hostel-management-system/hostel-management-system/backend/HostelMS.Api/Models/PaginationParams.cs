using Microsoft.AspNetCore.Mvc;

namespace HostelMS.Api.Models;

public class PaginationParams
{
    [FromQuery(Name = "page")]
    public int? PageInput { get; set; }

    [FromQuery(Name = "pageSize")]
    public int? PageSizeInput { get; set; }

    [FromQuery(Name = "sortBy")]
    public string? SortBy { get; set; }

    [FromQuery(Name = "sortOrder")]
    public string? SortOrder { get; set; }

    [FromQuery(Name = "search")]
    public string? Search { get; set; }

    // Computed properties with defaults
    public int Page => Math.Max(1, PageInput ?? 1);
    public int PageSize => Math.Clamp(PageSizeInput ?? 10, 1, 100);
    public int Skip => (Page - 1) * PageSize;
    public string SortDir => SortOrder ?? "asc";
}
