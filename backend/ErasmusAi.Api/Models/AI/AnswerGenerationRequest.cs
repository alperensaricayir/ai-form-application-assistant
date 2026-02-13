using System.ComponentModel.DataAnnotations;

namespace ErasmusAi.Api.Models.AI
{
    public class AnswerGenerationRequest
    {
        [Required(ErrorMessage = "CV Content is required.")]
        public string? CVContent { get; set; }

        public string? ApplicationType { get; set; }

        public string? ProgramTopic { get; set; }

        [Required(ErrorMessage = "Question is required.")]
        public string? Question { get; set; }

        public string? QuestionCategory { get; set; }
        public string? AdditionalNotes { get; set; }

        [Range(1, int.MaxValue, ErrorMessage = "Character limit must be greater than 0.")]
        public int? CharacterLimit { get; set; }

        public string? LanguageLevel { get; set; }
    }
}
