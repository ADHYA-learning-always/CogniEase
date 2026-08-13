const API_KEY_STORAGE = "geminiApiKey";
const PROFILE_STORAGE = "cognitiveProfile";
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent";
const SIMPLIFY_BTN_DEFAULT_HTML =
  '<span aria-hidden="true">🪄</span> Simplify Text';
const EXTRACT_BTN_DEFAULT_HTML =
  '<span aria-hidden="true">📋</span> Extract Tasks';

const apiKeyInput = document.getElementById("api-key");
const profileSelect = document.getElementById("cognitive-profile");
const saveKeyBtn = document.getElementById("save-key-btn");
const simplifyBtn = document.getElementById("simplify-btn");
const extractBtn = document.getElementById("extract-btn");
const settingsBtn = document.getElementById("settings-btn");
const settingsPanel = document.getElementById("settings-panel");
const statusEl = document.getElementById("status");

function setStatus(message) {
  statusEl.textContent = message;
}

settingsBtn.addEventListener("click", () => {
  const isHidden = settingsPanel.classList.toggle("hidden");
  settingsBtn.setAttribute("aria-expanded", String(!isHidden));
});

profileSelect.addEventListener("change", async () => {
  await chrome.storage.local.set({ [PROFILE_STORAGE]: profileSelect.value });
});

function buildCogaPrompt(text, mode, profile) {
  const jsonInstructions = `
CRITICAL OUTPUT FORMAT:
You must return ONLY a raw, valid JSON array. Do not use markdown blocks, headers, or lists. Do not include \`\`\`json wrappers.

RULE 1: The VERY FIRST object in the array MUST be a 2-sentence summary of the entire text to provide immediate context. Use the heading "Key Takeaway" or "Summary".

Break the rest of the text down into an array of logical blocks. Use this exact structure:
[
  {
    "heading": "Key Takeaway",
    "paragraph": "Your 2-sentence summary of what this text is about goes here."
  },
  {
    "heading": "Clear section title (Optional, omit if not needed)",
    "bullets": ["Actionable point 1", "Actionable point 2"] (Optional array of strings),
    "paragraph": "Brief plain text explanation or transition (Optional)"
  }
]
`;

  if (mode === "extract") {
    return `You are a cognitive accessibility assistant. Extract a simple, actionable To-Do list from the text below.\n${jsonInstructions}\nText: ${text}`;
  }

  if (profile === "fatigue") {
    return `You are a reading assistant helping a user experiencing cognitive fatigue. Simplify the text below to reduce mental effort.
Rules: Maintain adult reading level, remove jargon/fluff, keep explanations concise, organize into logical sections. Do not over-explain basic concepts.
${jsonInstructions}
Original text:\n${text}`;
  }

  let basePrompt = `You are a cognitive accessibility assistant. Simplify the text below following W3C COGA principles.
Baseline Rules: Use plain language. Do NOT sound childish. Prefer short, active sentences (one idea per sentence). Preserve technical meaning. Explain unfamiliar concepts.
${jsonInstructions}
`;

  let profileRules = "";
  if (profile === "adhd") {
    profileRules =
      "\nADHD RULES: Optimize for executive functioning. Put important info first. Highlight actions. Make it highly scannable.";
  } else if (profile === "autism") {
    profileRules =
      "\nAUTISM/IDD RULES: Use clear, literal language. Avoid ambiguous wording. Minimize implied meaning.";
  } else if (profile === "dyslexia") {
    profileRules =
      "\nDYSLEXIA RULES: Optimize for reading ease. Use common vocabulary. Group related ideas together. Avoid large walls of text.";
  }

  return (
    basePrompt +
    profileRules +
    `\n\nReturn ONLY the JSON array.\nOriginal text:\n${text}`
  );
}

async function loadSettings() {
  const result = await chrome.storage.local.get([
    API_KEY_STORAGE,
    PROFILE_STORAGE,
  ]);
  apiKeyInput.value = result[API_KEY_STORAGE] ?? "";
  profileSelect.value = result[PROFILE_STORAGE] ?? "general";
}

saveKeyBtn.addEventListener("click", async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) return setStatus("Enter an API key before saving.");

  await chrome.storage.local.set({ [API_KEY_STORAGE]: apiKey });
  setStatus("API Key saved!");
});

async function processWithGemini(apiKey, text, mode) {
  const profile = profileSelect.value;
  const response = await fetch(
    `${GEMINI_URL}?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildCogaPrompt(text, mode, profile) }] }],
      }),
    },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error?.message ?? `API error (${response.status})`);
  const result =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text)
      .filter(Boolean)
      .join("\n")
      .trim() ?? "";
  if (!result) {
    const blockReason = data.promptFeedback?.blockReason;
    throw new Error(
      blockReason
        ? `Gemini blocked this content (${blockReason}). Try a different selection.`
        : "Empty response from Gemini.",
    );
  }
  return result;
}

async function handleAction(mode, btn, defaultHtml) {
  setStatus("");
  btn.disabled = true;
  btn.textContent = "Processing...";
  try {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
      setStatus("Open Settings to save API key.");
      return;
    }
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    let selectionResponse;
    try {
      selectionResponse = await chrome.tabs.sendMessage(tab.id, {
        action: "getSelection",
      });
    } catch (err) {
      setStatus("Can't run here — open a regular webpage tab and try again.");
      return;
    }

    if (!selectionResponse?.success || !selectionResponse.text) {
      setStatus("Select some text on the page first.");
      return;
    }
    const profile = profileSelect.value;
    const result = await processWithGemini(
      apiKey,
      selectionResponse.text,
      mode,
    );
    await chrome.tabs.sendMessage(tab.id, {
      action: "showSimplifiedText",
      text: result,
      profile: profile,
    });
    setStatus("Done!");
    window.close();
  } catch (error) {
    setStatus(error.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = defaultHtml;
  }
}

simplifyBtn.addEventListener("click", () =>
  handleAction("simplify", simplifyBtn, SIMPLIFY_BTN_DEFAULT_HTML),
);
extractBtn.addEventListener("click", () =>
  handleAction("extract", extractBtn, EXTRACT_BTN_DEFAULT_HTML),
);

loadSettings();
