using ErasmusAi.Api.Models.AI;
using System.Linq;
using System.Text;

namespace ErasmusAi.Api.Services.AI
{
    public class PromptBuilderService
    {
        public List<string> ExtractCleanQuestions(string rawText)
        {
            if (string.IsNullOrWhiteSpace(rawText))
            {
                return new List<string>();
            }

            static string NormalizeKey(string s)
            {
                return string.Join(' ', s
                    .Trim()
                    .ToLowerInvariant()
                    .Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries));
            }

            static string StripPrefix(string line)
            {
                var trimmed = line.Trim();

                // Remove common list prefixes (1., 1), -, *, •)
                trimmed = System.Text.RegularExpressions.Regex.Replace(trimmed, @"^\s*(\d+\s*[\.)]|[-*•]+)\s+", "");
                return trimmed.Trim();
            }

            static int WordCount(string line)
            {
                return line.Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries).Length;
            }

            var bannedContains = new[]
            {
                "copyright",
                "instagram",
                "facebook",
                "tiktok",
                "linkedin",
                "search for",
                "anasayfa",
                "hakkımızda",
                "projeler",
                "info pack",
                "click the link",
                "ai prohibited",
                "please read carefully",
                "google forms"
            };

            bool IsBanned(string line)
            {
                var lower = line.ToLowerInvariant();
                return bannedContains.Any(b => lower.Contains(b));
            }

            var candidates = rawText
                .Replace("\r\n", "\n")
                .Replace('\r', '\n')
                .Split('\n', StringSplitOptions.RemoveEmptyEntries)
                .Select(l => StripPrefix(l))
                .Select(l => l.Trim())
                .Where(l => !string.IsNullOrWhiteSpace(l))
                .Where(l => l.Length <= 250)
                .Where(l => !IsBanned(l))
                .ToList();

            var results = new List<string>();
            var seen = new HashSet<string>();

            foreach (var line in candidates)
            {
                // Must end with '?' OR clearly request user input (mandatory fields with '*')
                var endsWithQuestion = line.EndsWith("?");
                var looksLikeField = line.Contains('*') || line.Contains(':');

                if (!endsWithQuestion && !looksLikeField)
                {
                    continue;
                }

                // Minimum words per requirement
                if (WordCount(line) < 5)
                {
                    continue;
                }

                var key = NormalizeKey(line);
                if (!seen.Add(key))
                {
                    continue;
                }

                results.Add(line);
            }

