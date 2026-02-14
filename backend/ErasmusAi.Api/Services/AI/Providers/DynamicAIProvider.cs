using ErasmusAi.Api.Services.AI.Interfaces;

namespace ErasmusAi.Api.Services.AI.Providers
{
    public class DynamicAIProvider : IAIProvider
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ProviderConfigService _configService;

        public DynamicAIProvider(IServiceProvider serviceProvider, ProviderConfigService configService)
        {
            _serviceProvider = serviceProvider;
            _configService = configService;
        }

        public async Task<string> GenerateAsync(string prompt)
        {
            return await GenerateAsync(prompt, null);
        }

        public async Task<string> GenerateAsync(string prompt, string? modelName)
        {
            var providerName = _configService.CurrentProvider;
            
            // Console Logging for Debugging
            Console.WriteLine($"[DynamicAIProvider] Selecting Provider: {providerName}");
            if (!string.IsNullOrEmpty(modelName))
            {
                Console.WriteLine($"[DynamicAIProvider] Requested Model: {modelName}");
            }

            IAIProvider provider = providerName.ToLowerInvariant() switch
            {
                "ollama" => _serviceProvider.GetRequiredService<OllamaProvider>(),
                "gemini" => _serviceProvider.GetRequiredService<GeminiProvider>(),
                "groq" => _serviceProvider.GetRequiredService<GroqProvider>(),
                "huggingface" => _serviceProvider.GetRequiredService<HuggingFaceProvider>(),
                "openai" => _serviceProvider.GetRequiredService<OpenAIProvider>(),
                "mock" => _serviceProvider.GetRequiredService<MockProvider>(),
                _ => throw new InvalidOperationException($"Unknown provider: {providerName}")
            };

            var effectiveModel = modelName;
            if (providerName.Trim().Equals("ollama", StringComparison.OrdinalIgnoreCase))
            {
                if (string.IsNullOrWhiteSpace(effectiveModel))
                {
                    effectiveModel = _configService.GetModel("ollama");
                }
            }

            if (providerName.Trim().Equals("groq", StringComparison.OrdinalIgnoreCase))
            {
                if (string.IsNullOrWhiteSpace(effectiveModel))
                {
                    effectiveModel = _configService.GetModel("groq");
                }
                if (string.Equals(effectiveModel, "llama3:8b", StringComparison.OrdinalIgnoreCase))
                {
                    effectiveModel = "llama-3.1-8b-instant";
                }
            }

            Console.WriteLine($"Using model: {(string.IsNullOrWhiteSpace(effectiveModel) ? "(default)" : effectiveModel)}");

            return await provider.GenerateAsync(prompt, effectiveModel);
        }
    }
}
