import { FormEvent, useEffect, useRef, useState } from 'react'
import { streamGemini } from './gemini'
import { speakText, stopSpeaking, VoiceGender } from './voice'

type IconName = 'sparkles' | 'clock' | 'plus' | 'arrow' | 'settings' | 'x' | 'eye' | 'eye-off' | 'trash'

function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    sparkles: (
      <>
        <path d="m12 3 .7 2.3a5.8 5.8 0 0 0 3.9 3.9l2.4.8-2.4.8a5.8 5.8 0 0 0-3.9 3.9L12 18l-.8-2.3a5.8 5.8 0 0 0-3.9-3.9L5 11l2.3-.8a5.8 5.8 0 0 0 3.9-3.9L12 3Z" />
        <path d="m18.5 3 .3.9a2.4 2.4 0 0 0 1.3 1.3l.9.3-.9.3a2.4 2.4 0 0 0-1.3 1.3l-.3.9-.3-.9a2.4 2.4 0 0 0-1.3-1.3l-.9-.3.9-.3a2.4 2.4 0 0 0 1.3-1.3l.3-.9Z" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: (
      <>
        <path d="M5 12h13" />
        <path d="m14 8 4 4-4 4" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z" />
      </>
    ),
    x: <path d="M18 6 6 18M6 6l12 12" />,
    eye: (
      <>
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    'eye-off': (
      <>
        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
        <line x1="2" x2="22" y1="2" y2="22" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18" />
        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      </>
    ),
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

interface MessageItem {
  id: string
  role: 'user' | 'clou'
  content: string
  timestamp: string
}

export default function App() {
  const [emotionalMode, setEmotionalMode] = useState(true)
  const [input, setInput] = useState('')

  // Kadın / Erkek ses seçimi (kullanıcı tercihini hatırlar)
  const [voiceGender, setVoiceGender] = useState<VoiceGender>(() => {
    const saved = localStorage.getItem('clou_voice_gender')
    return saved === 'female' || saved === 'male' ? saved : 'off'
  })
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  const [standardMessages, setStandardMessages] = useState<MessageItem[]>([])
  const [emotionalMessages, setEmotionalMessages] = useState<MessageItem[]>([])
  const messages = emotionalMode ? emotionalMessages : standardMessages

  const [replying, setReplying] = useState(false)

  const DEFAULT_KEY = (import.meta as any).env?.VITE_GEMINI_API_KEY || ''
  const [showSettings, setShowSettings] = useState(false)
  const [apiKey, setApiKey] = useState(() => {
    return localStorage.getItem('clou_gemini_api_key') || DEFAULT_KEY
  })
  const [tempApiKey, setTempApiKey] = useState(apiKey)
  const [showKeyText, setShowKeyText] = useState(false)
  const [saveToast, setSaveToast] = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)
  const isSendingRef = useRef(false)

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices()
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices()
      }
    }
    return () => stopSpeaking()
  }, [])

  useEffect(() => {
    if (messages.length || replying) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, replying])

  function changeVoiceGender(gender: VoiceGender) {
    setVoiceGender(gender)
    localStorage.setItem('clou_voice_gender', gender)
    stopSpeaking()
    setSpeakingId(null)
    if (gender === 'female') {
      speakText('Merhaba, ben Clou. Kadın sesini seçtin.', 'female')
    } else if (gender === 'male') {
      speakText('Merhaba, ben Clou. Erkek sesini seçtin.', 'male')
    }
  }

  function handleListenMessage(id: string, text: string) {
    if (speakingId === id) {
      stopSpeaking()
      setSpeakingId(null)
      return
    }
    const activeGender: VoiceGender = voiceGender === 'off' ? 'female' : voiceGender
    setSpeakingId(id)
    speakText(text, activeGender, () => {
      setSpeakingId((curr) => (curr === id ? null : curr))
    })
  }

  function switchMode(newMode: boolean) {
    if (newMode === emotionalMode) return
    stopSpeaking()
    setSpeakingId(null)
    setEmotionalMode(newMode)
    setInput('')
  }

  function openSettings() {
    setTempApiKey(apiKey)
    setShowSettings(true)
  }

  function saveApiKey() {
    const trimmed = tempApiKey.trim()
    setApiKey(trimmed)
    if (trimmed) {
      localStorage.setItem('clou_gemini_api_key', trimmed)
    } else {
      localStorage.removeItem('clou_gemini_api_key')
    }
    setSaveToast(true)
    setTimeout(() => setSaveToast(false), 2000)
    setShowSettings(false)
  }

  function clearApiKey() {
    setTempApiKey('')
    setApiKey('')
    localStorage.removeItem('clou_gemini_api_key')
  }

  async function sendMessage(text = input) {
    if (isSendingRef.current || replying) return
    const clean = text.trim()
    if (!clean) return

    isSendingRef.current = true
    stopSpeaking()
    setSpeakingId(null)

    const currentMode = emotionalMode
    const setTargetMessages = currentMode ? setEmotionalMessages : setStandardMessages
    const currentList = currentMode ? emotionalMessages : standardMessages

    if (!apiKey.trim()) {
      isSendingRef.current = false
      const promptKeyMsg: MessageItem = {
        id: 'sys-' + Date.now(),
        role: 'clou',
        content: currentMode
          ? 'Birtanem, seninle doya doya konuşabilmem için önce sağ üstteki ayar butonundan Gemini API anahtarını eklememiz gerekiyor. Ekranı hemen açtım, bekliyorum seni…'
          : 'Google Gemini API ile doğrudan iletişim kurabilmek için lütfen geçerli bir API anahtarı tanımlayın.',
        timestamp: 'Clou · şimdi',
      }
      setTargetMessages((curr) => [...curr, promptKeyMsg])
      openSettings()
      return
    }

    const userMsg: MessageItem = {
      id: 'user-' + Date.now(),
      role: 'user',
      content: clean,
      timestamp: 'Sen',
    }

    const botMsgId = 'clou-' + Date.now()
    const botPlaceholderMsg: MessageItem = {
      id: botMsgId,
      role: 'clou',
      content: '',
      timestamp: 'Clou · şimdi',
    }

    setTargetMessages((curr) => [...curr, userMsg, botPlaceholderMsg])
    setInput('')
    setReplying(true)

    const conversationHistory = currentList.map((m) => ({
      role: m.role,
      text: m.content,
    }))

    let finalReply = ''

    try {
      finalReply = await streamGemini(
        apiKey,
        currentMode,
        conversationHistory,
        clean,
        (streamedText) => {
          setTargetMessages((curr) =>
            curr.map((m) => (m.id === botMsgId ? { ...m, content: streamedText } : m))
          )
        }
      )

      if (finalReply && voiceGender !== 'off') {
        setSpeakingId(botMsgId)
        speakText(finalReply, voiceGender, () => {
          setSpeakingId((curr) => (curr === botMsgId ? null : curr))
        })
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu.'
      const errorContent = currentMode
        ? 'Kelimelerim sana ulaşırken küçük bir aksilik oldu sevgilim (' + errorMessage + '). API anahtarını kontrol edebilir misin?'
        : 'Bağlantı sırasında bir hata oluştu: ' + errorMessage + '. Lütfen API anahtarınızı kontrol edin.'

      setTargetMessages((curr) =>
        curr.map((m) => (m.id === botMsgId ? { ...m, content: errorContent } : m))
      )
    } finally {
      setReplying(false)
      isSendingRef.current = false
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    event.stopPropagation()
    if (isSendingRef.current || replying) return
    sendMessage()
  }

  return (
    <main className="app-shell">
      <div className="ambient-cloud ambient-one" />
      <div className="ambient-cloud ambient-two" />

      <section
        className={'phone-frame' + (emotionalMode ? ' emotional-mode' : '')}
        aria-label="Clou AI yol arkadaşı"
      >
        <header className="topbar" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>

            <div>
              <p className="brand-name">Clou AI</p>
              <p className="status">
                <span />
                Seninle, şimdi
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Ses seçimi"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'rgba(255, 255, 255, 0.72)',
              padding: '4px',
              borderRadius: '999px',
              border: '1px solid rgba(94, 168, 230, 0.25)',
            }}
          >
            <button
              type="button"
              onClick={() => changeVoiceGender('off')}
              style={{
                border: 'none',
                borderRadius: '999px',
                padding: '5px 9px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                background: voiceGender === 'off' ? '#4a90e2' : 'transparent',
                color: voiceGender === 'off' ? '#fff' : '#3a556e',
              }}
            >
              🔇 Sessiz
            </button>
            <button
              type="button"
              onClick={() => changeVoiceGender('female')}
              style={{
                border: 'none',
                borderRadius: '999px',
                padding: '5px 9px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                background: voiceGender === 'female' ? '#4a90e2' : 'transparent',
                color: voiceGender === 'female' ? '#fff' : '#3a556e',
              }}
            >
              👩 Kadın
            </button>
            <button
              type="button"
              onClick={() => changeVoiceGender('male')}
              style={{
                border: 'none',
                borderRadius: '999px',
                padding: '5px 9px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                background: voiceGender === 'male' ? '#4a90e2' : 'transparent',
                color: voiceGender === 'male' ? '#fff' : '#3a556e',
              }}
            >
              👨 Erkek
            </button>
          </div>
        </header>

        <div className="mode-switch" role="group" aria-label="Asistan modu">
          <button
            type="button"
            className={!emotionalMode ? 'selected' : ''}
            onClick={() => switchMode(false)}
            aria-pressed={!emotionalMode}
          >
            Standart Asistan
          </button>

          <button
            type="button"
            className={emotionalMode ? 'selected' : ''}
            onClick={() => switchMode(true)}
            aria-pressed={emotionalMode}
          >
            <Icon name="sparkles" size={15} />
            Duygusal Bağ Modu
          </button>
        </div>

        <div className="conversation" aria-live="polite">
          <div className="hero">
            <div className="avatar-wrap" aria-hidden="true">
              <div className="avatar-glow" />

              <div className="cloud-avatar">
                <span className="cloud-lobe lobe-left" />
                <span className="cloud-lobe lobe-top" />
                <span className="cloud-lobe lobe-right" />
                <span className="cloud-base" />
              </div>
            </div>

            <p className="eyebrow">SANA AİT SAKİN BİR ALAN</p>
            <h1>Merhaba, ben Clou</h1>
          </div>

          <div className="message-list">
            {messages.length === 0 && (
              <div className="clou-message cloud-bubble">
                <p>Merhaba</p>
                <span>Clou · şimdi</span>
              </div>
            )}

            {messages.map((item) =>
              item.role === 'user' ? (
                <div
                  className="user-message"
                  key={item.id}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}
                >
                  <div>{item.content}</div>
                  <button
                    type="button"
                    onClick={() => setInput(item.content)}
                    style={{
                      fontSize: '11px',
                      opacity: 0.75,
                      background: 'transparent',
                      border: 'none',
                      color: 'inherit',
                      cursor: 'pointer',
                      padding: '0',
                    }}
                  >
                    ✏️ Düzenle
                  </button>
                </div>
              ) : (
                <div className="clou-message cloud-bubble compact" key={item.id}>
                  {item.content ? (
                    <p>{item.content}</p>
                  ) : (
                    <div className="typing" style={{ padding: '4px 0', background: 'transparent', boxShadow: 'none' }}>
                      <i />
                      <i />
                      <i />
                    </div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginTop: '4px' }}>
                    <span>{item.timestamp}</span>
                    {item.content && (
                      <button
                        type="button"
                        onClick={() => handleListenMessage(item.id, item.content)}
                        style={{
                          fontSize: '11px',
                          background: 'rgba(94, 168, 230, 0.14)',
                          border: 'none',
                          borderRadius: '999px',
                          padding: '3px 8px',
                          color: '#2c5a85',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        {speakingId === item.id ? '⏹ Durdur' : '🔊 Dinle'}
                      </button>
                    )}
                  </div>
                </div>
              )
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        <div className="bottom-area">
          <form className="message-bar" onSubmit={submit}>
            <label className="sr-only" htmlFor="message">
              Clou'ya mesaj yaz
            </label>

            <input
              id="message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={replying ? 'Clou yanıtlıyor...' : "Clou'ya bir şey söyle..."}
              autoComplete="off"
              disabled={replying}
            />

            <button
              className="send-button"
              type="submit"
              aria-label="Mesajı gönder"
              disabled={!input.trim() || replying}
              title={replying ? 'Yanıt bekleniyor...' : 'Gönder'}
            >
              <Icon name="arrow" size={20} />
            </button>
          </form>

          <p className="mode-note">
            {emotionalMode
              ? 'Clou duygularına özenle eşlik ediyor'
              : 'Clou net ve doğrudan yanıt veriyor'}
          </p>
        </div>

        {showSettings && (
          <div
            className="modal-backdrop"
            onClick={() => setShowSettings(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title-group">
                  <h2 id="modal-title">Clou Ayarları</h2>
                  <p>Google Gemini 3.5 Flash</p>
                </div>

                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setShowSettings(false)}
                  aria-label="Kapat"
                >
                  <Icon name="x" size={18} />
                </button>
              </div>

              <div className="modal-body">
                <div>
                  <label className="field-label" htmlFor="apiKeyInput">
                    Gemini API Anahtarı
                  </label>

                  <div className="input-with-action">
                    <input
                      id="apiKeyInput"
                      className="settings-input"
                      type={showKeyText ? 'text' : 'password'}
                      placeholder="AIzaSy..."
                      value={tempApiKey}
                      onChange={(e) => setTempApiKey(e.target.value)}
                      autoComplete="off"
                    />

                    <button
                      type="button"
                      className="toggle-visibility-btn"
                      onClick={() => setShowKeyText(!showKeyText)}
                      aria-label={showKeyText ? 'Gizle' : 'Göster'}
                    >
                      <Icon name={showKeyText ? 'eye-off' : 'eye'} size={18} />
                    </button>
                  </div>
                </div>

                <div className="key-status-row">
                  <div className={'status-indicator ' + (tempApiKey.trim() ? 'active' : 'missing')}>
                    <span className="status-dot" />
                    <span>{tempApiKey.trim() ? 'API Anahtarı Girildi' : 'API Anahtarı Yok'}</span>
                  </div>

                  {tempApiKey && (
                    <button type="button" className="clear-key-btn" onClick={clearApiKey}>
                      Temizle
                    </button>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowSettings(false)}>
                  İptal
                </button>

                <button type="button" className="btn-primary" onClick={saveApiKey}>
                  {saveToast ? 'Kaydedildi ✓' : 'Kaydet'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  )
}
