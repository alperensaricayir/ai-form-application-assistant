import React, { useState, useEffect } from 'react';
import { generateAnswer, apiTest, localLlmTest } from '../api/ai';
import { analyzeForm, analyzeProject } from '../api/analysis';
import { AnswerGenerationRequest } from '../types/ai';
import { usePdfTextExtractor } from '../hooks/usePdfTextExtractor';
import { splitQuestions } from '../utils/splitQuestions';
import { QuestionCard } from '../components/QuestionCard';
import { exportTextAsPdf } from '../utils/exportPdf';
import useDarkMode from '../hooks/useDarkMode';
import { parseQuickModeInput } from '../utils/quickModeParser';

interface GeneratedQuestion {
    id: string;
    question: string;
    answer: string | null;
    loading: boolean;
    error: string | null;
    usedFallback?: boolean; // Track if fallback was used
}

const DEFAULT_CV = `Alperen Sarıçayır  
Passport: Turkish Special Passport  Date of birth: 17/12/2003 Phone number:  
(+90) 5076152645 (Mobile)  Email address: alperensaricayir@gmail.com  LinkedIn:  
https://www.linkedin.com/in/alperensaricayir   
ERASMUS+ EUROPEAN SOLIDARITY CORPS VOLUNTEER – FUNDACIÓN CONDADO DE TABOADA –  
11/11/2025 – 30/12/2025 – CAMBADOS, GALICIA, SPAIN  
Supporting community based and youth related activities in a multicultural environment. 
Participating in non formal education activities focused on social inclusion. 
Improving English and basic Spanish language skills through daily communication. 
Developing intercultural awareness by working with people from different backgrounds. 
Supporting teamwork, communication and basic digital tasks when needed. 
C# & .NET CORE DEVELOPER STUDENT INTERNSHIP – ACUNMEDYA AKADEMİ – 01/01/2025 – 25/03/2025  
ISTANBUL, TURKEY  
Learning and applying fundamental programming concepts using C# and .NET Core. 
Developing console and web applications with C# and implementing object-oriented programming (OOP) 
principles. 
Working with SQL databases and integrating them into .NET applications. 
Understanding and applying SOLID principles in software development. 
Creating APIs using ASP.NET Core and MVC architecture. 
Collaborating with other interns on software development projects. 
Debugging and troubleshooting applications to improve functionality and performance. 
Participating in workshops and technical discussions to enhance programming skills. 
LOGO NEXT GENERATION YOUTH DEVELOPMENT PROGRAM – LOGO YAZILIM SAN. TIC. A.Ş. (LOGO 
SOFTWARE INDUSTRY AND TRADE LIMITED COMPANY) – 25/07/2025 – Current – ISTANBUL, TURKEY  
NextGeneration is a development program created by Logo Yazılım (Logo Software) to support the 
sustainability of its partner ecosystem. The program is specifically designed for second generation young 
representatives of Logo partners aged between 20 and 26, aiming to better prepare them to take over their 
companies and lead them into the future. The estimated duration of the program is eight months. 
16/09/2025 – CURRENT Eskişehir, Turkey  
THIRD YEAR STUDENT, BACHELOR'S DEGREE OF MANAGEMENT INFORMATION 
SYSTEMS Anadolu University  
Website https://www.anadolu.edu.tr   
Field of studyDatabase and network design and administration , Software and applications development and 
analysis  
WORK EXPERIENCE 
EDUCATION AND TRAINING 
1 / 2 
28/08/2023 – 15/09/2025 Antalya, Turkey  
COMPUTER PROGRAMMING, ASSOCIATE'S DEGREE (GRADUATED) Akdeniz Üniversitesi  
Website https://www.akdeniz.edu.tr/  
Level in EQF EQF level 5  
31/08/2025 – CURRENT Istanbul, Turkey  
TOURISM MANAGEMENT %100 SCHOLARSHIP (BACHELOR'S DEGREE) Istanbul Nişantaşı 
University  
Website https://www.nisantasi.edu.tr  
LANGUAGE SKILLS  
Level in EQF EQF level 6  
Other language(s):   
UNDERSTANDING 
Listening 
Reading 
SPEAKING 
Spoken 
production 
ENGLISH  
B1 
B1 
B1 
Levels: A1 and A2: Basic user; B1 and B2: Independent user; C1 and C2: Proficient user  
Spoken 
interaction 
WRITING 
B1 
B1 
2 / 2`;

