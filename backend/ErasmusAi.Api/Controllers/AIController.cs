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

        public AIController(
            AIService aiService, 
            PromptBuilderService promptBuilderService,
            ResponseFormatterService responseFormatterService)
        {
            _aiService = aiService;
            _promptBuilderService = promptBuilderService;
            _responseFormatterService = responseFormatterService;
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

        [HttpPost("generate")]
        public async Task<IActionResult> Generate([FromBody] AnswerGenerationRequest request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var prompt = _promptBuilderService.BuildPrompt(request);
                var rawResponse = await _aiService.GenerateAsync(prompt);
                var formattedResponse = _responseFormatterService.FormatResponse(rawResponse, request.CharacterLimit);
                
                return Ok(formattedResponse);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }
    }
}
