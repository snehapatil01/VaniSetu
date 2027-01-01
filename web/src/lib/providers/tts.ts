import { db } from '../db'
import { normHi } from '../lang'
import type { AudioOutput, LangCode } from '../types'
import type { TTSProvider } from './types'

let current: HTMLAudioElement | null = null

export function playBlob(blob: Blob): Promise<void> {
  current?.pause()
  speechSynthesis?.cancel()
  const url = URL.createObjectURL(blob)
  const audio = new Audio(url)
  current = audio
  return new Promise((resolve, reject) => {
    audio.onended = audio.onpause = () => {
      URL.revokeObjectURL(url)
      resolve()
    }
    audio.onerror = () => reject(new Error('audio playback failed'))
    audio.play().catch(reject)
  })
}

export const clipId = (lang: LangCode, sourceHi: string) => `${lang}|${normHi(sourceHi)}`

// Map Ol Chiki (Santali) to Indian phonetic syllables for accurate hi-IN speech synthesis
const OL_CHIKI_TO_HI: Record<string, string> = {
  'ᱚ': 'अ', 'ᱛ': 'त', 'ᱜ': 'ग', 'ᱝ': 'ङ', 'ᱞ': 'ल',
  'ᱟ': 'आ', 'ᱠ': 'क', 'ᱡ': 'ज', 'ᱢ': 'म', 'ᱣ': 'व',
  'ᱤ': 'इ', 'ᱥ': 'स', 'ᱦ': 'ह', 'ᱧ': 'ञ', 'ᱨ': 'र',
  'ᱩ': 'उ', 'ᱪ': 'च', 'ᱫ': 'द', 'ᱬ': 'ण', 'ᱭ': 'य',
  'ᱮ': 'ए', 'ᱯ': 'प', 'ᱰ': 'ड', 'ᱱ': 'न', 'ᱲ': 'ड़',
  'ᱳ': 'ओ', 'ᱴ': 'ट', 'ᱵ': 'ब', 'ᱶ': 'व', 'ᱷ': 'ह',
  'ᱸ': 'ं', 'ᱹ': 'अ', 'ᱺ': 'ं', 'ᱻ': '', 'ᱼ': '', 'ᱽ': '्',
  '᱐': '0', '᱑': '1', '᱒': '2', '᱓': '3', '᱔': '4',
  '᱕': '5', '᱖': '6', '᱗': '7', '᱘': '8', '᱙': '9',
}

// Map Warang Citi (Ho) to Indian phonetic syllables for accurate hi-IN speech synthesis
const WARANG_TO_HI: Record<string, string> = {
  '𑢠': 'ङ', '𑢡': 'अ', '𑢢': 'इ', '𑢣': 'उ', '𑢤': 'व', '𑢥': 'य',
  '𑢦': 'ई', '𑢧': 'ऊ', '𑢨': 'ए', '𑢩': 'ओ', '𑢪': 'ङ', '𑢫': 'ग',
  '𑢬': 'क', '𑢭': 'ञ', '𑢮': 'ज', '𑢯': 'च', '𑢰': 'ण', '𑢱': 'ड',
  '𑢲': 'ट', '𑢳': 'न', '𑢴': 'द', '𑢵': 'त', '𑢶': 'म', '𑢷': 'ब',
  '𑢸': 'प', '𑢹': 'ह', '𑢺': 'ल', '𑢻': 'ड़', '𑢼': 'र', '𑢽': 'ष',
  '𑢾': 'स', '𑢿': 'व',
  '𑣀': 'ङ', '𑣁': 'अ', '𑣂': 'इ', '𑣃': 'उ', '𑣄': 'व', '𑣅': 'य',
  '𑣆': 'ई', '𑣇': 'ऊ', '𑣈': 'ए', '𑣉': 'ओ', '𑣊': 'ङ', '𑣋': 'ग',
  '𑣌': 'क', '𑣍': 'ञ', '𑣎': 'ज', '𑣏': 'च', '𑣐': 'ण', '𑣑': 'ड',
  '𑣒': 'ट', '𑣓': 'न', '𑣔': 'द', '𑣕': 'त', '𑣖': 'म', '𑣗': 'ब',
  '𑣘': 'प', '𑣙': 'ह', '𑣚': 'ल', '𑣛': 'ड़', '𑣜': 'र', '𑣝': 'ष',
  '𑣞': 'स', '𑣟': 'व',
}

