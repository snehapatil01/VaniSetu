import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pic } from '@/components/ui'
import { useLive } from '@/lib/channel'
import { db } from '@/lib/db'
import { useLearn } from '@/lib/hooks'
import { detectLang, normHi } from '@/lib/lang'
import { translator, tts } from '@/lib/providers'
import { BUILTIN_BY_HI, hindiToEnglish } from '@/lib/providers/translation'
import { RURAL_LANG_CHOICES } from '@/pages/Login'
import type { LangCode, TribalLang, User, Utterance } from '@/lib/types'
import { KidBtn, STUDENT_UI } from './kid'

async function speakSequential(text: string, lang: LangCode, fallbackHi?: string) {
  await tts.speak(text, lang, fallbackHi)
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    await new Promise<void>((resolve) => {
      const started = Date.now()
      const timer = window.setInterval(() => {
        if (!window.speechSynthesis.speaking || Date.now() - started > 4500) {
          window.clearInterval(timer)
          resolve()
        }
      }, 120)
    })
  }
}

async function resolveHindiDevanagari(raw: string, lessonId?: string): Promise<string> {
  const cleaned = raw.trim()
  const lower = cleaned.toLowerCase()
  if (lower === 'morning' || lower === 'good morning') return '\u0938\u0941\u092A\u094D\u0930\u092D\u093E\u0924'
  const det = detectLang(cleaned)
  if (det.lang === 'hi') return cleaned
  const trHi = await translator.translate(cleaned, det.lang, 'hi', { lessonId })
  const outHi = (trHi.native || trHi.alt || '').trim()
  if (outHi && outHi.toLowerCase() !== lower) return outHi
  for (const [hiWord, entry] of BUILTIN_BY_HI.entries()) {
    if (entry.en.toLowerCase() === lower) return hiWord
  }
  return cleaned
}

export default function Listen() {
  const { user, cls, lesson, studentLang } = useLearn()
  const [ruralText, setRuralText] = useState('')
  const [hindiText, setHindiText] = useState('')
  const [englishText, setEnglishText] = useState('')
  const latest = useLiveQuery(
    async () => (cls ? (await db.utterances.where('classId').equals(cls.id).sortBy('at')).at(-1) : undefined),
    [cls?.id],
  )

  const savedTribal: TribalLang =
    ((user as (User & { preferredLang?: TribalLang }) | undefined)?.preferredLang) ??
    (studentLang === 'sat' || studentLang === 'hoc' || studentLang === 'unr' ? studentLang : 'sat')
  const ruralInfo = RURAL_LANG_CHOICES.find((r) => r.code === savedTribal) ?? RURAL_LANG_CHOICES[0]

  const resolveAndPlay = useCallback(
    async (u: Utterance, autoSpeak: boolean) => {
      const outHi = await resolveHindiDevanagari(u.hi, u.lessonId)
      const trRural =
        u.translation.to === savedTribal && u.translation.available && u.translation.native
          ? u.translation
          : await translator.translate(outHi, 'hi', savedTribal, { lessonId: u.lessonId })
      const outRural = trRural.native || trRural.alt || outHi
      const detRaw = detectLang(u.hi)
      const outEn =
        detRaw.lang === 'en'
          ? u.hi.trim()
          : BUILTIN_BY_HI.get(outHi)?.en || hindiToEnglish(outHi)

      setRuralText(outRural)
      setHindiText(outHi)
      setEnglishText(outEn)

      if (autoSpeak) {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel()
        }
        await speakSequential(outRural, savedTribal, outHi)
        await speakSequential(outHi, 'hi', outHi)
        await speakSequential(outEn, 'en')
      }
    },
    [savedTribal],
  )

  useLive((msg) => {
    if (msg.type === 'utterance' && msg.utterance.classId === cls?.id) {
      void resolveAndPlay(msg.utterance, true)
    }
  })

  const opened = useRef(false)
  useEffect(() => {
    if (latest) {
      void resolveAndPlay(latest, !opened.current)
      opened.current = true
    }
  }, [latest, resolveAndPlay])

  if (!cls) return null

  if (!latest) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <span className="animate-pulse text-9xl" aria-hidden>{'\uD83D\uDC42'}</span>
        <p lang={savedTribal} className="text-2xl font-bold text-leaf-dark">{STUDENT_UI[savedTribal].waitingTeacherLive}</p>
        <p className="text-lg font-bold text-ink">{STUDENT_UI.hi.waitingTeacherLive}</p>
        <p className="text-base text-ink-soft">{STUDENT_UI.en.waitingTeacherLive}</p>
      </div>
    )
  }

  const shownHi = hindiText || latest.hi
  const key = normHi(shownHi)
  const item = lesson?.items.find((it) => normHi(it.hi) === key)
  const shownRural = ruralText || shownHi
  const shownEn = englishText || BUILTIN_BY_HI.get(shownHi)?.en || hindiToEnglish(shownHi)

  return (
    <div className="flex flex-col items-center gap-5 py-4 text-center" aria-live="polite">
      {item && <Pic item={item} lang={savedTribal} className="text-8xl" />}

      <div className="w-full space-y-3 rounded-3xl border-4 border-leaf bg-white p-5 shadow-sm">
        {/* 1. Selected Rural Mother Tongue */}
        <div>
          <span className="text-xs font-bold uppercase text-leaf-dark">{ruralInfo.nativeName} ({ruralInfo.en})</span>
          <p lang={savedTribal} className="text-4xl font-bold leading-relaxed text-leaf-dark">
            {shownRural}
          </p>
        </div>

        {/* 2. Mandatory Hindi */}
        <div className="border-t-2 border-cream-deep pt-3">
          <span className="text-xs font-bold uppercase text-ink-soft">{'\u0939\u093F\u0928\u094D\u0926\u0940'} (Hindi)</span>
          <p className="text-3xl font-bold text-ink">{shownHi}</p>
        </div>

        {/* 3. Mandatory English */}
        <div className="border-t-2 border-cream-deep pt-3">
          <span className="text-xs font-bold uppercase text-ink-soft">English</span>
          <p className="text-2xl font-semibold text-ink-soft">{shownEn}</p>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <KidBtn
          icon={"\uD83D\uDD0A"}
          label={`${ruralInfo.nativeName} + \u0939\u093F\u0928\u094D\u0926\u0940 + English`}
          tone="leaf"
          onClick={() => void resolveAndPlay(latest, true)}
        />
        <KidBtn
          icon={"\uD83D\uDDE3\uFE0F"}
          label={ruralInfo.nativeName}
          tone="soft"
          onClick={() => void speakSequential(shownRural, savedTribal, shownHi)}
        />
        <KidBtn
          icon={"\uD83D\uDDE3\uFE0F"}
          label={"\u0939\u093F\u0928\u094D\u0926\u0940"}
          tone="soft"
          onClick={() => void speakSequential(shownHi, 'hi', shownHi)}
        />
        <KidBtn
          icon={"\uD83D\uDDE3\uFE0F"}
          label="English"
          tone="soft"
          onClick={() => void speakSequential(shownEn, 'en')}
        />
      </div>
    </div>
  )
}