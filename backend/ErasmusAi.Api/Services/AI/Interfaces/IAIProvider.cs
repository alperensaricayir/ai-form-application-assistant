namespace ErasmusAi.Api.Services.AI.Interfaces
{
    public interface IAIProvider
    {
        Task<string> GenerateAsync(string prompt);
    }
}