            return results;
        }

        private string CleanProjectInfo(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return string.Empty;

            var lines = text.Replace("\r\n", "\n").Split('\n');
            var uniqueLines = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var sb = new StringBuilder();

            var bannedPhrases = new[]
            {
                "copyright", "instagram", "facebook", "tiktok", "linkedin",
                "search for", "anasayfa", "hakkımızda", "projeler", "blog",
                "s.s.s", "gizlilik", "kullanım şartları", "ai platform",
                "blacklist", "info pack", "google formlar"
            };

            foreach (var line in lines)
            {
                var trimmed = line.Trim();
                
                // Rule: Remove lines longer than 300 characters
                if (trimmed.Length > 300) continue;

                // Rule: Remove duplicate lines
                if (!uniqueLines.Add(trimmed)) continue;

                // Rule: Remove lines containing banned phrases
                bool isBanned = false;
                foreach (var phrase in bannedPhrases)
                {
                    if (trimmed.IndexOf(phrase, StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        isBanned = true;
                        break;
                    }
                }
                if (isBanned) continue;

                // Rule: Remove navigation/footer/AI warnings (Heuristics)
                if (trimmed.StartsWith("©", StringComparison.OrdinalIgnoreCase)) continue;
                if (trimmed.Contains("All rights reserved", StringComparison.OrdinalIgnoreCase)) continue;
                if (trimmed.Contains("generative AI", StringComparison.OrdinalIgnoreCase) && trimmed.Contains("warning", StringComparison.OrdinalIgnoreCase)) continue;

                if (!string.IsNullOrWhiteSpace(trimmed))
                {
                    sb.AppendLine(trimmed);
                }
            }

            return sb.ToString();
        }

        public string BuildBatchPrompt(AnswerGenerationRequest request, IReadOnlyList<string> questions)
        {
            var cvContent = request.CVContent ?? string.Empty;
            var applicationType = request.ApplicationType ?? string.Empty;
            var programTopic = request.ProgramTopic ?? string.Empty;
            var additionalNotes = request.AdditionalNotes ?? string.Empty;
            var languageLevelInput = request.LanguageLevel ?? string.Empty;
            var applicationContent = request.ApplicationContent ?? string.Empty;

            // FEATURE: Text Trimmer Mode
            if (request.EnableTextTrimmer)
            {
                // Rule: Limit programTopic to max 800 characters
                if (programTopic.Length > 800)
                {
                    programTopic = programTopic.Substring(0, 800) + "...";
                }

                // Rule: Clean Application Content
                applicationContent = CleanProjectInfo(applicationContent);
            }

            string BuildInternal(string appContentToUse)
            {
                var sb = new StringBuilder();

                sb.AppendLine("You are a professional applicant. Answer application form questions using ONLY the provided context.");
                sb.AppendLine("DO NOT add any commentary or extra sections.");
                sb.AppendLine();
                sb.AppendLine("OUTPUT FORMAT (strict):");
                sb.AppendLine("1. Answer:");
                sb.AppendLine("...");
                sb.AppendLine("2. Answer:");
                sb.AppendLine("...");
                sb.AppendLine("(Continue until the last question. No extra text.)");
                sb.AppendLine();

                var appType = !string.IsNullOrWhiteSpace(applicationType)
                    ? applicationType
                    : "international mobility or training program";

                var topic = !string.IsNullOrWhiteSpace(programTopic)
                    ? programTopic
                    : "the selected program";

                var languageLevel = !string.IsNullOrWhiteSpace(languageLevelInput)
                    ? languageLevelInput
                    : "Write in clear and simple English";

                sb.AppendLine("CONTEXT:");
                sb.AppendLine($"- Application Type: {appType}");
                sb.AppendLine($"- Program Topic: {topic}");
                sb.AppendLine($"- Language Level: {languageLevel}");
                sb.AppendLine();

                if (!string.IsNullOrWhiteSpace(appContentToUse))
                {
                    sb.AppendLine("PROJECT / APPLICATION INFO:");
                    sb.AppendLine(appContentToUse);
                    sb.AppendLine();
                }

                sb.AppendLine("APPLICANT CV:");
                sb.AppendLine(cvContent);
                sb.AppendLine();

                if (!string.IsNullOrWhiteSpace(additionalNotes))
                {
                    sb.AppendLine("ADDITIONAL NOTES:");
                    sb.AppendLine(additionalNotes);
                    sb.AppendLine();
                }

                sb.AppendLine("QUESTIONS:");
                for (var i = 0; i < questions.Count; i++)
                {
                    sb.AppendLine($"{i + 1}. {questions[i]}");
                }
                sb.AppendLine();
                sb.AppendLine("ANSWERS:");

                return sb.ToString();
            }

            var finalPrompt = BuildInternal(applicationContent);

            // FEATURE: Hard Length Guard
            if (request.EnableTextTrimmer && finalPrompt.Length > 12000)
            {
                // Calculate how much to cut
                int excess = finalPrompt.Length - 12000;
                int currentAppContentLen = applicationContent.Length;
                
                // We truncate ONLY the project info section
                int newLength = Math.Max(0, currentAppContentLen - excess - 100); // -100 safety buffer
                
                var truncatedAppContent = newLength > 0 
                    ? applicationContent.Substring(0, newLength) + "\n[...Truncated...]" 
                    : "[Project Info Truncated due to length limit]";

                finalPrompt = BuildInternal(truncatedAppContent);
            }

            // FEATURE: Token Size Logging
            if (request.EnableTextTrimmer)
            {
                Console.WriteLine($"Estimated prompt size: {finalPrompt.Length / 4} tokens");
            }

            return finalPrompt;
        }

        public string BuildPrompt(AnswerGenerationRequest request)
        {
            var sb = new StringBuilder();

            // Check if this is Application Mode (indicated by presence of ApplicationContent)
            if (!string.IsNullOrWhiteSpace(request.ApplicationContent))
            {
                return BuildApplicationModePrompt(request);
            }

            // ... Existing logic for Structured/Quick Mode ...
            
            // Null Safety
            var cvContent = request.CVContent ?? string.Empty;
            var applicationType = request.ApplicationType ?? string.Empty;
            var programTopic = request.ProgramTopic ?? string.Empty;
            var question = request.Question ?? string.Empty;
            var additionalNotes = request.AdditionalNotes ?? string.Empty;
            var languageLevelInput = request.LanguageLevel ?? string.Empty;
            var questionCategory = request.QuestionCategory ?? string.Empty;

            // Prevent empty prompts
            if (string.IsNullOrWhiteSpace(cvContent) && string.IsNullOrWhiteSpace(question))
            {
                return "Please provide CV content and a question.";
            }

            // Role Definition
            sb.AppendLine("You are a professional applicant applying for an international mobility program (like Erasmus+, Exchange, or Internship).");
            sb.AppendLine("Your task is to write a high-quality, professional, and convincing answer to a specific application question based on my CV and the program details.");
            sb.AppendLine("Question handling rules:");
            sb.AppendLine("- Treat ONLY explicit form questions as questions.");
            sb.AppendLine("- Only include lines ending with '?' and containing at least 5 words.");
            sb.AppendLine("- Ignore lines containing: 'Info Pack', 'Click the link', 'AI prohibited', 'Please read carefully', 'Google Forms'.");
            sb.AppendLine("- Ignore navigation text, legal text, website footer, duplicated content, bilingual duplicates, and generic instructions.");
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

        private string BuildApplicationModePrompt(AnswerGenerationRequest request)
        {
            var cvContent = request.CVContent ?? string.Empty;
            var appContent = request.ApplicationContent ?? string.Empty;
            var notes = request.AdditionalNotes ?? string.Empty;

            // FEATURE: Text Trimmer Mode for Application Mode
            if (request.EnableTextTrimmer)
            {
                // Rule: Clean Application Content
                appContent = CleanProjectInfo(appContent);
            }

            string BuildInternal(string appContentToUse)
            {
                var sb = new StringBuilder();
                sb.AppendLine("You are a professional applicant applying for an international mobility program, internship, or job.");
                
                if (request.IsMotivationLetter)
                {
                    sb.AppendLine("Your task is to write a highly professional, structured, and convincing Motivation Letter.");
                }
                else
                {
                    sb.AppendLine("Your task is to answer the specific application questions based on the provided profile and project details.");
                }
                sb.AppendLine();

                sb.AppendLine("==========================================");
                sb.AppendLine("               CV SECTION");
                sb.AppendLine("==========================================");
                sb.AppendLine(cvContent);
                sb.AppendLine();

                sb.AppendLine("==========================================");
                sb.AppendLine("           APPLICATION SECTION");
                sb.AppendLine("==========================================");
                sb.AppendLine(appContentToUse);
                sb.AppendLine();

                if (!string.IsNullOrWhiteSpace(notes))
                {
                    sb.AppendLine("==========================================");
                    sb.AppendLine("                 NOTES");
                    sb.AppendLine("==========================================");
                    sb.AppendLine(notes);
                    sb.AppendLine();
                }

                sb.AppendLine("==========================================");
                sb.AppendLine("             INSTRUCTIONS");
                sb.AppendLine("==========================================");
                
                if (request.IsMotivationLetter)
                {
                    sb.AppendLine("1. **Structure:** Introduction, Body Paragraphs (Experience, Skills, Alignment), Conclusion.");
                    sb.AppendLine("2. **Tone:** Enthusiastic, professional, and polite.");
                    sb.AppendLine("3. **Alignment:** Explicitly connect the applicant's CV details to the Application/Project details.");
                    sb.AppendLine("4. **No Hallucination:** Do not invent facts not present in the CV.");
                }
                else
                {
                    if (!string.IsNullOrWhiteSpace(request.Question))
                    {
                        sb.AppendLine($"**Specific Question to Answer:** {request.Question}");
                        sb.AppendLine("1. Answer ONLY this question.");
                        sb.AppendLine("2. Use the CV and Application info to provide evidence.");
                    }
                    else
                    {
                        sb.AppendLine("1. Identify the key questions or requirements in the Application Section.");
                        sb.AppendLine("2. Provide structured answers or a comprehensive application text.");
                    }
                }

                sb.AppendLine();
                sb.AppendLine("==========================================");
                sb.AppendLine("            YOUR RESPONSE:");
                sb.AppendLine("==========================================");

                return sb.ToString();
            }

            var finalPrompt = BuildInternal(appContent);

            // FEATURE: Hard Length Guard
            if (request.EnableTextTrimmer && finalPrompt.Length > 12000)
            {
                // Calculate how much to cut
                int excess = finalPrompt.Length - 12000;
                int currentAppContentLen = appContent.Length;
                
                // We truncate ONLY the project info section
                int newLength = Math.Max(0, currentAppContentLen - excess - 100); // -100 safety buffer
                
                var truncatedAppContent = newLength > 0 
                    ? appContent.Substring(0, newLength) + "\n[...Truncated...]" 
                    : "[Project Info Truncated due to length limit]";

                finalPrompt = BuildInternal(truncatedAppContent);
            }

            // FEATURE: Token Size Logging
            if (request.EnableTextTrimmer)
            {
                Console.WriteLine($"Estimated prompt size: {finalPrompt.Length / 4} tokens");
            }

            return finalPrompt;
        }
    }
}
