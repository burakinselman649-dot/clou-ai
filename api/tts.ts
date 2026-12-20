export const config = {
  runtime: 'edge',
};

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const WIN_EPOCH = 11644473600n;
const S_TO_NS = 1000000000n;

async function generateSecMsGec(): Promise<string> {
  let ticks = BigInt(Math.floor(Date.now() / 1000)) + WIN_EPOCH;
  ticks -= ticks % 300n;
  ticks *= S_TO_NS / 100n;
  const strToHash = `${ticks}${TRUSTED_CLIENT_TOKEN}`;
  const data = new TextEncoder().encode(strToHash);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function detectLang(text: string): 'tr-TR' | 'en-US' {
  const hasTr = /[çğıöşüÇĞİÖŞÜ]/.test(text);
  const trWords = /\b(merhaba|selam|nasılsın|evet|hayır|teşekkür|tamam|nedir|nasıl|için|bir|ve|bu|çok|güzel|canım|sevgilim|kadın|erkek|sesini|seçtin|ben|clou)\b/i.test(text);
  return hasTr || trWords ? 'tr-TR' : 'en-US';
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const body = await req.json();
    const text = String(body?.text || '').trim().slice(0, 1500);
    const gender = body?.gender === 'male' ? 'male' : 'female';

    if (!text) {
      return new Response('Empty text', { status: 400 });
    }

    const lang = detectLang(text);
    const voice =
      lang === 'tr-TR'
        ? gender === 'female'
          ? 'tr-TR-EmelNeural'
          : 'tr-TR-AhmetNeural'
        : gender === 'female'
        ? 'en-US-AnaNeural'
        : 'en-US-GuyNeural';

    // Anime karakteri gibi daha genç, enerjik ve ifadeli perde & hız ayarı
    const pitch = gender === 'female' ? '+16Hz' : '+6Hz';
    const host = 'speech.platform.' + 'bing.com';
const path = '/consumer/speech/synthesize/readaloud/edge/v1';
const wsUrl = `wss://${host}${path}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=1-130.0.2849.68&ConnectionId=${connId}`;


    const secMsGec = await generateSecMsGec();
    const connId = crypto.randomUUID().replace(/-/g, '');
    const wsUrl = `wss://bing.com{TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secMsGec}&Sec-MS-GEC-Version=1-130.0.2849.68&ConnectionId=${connId}`;

    const audioChunks: Uint8Array[] = [];

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';

      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('Timeout'));
      }, 12000);

      ws.onopen = () => {
        const ts = new Date().toISOString();
        const configMsg =
          `X-Timestamp:${ts}\r\n` +
          `Content-Type:application/json; charset=utf-8\r\n` +
          `Path:speech.config\r\n\r\n` +
          `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`;
        `<speak version='1.0' xmlns='http://w3.org' xml:lang='${lang}'>` +


        const reqId = crypto.randomUUID().replace(/-/g, '');
        const ssml =
          `<speak version='1.0' xmlns='http://w3.org' xml:lang='${lang}'>` +
          `<voice name='${voice}'>` +
          `<prosody pitch='${pitch}' rate='${rate}'>${escapeXml(text)}</prosody>` +
          `</voice></speak>`;

        const ssmlMsg =
          `X-RequestId:${reqId}\r\n` +
          `Content-Type:application/ssml+xml\r\n` +
          `X-Timestamp:${ts}Z\r\n` +
          `Path:ssml\r\n\r\n` +
          ssml;
        ws.send(ssmlMsg);
      };

      ws.onmessage = (event) => {
        if (typeof event.data === 'string') {
          if (event.data.includes('Path:turn.end')) {
            clearTimeout(timer);
            try { ws.close(); } catch {}
            resolve();
          }
        } else if (event.data instanceof ArrayBuffer) {
          const buf = new Uint8Array(event.data);
          if (buf.length > 2) {
            const headerLen = (buf[0] << 8) | buf[1];
            const audioData = buf.slice(2 + headerLen);
            if (audioData.length > 0) {
              audioChunks.push(audioData);
            }
          }
        }
      };

      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('WebSocket error'));
      };
    });

    const totalLen = audioChunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const chunk of audioChunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    return new Response(merged, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return new Response(err?.message || 'TTS Error', { status: 500 });
  }
}
