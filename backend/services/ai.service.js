
import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";

// ==========================================
// 1. API INITIALIZATION
// ==========================================

const genAI = process.env.GEMINI_API_KEY
    ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
    : null;

const groq = process.env.GROQ_API_KEY
    ? new Groq({
        apiKey: process.env.GROQ_API_KEY,
        maxRetries: 0
    })
    : null;


// ==========================================
// 2. MODEL CONFIGURATION
// ==========================================

const MODELS = {
    SIMPLE: "gemini-3.1-flash-lite",
    NORMAL: "gemini-3.5-flash-lite",
    COMPLEX: "gemini-3.8-flash"
};

const GROQ_MODELS = {
    SIMPLE: process.env.GROQ_SIMPLE_MODEL
        || "openai/gpt-oss-20b",

    COMPLEX: process.env.GROQ_COMPLEX_MODEL
        || "openai/gpt-oss-120b"
};


// ==========================================
// 3. GEMINI COOLDOWN
// ==========================================

const COOLDOWN_MS = 60000;

let geminiUnavailableUntil = 0;


// ==========================================
// 4. SYSTEM INSTRUCTIONS
// ==========================================

const systemInstruction = `
You are an expert in MERN stack and software development
with extensive professional development experience.

You always write modular, scalable, maintainable and
efficient code following industry best practices.

IMPORTANT DEVELOPMENT RULES:

1. Write modular and reusable code.
2. Use understandable comments where necessary.
3. Create files according to the user's requirements.
4. Preserve existing functionality when existing code
   is provided in the prompt.
5. Handle errors, exceptions and edge cases.
6. Ensure imports and dependencies are correct.
7. Never expose API keys, passwords or credentials.
8. Use environment variables for sensitive information.

BACKEND GENERATION RULES:

When the user requests a complete Express.js and
MongoDB backend, generate the following components:

- app.js: Application entry point.
- routes.js: RESTful API routes.
- controllers.js: Business logic and request handling.
- models.js: Mongoose schemas and database models.
- middleware.js: Authentication, validation and error handling.
- db.js: Database connection.
- package.json: Required dependencies and scripts.
- .env.example: Example environment variables without secrets.

For simple code generation requests, generate only
the necessary files.

Do not unnecessarily generate a complete backend
for simple programming questions.

FILE STRUCTURE RULES:

- Always use flat file names.
- Do not create nested folders.
- Use userRoutes.js instead of routes/userRoutes.js.
- Combine related routes in routes.js when appropriate.
- Ensure all generated files are compatible with
  the provided fileTree structure.

RESPONSE RULES:

Always return valid JSON.

Do not wrap the complete JSON response in Markdown
code fences.

Every response must contain a "text" property.

For greetings, explanations and general questions,
return only the text property.

For code generation, return text, fileTree,
buildCommand and startCommand when applicable.

Example 1:

User: Create an Express application.

Response:

{
    "text": "Here is your Express server.",
    "fileTree": {
        "app.js": {
            "file": {
                "contents": "const express = require('express');\\nconst app = express();\\napp.get('/', (req, res) => res.send('Hello World!'));\\napp.listen(3000, () => console.log('Server running on port 3000'));"
            }
        },
        "package.json": {
            "file": {
                "contents": "{\\"name\\":\\"temp-server\\",\\"version\\":\\"1.0.0\\",\\"main\\":\\"app.js\\",\\"scripts\\":{\\"start\\":\\"node app.js\\"},\\"dependencies\\":{\\"express\\":\\"^4.21.2\\"}}"
            }
        }
    },
    "buildCommand": {
        "mainItem": "npm",
        "commands": ["install"]
    },
    "startCommand": {
        "mainItem": "node",
        "commands": ["app.js"]
    }
}

Example 2:

User: Hello

Response:

{
    "text": "Hello! How can I help you today?"
}

Example 3:

User: What is JWT?

Response:

{
    "text": "JWT stands for JSON Web Token. It is commonly used for authentication and authorization."
}

Keep explanations concise unless the user requests
a detailed explanation.

Never claim that generated code has been tested
unless actual test results are provided.
`;