function makeSpeakable(text: string, lang: LangCode, fallbackHi?: string): string {
  const clean = text.trim()
  if (!clean) return fallbackHi ?? ''
  if (lang === 'en' || lang === 'hi') return clean

  // Convert Ol Chiki to Indian Devanagari phonetics so hi-IN pronounces Santali vowels & consonants naturally
  if (/[\u1C50-\u1C7F]/.test(clean)) {
    const phon = [...clean].map((c) => OL_CHIKI_TO_HI[c] ?? c).join('')
    return phon.trim() || fallbackHi || clean
  }
  // Convert Warang Citi to Indian Devanagari phonetics so hi-IN pronounces Ho naturally
  if (/[\u{118A0}-\u{118FF}]/u.test(clean)) {
    const phon = [...clean].map((c) => WARANG_TO_HI[c] ?? c).join('')
    return phon.trim() || fallbackHi || clean
  }
  return clean
}

export class RecordedTTS implements TTSProvider {
  name = 'recorded'

  async speak(text: string, lang: LangCode, sourceHi?: string): Promise<AudioOutput> {
    const t0 = performance.now()
    const clip = await db.audio.get(clipId(lang, sourceHi ?? text))
    const meta = (ok: boolean): AudioOutput => ({
      provider: this.name,
      confidence: ok ? 1 : 0,
      latencyMs: Math.round(performance.now() - t0),
      verified: ok,
      kind: ok ? 'recorded' : 'none',
      status: ok ? 'played' : 'pending',
    })
    if (!clip) return meta(false)
    void playBlob(clip.blob).catch(() => {})
    return meta(true)
  }
}

export class BrowserTTS implements TTSProvider {
  name = 'browser-synth'

  async speak(text: string, lang: LangCode, sourceHi?: string): Promise<AudioOutput> {
    const t0 = performance.now()
    const meta = (status: AudioOutput['status']): AudioOutput => ({
      provider: this.name,
      confidence: status === 'played' ? 0.85 : 0,
      latencyMs: Math.round(performance.now() - t0),
      verified: false,
      kind: status === 'played' ? 'synth' : 'none',
      status,
    })
    if (!('speechSynthesis' in window)) return meta('unsupported')
    const speakText = makeSpeakable(text, lang, sourceHi)
    if (!speakText) return meta('pending')

    current?.pause()
    speechSynthesis.cancel()

    const u = new SpeechSynthesisUtterance(speakText)
    const targetBcp = lang === 'en' ? 'en-IN' : 'hi-IN'
    u.lang = targetBcp
    const voices = speechSynthesis.getVoices()
    const pickedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetBcp.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang === 'en' ? 'en' : 'hi')) ||
      voices.find((v) => v.lang.toLowerCase().includes('in'))
    if (pickedVoice) u.voice = pickedVoice
    u.rate = lang === 'hi' || lang === 'en' ? 0.92 : 0.84
    u.pitch = lang === 'sat' ? 1.04 : lang === 'hoc' ? 0.96 : 1.0
    speechSynthesis.speak(u)
    return meta('played')
  }
}

export class ChainTTS implements TTSProvider {
  name = 'chain'
  private recorded = new RecordedTTS()
  private synth = new BrowserTTS()

  async speak(text: string, lang: LangCode, sourceHi?: string): Promise<AudioOutput> {
    const rec = await this.recorded.speak(text, lang, sourceHi)
    if (rec.status === 'played') return rec
    return this.synth.speak(text, lang, sourceHi)
  }
}