import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { entryFor, Pic, useGlossary } from '@/components/ui'
import { useLearn } from '@/lib/hooks'
import { detectLang } from '@/lib/lang'
import { translator } from '@/lib/providers'
import { BUILTIN_BY_HI, hindiToEnglish } from '@/lib/providers/translation'
import type { TribalLang } from '@/lib/types'
import { ruralLessonTitle, ruralWordFor, Say, sayRural, sayWord, STUDENT_UI } from './kid'

const tribalOrUndefined = (l: string): TribalLang | undefined =>
  l === 'sat' || l === 'hoc' || l === 'unr' ? l : undefined

export default function LessonView() {
  const { cls, lessons, lesson: defaultLesson, studentLang } = useLearn()
  const [params] = useSearchParams()
  const lesson = lessons?.find((l) => l.id === params.get('lesson')) ?? defaultLesson
  const glossary = useGlossary(tribalOrUndefined(studentLang))
  const [customInput, setCustomInput] = useState('')
  const [customNotes, setCustomNotes] = useState<{ id: string; text: string; hi: string; en: string }[]>([])

  if (!cls || !lesson) return null
  const ui = STUDENT_UI[studentLang]
  const lessonTitle = ruralLessonTitle(lesson, studentLang)
  const picLang = tribalOrUndefined(studentLang)

  async function addCustomWord(e: React.FormEvent) {
    e.preventDefault()
    const raw = customInput.trim()
    if (!raw) return
    const det = detectLang(raw)
    const tr = await translator.translate(raw, det.lang, studentLang)
    const converted = tr.native || raw
    const trHi = await translator.translate(raw, det.lang, 'hi')
    const hiText = trHi.native || raw
    const enText = hindiToEnglish(hiText)
    setCustomNotes((prev) => [{ id: String(Date.now()), text: converted, hi: hiText, en: enText }, ...prev])
    setCustomInput('')
    sayRural(converted, studentLang, raw)
  }

  return (
    <div className="space-y-4">
      <h1 className="flex items-center justify-center gap-3 text-3xl font-bold text-leaf-dark">
        <span className="text-5xl" aria-hidden>{lesson.emoji}</span>
        <span>{lessonTitle}</span>
        <Say hi={lessonTitle} onSay={() => sayRural(lessonTitle, studentLang, lesson.titleHi)} />
      </h1>

      <form onSubmit={addCustomWord} className="flex gap-2 rounded-3xl border-4 border-saffron bg-saffron-soft/40 p-3">
        <input
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder={ui.addCustomWord}
          className="min-h-14 flex-1 rounded-2xl border-2 border-cream-deep bg-white px-4 text-xl font-bold focus:border-leaf"
        />
        <button
          type="submit"
          disabled={!customInput.trim()}
          className="min-h-14 rounded-2xl bg-leaf px-5 text-lg font-bold text-white disabled:opacity-40"
        >
          ➕ {ui.add}
        </button>
      </form>

      {customNotes.length > 0 && (
        <ul className="space-y-2">
          {customNotes.map((cn) => (
            <li key={cn.id} className="flex items-center justify-between gap-3 rounded-3xl border-4 border-leaf bg-leaf-soft/50 p-4">
              <div>
                <p lang={studentLang} className="text-3xl font-bold text-leaf-dark">{cn.text}</p>
                <p className="text-lg text-ink-soft">🇮🇳 हिन्दी: {cn.hi}</p>
                <p className="text-lg text-ink-soft">🇬🇧 English: {cn.en}</p>
              </div>
              <Say hi={cn.text} onSay={() => sayRural(cn.text, studentLang)} />
            </li>
          ))}
        </ul>
      )}

      <ul className="space-y-3">
        {lesson.items.map((it) => {
          const e = entryFor(glossary, it.hi)
          const primaryText = ruralWordFor(it, studentLang, e)
          const hiText = it.hi
          const enText = it.en || BUILTIN_BY_HI.get(it.hi)?.en || hindiToEnglish(it.hi)
          
          return (
            <li key={it.id} className="flex items-center gap-4 rounded-3xl border-4 border-cream-deep bg-white p-4">
              {it.kind === 'word' ? <Pic item={it} lang={picLang} className="text-5xl" /> : <span className="text-4xl" aria-hidden>💬</span>}
              <div className="min-w-0 flex-1 space-y-1">
                {/* 1. Mother Tongue (Primary) */}
                <p lang={studentLang} className="text-3xl font-bold leading-relaxed text-leaf-dark">
                  {primaryText}
                </p>
                {/* 2. Compulsory Hindi Translation */}
                {studentLang !== 'hi' && (
                  <p className="text-xl font-semibold text-ink">
                    <span className="mr-1 text-sm">🇮🇳</span> {hiText}
                  </p>
                )}
                {/* 3. Compulsory English Translation */}
                {studentLang !== 'en' && (
                  <p className="text-lg text-ink-soft">
                    <span className="mr-1 text-sm">🇬🇧</span> {enText}
                  </p>
                )}
              </div>
              <Say hi={primaryText} onSay={() => sayWord(studentLang, it, e)} />
            </li>
          )
        })}
      </ul>

      <Link
        to={`/student/play?mode=practice&lesson=${lesson.id}`}
        aria-label={ui.practiceNow}
        className="flex min-h-20 items-center justify-center gap-3 rounded-3xl bg-leaf text-2xl font-bold text-white"
      >
        ✏️ <span>{ui.practiceNow}</span>
      </Link>
    </div>
  )
}