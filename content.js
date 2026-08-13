let lastSelection = "";

// Escapes text before it's ever placed into innerHTML. Both the highlighted
// page text and the Gemini response can contain arbitrary characters, so
// nothing gets inserted as raw HTML until it's been through this.
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[c]);
}

window.speechSynthesis.getVoices();
window.speechSynthesis.onvoiceschanged = () =>
  window.speechSynthesis.getVoices();

document.addEventListener("selectionchange", () => {
  const selection = window.getSelection().toString().trim();
  if (selection) lastSelection = selection;
});

// --- Context-Aware ELI5 Dictionary ---
document.addEventListener("mouseup", async (e) => {
  if (!e.altKey) return;
  const selection = window.getSelection();
  const phrase = selection.toString().trim();
  if (!phrase || phrase.split(/\s+/).length > 5) return;

  let contextText = selection.anchorNode.textContent.trim();
  if (contextText.length > 300)
    contextText = contextText.substring(0, 300) + "...";

  const tooltip = document.createElement("div");
  tooltip.style.cssText = `position: absolute; left: ${e.pageX}px; top: ${e.pageY + 20}px; background: #1e293b; color: #fff; padding: 12px; border-radius: 8px; z-index: 9999999; max-width: 250px; font-family: Arial; font-size: 14px; box-shadow: 0 4px 12px rgba(0,0,0,0.3); line-height: 1.4; border-bottom: 3px solid #3b82f6;`;
  tooltip.innerHTML = `<em>Looking up "${escapeHtml(phrase)}"...</em>`;
  document.body.appendChild(tooltip);

  const closeTooltip = () => {
    tooltip.remove();
    document.removeEventListener("click", closeTooltip);
  };
  setTimeout(() => document.addEventListener("click", closeTooltip), 100);

  try {
    const data = await chrome.storage.local.get("geminiApiKey");
    if (!data.geminiApiKey) throw new Error("Save API Key in extension first.");
    const promptText = `Define "${phrase}" based on this text: "${contextText}". Explain it like I am 5. One short sentence, end with an emoji.`;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${data.geminiApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: promptText }] }] }),
      },
    );
    const result = await response.json();
    const definition = result?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!definition) {
      throw new Error(
        result?.promptFeedback?.blockReason
          ? "That phrase couldn't be defined (safety filter)."
          : "No definition returned.",
      );
    }
    tooltip.innerHTML = `<strong>${escapeHtml(phrase)}</strong>:<br>${escapeHtml(definition)}`;
  } catch (err) {
    tooltip.innerHTML = escapeHtml(err.message || "Error fetching definition.");
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getSelection")
    sendResponse({ success: true, text: lastSelection });
  if (request.action === "showSimplifiedText")
    showCogaModal(request.text, request.profile);
});

