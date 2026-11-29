/**
 * Per-edition defaults for the Agensi marketplace edition (global, English).
 */
export const EDITION = {
  name: 'agensi',
  defaultLanguage: 'en',
  messages: {
    elevenKeyMissing: 'ELEVENLABS_API_KEY is not set. Run setup-elevenlabs.mjs or use provider "auto"/"edge".',
    geminiKeyMissing: 'GEMINI_API_KEY is not set. Run setup-elevenlabs.mjs --gemini-key YOUR_KEY or use provider "auto"/"edge".',
    noElevenKeyNote:
      'No ElevenLabs API key yet. Voiceover automatically uses the free neural TTS voices. To use ElevenLabs, run: node setup-elevenlabs.mjs --key YOUR_KEY',
  },
};
