using ErasmusAi.Api.Data;
using ErasmusAi.Api.Services.AI;
using ErasmusAi.Api.Services.AI.Interfaces;
using ErasmusAi.Api.Services.AI.Providers;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Enable CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowViteApp",
        policy =>
        {
            policy.WithOrigins("http://localhost:5173")
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        });
});

// Configure SQLite
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")));

// Configure AI Provider
builder.Services.AddHttpClient();
builder.Services.AddScoped<AIService>();
builder.Services.AddScoped<PromptBuilderService>();
builder.Services.AddScoped<ResponseFormatterService>();
builder.Services.AddScoped<FormAnalysisService>();

var aiProvider = builder.Configuration["AI:Provider"];

// Dynamic Provider Resolution
builder.Services.AddScoped<IAIProvider>(sp =>
{
    var httpClientFactory = sp.GetRequiredService<IHttpClientFactory>();
    var config = sp.GetRequiredService<IConfiguration>();
    
    return aiProvider?.ToLower() switch
    {
        "mock" => new MockProvider(),
        "openai" => new OpenAIProvider(httpClientFactory.CreateClient(), config),
        "ollama" => new OllamaProvider(httpClientFactory.CreateClient(), config),
        _ => throw new InvalidOperationException($"Unknown AI Provider: {aiProvider}")
    };
});

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseAuthorization();

app.UseCors("AllowViteApp");

app.MapControllers();

app.Run();
