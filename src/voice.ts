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
    .replace(/```[\s\(\S\)]*?```/g, ' ')
    .replace(/[*#_~`>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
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

  if (!apiKey) {
    if (onEnd) onEnd();
    return;
  }

  // Leda: Genç, parlak ve enerjik anime kadın sesi | Puck: Canlı, genç anime erkek sesi
  const voiceName = gender === 'female' ? 'Leda' : 'Puck';

  const ttsModels = [
    'gemini-2.5-flash-preview-tts',
    'gemini-2.0-flash',
  ];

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
                    'Speak this in a lively, cute, expressive, youthful anime character voice with bright emotion and natural intonation, keeping the exact original language without adding any extra words:\n\n' +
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
      // Sonraki modeli dene
    }
  }

  if (onEnd) onEnd();
}
