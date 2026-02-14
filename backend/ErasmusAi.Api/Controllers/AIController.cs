using ErasmusAi.Api.Models.AI;
using ErasmusAi.Api.Services.AI;
using Microsoft.AspNetCore.Mvc;

namespace ErasmusAi.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AIController : ControllerBase
    {
        private readonly AIService _aiService;
        private readonly PromptBuilderService _promptBuilderService;
        private readonly ResponseFormatterService _responseFormatterService;
        private readonly IConfiguration _configuration;
        private readonly ProviderConfigService _providerConfig;

        public AIController(
            AIService aiService, 
            PromptBuilderService promptBuilderService,
            ResponseFormatterService responseFormatterService,
            IConfiguration configuration,
            ProviderConfigService providerConfig)
        {
            _aiService = aiService;
            _promptBuilderService = promptBuilderService;
            _responseFormatterService = responseFormatterService;
            _configuration = configuration;
            _providerConfig = providerConfig;
        }

        [HttpGet("models")]
        [Produces("application/json")]
        public async Task<IActionResult> GetAvailableModels([FromQuery] string? provider = null)
        {
            try
            {
                var effectiveProvider = (provider ?? _providerConfig.CurrentProvider ?? "").Trim().ToLowerInvariant();

                if (effectiveProvider == "groq")
                {
                    return Ok(new[]
                    {
                        new { id = "llama-3.1-8b-instant", name = "Llama 3.1 8B Instant" },
                        new { id = "llama-3.1-70b-versatile", name = "Llama 3.1 70B Versatile" },
                        new { id = "mixtral-8x7b-32768", name = "Mixtral 8x7B" }
                    });
                }

                // Default: Ollama models from local Ollama API
                var baseUrl = _configuration["AI:Ollama:BaseUrl"] ?? "http://localhost:11435";
                using var client = new HttpClient();
                client.Timeout = TimeSpan.FromSeconds(3);

                var response = await client.GetAsync($"{baseUrl}/api/tags");
                if (!response.IsSuccessStatusCode)
                {
                    return Ok(Array.Empty<object>());
                }

                var content = await response.Content.ReadAsStringAsync();
                using var doc = System.Text.Json.JsonDocument.Parse(content);

                var models = new List<object>();
                if (doc.RootElement.TryGetProperty("models", out var modelsElement))
                {
                    foreach (var model in modelsElement.EnumerateArray())
                    {
                        if (model.TryGetProperty("name", out var nameElement))
                        {
                            var name = nameElement.GetString();
                            if (!string.IsNullOrWhiteSpace(name))
                            {
                                models.Add(new { id = name, name });
                            }
                        }
                    }
                }

                return Ok(models);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
                return StatusCode(500, new { success = false, error = ex.Message });
            }
        }

        [HttpGet("api-test")]
        public IActionResult ApiTest()
        {
            return Ok("Backend OK");
        }

        [HttpGet("llm-test")]
        public async Task<IActionResult> LlmTest([FromQuery] string prompt = "Hello")
        {
            try
            {
                var response = await _aiService.GenerateAsync(prompt);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }

        [HttpGet("provider-status")]
        [Produces("application/json")]
        public IActionResult GetProviderStatus()
        {
            try
            {
                static string NormalizeProvider(string? raw)
                {
                    return raw?.Trim().ToLowerInvariant() switch
                    {
                        "ollama" => "Ollama",
                        "groq" => "Groq",
                        _ => "Unknown"
                    };
                }

                var rawProvider = _providerConfig.CurrentProvider;
                var provider = NormalizeProvider(rawProvider);
                var modelKey = rawProvider?.Trim().ToLowerInvariant() ?? string.Empty;
                var model = _providerConfig.GetModel(modelKey) ?? string.Empty;

                Console.WriteLine($"Provider Status → {provider} | Model → {(string.IsNullOrWhiteSpace(model) ? "Unknown" : model)}");

                return Ok(new { status = "OK", provider, model = string.IsNullOrWhiteSpace(model) ? "Unknown" : model });
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
                return StatusCode(500, new { success = false, error = ex.Message });
            }
        }

        [HttpGet("model-status")]
        [Produces("application/json")]
        public IActionResult GetModelStatus()
        {
            try
            {
                static string NormalizeProvider(string? raw)
                {
                    return raw?.Trim().ToLowerInvariant() switch
                    {
                        "ollama" => "Ollama",
                        "groq" => "Groq",
                        _ => "Unknown"
                    };
                }

                var rawProvider = _providerConfig.CurrentProvider;
                var provider = NormalizeProvider(rawProvider);
                var providerKey = rawProvider?.Trim().ToLowerInvariant() ?? string.Empty;
                var model = _providerConfig.GetModel(providerKey) ?? "Unknown";

                Console.WriteLine($"Model Status Requested → {provider} / {model}");

                return Ok(new { status = "OK", provider, model });
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
                return StatusCode(500, new { success = false, error = ex.Message });
            }
        }

        public class AiSetModelRequest
        {
            public string? Model { get; set; }
        }

        [HttpPost("set-model")]
        [Produces("application/json")]
        public IActionResult SetModel([FromBody] AiSetModelRequest request)
        {
            try
            {
                static string NormalizeProvider(string? raw)
                {
                    return raw?.Trim().ToLowerInvariant() switch
                    {
                        "ollama" => "Ollama",
                        "groq" => "Groq",
                        _ => "Unknown"
                    };
                }

                var rawProvider = _providerConfig.CurrentProvider;
                var provider = NormalizeProvider(rawProvider);
                var providerKey = rawProvider?.Trim().ToLowerInvariant() ?? string.Empty;

                var model = request.Model?.Trim();
                if (string.IsNullOrWhiteSpace(model))
                {
                    model = _providerConfig.GetModel(providerKey) ?? "Unknown";
                    return Ok(new { status = "OK", provider, model });
                }

                if (providerKey == "groq" && string.Equals(model, "llama3:8b", StringComparison.OrdinalIgnoreCase))
                {
                    model = "llama-3.1-8b-instant";
                }

                if (!string.IsNullOrWhiteSpace(providerKey) && provider != "Unknown")
                {
                    _providerConfig.SetModel(providerKey, model);
                }

                Console.WriteLine($"Model Set → {provider} / {model}");

                return Ok(new { status = "OK", provider, model });
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
                return StatusCode(500, new { success = false, error = ex.Message });
            }
        }

        [HttpGet("provider-test")]
        public async Task<IActionResult> ProviderTest()
        {
            try
            {
                // Simple prompt to verify connectivity
                var response = await _aiService.GenerateAsync("Say hello");
                if (!string.IsNullOrEmpty(response))
                {
                    return Ok(new { success = true });
                }
                return StatusCode(500, new { success = false, error = "Empty response from provider" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, error = ex.Message });
            }
        }

        [HttpPost("chat")]
        public async Task<IActionResult> Chat([FromBody] ChatRequest request)
        {
            if (request == null || string.IsNullOrWhiteSpace(request.Message))
                return BadRequest(new { success = false, error = "Message cannot be empty." });

            try
            {
                Console.WriteLine("AI Chat endpoint called.");
                var stopwatch = System.Diagnostics.Stopwatch.StartNew();

                var response = await _aiService.GenerateAsync(request.Message);
                stopwatch.Stop();

                var elapsedMs = stopwatch.ElapsedMilliseconds;
                Console.WriteLine($"Response time: {elapsedMs} ms");

                return Ok(new 
                { 
                    success = true, 
                    response,
                    responseTimeMs = elapsedMs,
                    durationMs = elapsedMs
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
                return StatusCode(500, new { success = false, error = ex.Message });
            }
        }

        [HttpPost("generate")]
        public async Task<IActionResult> Generate([FromBody] AnswerGenerationRequest request)
        {
            // Payload Size Guard (approx 20KB)
            if (Request.ContentLength > 20480)
            {
                return BadRequest(new { success = false, error = "Input too large. Please reduce content." });
            }

            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                Console.WriteLine($"Selected Provider in Generate: {_providerConfig.CurrentProvider}");

                var providerKey = (_providerConfig.CurrentProvider ?? string.Empty).Trim().ToLowerInvariant();

                // Defensive Null Checks
                request.CVContent = request.CVContent ?? string.Empty;
                request.ApplicationContent = request.ApplicationContent ?? string.Empty;
                request.AdditionalNotes = request.AdditionalNotes ?? string.Empty;
                request.Question = request.Question ?? string.Empty;

                // Model Name Mapping Logic
                // If using Groq, map "llama3:8b" to "llama-3.1-8b-instant"
                // Ideally this should be in the Provider itself, but requested to be handled here safely.
                // We check the configured provider first.
                // Actually, request.ModelName comes from Frontend.
                if (!string.IsNullOrEmpty(request.ModelName))
                {
                     // If the frontend sends "llama3:8b" (Ollama style) but we are using Groq, 
                     // Groq will fail. We need to normalize or clear it if it's incompatible.
                     // A safer way is: If ModelName contains "llama3:8b" and it's NOT Ollama, 
                     // switch to the provider default (null).
                     
                     // However, we don't know the active provider here easily without injecting config service.
                     // But we can just fix the specific known issue:
                     if (request.ModelName == "llama3:8b" || request.ModelName == "llama3-8b-8192")
                     {
                         // Check if we are likely targeting Groq (e.g. by checking if Groq is active or just safe mapping)
                         // Since "llama3:8b" works for Ollama, we shouldn't break it.
                         // But "llama3-8b-8192" is definitely deprecated.
                         if (request.ModelName == "llama3-8b-8192")
                         {
                             request.ModelName = "llama-3.1-8b-instant";
                         }
                     }
                }

                // Persist last-used model for provider-status badge
                if (!string.IsNullOrWhiteSpace(request.ModelName) && !string.IsNullOrWhiteSpace(providerKey))
                {
                    var modelToStore = request.ModelName;
                    if (providerKey == "groq" && string.Equals(modelToStore, "llama3:8b", StringComparison.OrdinalIgnoreCase))
                    {
                        modelToStore = "llama-3.1-8b-instant";
                    }
                    _providerConfig.SetModel(providerKey, modelToStore);
                }

                // PART 1: Batch generation (single LLM call)
                // If request.Question contains multiple questions, we extract and answer in one batch.
                var extractedQuestions = _promptBuilderService.ExtractCleanQuestions(request.Question);
                if (extractedQuestions.Count >= 2 && request.IsMotivationLetter == false)
                {
                    Console.WriteLine($"Extracted {extractedQuestions.Count} clean questions.");
                    Console.WriteLine("Using single batch LLM call.");

                    var batchPrompt = _promptBuilderService.BuildBatchPrompt(request, extractedQuestions);
                    var batchResponse = await _aiService.GenerateAsync(batchPrompt, request.ModelName);

                    var parsedAnswers = ParseNumberedAnswers(batchResponse, extractedQuestions.Count);
                    var answers = new List<object>(extractedQuestions.Count);

                    for (var i = 0; i < extractedQuestions.Count; i++)
                    {
                        var answerText = i < parsedAnswers.Count ? parsedAnswers[i] : string.Empty;
                        var formatted = _responseFormatterService.FormatResponse(answerText, request.CharacterLimit);
                        answers.Add(new { question = extractedQuestions[i], answer = formatted });
                    }

                    return Ok(new { success = true, answers });
                }

                // Single-question generation (backward compatible)
                var prompt = _promptBuilderService.BuildPrompt(request);
                var response = request.UseContextCache
                    ? await _aiService.GenerateWithContextAsync(prompt, "", true, request.ModelName)
                    : await _aiService.GenerateAsync(prompt, request.ModelName);

                var formattedResponse = _responseFormatterService.FormatResponse(response, request.CharacterLimit);

                return Ok(new
                {
                    success = true,
                    answers = new[] { new { question = request.Question, answer = formattedResponse } }
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
                return StatusCode(500, new { success = false, error = ex.Message });
            }
        }

        private static List<string> ParseNumberedAnswers(string modelOutput, int expectedCount)
        {
            if (string.IsNullOrWhiteSpace(modelOutput))
            {
                return new List<string>();
            }

            // Accept formats:
            // 1. Answer:
            // ...
            // 2. Answer:
            // ...
            // or
            // 1) Answer:
            // ...

            var results = new List<string>();

            var matches = System.Text.RegularExpressions.Regex.Matches(
                modelOutput,
                @"(?ms)^\s*(\d+)\s*[\.)]\s*Answer\s*:\s*(.*?)(?=^\s*\d+\s*[\.)]\s*Answer\s*:|\z)"
            );

            if (matches.Count > 0)
            {
                foreach (System.Text.RegularExpressions.Match match in matches)
                {
                    var content = match.Groups[2].Value.Trim();
                    results.Add(content);
                }
                return results;
            }

            // Fallback: split by numbered headings (without the word Answer)
            var fallbackMatches = System.Text.RegularExpressions.Regex.Matches(
                modelOutput,
                @"(?ms)^\s*(\d+)\s*[\.)]\s*(.*?)(?=^\s*\d+\s*[\.)]|\z)"
            );

            foreach (System.Text.RegularExpressions.Match match in fallbackMatches)
            {
                var content = match.Groups[2].Value.Trim();
                if (!string.IsNullOrWhiteSpace(content))
                {
                    results.Add(content);
                }
            }

            // If still nothing, return the whole output as first answer.
            if (results.Count == 0)
            {
                results.Add(modelOutput.Trim());
            }

            // Trim to expectedCount to avoid overrun.
            if (expectedCount > 0 && results.Count > expectedCount)
            {
                results = results.Take(expectedCount).ToList();
            }

            return results;
        }
    }
}
