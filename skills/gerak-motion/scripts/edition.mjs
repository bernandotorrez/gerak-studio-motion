/**
 * Per-edition defaults. This is the direct edition (Indonesian buyers via Lynk).
 * `npm run pack:agensi` replaces this file with editions/agensi/scripts/edition.mjs (English, global).
 */
export const EDITION = {
  name: 'direct',
  defaultLanguage: 'id',
  messages: {
    elevenKeyMissing: 'ELEVENLABS_API_KEY belum diset. Jalankan setup-elevenlabs.mjs atau gunakan provider "auto"/"edge".',
    geminiKeyMissing: 'GEMINI_API_KEY belum diset. Jalankan setup-elevenlabs.mjs --gemini-key YOUR_KEY atau gunakan provider "auto"/"edge".',
    noElevenKeyNote:
      'Belum ada API key ElevenLabs. Voiceover otomatis memakai Neural TTS gratis (id-ID-ArdiNeural / id-ID-GadisNeural). Untuk pakai ElevenLabs, jalankan: node setup-elevenlabs.mjs --key YOUR_KEY',
  },
};