const MOTIVATION_LETTER_PROMPT = "Write a comprehensive and professional motivation letter for this application. Structure it with a formal introduction, body paragraphs highlighting relevant experience and skills from my CV, and a strong conclusion expressing enthusiasm. Address it to the Selection Committee.";

const GeneratePage: React.FC = () => {
    // PDF Extraction Hook
    const { text: pdfText, loading: pdfLoading, error: pdfError, extract: extractPdf } = usePdfTextExtractor();
    
    // Dark Mode Hook
    const { theme, toggleTheme } = useDarkMode();

    // Mode State
    const [mode, setMode] = useState<'structured' | 'quick'>('structured');
    const [quickInputText, setQuickInputText] = useState('');

    // Form State
    const [cvContent, setCvContent] = useState(() => {
        const savedCv = localStorage.getItem('erasmus_ai_cv_content');
        return savedCv || DEFAULT_CV;
    });
    const [cvInputType, setCvInputType] = useState<'text' | 'pdf'>('text');
    const [applicationType, setApplicationType] = useState('');
    const [programTopic, setProgramTopic] = useState('');
    const [fullQuestionText, setFullQuestionText] = useState('');
    const [languageLevel, setLanguageLevel] = useState('A2 English'); // Default value
    const [characterLimit, setCharacterLimit] = useState<number | undefined>(undefined);
    const [additionalNotes, setAdditionalNotes] = useState('');

    // Auto-fill Input States
    const [fullFormText, setFullFormText] = useState('');
    const [projectInfoText, setProjectInfoText] = useState('');
    
    // Loading States for Analysis
    const [analyzingForm, setAnalyzingForm] = useState(false);
    const [analyzingProject, setAnalyzingProject] = useState(false);
    const [analysisError, setAnalysisError] = useState<string | null>(null);

    // Questions State
    const [questions, setQuestions] = useState<GeneratedQuestion[]>([]);
    
    // Bulk Generation State
    const [isBulkGenerating, setIsBulkGenerating] = useState(false);
    const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number } | null>(null);

    // Motivation Letter State
    const [motivationLetter, setMotivationLetter] = useState<string | null>(null);
    const [motivationLoading, setMotivationLoading] = useState(false);
    const [motivationError, setMotivationError] = useState<string | null>(null);
    const [motivationCopied, setMotivationCopied] = useState(false);

    // Utility Bar State
    const [apiTestStatus, setApiTestStatus] = useState<{ loading: boolean; success: boolean | null; message: string | null }>({ loading: false, success: null, message: null });
    const [llmTestStatus, setLlmTestStatus] = useState<{ loading: boolean; success: boolean | null; message: string | null }>({ loading: false, success: null, message: null });

    // Effect to persist CV content to localStorage
    useEffect(() => {
        localStorage.setItem('erasmus_ai_cv_content', cvContent);
    }, [cvContent]);

    // Effect to update CV content when PDF text is extracted
    useEffect(() => {
        if (pdfText) {
            setCvContent(pdfText);
        }
    }, [pdfText]);

    const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            await extractPdf(file);
        }
    };

    const handleSplitQuestions = () => {
        if (!fullQuestionText.trim()) return;
        
        const split = splitQuestions(fullQuestionText);
        setQuestions(split.map((q, index) => ({
            id: `q-${index}-${Date.now()}`,
            question: q,
            answer: null,
            loading: false,
            error: null
        })));
    };

    const handleAutoFillForm = async () => {
        if (!fullFormText.trim()) return;

        setAnalyzingForm(true);
        setAnalysisError(null);

        try {
            const result = await analyzeForm({ formText: fullFormText });
            
            if (result.applicationType) setApplicationType(result.applicationType);
            if (result.programTopic) setProgramTopic(result.programTopic);
            if (result.suggestedNotes) {
                setAdditionalNotes(prev => prev ? `${prev}\n\n${result.suggestedNotes}` : result.suggestedNotes);
            }
        } catch (err: any) {
            setAnalysisError(err.message || 'Failed to analyze form');
        } finally {
            setAnalyzingForm(false);
        }
    };

    const handleAutoFillProject = async () => {
        if (!projectInfoText.trim()) return;

        setAnalyzingProject(true);
        setAnalysisError(null);

        try {
            const result = await analyzeProject({ projectText: projectInfoText });
            
            if (result.applicationType) setApplicationType(result.applicationType);
            if (result.programTopic) setProgramTopic(result.programTopic);
        } catch (err: any) {
            setAnalysisError(err.message || 'Failed to analyze project info');
        } finally {
            setAnalyzingProject(false);
        }
    };

    const generateSingleQuestion = async (question: GeneratedQuestion) => {
        setQuestions(prev => prev.map(q => 
            q.id === question.id ? { ...q, loading: true, error: null } : q
        ));

        // Check if fallback is needed
        const isFallback = !applicationType || !programTopic;

        const requestData: AnswerGenerationRequest = {
            cvContent,
            applicationType: applicationType, // Backend handles empty string as fallback
            programTopic: programTopic,       // Backend handles empty string as fallback
            question: question.question,
            languageLevel,
            characterLimit: characterLimit || undefined,
            additionalNotes: additionalNotes || undefined
        };

        try {
            const answer = await generateAnswer(requestData);
            setQuestions(prev => prev.map(q => 
                q.id === question.id ? { ...q, answer, loading: false, usedFallback: isFallback } : q
            ));
        } catch (err: any) {
            setQuestions(prev => prev.map(q => 
                q.id === question.id ? { ...q, error: err.message || 'Failed to generate', loading: false } : q
            ));
        }
    };

    const handleGenerateAnswer = async (questionId: string) => {
        const questionItem = questions.find(q => q.id === questionId);
        if (!questionItem) return;

        // Validation for missing application type or program topic is REMOVED
        // We now allow fallback generation
        
        await generateSingleQuestion(questionItem);
    };

    const handleBulkGenerate = async () => {
        if (questions.length === 0) return;
        if (!cvContent) {
            alert('Please provide CV content first.');
            return;
        }
        // Removed strict validation for applicationType and programTopic
        // Allowed fallback execution

        setIsBulkGenerating(true);
        setBulkProgress({ current: 0, total: questions.length });

        for (let i = 0; i < questions.length; i++) {
            const question = questions[i];
            
            if (question.answer) {
                setBulkProgress(prev => prev ? { ...prev, current: i + 1 } : null);
                continue;
            }

            await generateSingleQuestion(question);
            setBulkProgress(prev => prev ? { ...prev, current: i + 1 } : null);
        }

        setIsBulkGenerating(false);
        setBulkProgress(null);
    };

    const handleQuickGenerate = async () => {
        if (!quickInputText.trim()) return;
        
        // 1. Parse
        const { questions: parsedQuestions, applicationType: parsedType, programTopic: parsedTopic } = parseQuickModeInput(quickInputText);
        
        // 2. Update State
        setCvContent(quickInputText);
        if (parsedType) setApplicationType(parsedType);
        if (parsedTopic) setProgramTopic(parsedTopic);
        
        // 3. Set Questions
        const newQuestions = parsedQuestions.map((q, index) => ({
            id: `q-${index}-${Date.now()}`,
            question: q,
            answer: null,
            loading: false,
            error: null
        }));
        setQuestions(newQuestions);

        // 4. Generate
        setIsBulkGenerating(true);
        setBulkProgress({ current: 0, total: newQuestions.length });

        for (let i = 0; i < newQuestions.length; i++) {
            const questionObj = newQuestions[i];
            
            // Set loading for this question
            setQuestions(prev => prev.map(q => q.id === questionObj.id ? { ...q, loading: true } : q));

            try {
                const requestData: AnswerGenerationRequest = {
                    cvContent: quickInputText,
                    applicationType: parsedType || 'General Application',
                    programTopic: parsedTopic || 'General Topic',
                    question: questionObj.question,
                    languageLevel,
                    characterLimit: characterLimit || undefined,
                    additionalNotes: undefined
                };

                const answer = await generateAnswer(requestData);
                
                setQuestions(prev => prev.map(q => q.id === questionObj.id ? { ...q, answer, loading: false } : q));
            } catch (err: any) {
                setQuestions(prev => prev.map(q => q.id === questionObj.id ? { ...q, error: err.message || 'Failed', loading: false } : q));
            }
            
            setBulkProgress({ current: i + 1, total: newQuestions.length });
        }

        setIsBulkGenerating(false);
        setBulkProgress(null);
    };

    const handleApiTest = async () => {
        setApiTestStatus({ loading: true, success: null, message: null });
        try {
            await apiTest();
            setApiTestStatus({ loading: false, success: true, message: 'Backend OK' });
        } catch (err: any) {
            setApiTestStatus({ loading: false, success: false, message: 'Failed' });
            console.error(err);
        }
    };

    const handleLlmTest = async () => {
        setLlmTestStatus({ loading: true, success: null, message: null });
        try {
            await localLlmTest('Hello');
            setLlmTestStatus({ loading: false, success: true, message: 'LLM OK' });
        } catch (err: any) {
            setLlmTestStatus({ loading: false, success: false, message: 'Failed' });
            console.error(err);
        }
    };

    const handleCopyAnswer = (text: string | null) => {
        if (text) {
            navigator.clipboard.writeText(text);
        }
    };

    const handleCopyAllAnswers = () => {
        const allText = questions
            .filter(q => q.answer)
            .map((q, i) => `Question ${i + 1}:\n${q.question}\n\nAnswer:\n${q.answer}`)
            .join('\n\n-------------------\n\n');
        
        if (allText) {
            navigator.clipboard.writeText(allText);
            // You might want to show a temporary "Copied!" message here
        }
    };

    const handleGenerateMotivation = async () => {
        if (!cvContent) {
            alert('Please provide CV content first.');
            return;
        }
        // Removed strict validation for motivation letter too
        // Allowed fallback execution

        setMotivationLoading(true);
        setMotivationError(null);
        setMotivationLetter(null);

        const requestData: AnswerGenerationRequest = {
            cvContent,
            applicationType: applicationType, // Backend handles fallback
            programTopic: programTopic,       // Backend handles fallback
            question: MOTIVATION_LETTER_PROMPT,
            languageLevel,
            characterLimit: undefined, // Usually motivation letters are longer
            additionalNotes: additionalNotes || undefined
        };

        try {
            const result = await generateAnswer(requestData);
            setMotivationLetter(result);
        } catch (err: any) {
            setMotivationError(err.message || 'Failed to generate motivation letter');
        } finally {
            setMotivationLoading(false);
        }
    };

    const handleCopyMotivation = () => {
        if (motivationLetter) {
            navigator.clipboard.writeText(motivationLetter);
            setMotivationCopied(true);
            setTimeout(() => setMotivationCopied(false), 1500);
        }
    };

    const handleExportMotivation = () => {
        if (motivationLetter) {
            const title = `${applicationType} - Motivation Letter`;
            exportTextAsPdf(title, motivationLetter);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
            <div className="max-w-4xl mx-auto space-y-8">
                {/* Utility Bar */}
                <div className="flex justify-end space-x-4">
                    <div className="flex items-center space-x-2">
                        <button
                            onClick={handleApiTest}
                            disabled={apiTestStatus.loading}
                            className={`px-3 py-1 text-xs font-medium rounded border transition-colors ${
                                apiTestStatus.success === true ? 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900 dark:text-green-200 dark:border-green-800' : 
                                apiTestStatus.success === false ? 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900 dark:text-red-200 dark:border-red-800' : 
                                'bg-white text-gray-600 border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700'
                            }`}
                        >
                            {apiTestStatus.loading ? 'Testing...' : 'API Test'}
                        </button>
                        {apiTestStatus.message && (
                             <span className={`text-xs ${apiTestStatus.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                {apiTestStatus.message}
                             </span>
                        )}
                    </div>
                    <div className="flex items-center space-x-2">
                        <button
                            onClick={handleLlmTest}
                            disabled={llmTestStatus.loading}
                            className={`px-3 py-1 text-xs font-medium rounded border transition-colors ${
                                llmTestStatus.success === true ? 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900 dark:text-green-200 dark:border-green-800' : 
                                llmTestStatus.success === false ? 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900 dark:text-red-200 dark:border-red-800' : 
                                'bg-white text-gray-600 border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700'
                            }`}
                        >
                             {llmTestStatus.loading ? 'Testing...' : 'Local LLM Test'}
                        </button>
                         {llmTestStatus.message && (
                             <span className={`text-xs ${llmTestStatus.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                                {llmTestStatus.message}
                             </span>
                        )}
                    </div>
                    
                    {/* Dark Mode Toggle */}
                    <button
                        onClick={toggleTheme}
                        className="p-2 rounded-full border bg-white border-gray-300 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-600 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                        title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
                    >
                        {theme === 'light' ? (
                            // Moon Icon (for Light Mode)
                            <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                            </svg>
                        ) : (
                            // Sun Icon (for Dark Mode)
                            <svg className="w-5 h-5 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                        )}
                    </button>
                </div>

                <div className="text-center">
                    <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Erasmus AI Assistant</h1>
                    <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Generate professional answers for your application forms.</p>
                </div>

                {/* Mode Toggle */}
                <div className="flex justify-center border-b border-gray-200 dark:border-gray-700">
                    <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                        <button
                            onClick={() => setMode('structured')}
                            className={`${
                                mode === 'structured'
                                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                            } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                        >
                            Structured Mode
                        </button>
                        <button
                            onClick={() => setMode('quick')}
                            className={`${
                                mode === 'quick'
                                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                            } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                        >
                            Quick Mode
                        </button>
                    </nav>
                </div>

                {/* Conditional Content */}
                {mode === 'structured' ? (
                    <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6 sm:p-8 space-y-8 transition-colors duration-200 animate-fadeIn">
                        {/* CV Section */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">CV Content</label>
                                <div className="flex space-x-4 text-sm">
                                    <button
                                        type="button"
                                        onClick={() => setCvInputType('text')}
                                        className={`font-medium ${cvInputType === 'text' ? 'text-indigo-600 dark:text-indigo-400 underline' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
                                    >
                                        Paste Text
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCvInputType('pdf')}
                                        className={`font-medium ${cvInputType === 'pdf' ? 'text-indigo-600 dark:text-indigo-400 underline' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
                                    >
                                        Upload PDF
                                    </button>
                                </div>
                            </div>

                            {cvInputType === 'text' ? (
                                <textarea
                                    rows={6}
                                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                    placeholder="Paste your CV content here..."
                                    value={cvContent}
                                    onChange={(e) => setCvContent(e.target.value)}
                                />
                            ) : (
                                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 dark:border-gray-600 border-dashed rounded-md">
                                    <div className="space-y-1 text-center">
                                        <svg className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                                            <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                        <div className="flex text-sm text-gray-600 dark:text-gray-400">
                                            <label htmlFor="file-upload" className="relative cursor-pointer bg-white dark:bg-gray-700 rounded-md font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-indigo-500">
                                                <span>Upload a PDF</span>
                                                <input id="file-upload" name="file-upload" type="file" accept=".pdf" className="sr-only" onChange={handlePdfUpload} />
                                            </label>
                                            <p className="pl-1">or drag and drop</p>
                                        </div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">PDF up to 10MB</p>
                                    </div>
                                </div>
                            )}

                            {pdfLoading && <p className="text-sm text-indigo-600 dark:text-indigo-400">Extracting text from PDF...</p>}
                            {pdfError && <p className="text-sm text-red-600 dark:text-red-400">{pdfError}</p>}
                        </div>

                        {/* Auto-Analysis Section */}
                        <div className="space-y-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white">Smart Auto-Fill</h3>
                            
                            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                                {/* Full Form Analysis */}
                                <div className="space-y-2">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Paste Full Application Form</label>
                                    <textarea
                                        rows={4}
                                        className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                        placeholder="Paste the full application form text here to auto-detect type and topic..."
                                        value={fullFormText}
                                        onChange={(e) => setFullFormText(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAutoFillForm}
                                        disabled={analyzingForm || !fullFormText}
                                        className={`w-full inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white ${analyzingForm || !fullFormText ? 'bg-indigo-400 dark:bg-indigo-500 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'}`}
                                    >
                                        {analyzingForm ? 'Analyzing...' : 'Auto Fill From Form'}
                                    </button>
                                </div>

                                {/* Project Info Analysis */}
                                <div className="space-y-2">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Company / Project Information</label>
                                    <textarea
                                        rows={4}
                                        className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                        placeholder="Paste company, internship or youth exchange project description here..."
                                        value={projectInfoText}
                                        onChange={(e) => setProjectInfoText(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAutoFillProject}
                                        disabled={analyzingProject || !projectInfoText}
                                        className={`w-full inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white ${analyzingProject || !projectInfoText ? 'bg-indigo-400 dark:bg-indigo-500 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'}`}
                                    >
                                        {analyzingProject ? 'Analyzing...' : 'Auto Fill From Project Info'}
                                    </button>
                                </div>
                            </div>

                            {analysisError && (
                            <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-400 p-4">
                                <p className="text-sm text-red-700 dark:text-red-400">{analysisError}</p>
                            </div>
                        )}
                        
                        {/* Soft Validation Warning */}
                        {(!applicationType || !programTopic) && (
                            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700 rounded-md p-3 animate-fadeIn">
                                <div className="flex">
                                    <div className="flex-shrink-0">
                                        <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                    <div className="ml-3">
                                        <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                                            Some fields are empty
                                        </h3>
                                        <div className="mt-2 text-sm text-yellow-700 dark:text-yellow-300">
                                            <p>
                                                We will generate answers using available information and intelligent fallbacks.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                        {/* Motivation Letter Section */}
                        <div className="space-y-6 pt-6 border-t border-gray-200 dark:border-gray-700">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-medium text-gray-900 dark:text-white">Motivation Letter</h3>
                            </div>
                            
                            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-6 border border-gray-200 dark:border-gray-600">
                                <div className="text-center">
                                    <button
                                        type="button"
                                        onClick={handleGenerateMotivation}
                                        disabled={motivationLoading || !cvContent || !applicationType || !programTopic}
                                        className={`inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white transition-all duration-200 ${motivationLoading || !cvContent || !applicationType || !programTopic ? 'bg-indigo-400 dark:bg-indigo-500 cursor-not-allowed' : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 dark:from-indigo-500 dark:to-purple-500 dark:hover:from-indigo-600 dark:hover:to-purple-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'}`}
                                    >
                                        {motivationLoading ? (
                                            <>
                                                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                </svg>
                                                Generating Letter...
                                            </>
                                        ) : 'Generate Motivation Letter'}
                                    </button>
                                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                        Uses your CV, Application Type, and Program Topic.
                                    </p>
                                </div>

                                {motivationError && (
                                    <div className="mt-4 bg-red-50 dark:bg-red-900/30 border-l-4 border-red-400 p-4 rounded-md">
                                        <p className="text-sm text-red-700 dark:text-red-400">{motivationError}</p>
                                    </div>
                                )}

                                {motivationLetter && (
                                    <div className="mt-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-600 shadow-sm overflow-hidden animate-fadeIn">
                                        <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center">
                                            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Generated Letter</h4>
                                            <div className="flex space-x-2">
                                                <button
                                                    onClick={handleCopyMotivation}
                                                    className={`inline-flex items-center px-3 py-1.5 border text-xs font-medium rounded shadow-sm transition-colors ${motivationCopied ? 'border-green-500 text-green-700 bg-green-50 dark:bg-green-900/50 dark:text-green-300 dark:border-green-700' : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-600'}`}
                                                >
                                                    {motivationCopied ? (
                                                        <>
                                                            <svg className="mr-1.5 h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                            </svg>
                                                            Copied!
                                                        </>
                                                    ) : (
                                                        <>
                                                            <svg className="mr-1.5 h-3.5 w-3.5 text-gray-500 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                                                            </svg>
                                                            Copy Text
                                                        </>
                                                    )}
                                                </button>
                                                <button
                                                    onClick={handleExportMotivation}
                                                    className="inline-flex items-center px-3 py-1.5 border border-gray-300 dark:border-gray-600 shadow-sm text-xs font-medium rounded text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                                                >
                                                    <svg className="mr-1.5 h-3.5 w-3.5 text-gray-500 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                    </svg>
                                                    Export PDF
                                                </button>
                                            </div>
                                        </div>
                                        <div className="p-6 prose prose-sm max-w-none text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed">
                                            {motivationLetter}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>


                        {/* Basic Info Grid */}
                        <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-2 pt-6 border-t border-gray-200 dark:border-gray-700">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Application Type</label>
                                <input
                                    type="text"
                                    className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                    placeholder="e.g. Erasmus+ Internship"
                                    value={applicationType}
                                    onChange={(e) => setApplicationType(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Program Topic</label>
                                <input
                                    type="text"
                                    className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                    placeholder="e.g. AI Research"
                                    value={programTopic}
                                    onChange={(e) => setProgramTopic(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Language Level</label>
                                <input
                                    type="text"
                                    className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                    placeholder="e.g. B2 English"
                                    value={languageLevel}
                                    onChange={(e) => setLanguageLevel(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Character Limit</label>
                                <input
                                    type="number"
                                    className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                    placeholder="Optional"
                                    value={characterLimit || ''}
                                    onChange={(e) => setCharacterLimit(e.target.value ? parseInt(e.target.value) : undefined)}
                                />
                            </div>

                             <div className="sm:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Additional Notes</label>
                                <textarea
                                    rows={2}
                                    className="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                    placeholder="Any specific points to emphasize..."
                                    value={additionalNotes}
                                    onChange={(e) => setAdditionalNotes(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Question Input Section */}
                        <div className="pt-6 border-t border-gray-200 dark:border-gray-700">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Application Questions (Paste Full Text)</label>
                            <div className="mt-1">
                                <textarea
                                    rows={4}
                                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                    placeholder="Paste the full list of questions here..."
                                    value={fullQuestionText}
                                    onChange={(e) => setFullQuestionText(e.target.value)}
                                />
                            </div>
                            <div className="mt-3 flex justify-end space-x-3">
                                 <button
                                    type="button"
                                    onClick={handleSplitQuestions}
                                    disabled={!fullQuestionText.trim()}
                                    className={`relative group inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white ${!fullQuestionText.trim() ? 'bg-indigo-300 dark:bg-indigo-500 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'}`}
                                >
                                    Split Questions
                                    {!fullQuestionText.trim() && (
                                        <div className="absolute bottom-full mb-2 hidden group-hover:block w-48 bg-gray-800 text-white text-xs rounded py-1 px-2">
                                            Please paste application form first.
                                        </div>
                                    )}
                                </button>
                            </div>
                            {questions.length > 0 && (
                                <p className="mt-2 text-sm text-green-600 dark:text-green-400 font-medium">
                                    {questions.length} questions detected.
                                </p>
                            )}
                        </div>
                    </div>
                ) : (
                    // Quick Mode Content
                    <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6 sm:p-8 space-y-8 transition-colors duration-200 animate-fadeIn">
                         <div className="space-y-4">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Paste Everything (CV + Form + Project Info + Notes)</label>
                            <textarea
                                rows={12}
                                className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm border p-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                                placeholder="Paste all available information here. We will automatically detect context and generate structured answers."
                                value={quickInputText}
                                onChange={(e) => setQuickInputText(e.target.value)}
                            />
                            
                            <div className="flex flex-col items-center space-y-2 pt-4">
                                <button
                                    onClick={handleQuickGenerate}
                                    disabled={isBulkGenerating || !quickInputText.trim()}
                                    title={!quickInputText.trim() ? "Please paste content first." : ""}
                                    className={`w-full sm:w-auto px-8 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white transition-all duration-200 transform hover:scale-105 ${isBulkGenerating || !quickInputText.trim() ? 'bg-indigo-400 dark:bg-indigo-500 cursor-not-allowed scale-100' : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 dark:from-indigo-500 dark:to-purple-500 dark:hover:from-indigo-600 dark:hover:to-purple-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'}`}
                                >
                                    {isBulkGenerating ? `Generating Answer ${bulkProgress?.current} of ${bulkProgress?.total}...` : 'Generate From Everything'}
                                </button>
                                <p className="text-xs text-gray-500 dark:text-gray-400">Quick Mode is ideal if you don’t want to manually fill fields.</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Bulk Generate Button (Only for Structured Mode) */}
                {mode === 'structured' && questions.length > 0 && (
                    <div className="flex flex-col items-center space-y-4 animate-fadeIn py-4">
                        <div className="flex space-x-4">
                            <button
                                onClick={handleBulkGenerate}
                                disabled={isBulkGenerating || !cvContent}
                                className={`relative group w-full sm:w-auto px-8 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white transition-all duration-200 transform hover:scale-105 ${isBulkGenerating || !cvContent ? 'bg-indigo-400 dark:bg-indigo-500 cursor-not-allowed scale-100' : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 dark:from-indigo-500 dark:to-purple-500 dark:hover:from-indigo-600 dark:hover:to-purple-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'}`}
                            >
                                {isBulkGenerating ? `Generating Answer ${bulkProgress?.current} of ${bulkProgress?.total}...` : 'Generate All Answers'}
                                {(!cvContent) && (
                                    <div className="absolute bottom-full mb-2 hidden group-hover:block w-64 bg-gray-800 text-white text-xs rounded py-1 px-2">
                                        Please provide CV content first.
                                    </div>
                                )}
                            </button>
                            
                            <button
                                onClick={handleCopyAllAnswers}
                                className="px-4 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-md shadow-sm font-medium transition-colors"
                            >
                                Copy All Answers
                            </button>
                        </div>
                    </div>
                )}

                {/* Questions List (Visible in Both Modes) */}
                <div className="space-y-6">
                    {questions.map((q, index) => (
                        <QuestionCard
                            key={q.id}
                            index={index}
                            question={q.question}
                            answer={q.answer}
                            loading={q.loading}
                            error={q.error}
                            onGenerate={() => handleGenerateAnswer(q.id)}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
};

export default GeneratePage;
