import { detectLang } from '../lang'
import type { LangCode, Transcript } from '../types'
import { API_URL, type ASRProvider, type StreamingASR } from './types'

interface SpeechRec {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

const SpeechRecCtor = (): (new () => SpeechRec) | undefined => {
  const w = window as unknown as Record<string, new () => SpeechRec>
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

const BCP47: Partial<Record<LangCode, string>> = {
  hi: 'hi-IN',
  en: 'en-IN',
  sat: 'hi-IN',
  hoc: 'hi-IN',
  unr: 'hi-IN',
}

export class BrowserASR implements StreamingASR {
  name = 'browser-webspeech'
  online = true

  supported() {
    return !!SpeechRecCtor()
  }

  listen(lang: LangCode, on: Parameters<StreamingASR['listen']>[1]) {
    const Ctor = SpeechRecCtor()
    if (!Ctor) {
      on.error('unsupported')
      on.end()
      return { stop: () => {} }
    }
    const rec = new Ctor()
    rec.lang = BCP47[lang] ?? 'hi-IN'
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (!r.isFinal) {
          interim += r[0].transcript
          continue
        }
        const endedAt = performance.now()
        const spoken = r[0].transcript.trim()
        const detected = detectLang(spoken)
        on.final(
          {
            provider: `${this.name} · ${detected.labelEn}`,
            confidence: r[0].confidence || 0.9,
            latencyMs: 0,
            verified: false,
            text: spoken,
            lang: detected.lang,
          },
          endedAt,
        )
      }
      on.interim(interim)
    }
    rec.onerror = (e) => on.error(e.error)
    rec.onend = () => on.end()
    rec.start()
    return { stop: () => rec.stop() }
  }
}

export class ServerASR implements ASRProvider {
  name = 'server'
  online = true

  async transcribe(audio: Blob | MediaStream, lang: LangCode): Promise<Transcript> {
    if (!(audio instanceof Blob)) throw new Error('ServerASR needs a recorded Blob')
    const t0 = performance.now()
    const form = new FormData()
    form.append('audio', audio, 'audio.webm')
    form.append('lang', lang)
    const res = await fetch(`${API_URL}/asr`, { method: 'POST', body: form })
    if (!res.ok) throw new Error(`asr ${res.status}`)
    const body = await res.json()
    const detected = detectLang(body.text ?? '')
    return {
      provider: body.provider ?? this.name,
      confidence: body.confidence ?? 0,
      latencyMs: Math.round(performance.now() - t0),
      verified: false,
      text: body.text ?? '',
      lang: body.text ? detected.lang : lang,
    }
  }
}

export class MockASR implements ASRProvider {
  name = 'mock'
  online = false

  async transcribe(_audio: Blob | MediaStream, lang: LangCode): Promise<Transcript> {
    return { provider: this.name, confidence: 0, latencyMs: 0, verified: false, text: '', lang }
  }
}