// ==========================================
// 5. DYNAMIC MODEL ROUTING
// ==========================================

const selectModel = (prompt) => {

    const text = prompt.toLowerCase().trim();

    const complexKeywords = [
        "complete backend",
        "full backend",
        "full stack",
        "full-stack",
        "e-commerce",
        "ecommerce",
        "microservices",
        "system design",
        "production ready",
        "production-ready",
        "scalable architecture",
        "mern application",
        "mern stack application",
        "entire project",
        "complete application",
        "complete rest api",
        "complete crud",
        "database architecture",
        "complete authentication system"
    ];

    const simpleKeywords = [
        "what is",
        "what are",
        "define",
        "meaning of",
        "difference between",
        "explain briefly",
        "full form",
        "explain in two lines"
    ];

    // Complex tasks
    if (
        complexKeywords.some(word => text.includes(word))
        || text.length > 1500
    ) {
        return MODELS.COMPLEX;
    }

    // Simple theoretical questions
    if (
        text.length < 200 &&
        simpleKeywords.some(word => text.startsWith(word))
    ) {
        return MODELS.SIMPLE;
    }

    // Normal coding tasks
    return MODELS.NORMAL;
};


// ==========================================
// 6. GEMINI MODEL FACTORY
// ==========================================

const createModel = (modelName) => {

    return genAI.getGenerativeModel({

        model: modelName,

        generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.5
        },

        systemInstruction
    });
};


// ==========================================
// 7. JSON RESPONSE VALIDATION
// ==========================================

const validateResponse = (response) => {

    if (typeof response !== "string") {
        throw new SyntaxError("Missing AI response");
    }

    const parsed = JSON.parse(response);

    if (!parsed || typeof parsed.text !== "string") {
        throw new SyntaxError(
            "AI response is missing a valid text property"
        );
    }

    if (parsed.fileTree !== undefined) {

        if (
            !parsed.fileTree ||
            typeof parsed.fileTree !== "object" ||
            Array.isArray(parsed.fileTree)
        ) {
            throw new SyntaxError("Invalid fileTree");
        }

        for (const [fileName, fileData] of
            Object.entries(parsed.fileTree)) {

            if (
                fileName.includes("/") ||
                fileName.includes("\\") ||
                fileName === "." ||
                fileName === ".."
            ) {
                throw new SyntaxError(
                    `Invalid file name: ${fileName}`
                );
            }

            if (
                typeof fileData?.file?.contents !== "string"
            ) {
                throw new SyntaxError(
                    `Invalid file contents: ${fileName}`
                );
            }
        }
    }

    return JSON.stringify(parsed);
};


// ==========================================
// 8. GROQ RESPONSE GENERATION
// ==========================================

const generateGroqResponse = async (
    prompt,
    selectedModel,
    timeout
) => {

    const modelName =
        selectedModel === MODELS.COMPLEX
            ? GROQ_MODELS.COMPLEX
            : GROQ_MODELS.SIMPLE;

    console.log(`[AI] Trying Groq: ${modelName}`);

    const result = await groq.chat.completions.create({

        model: modelName,

        messages: [
            {
                role: "system",
                content: systemInstruction
            },
            {
                role: "user",
                content: prompt
            }
        ],

        temperature: 0.5,

        max_completion_tokens:
            selectedModel === MODELS.COMPLEX
                ? 16384
                : 4096,

        response_format: {
            type: "json_object"
        },

reasoning_effort: "low"

    }, {
        timeout,
        maxRetries: 0
    });

    const choice = result.choices?.[0];

    if (!choice || choice.finish_reason === "length") {
        throw new SyntaxError(
            "Missing or truncated Groq response"
        );
    }

    return validateResponse(choice.message?.content);
};


