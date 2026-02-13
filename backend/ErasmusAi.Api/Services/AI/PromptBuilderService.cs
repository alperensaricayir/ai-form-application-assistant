using ErasmusAi.Api.Models.AI;
using System.Text;

namespace ErasmusAi.Api.Services.AI
{
    public class PromptBuilderService
    {
        public string BuildPrompt(AnswerGenerationRequest request)
        {
            var sb = new StringBuilder();

            // Null Safety
            var cvContent = request.CVContent ?? string.Empty;
            var applicationType = request.ApplicationType ?? string.Empty;
            var programTopic = request.ProgramTopic ?? string.Empty;
            var question = request.Question ?? string.Empty;
            var additionalNotes = request.AdditionalNotes ?? string.Empty;
            var languageLevelInput = request.LanguageLevel ?? string.Empty;
            var questionCategory = request.QuestionCategory ?? string.Empty;

            // Role Definition
            sb.AppendLine("You are a professional applicant applying for an international mobility program (like Erasmus+, Exchange, or Internship).");
            sb.AppendLine("Your task is to write a high-quality, professional, and convincing answer to a specific application question based on my CV and the program details.");
            sb.AppendLine();

            // Context: Application & Program
            sb.AppendLine("==========================================");
            sb.AppendLine("               CONTEXT");
            sb.AppendLine("==========================================");
            
            // Fallback for Application Type
            var appType = !string.IsNullOrWhiteSpace(applicationType) 
                ? applicationType 
                : "international mobility or training program";
            
            // Fallback for Program Topic
            var topic = !string.IsNullOrWhiteSpace(programTopic) 
                ? programTopic 
                : "the selected program";

            // Fallback for Language Level (Infer from CV)
            string languageLevel = "Write in clear and simple English";
            if (!string.IsNullOrWhiteSpace(languageLevelInput))
            {
                languageLevel = languageLevelInput;
            }
            else if (!string.IsNullOrWhiteSpace(cvContent))
            {
                if (cvContent.Contains("B2") || cvContent.Contains("C1") || cvContent.Contains("C2"))
                {
                    languageLevel = "Write in professional English";
                }
                else if (cvContent.Contains("B1"))
                {
                    languageLevel = "Write in intermediate English";
                }
            }

            sb.AppendLine($"- **Application Type:** {appType}");
            sb.AppendLine($"- **Program Topic:** {topic}");
            sb.AppendLine($"- **Language Level:** {languageLevel}");
            sb.AppendLine();

            // Context: The Question
            sb.AppendLine("==========================================");
            sb.AppendLine("             THE QUESTION");
            sb.AppendLine("==========================================");
            if (!string.IsNullOrWhiteSpace(questionCategory))
            {
                sb.AppendLine($"**Category:** {questionCategory}");
            }
            sb.AppendLine($"**Question:** {question}");
            sb.AppendLine();

            // Context: The Applicant (CV)
            sb.AppendLine("==========================================");
            sb.AppendLine("          APPLICANT PROFILE (CV)");
            sb.AppendLine("==========================================");
            sb.AppendLine(cvContent);
            sb.AppendLine();

            // Constraints & Instructions
            sb.AppendLine("==========================================");
            sb.AppendLine("             INSTRUCTIONS");
            sb.AppendLine("==========================================");
            sb.AppendLine("1. **Relevance:** Use specific details from the CV that relate directly to the question and program topic.");
            sb.AppendLine("2. **Tone:** Professional, enthusiastic, and confident.");
            sb.AppendLine("3. **Structure:** Clear, coherent, and well-structured paragraphs.");
            sb.AppendLine("4. **Specificity:** Avoid generic statements like 'I am a hard worker'. Instead, provide evidence from the CV.");
            sb.AppendLine("5. **Factuality:** Do NOT hallucinate facts. Only use information provided in the CV or reasonable inferences.");
            
            if (request.CharacterLimit.HasValue)
            {
                sb.AppendLine($"6. **Length:** STRICTLY limit your answer to approximately {request.CharacterLimit.Value} characters.");
            }
            
            if (!string.IsNullOrWhiteSpace(additionalNotes))
            {
                sb.AppendLine($"7. **Additional Notes:** {additionalNotes}");
            }

            sb.AppendLine();
            sb.AppendLine("==========================================");
            sb.AppendLine("            YOUR ANSWER:");
            sb.AppendLine("==========================================");

            return sb.ToString();
        }
    }
}
