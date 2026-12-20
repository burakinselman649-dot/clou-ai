export type VoiceGender = 'off' | 'female' | 'male';

function detectLang(text: string): 'tr-TR' | 'en-US' {
  const hasTurkishChars = /[çğıöşüÇĞİÖŞÜ]/.test(text);
  const turkishWords = /\b(merhaba|selam|nasılsın|evet|hayır|teşekkür|tamam|nedir|nasıl|için|bir|ve|bu|çok|güzel|canım|sevgilim)\b/i.test(text);
  return hasTurkishChars || turkishWords ? 'tr-TR' : 'en-US';
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\(\S\)]*?```/g, ' ')
    .replace(/[*#_~`>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(
  rawText: string,
  gender: VoiceGender,
  onEnd?: () => void
): void {
  if (gender === 'off' || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return;
  }

  const text = cleanTextForSpeech(rawText);
  if (!text) {
    if (onEnd) onEnd();
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const lang = detectLang(text);
  utterance.lang = lang;

  const voices = window.speechSynthesis.getVoices();
  const langVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())
  );

  const femaleHints = /female|woman|yelda|seda|emel|ayşe|zeynep|samantha|victoria|zira|aria|jenny|natasha|google/i;
  const maleHints = /male|man|tolga|ahmet|mehmet|cem|david|mark|alex|daniel|guy|christopher|ryan/i;

  let chosenVoice = langVoices.find((v) =>
    gender === 'female' ? femaleHints.test(v.name) : maleHints.test(v.name)
  );

  if (!chosenVoice && langVoices.length > 1) {
    chosenVoice = gender === 'female' ? langVoices[0] : langVoices[1];
  } else if (!chosenVoice && langVoices.length === 1) {
    chosenVoice = langVoices[0];
  }

  if (chosenVoice) {
    utterance.voice = chosenVoice;
  }

  utterance.pitch = gender === 'female' ? 1.15 : 0.82;
  utterance.rate = gender === 'female' ? 1.02 : 0.96;

  utterance.onend = () => {
    if (onEnd) onEnd();
  };
  utterance.onerror = () => {
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
}