function showCogaModal(text, profile) {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  ["cogniease-modal", "cogniease-backdrop"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.remove();
  });

  // --- DYNAMIC ADAPTIVE UI ENGINE ---
  let ui = {
    baseFontSize: "16px",
    cardPadding: "16px 18px",
    cardMargin: "14px",
    headingColor: "#1d4ed8",
    headingSize: "18px",
    headingSpacing: "14px",
    letterSpacing: "normal",
    lineHeight: "1.6",
    actionBtnSize: "13px",
    actionBtnPad: "6px 12px",
  };

  // Profile Badge Mapping
  const profileBadges = {
    general: "🌐 COGA Standard",
    adhd: "⚡ ADHD Mode",
    autism: "🧩 Autism / IDD Mode",
    dyslexia: "📖 Dyslexia Mode",
    fatigue: "🧠 BrainEase",
  };
  const badgeText = profileBadges[profile] || "✨ Smart View";

  if (profile === "adhd") {
    ui.headingSize = "20px";
    ui.cardMargin = "18px";
    ui.actionBtnSize = "14px";
    ui.actionBtnPad = "8px 14px";
  } else if (profile === "dyslexia") {
    ui.baseFontSize = "17px";
    ui.lineHeight = "1.8";
    ui.letterSpacing = "0.03em";
    ui.cardMargin = "20px";
  } else if (profile === "autism") {
    ui.headingColor = "#334155";
  } else if (profile === "fatigue") {
    ui.cardPadding = "12px 14px";
    ui.cardMargin = "10px";
    ui.lineHeight = "1.5";
  }

  let bionicMode = false;

  const bionicWord = (word) => {
    if (word.length < 2) return word;
    const boldLen = Math.ceil(word.length * 0.5);
    return `<b>${word.slice(0, boldLen)}</b>${word.slice(boldLen)}`;
  };
  const applyBionic = (str) => str.replace(/[A-Za-z]+/g, bionicWord);

  const formatInlineText = (str) => {
    if (!str) return "";
    // Escape first so nothing the page or the model produced is ever
    // treated as live HTML - only tags we add ourselves below are trusted.
    let safe = escapeHtml(str);
    if (bionicMode) safe = applyBionic(safe);
    safe = safe.replace(
      /\*\*(.*?)\*\*/g,
      (_, inner) =>
        `<strong style="color: ${ui.headingColor}; font-weight: 600;">${inner}</strong>`,
    );
    return safe;
  };

  const backdrop = document.createElement("div");
  backdrop.id = "cogniease-backdrop";
  backdrop.style.cssText =
    "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0, 0, 0, 0.5); z-index: 999998; backdrop-filter: blur(3px);";
  backdrop.onclick = removeModalAndBackdrop;

  const modal = document.createElement("div");
  modal.id = "cogniease-modal";
  modal.style.cssText = `position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 90%; max-width: 500px; max-height: 85vh; overflow-y: auto; background: #ffffff; border: 2px solid #cbd5e1; border-radius: 16px; box-shadow: 0 16px 40px rgba(0,0,0,0.15); padding: 24px; z-index: 999999; font-family: Arial, Helvetica, sans-serif; font-size: ${ui.baseFontSize}; letter-spacing: ${ui.letterSpacing}; color: #1e293b; transition: background-color 0.3s, font-size 0.2s;`;

  // Dynamic Header with Profile Badge
  const header = document.createElement("div");
  header.style.cssText =
    "display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; border-bottom: 2px solid #f1f3f4; padding-bottom: 12px;";
  header.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 4px;">
      <strong style="font-size: 20px; color: ${ui.headingColor}; margin: 0; line-height: 1.2;">CogniEase View</strong>
      <span style="font-size: 13px; font-weight: 600; color: #64748b; letter-spacing: normal;">${badgeText}</span>
    </div>
  `;

  const actions = document.createElement("div");
  actions.style.cssText =
    "display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 18px;";

  const content = document.createElement("div");
  let blocks = [];
  try {
    const cleanJson = text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();
    blocks = JSON.parse(cleanJson);
  } catch (e) {
    blocks = [{ paragraph: text }];
  }

  // Calculate proportional heading size based on baseFontSize
  const headingEm =
    (parseInt(ui.headingSize) / parseInt(ui.baseFontSize)).toFixed(2) + "em";

  const renderContent = () => {
    let html = "";
    blocks.forEach((block, i) => {
      let blockHtml = "";
      const isCard =
        block.heading || (block.bullets && block.bullets.length > 0);

      if (isCard) {
        blockHtml += `<div id="tts-block-${i}" style="background: #ffffff; border: 1px solid #edf2f7; box-shadow: 0 1px 3px rgba(0,0,0,.04); border-radius: 10px; padding: ${ui.cardPadding}; margin-bottom: ${ui.cardMargin}; transition: background 0.2s; line-height: ${ui.lineHeight};">`;
        if (block.heading)
          blockHtml += `<h2 style="color: ${ui.headingColor}; margin: 0 0 ${ui.headingSpacing} 0; font-size: ${headingEm}; font-weight: 700;">${formatInlineText(block.heading)}</h2>`;
        if (block.bullets && block.bullets.length > 0) {
          blockHtml += `<ul style="padding-left: 20px; margin: 0 0 10px 0;">`;
          block.bullets.forEach(
            (b) =>
              (blockHtml += `<li style="margin-bottom: 8px;">${formatInlineText(b)}</li>`),
          );
          blockHtml += `</ul>`;
        }
        if (block.paragraph)
          blockHtml += `<p style="margin: 0;">${formatInlineText(block.paragraph)}</p>`;
        blockHtml += `</div>`;
      } else if (block.paragraph) {
        blockHtml += `<div id="tts-block-${i}" style="padding: 4px 18px; margin-bottom: ${ui.cardMargin}; transition: background 0.2s; line-height: ${ui.lineHeight};">`;
        blockHtml += `<p style="margin: 0;">${formatInlineText(block.paragraph)}</p>`;
        blockHtml += `</div>`;
      }
      html += blockHtml;
    });
    content.innerHTML = html;
  };
  renderContent();

  const createBtn = (icon, text, bg, color) => {
    const btn = document.createElement("button");
    btn.innerHTML = `<span aria-hidden="true">${icon}</span> ${text}`;
    btn.style.cssText = `background: ${bg}; color: ${color}; border: none; padding: ${ui.actionBtnPad}; border-radius: 20px; font-weight: bold; cursor: pointer; font-size: ${ui.actionBtnSize};`;
    return btn;
  };

  let isShieldOn = false;
  const shieldBtn = createBtn("🛑", "Shield", "#ffebee", "#c62828");
  shieldBtn.onclick = () => {
    isShieldOn = !isShieldOn;
    shieldBtn.style.background = isShieldOn ? "#c62828" : "#ffebee";
    shieldBtn.style.color = isShieldOn ? "#ffffff" : "#c62828";
    if (isShieldOn) {
      const style = document.createElement("style");
      style.id = "sensory-shield-css";
      style.innerHTML = `* { animation: none !important; transition: none !important; } img, video, iframe { filter: grayscale(100%) opacity(0.2) !important; pointer-events: none !important; }`;
      document.head.appendChild(style);
      document.querySelectorAll("video").forEach((v) => v.pause());
    } else {
      const style = document.getElementById("sensory-shield-css");
      if (style) style.remove();
    }
  };

  let tintIndex = 0;
  const tints = ["#ffffff", "#fff9c4", "#c8e6c9", "#e3f2fd"];
  const tintBtn = createBtn("🎨", "Tint", "#f3e5f5", "#8e24aa");
  tintBtn.onclick = () => {
    tintIndex = (tintIndex + 1) % tints.length;
    modal.style.backgroundColor = tints[tintIndex];
  };

  let isDyslexicFont = false;
  const fontBtn = createBtn("🅰️", "Font", "#fce8e6", "#d93025");
  fontBtn.onclick = () => {
    isDyslexicFont = !isDyslexicFont;
    fontBtn.style.background = isDyslexicFont ? "#d93025" : "#fce8e6";
    fontBtn.style.color = isDyslexicFont ? "#ffffff" : "#d93025";
    content.style.fontFamily =
      isDyslexicFont ?
        '"OpenDyslexic", "Lexend", "Atkinson Hyperlegible", "Comic Sans MS", Arial, sans-serif'
      : "Arial, Helvetica, sans-serif";
  };

  // --- Bionic Reading Toggle ---
  const bionicBtn = createBtn("🧠", "Bionic", "#eef2ff", "#4338ca");
  bionicBtn.onclick = () => {
    bionicMode = !bionicMode;
    bionicBtn.style.background = bionicMode ? "#4338ca" : "#eef2ff";
    bionicBtn.style.color = bionicMode ? "#ffffff" : "#4338ca";
    renderContent();
  };

  // --- NEW: Dynamic Font Sizer ---
  let sizeLevel = 0; // 0 = Normal, 1 = Large, 2 = Extra Large
  const sizeBtn = createBtn("🔠", "Size", "#f1f5f9", "#475569");
  sizeBtn.onclick = () => {
    sizeLevel = (sizeLevel + 1) % 3;
    const multiplier =
      sizeLevel === 0 ? 1
      : sizeLevel === 1 ? 1.15
      : 1.3;

    sizeBtn.style.background = sizeLevel !== 0 ? "#475569" : "#f1f5f9";
    sizeBtn.style.color = sizeLevel !== 0 ? "#ffffff" : "#475569";

    // Scales the entire modal perfectly because headings use 'em'
    modal.style.fontSize =
      Math.round(parseInt(ui.baseFontSize) * multiplier) + "px";
  };

  let isSpeaking = false;
  let currentBlockIndex = 0;
  let currentUtterance = null;
  const ttsBtn = createBtn("🔊", "Read", "#2563eb", "#ffffff");

  const resetBlockHighlights = () => {
    blocks.forEach((_, i) => {
      const el = document.getElementById(`tts-block-${i}`);
      if (el)
        el.style.backgroundColor =
          el.style.boxShadow ? "#ffffff" : "transparent";
    });
  };
  const resetTtsButton = () => {
    ttsBtn.innerHTML = '<span aria-hidden="true">🔊</span> Read';
    ttsBtn.style.background = "#2563eb";
  };

  const getSpeakableText = (block) => {
    let text = "";
    if (block.heading) text += block.heading + ". ";
    if (block.bullets) text += block.bullets.join(". ") + ". ";
    if (block.paragraph) text += block.paragraph;
    return text.replace(/[*#_]/g, "");
  };

  const playBlock = () => {
    if (currentBlockIndex >= blocks.length || !isSpeaking) {
      isSpeaking = false;
      resetTtsButton();
      resetBlockHighlights();
      return;
    }

    blocks.forEach((_, i) => {
      const el = document.getElementById(`tts-block-${i}`);
      if (el) {
        const isCard = !!el.style.boxShadow;
        el.style.backgroundColor =
          i === currentBlockIndex ? "rgba(254, 240, 138, 0.6)"
          : isCard ? "#ffffff"
          : "transparent";
      }
    });

    const cleanText = getSpeakableText(blocks[currentBlockIndex]);
    currentUtterance = new SpeechSynthesisUtterance(cleanText);
    const freshVoices = window.speechSynthesis.getVoices();
    const bestVoice = freshVoices.find(
      (v) =>
        v.name.includes("Microsoft Zira") ||
        v.name.includes("Samantha") ||
        v.name.includes("Google US English") ||
        v.name.includes("Ava"),
    );
    if (bestVoice) currentUtterance.voice = bestVoice;
    currentUtterance.pitch = 1.0;
    currentUtterance.rate = 1.0;

    currentUtterance.onend = () => {
      currentBlockIndex++;
      playBlock();
    };
    window.speechSynthesis.speak(currentUtterance);
  };

  ttsBtn.onclick = () => {
    if (isSpeaking) {
      isSpeaking = false;
      window.speechSynthesis.cancel();
      resetTtsButton();
      resetBlockHighlights();
    } else {
      isSpeaking = true;
      currentBlockIndex = 0;
      ttsBtn.innerHTML = '<span aria-hidden="true">⏹</span> Stop';
      ttsBtn.style.background = "#dc2626";
      playBlock();
    }
  };

  const copyBtn = createBtn("📋", "Copy", "#ecfdf5", "#047857");
  copyBtn.onclick = async () => {
    const plainText = blocks
      .map((b) => {
        let t = "";
        if (b.heading) t += b.heading + "\n";
        if (b.bullets) t += b.bullets.map((x) => `• ${x}`).join("\n") + "\n";
        if (b.paragraph) t += b.paragraph + "\n";
        return t;
      })
      .join("\n")
      .trim();
    try {
      await navigator.clipboard.writeText(plainText);
      copyBtn.innerHTML = '<span aria-hidden="true">✅</span> Copied';
      setTimeout(() => {
        copyBtn.innerHTML = '<span aria-hidden="true">📋</span> Copy';
      }, 1500);
    } catch (err) {
      copyBtn.innerHTML = '<span aria-hidden="true">⚠️</span> Failed';
    }
  };

  const closeBtn = document.createElement("button");
  closeBtn.innerText = "✕";
  closeBtn.style.cssText =
    "background: none; border: none; font-size: 20px; cursor: pointer; color: #64748b; padding: 2px; margin-left: auto;";
  closeBtn.onclick = removeModalAndBackdrop;

  actions.appendChild(shieldBtn);
  actions.appendChild(tintBtn);
  actions.appendChild(fontBtn);
  actions.appendChild(bionicBtn);
  actions.appendChild(sizeBtn); // Insert Size Button before Read
  actions.appendChild(ttsBtn);
  actions.appendChild(copyBtn);

  header.appendChild(closeBtn); // Move close button to the top right of the header
  modal.appendChild(header);
  modal.appendChild(actions); // Put actions row below header
  modal.appendChild(content);

  document.body.appendChild(backdrop);
  document.body.appendChild(modal);

  function removeModalAndBackdrop() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    modal.remove();
    backdrop.remove();
  }
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    ["cogniease-modal", "cogniease-backdrop"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }
});
