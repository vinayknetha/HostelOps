using HostelMS.Api.Extensions;

var builder = WebApplication.CreateBuilder(args);

// Load local secrets file (git-ignored) if present
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

// Register services
builder.Services
    .AddApplicationDatabase(builder.Configuration)
    .AddApplicationCors(builder.Configuration)
    .AddApplicationSwagger()
    .AddApplicationJsonOptions()
    .AddApplicationAuthentication(builder.Configuration)
    .AddApplicationAuthorization();

var app = builder.Build();

// Run database schema migrations and seed data
await app.RunDatabaseMigrationsAsync();

// Configure middleware pipeline
app.UseApplicationMiddleware();

// Map all API endpoints
app.MapApplicationEndpoints();

app.Run();

