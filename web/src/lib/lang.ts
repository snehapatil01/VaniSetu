import type { LangCode, Outcome, Subject, TribalEntry, TribalLang } from './types'

export const TRIBAL_LANGS: TribalLang[] = ['sat', 'hoc', 'unr']

interface LangInfo {
  hi: string
  en: string
  nativeScript: string
  altScript?: string
  mtHi: string
  mtEn: string
  mtCovered: boolean
}

export const LANGS: Record<TribalLang, LangInfo> = {
  sat: {
    hi: 'संथाली',
    en: 'Santali',
    nativeScript: 'Ol Chiki',
    altScript: 'Latin',
    mtCovered: true,
    mtHi: 'IndicTrans2 (AI4Bharat) संथाली को कवर करता है — सर्वर से जुड़ने पर उपलब्ध।',
    mtEn: 'Covered by AI4Bharat IndicTrans2 — available once the server model is connected.',
  },
  hoc: {
    hi: 'हो',
    en: 'Ho',
    nativeScript: 'Warang Citi',
    altScript: 'Devanagari',
    mtCovered: false,
    mtHi: 'IndicTrans2 में नहीं है। योजना: शब्दकोश + शिक्षक सुधार + LLM-सहायता, मातृभाषी द्वारा जाँच।',
    mtEn: 'Not covered by IndicTrans2. Plan: glossary + teacher corrections + LLM-assisted drafts, verified by native speakers.',
  },
  unr: {
    hi: 'मुंडारी',
    en: 'Mundari',
    nativeScript: 'Devanagari',
    mtCovered: false,
    mtHi: 'IndicTrans2 में नहीं है। योजना: शब्दकोश + शिक्षक सुधार + LLM-सहायता, मातृभाषी द्वारा जाँच।',
    mtEn: 'Not covered by IndicTrans2. Plan: glossary + teacher corrections + LLM-assisted drafts, verified by native speakers.',
  },
}

export const SUBJECTS: Record<Subject, { hi: string; en: string; emoji: string }> = {
  hindi: { hi: 'हिंदी भाषा', en: 'Hindi Bhasha', emoji: '📖' },
  ganit: { hi: 'गणित', en: 'Ganit (Math)', emoji: '🔢' },
  paryavaran: { hi: 'पर्यावरण', en: 'Paryavaran (EVS)', emoji: '🌳' },
}

export const OUTCOMES: Record<Outcome, { hi: string; en: string }> = {
  oral: { hi: 'मौखिक भाषा', en: 'Oral language' },
  vocab: { hi: 'शब्द भंडार', en: 'Vocabulary' },
  numeracy: { hi: 'संख्या ज्ञान', en: 'Number sense' },
  evs: { hi: 'आस-पास की समझ', en: 'Environmental awareness' },
}

export function normHi(s: string): string {
  return s
    .toLowerCase()
    .replace(/[।॥.,!?;:'"()\-–—]/g, ' ')
    .replace(/ं/g, 'ं')
    .replace(/\s+/g, ' ')
    .trim()
}

export const hasText = (e?: TribalEntry | null) => !!(e && (e.native || e.alt))

export function pickScript(e: TribalEntry, useAlt: boolean): string {
  return (useAlt ? e.alt || e.native : e.native || e.alt) ?? ''
}

const DIGIT_BASE: Record<TribalLang, number> = {
  sat: 0x1c50,
  hoc: 0x118e0,
  unr: 0x0966,
}

export function nativeDigits(lang: TribalLang, n: number): string {
  return [...String(n)].map((d) => String.fromCodePoint(DIGIT_BASE[lang] + Number(d))).join('')
}

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

/** Automatic script & language identification for spoken or typed input. */
export function detectLang(text: string): { lang: LangCode; labelHi: string; labelEn: string } {
  const s = text.trim()
  if (/[\u1C50-\u1C7F]/.test(s)) return { lang: 'sat', labelHi: 'संथाली (Ol Chiki)', labelEn: 'Santali (Ol Chiki)' }
  if (/[\u{118A0}-\u{118FF}]/u.test(s)) return { lang: 'hoc', labelHi: 'हो (Warang Citi)', labelEn: 'Ho (Warang Citi)' }
  if (/[\u0900-\u097F]/.test(s)) {
    if (/(जोहार|अ़बु|मिद्|बार|अपे|उपुन|मोंड़े|बुरु|दिरि|सिंगि)/i.test(s)) {
      return { lang: 'unr', labelHi: 'मुंडारी', labelEn: 'Mundari' }
    }
    return { lang: 'hi', labelHi: 'हिंदी', labelEn: 'Hindi' }
  }
  if (/(johar|mit'|bar|ape|upun|mone|turui|eae|iral|are|gel|abu)/i.test(s)) {
    return { lang: 'sat', labelHi: 'संथाली (Latin)', labelEn: 'Santali (Latin)' }
  }
  return { lang: 'en', labelHi: 'अंग्रेज़ी', labelEn: 'English' }
}

const KNOWN_NAMES: Record<string, string> = {
  'सुनीता मैम': "Sunita Ma'am",
  'रमेश सर': 'Ramesh Sir',
  'अनीता मैम': "Anita Ma'am",
  'कक्षा 1': 'Class 1',
  'कक्षा 2': 'Class 2',
  'कक्षा 3': 'Class 3',
  'एडमिन': 'Admin',
}

const DEVA_MAP: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': '',
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ड़': 'r', 'ढ़': 'rh',
}

/** Transliterates Hindi Devanagari names/titles cleanly when UI is switched to English. */
export function displayText(text: string | undefined, uiLang: 'hi' | 'en'): string {
  if (!text) return ''
  if (uiLang === 'hi') return text
  const clean = text.trim()
  if (KNOWN_NAMES[clean]) return KNOWN_NAMES[clean]
  if (!/[\u0900-\u097F]/.test(clean)) return clean
  return clean
    .split(/\s+/)
    .map((word) => {
      if (KNOWN_NAMES[word]) return KNOWN_NAMES[word]
      let out = ''
      for (let i = 0; i < word.length; i++) {
        const ch = word[i]
        const next = word[i + 1]
        if (DEVA_MAP[ch] !== undefined) {
          out += DEVA_MAP[ch]
          const isConsonant = ch >= 'क' && ch <= 'ह'
          const nextIsMatra = next && 'ािीुूेैोौ्'.includes(next)
          if (isConsonant && !nextIsMatra && i < word.length - 1) out += 'a'
        } else {
          out += ch
        }
      }
      return out ? out[0].toUpperCase() + out.slice(1) : word
    })
    .join(' ')
}