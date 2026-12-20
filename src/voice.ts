export type VoiceGender = 'off' | 'female' | 'male';

let currentAudio: HTMLAudioElement | null = null;
let currentAudioUrl: string | null = null;

export function stopSpeaking(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[*#_~`>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectLang(text: string): 'tr-TR' | 'en-US' {
  const hasTr = /[çğıöşüÇĞİÖŞÜ]/.test(text);
  const trWords = /\b(merhaba|selam|nasılsın|evet|hayır|teşekkür|tamam|nedir|nasıl|için|bir|ve|bu|çok|güzel|canım|sevgilim|kadın|erkek|sesini|seçtin|ben|clou)\b/i.test(text);
  return hasTr || trWords ? 'tr-TR' : 'en-US';
}

function speakWithNeuralBrowserVoice(
  text: string,
  gender: VoiceGender,
  onEnd?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const lang = detectLang(text);
  utterance.lang = lang;

  const voices = window.speechSynthesis.getVoices();
  const langPrefix = lang.slice(0, 2).toLowerCase();
  const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));

  // Doğal (Natural/Neural/Online) insan seslerini en üste önceliklendir
  const naturalFemale = /emel|seda|yelda|aria|jenny|ana|sonia|natasha|samantha|natural|online|google/i;
  const naturalMale = /ahmet|tolga|cem|guy|christopher|ryan|eric|daniel|david|natural|online/i;

  let chosen =
    langVoices.find((v) =>
      gender === 'female'
        ? /emel|aria|jenny|ana|sonia/i.test(v.name)
        : /ahmet|guy|christopher|ryan|eric/i.test(v.name)
    ) ||
    langVoices.find((v) =>
      gender === 'female' ? naturalFemale.test(v.name) : naturalMale.test(v.name)
    ) ||
    (gender === 'female' ? langVoices[0] : langVoices[1] || langVoices[0]);

  if (chosen) {
    utterance.voice = chosen;
  }

  // Anime karakteri gibi canlı, tiz ve enerjik tonlama
  utterance.pitch = gender === 'female' ? 1.28 : 0.92;
  utterance.rate = gender === 'female' ? 1.12 : 1.06;

  utterance.onend = () => {
    if (onEnd) onEnd();
  };
  utterance.onerror = () => {
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
}

function pcmBase64ToWavUrl(base64Pcm: string, sampleRate = 24000): string {
  const binary = atob(base64Pcm);
  const pcmLength = binary.length;
  const buffer = new ArrayBuffer(44 + pcmLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmLength, true);

  const bytes = new Uint8Array(buffer, 44);
  for (let i = 0; i < pcmLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

export async function speakText(
  rawText: string,
  gender: VoiceGender,
  onEnd?: () => void
): Promise<void> {
  if (gender === 'off') {
    if (onEnd) onEnd();
    return;
  }

  const text = cleanTextForSpeech(rawText);
  if (!text) {
    if (onEnd) onEnd();
    return;
  }

  stopSpeaking();

  const envKey = (import.meta as any).env?.VITE_GEMINI_API_KEY || '';
  const apiKey = (localStorage.getItem('clou_gemini_api_key') || envKey).trim();

  if (apiKey) {
    const voiceName = gender === 'female' ? 'Aoede' : 'Charon';
    const ttsModels = ['gemini-2.5-flash-preview-tts', 'gemini-2.0-flash'];

    for (const model of ttsModels) {
      try {
        const url =
          'https://generativelanguage.' +
          'googleapis.com' +
          '/v1beta/models/' +
          model +
          ':generateContent?key=' +
          encodeURIComponent(apiKey);

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text:
                      'Say this aloud in a lively, cute, expressive anime character voice in its original language without adding extra words: ' +
                      text,
                  },
                ],
              },
            ],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName,
                  },
                },
              },
            },
          }),
        });

        if (!response.ok) continue;

        const data = await response.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p: any) => p?.inlineData?.data);

        if (audioPart?.inlineData?.data) {
          const mime: string = audioPart.inlineData.mimeType || '';
          let audioUrl = '';

          if (mime.includes('wav') || mime.includes('mp3') || mime.includes('ogg')) {
            audioUrl = 'data:' + mime + ';base64,' + audioPart.inlineData.data;
          } else {
            const rateMatch = mime.match(/rate=(\d+)/);
            const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
            audioUrl = pcmBase64ToWavUrl(audioPart.inlineData.data, sampleRate);
            currentAudioUrl = audioUrl;
          }

          const audio = new Audio(audioUrl);
          audio.preservesPitch = false;
          audio.playbackRate = gender === 'female' ? 1.13 : 1.06;

          currentAudio = audio;
          audio.onended = () => {
            stopSpeaking();
            if (onEnd) onEnd();
          };
          audio.onerror = () => {
            stopSpeaking();
            if (onEnd) onEnd();
          };
          await audio.play();
          return;
        }
      } catch {
        // Kota dolduysa yedek motora gec
      }
    }
  }

  // Kota dolduysa veya AI TTS yanit vermezse aninda yuksek kaliteli sesle konus:
  speakWithNeuralBrowserVoice(text, gender, onEnd);
}
