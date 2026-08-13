# CogniEase 🧠
> **A dynamic cognitive accessibility layer for the modern web, powered by the Google Gemini API.**

## 🚀 The Vision
The web is fundamentally built for neurotypical brains. For the 1 in 5 people who are neurodivergent—and anyone experiencing severe cognitive fatigue—dense text and chaotic UI are massive barriers. 

CogniEase isn't just another AI summarizer; it is a **comprehension reader**. It actively re-engineers both the text and the web UI to match a user's specific cognitive profile in real time.

## ✨ Key Features
* **Dynamic Adaptive UI:** Instantly alters font families (including OpenDyslexic), line spacing, and padding based on selected profiles (ADHD, Dyslexia, Autism/IDD, BrainEase, COGA Standard).
* **Deterministic JSON Architecture:** Bypasses brittle Markdown regex. Prompts Gemini to return strict JSON arrays, which are rendered natively into distraction-free semantic DOM cards.
* **Sensory Shield:** A one-click toggle that freezes CSS animations, pauses videos, and mutes visual noise.
* **Bottom Line Up Front (BLUF):** Automatically extracts a 2-sentence key takeaway to reduce cognitive friction before reading.
* **Context-Aware ELI5 Dictionary:** Hold `Alt` and select any phrase for an instant, contextual definition without leaving the page.
* **Assistive Suite:** Includes synchronized Text-to-Speech (TTS) and Bionic Reading overlays.

## 🛠️ Built With
* Vanilla JavaScript (ES6+)
* HTML5 / CSS3
* Chrome Extension API (Manifest V3)
* Google Gemini 3.6 Flash API

## ⚙️ How to Install (Developer Mode)
1. Clone this repository or download the ZIP file.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Toggle **Developer mode** on (top right corner).
4. Click **Load unpacked** and select the CogniEase folder.
5. Pin the extension to your toolbar, click it on any dense webpage, and select your cognitive profile!

---
*Built for the ML Empowerment Build Challenge 2.0*
