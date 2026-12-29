module.exports = {
  baseURL:
    process.env.CHATBOT_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    "https://api.groq.com/openai/v1",
  apiKey:
    process.env.CHATBOT_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.GROQ_API_KEY ||
    "",
  model:
    process.env.CHATBOT_MODEL || process.env.OPENAI_MODEL || "gemma2-9b-it",
  sttBaseURL:
    process.env.CHATBOT_STT_BASE_URL ||
    process.env.CHATBOT_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    "https://api.groq.com/openai/v1",
  sttApiKey:
    process.env.CHATBOT_STT_API_KEY ||
    process.env.CHATBOT_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.GROQ_API_KEY ||
    "",
  sttModel:
    process.env.CHATBOT_STT_MODEL || "groq/whisper-large-v3-turbo",
  ttsBaseURL:
    process.env.CHATBOT_TTS_BASE_URL ||
    process.env.CHATBOT_BASE_URL ||
    process.env.OPENAI_BASE_URL ||
    "",
  ttsApiKey:
    process.env.CHATBOT_TTS_API_KEY ||
    process.env.CHATBOT_API_KEY ||
    process.env.OPENAI_API_KEY ||
    "",
  ttsModel: process.env.CHATBOT_TTS_MODEL || "",
  maxTokens: 1024,
  maxToolRounds: 5,
  hardMaxToolRounds: 7,
  temperature: 0.7,
  freshHistoryTokenBudget: 10_000,
  oldHistoryTokenBudget: 20_000,
  chatTimeoutMs: 30_000,
  sttTimeoutMs: 45_000,
  ttsTimeoutMs: 60_000,
  ttsMaxLength: 4500,
  ttsMaxBytes: 2 * 1024 * 1024,
  rvcEnabled: process.env.CHATBOT_RVC_ENABLED !== "false",
  rvcBaseURL: (
    process.env.CHATBOT_RVC_BASE_URL ||
    "https://kiznavierr-rvc-zero.hf.space"
  ).replace(/\/+$/, ""),
  rvcModelURL:
    process.env.CHATBOT_RVC_MODEL_URL ||
    "https://huggingface.co/megaaziib/my-rvc-models-collection/resolve/main/zetaTest.zip?download=true",
  rvcToken: process.env.HF_TOKEN || process.env.CHATBOT_RVC_TOKEN || "",
  rvcPitch: Number(process.env.CHATBOT_RVC_PITCH ?? 0),
  rvcPitchAlg: process.env.CHATBOT_RVC_PITCH_ALG || "rmvpe+",
  rvcMaxChars: Number(process.env.CHATBOT_RVC_MAX_CHARS ?? 250),
  rvcTimeoutMs: Number(process.env.CHATBOT_RVC_TIMEOUT_MS ?? 45_000),
};