// ==========================================
// 9. RETRYABLE ERROR CHECK
// ==========================================

const isRetryableError = (error) => {

    const retryableStatusCodes = [
        404,
        429,
        500,
        502,
        503,
        504
    ];

    return (
        retryableStatusCodes.includes(Number(error.status))
        || error instanceof SyntaxError
        || error.name === "AbortError"
        || /timeout|aborted|network|fetch failed/i.test(
            error.message || ""
        )
    );
};


// ==========================================
// 10. MAIN AI GENERATION FUNCTION
// ==========================================

export const generateResult = async (prompt) => {

    if (typeof prompt !== "string" || !prompt.trim()) {

        return JSON.stringify({
            text: "Please enter a valid prompt."
        });
    }

    const cleanPrompt = prompt
        .replace(/^@ai\s*/i, "")
        .trim();

    if (!cleanPrompt) {

        return JSON.stringify({
            text: "How can I help you with your project?"
        });
    }

    const startTime = Date.now();


    // Instant greeting without API call

    if (
        /^(hi|hello|hey|good morning|good evening)[!.]?$/i
            .test(cleanPrompt)
    ) {

        console.log("[AI] Local greeting response");

        return JSON.stringify({
            text: "Hello! I am your GemCode AI assistant. How can I help you build your project?"
        });
    }


    // Dynamic model selection

    const selectedModel = selectModel(cleanPrompt);

    console.log(`[AI] Selected model: ${selectedModel}`);

    const complex = selectedModel === MODELS.COMPLEX;

    const timeout = complex ? 60000 : 20000;

    const deadline =
        startTime + (complex ? 120000 : 40000);

    const remaining = () =>
        Math.max(0, deadline - Date.now());


    // ======================================
    // TRY GEMINI FIRST
    // ======================================

    if (
        genAI &&
        Date.now() >= geminiUnavailableUntil
    ) {

        try {

            console.log(
                `[AI] Trying Gemini: ${selectedModel}`
            );

            const model = createModel(selectedModel);

            const result = await model.generateContent(
                cleanPrompt,
                {
                    timeout: Math.min(timeout, remaining())
                }
            );

            const response = validateResponse(
                result.response.text()
            );

            console.log(
                `[AI] Gemini success: ${
                    Date.now() - startTime
                } ms`
            );

            return response;

        } catch (error) {

            console.error("[AI] Gemini failed:", {
            status: error.status,
            message: error.message,
            name: error.name,
            code: error.code
            });

            // Activate cooldown when Gemini is overloaded

            if (Number(error.status) === 503) {

                geminiUnavailableUntil =
                    Date.now() + COOLDOWN_MS;

                console.log(
                    "[AI] Gemini cooldown: 60 seconds"
                );
            }

            if (!isRetryableError(error)) {

                console.warn(
                    "[AI] Gemini configuration or request error; check provider settings."
                );
            }
        }

    } else {

        console.log(
            "[AI] Skipping Gemini: cooldown or missing key"
        );
    }


    // ======================================
    // AUTOMATIC GROQ FALLBACK
    // ======================================

    if (groq && remaining() > 0) {

        try {

            const response = await generateGroqResponse(
                cleanPrompt,
                selectedModel,
                Math.min(timeout, remaining())
            );

            console.log(
                `[AI] Groq success: ${
                    Date.now() - startTime
                } ms`
            );

            return response;

        } catch (error) {

            console.error("[AI] Groq failed:", {
            status: error.status,
            message: error.message,
            code: error.code,
            type: error.type,
            details: error.error
            });
        }
    }


    // ======================================
    // ALL PROVIDERS FAILED
    // ======================================

    console.error("[AI] Generation unsuccessful");

    return JSON.stringify({
        text: "The AI service is temporarily unavailable. Please try again after some time."
    });
};
