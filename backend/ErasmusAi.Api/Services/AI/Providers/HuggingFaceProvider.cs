using ErasmusAi.Api.Services.AI.Interfaces;
using System.Text;
using System.Text.Json;
using System.Net.Http.Headers;

namespace ErasmusAi.Api.Services.AI.Providers
{
    public class HuggingFaceProvider : IAIProvider
    {
        private readonly HttpClient _httpClient;
        private readonly ProviderConfigService _configService;

        public HuggingFaceProvider(HttpClient httpClient, ProviderConfigService configService)
        {
            _httpClient = httpClient;
            _configService = configService;
        }

        public async Task<string> GenerateAsync(string prompt)
        {
            var apiKey = _configService.GetApiKey("huggingface");
            if (string.IsNullOrEmpty(apiKey))
            {
                throw new InvalidOperationException("HuggingFace API Key is missing. Please configure it in the Admin Panel.");
            }

            // Using Mistral-7B-Instruct-v0.2 as default for inference API
            var model = "mistralai/Mistral-7B-Instruct-v0.2";
            var url = $"https://api-inference.huggingface.co/models/{model}";

            _httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

            var requestBody = new
            {
                inputs = prompt,
                parameters = new
                {
                    max_new_tokens = 1000,
                    return_full_text = false,
                    temperature = 0.7
                }
            };

            var content = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync(url, content);

            if (!response.IsSuccessStatusCode)
            {
                var errorContent = await response.Content.ReadAsStringAsync();
                throw new HttpRequestException($"HuggingFace API failed with status code {response.StatusCode}: {errorContent}");
            }

            var responseString = await response.Content.ReadAsStringAsync();
            using var jsonDoc = JsonDocument.Parse(responseString);

            if (jsonDoc.RootElement.ValueKind == JsonValueKind.Array && jsonDoc.RootElement.GetArrayLength() > 0)
            {
                var firstElement = jsonDoc.RootElement[0];
                if (firstElement.TryGetProperty("generated_text", out var generatedText))
                {
                    return generatedText.GetString() ?? string.Empty;
                }
            }

            return string.Empty;
        }
    }
}
