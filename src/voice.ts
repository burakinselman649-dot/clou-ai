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
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[*#_~`>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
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

  try {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, gender }),
    });

    if (!response.ok) {
      if (onEnd) onEnd();
      return;
    }

    const blob = await response.blob();
    const audioUrl = URL.createObjectURL(blob);
    currentAudioUrl = audioUrl;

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
  } catch {
    stopSpeaking();
    if (onEnd) onEnd();
  }
}
