import { useEffect, useMemo, useState } from 'react'
import { CorrectDialog } from '@/components/CorrectDialog'
import { Btn, Card, Chip, cx, Empty, entryFor, Pic, ScriptToggle, useGlossary } from '@/components/ui'
import { download } from '@/lib/glossary'
import { useTeach } from '@/lib/hooks'
import { LANGS, TRIBAL_LANGS } from '@/lib/lang'
import { renderWorksheet, worksheetPdf } from '@/lib/pdf'
import { tts } from '@/lib/providers'
import { BUILTIN_BY_HI } from '@/lib/providers/translation'
import { usePrefs, useT } from '@/lib/store'
import type { GlossaryEntry, LessonItem, TribalLang } from '@/lib/types'

const pick = (on: boolean) =>
  cx('min-h-11 rounded-xl border-2 px-3 text-sm font-bold', on ? 'border-terra bg-terra-soft text-terra-dark' : 'border-cream-deep bg-white')

export default function Materials() {
  const t = useT()
  const uiLang = usePrefs((s) => s.uiLang)
  const { user, cls, lessons, lesson: current } = useTeach()
  const altScript = usePrefs((s) => s.altScript)
  const [lessonId, setLessonId] = useState<string>()
  const [langPick, setLangPick] = useState<TribalLang>()
  const [pages, setPages] = useState<HTMLCanvasElement[]>([])
  const [showPreview, setShowPreview] = useState(true)
  const [fixing, setFixing] = useState<LessonItem>()
  const lang = langPick ?? cls?.lang ?? 'sat'
  const lesson = lessons?.find((l) => l.id === lessonId) ?? current ?? lessons?.[0]
  const rawGlossary = useGlossary(lang)

  const glossary = useMemo(() => {
    if (!rawGlossary) return undefined
    const merged = new Map<string, GlossaryEntry>(rawGlossary)
    for (const [hiNorm, word] of BUILTIN_BY_HI) {
      const existing = merged.get(hiNorm)
      if (!existing || !existing.native) {
        merged.set(hiNorm, {
          id: `${lang}|${hiNorm}`,
          lang,
          hiNorm,
          hi: word.hi,
          native: word[lang].native,
          alt: existing?.alt || word[lang].alt,
          verified: existing?.verified ?? false,
          source: 'seed',
          updatedAt: existing?.updatedAt ?? Date.now(),
        })
      }
    }
    return merged
  }, [rawGlossary, lang])

  useEffect(() => {
    if (!lesson || !glossary) return
    let stale = false
    void renderWorksheet({ lesson, lang, glossary, useAlt: altScript, className: cls?.name }).then((p) => !stale && setPages(p))
    return () => {
      stale = true
    }
  }, [lesson, lang, glossary, altScript, cls?.name])

  if (!lessons || !glossary) return null
  if (!lesson) return <Empty>{t('कोई पाठ नहीं है।', 'There are no lessons yet.')}</Empty>

  async function savePdf() {
    const bytes = await worksheetPdf({ lesson: lesson!, lang, glossary: glossary!, useAlt: altScript }, pages)
    download(`VaniSetu-${lesson!.id}-${lang}.pdf`, bytes, 'application/pdf')
  }

  const words = lesson.items.filter((i) => i.kind === 'word')

  return (
    <div className="space-y-4">
      <Card className="no-print space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">🧾 {t('वर्कशीट और फ़्लैशकार्ड', 'Worksheets & flashcards')}</h1>
          <div className="flex flex-wrap gap-2">
            <Btn variant="soft" onClick={() => setShowPreview((v) => !v)}>
              {showPreview ? `🙈 ${t('पूर्वावलोकन छिपाएँ', 'Hide preview')}` : `👁️ ${t('पूर्वावलोकन दिखाएँ', 'Show preview')}`}
            </Btn>
            <Btn onClick={savePdf} disabled={!pages.length}>⬇️ {t('PDF डाउनलोड करें', 'Download PDF')}</Btn>
            <Btn variant="outline" onClick={() => window.print()} disabled={!pages.length}>🖨️ {t('प्रिंट करें', 'Print')}</Btn>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label={t('पाठ', 'Lesson')}>
          {lessons.map((l) => (
            <button key={l.id} type="button" aria-pressed={l.id === lesson.id} className={pick(l.id === lesson.id)} onClick={() => setLessonId(l.id)}>
              <span aria-hidden>{l.emoji}</span> {uiLang === 'en' ? l.titleEn : l.titleHi}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('भाषा', 'Language')}>
          {TRIBAL_LANGS.map((l) => (
            <button key={l} type="button" aria-pressed={l === lang} className={pick(l === lang)} onClick={() => setLangPick(l)}>
              {t(LANGS[l].hi, LANGS[l].en)} ({LANGS[l].nativeScript})
            </button>
          ))}
          <ScriptToggle lang={lang} />
        </div>
      </Card>

      <div className={cx('grid gap-4', showPreview && pages.length ? 'lg:grid-cols-[500px_minmax(0,1fr)]' : 'grid-cols-1')}>
        {showPreview && pages.length > 0 && (
          <Card className="h-fit space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink-soft">
                📄 {t('वर्कशीट पूर्वावलोकन', 'Worksheet Preview')} ({pages.length} {t('पृष्ठ', 'pages')})
              </h2>
            </div>
            <div className="max-h-[72dvh] space-y-4 overflow-y-auto pr-1">
              {pages.map((canvas, i) => (
                <img
                  key={i}
                  src={canvas.toDataURL('image/png')}
                  alt={`${t('वर्कशीट पृष्ठ', 'Worksheet page')} ${i + 1}`}
                  className="mx-auto w-full max-w-[460px] rounded-xl border border-cream-deep shadow-sm print:max-w-none print:break-after-page print:rounded-none print:border-0 print:shadow-none"
                />
              ))}
            </div>
          </Card>
        )}

        <Card className="no-print">
          <h2 className="mb-3 text-xl font-bold">
            🃏 {t('फ़्लैशकार्ड', 'Flashcards')} · {t(LANGS[lang].hi, LANGS[lang].en)} ({words.length})
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {words.map((it) => {
              const e = entryFor(glossary, it.hi)
              return (
                <li key={it.id} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-cream-deep p-4 text-center">
                  <Pic item={it} lang={lang} className="text-4xl" />
                  <p className="text-xl font-bold">{uiLang === 'en' && it.en ? it.en : it.hi}</p>
                  {uiLang === 'en' && it.en && <p className="text-xs text-ink-soft">{it.hi}</p>}
                  <div className="w-full rounded-xl bg-leaf-soft/60 px-3 py-2">
                    <p lang={lang} className="text-2xl font-bold leading-relaxed text-leaf-dark">
                      {e?.native || e?.alt || it.hi}
                    </p>
                    {e?.alt && e?.native && e.alt !== e.native && (
                      <p className="mt-0.5 text-xs font-medium text-ink-soft">{e.alt}</p>
                    )}
                    <div className="mt-1 flex justify-center">
                      {e?.verified ? (
                        <Chip tone="good">✓ {t('सत्यापित', 'Verified')}</Chip>
                      ) : (
                        <Chip tone="warn">⚠ {t('जाँच बाकी', 'Needs verification')}</Chip>
                      )}
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap justify-center gap-2">
                    <Btn variant="soft" className="min-h-9 px-3 py-1 text-xs" onClick={() => tts.speak(it.hi, 'hi')}>
                      🔊 {t('हिंदी', 'Hindi')}
                    </Btn>
                    <Btn
                      variant="soft"
                      className="min-h-9 px-3 py-1 text-xs"
                      onClick={() => tts.speak(e?.native || e?.alt || it.hi, lang, it.hi)}
                    >
                      🔊 {t(LANGS[lang].hi, LANGS[lang].en)}
                    </Btn>
                    <Btn variant="outline" className="min-h-9 px-2.5 py-1 text-xs" onClick={() => setFixing(it)} aria-label={`${t('सुधारें', 'Correct')}: ${it.hi}`}>
                      ✏️
                    </Btn>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      {fixing && <CorrectDialog lang={lang} hi={fixing.hi} author={user?.name ?? 'teacher'} onClose={() => setFixing(undefined)} />}
    </div>
  )
}