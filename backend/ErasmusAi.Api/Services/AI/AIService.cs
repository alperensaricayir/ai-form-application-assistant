using ErasmusAi.Api.Services.AI.Interfaces;

namespace ErasmusAi.Api.Services.AI
{
    public class AIService
    {
        private readonly IAIProvider _aiProvider;

        public AIService(IAIProvider aiProvider)
        {
            _aiProvider = aiProvider;
        }

        public async Task<string> GenerateAsync(string prompt)
        {
            if (string.IsNullOrWhiteSpace(prompt))
            {
                throw new ArgumentException("Prompt cannot be empty", nameof(prompt));
            }

            return await _aiProvider.GenerateAsync(prompt);
        }
    }
}
