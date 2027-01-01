import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cx, entryFor, Pic, useGlossary } from '@/components/ui'
import { download } from '@/lib/glossary'
import { BUILTIN_BY_HI, hindiToEnglish } from '@/lib/providers/translation'
import { useLearn } from '@/lib/hooks'
import { usePrefs } from '@/lib/store'
import type { GlossaryEntry, LangCode, LessonItem, TribalLang } from '@/lib/types'
import { KidBtn, ruralWordFor, Say, sayWord, STUDENT_UI } from './kid'

const tribalOrUndefined = (l: string): TribalLang | undefined =>
  l === 'sat' || l === 'hoc' || l === 'unr' ? l : undefined

export function Flashcard({ item, lang, entry }: { item: LessonItem; lang: LangCode; entry?: GlossaryEntry }) {
  const [flipped, setFlipped] = useState(false)
  const wordText = ruralWordFor(item, lang, entry)
  const picLang = tribalOrUndefined(lang)
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={wordText}
        aria-pressed={flipped}
        onClick={() => {
          setFlipped(!flipped)
          if (!flipped) void sayWord(lang, item, entry)
        }}
        className={cx(
          'flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-3xl border-4 p-3 text-center',
          flipped ? 'border-leaf bg-leaf-soft' : 'border-saffron bg-white',
        )}
      >
        {flipped ? (
          <span className="flex flex-col items-center gap-1">
            <span lang={lang} className="text-3xl font-bold leading-relaxed text-leaf-dark">
              {wordText}
            </span>
            {lang !== 'hi' && <span className="text-lg font-bold text-ink">{'\uD83C\uDDEE\uD83C\uDDF3'} {item.hi}</span>}
            {lang !== 'en' && (
              <span className="text-base text-ink-soft">
                {'\uD83C\uDDEC\uD83C\uDDE7'} {item.en || BUILTIN_BY_HI.get(item.hi)?.en || hindiToEnglish(item.hi)}
              </span>
            )}
          </span>
        ) : (
          <Pic item={item} lang={picLang} className="text-7xl" />
        )}
      </button>
      <Say hi={wordText} onSay={() => sayWord(lang, item, entry)} className="absolute -right-1 -top-1 size-14 text-2xl" />
    </div>
  )
}

export default function Practice() {
  const { cls, lessons, lesson: current, studentLang } = useLearn()
  const [lessonId, setLessonId] = useState<string>()
  const altScript = usePrefs((s) => s.altScript)
  const tribalLang = tribalOrUndefined(studentLang)
  const glossary = useGlossary(tribalLang)
  const [busy, setBusy] = useState(false)
  const lesson = lessons?.find((l) => l.id === lessonId) ?? current
  if (!cls || !lesson || !glossary) return null
  const ui = STUDENT_UI[studentLang]

  async function worksheet() {
    setBusy(true)
    try {
      const { worksheetPdf } = await import('@/lib/pdf')
      const pdfLang: TribalLang = tribalLang ?? cls!.lang
      const bytes = await worksheetPdf({ lesson: lesson!, lang: pdfLang, glossary: glossary!, useAlt: altScript })
      download(`VaniSetu-${lesson!.id}-${pdfLang}.pdf`, bytes, 'application/pdf')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={ui.pathshala}>
        {lessons?.map((l) => (
          <button
            key={l.id}
            type="button"
            role="tab"
            aria-selected={l.id === lesson.id}
            aria-label={l.titleHi}
            onClick={() => setLessonId(l.id)}
            className={cx('flex size-20 shrink-0 items-center justify-center rounded-3xl border-4 text-5xl', l.id === lesson.id ? 'border-terra bg-terra-soft' : 'border-cream-deep bg-white')}
          >
            {l.emoji}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/student/play?mode=practice&lesson=${lesson.id}`} aria-label={ui.play} className="flex min-h-16 items-center gap-2 rounded-2xl bg-leaf px-5 text-2xl font-bold text-white">
          🎯 <span className="text-lg">{ui.play}</span>
        </Link>
        <KidBtn icon="🧾" label={busy ? '…' : ui.worksheet} tone="soft" disabled={busy} onClick={worksheet} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {lesson.items
          .filter((i) => i.kind === 'word')
          .map((it) => (
            <Flashcard key={it.id} item={it} lang={studentLang} entry={entryFor(glossary, it.hi)} />
          ))}
      </div>
    </div>
  )
}