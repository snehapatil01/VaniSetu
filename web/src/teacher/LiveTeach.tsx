import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CorrectDialog } from '@/components/CorrectDialog'
import { Btn, Card, Chip, cx, Empty, inputCls, LatencyBadge, TribalText, useClips } from '@/components/ui'
import { db } from '@/lib/db'
import { useTeach } from '@/lib/hooks'
import { detectLang, displayText } from '@/lib/lang'
import { sendUtterance } from '@/lib/live'
import { liveAsr, translator, tts } from '@/lib/providers'
import { useOnline, usePrefs, useT } from '@/lib/store'
import type { ClassRoom, LangCode, Translation, TribalLang, Utterance } from '@/lib/types'

const ALL_LANGS: { code: LangCode; hi: string; en: string; script: string }[] = [
  { code: 'hi', hi: 'हिंदी', en: 'Hindi', script: 'Devanagari' },
  { code: 'en', hi: 'अंग्रेज़ी', en: 'English', script: 'Latin' },
  { code: 'hoc', hi: 'हो', en: 'Ho', script: 'Warang Citi' },
  { code: 'unr', hi: 'मुंडारी', en: 'Mundari', script: 'Devanagari' },
  { code: 'sat', hi: 'संथाली', en: 'Santali', script: 'Ol Chiki' },
]

function UtteranceCard({
  u,
  cls,
  author,
  clipsSat,
  clipsHoc,
  clipsUnr,
  langOrder,
  onPromoteLang,
}: {
  u: Utterance
  cls: ClassRoom
  author: string
  clipsSat?: Set<string>
  clipsHoc?: Set<string>
  clipsUnr?: Set<string>
  langOrder: LangCode[]
  onPromoteLang: (code: LangCode) => void
}) {
  const t = useT()
  const [fixingLang, setFixingLang] = useState<TribalLang | null>(null)
  const [multi, setMulti] = useState<Partial<Record<LangCode, Translation>>>({})
  const detected = detectLang(u.hi)

  useEffect(() => {
    let active = true
    async function loadAll() {
      const [hiTr, enTr, hocTr, unrTr, satTr] = await Promise.all([
        translator.translate(u.hi, detected.lang, 'hi', { lessonId: u.lessonId }),
        translator.translate(u.hi, detected.lang, 'en', { lessonId: u.lessonId }),
        translator.translate(u.hi, 'hi', 'hoc', { lessonId: u.lessonId }),
        translator.translate(u.hi, 'hi', 'unr', { lessonId: u.lessonId }),
        translator.translate(u.hi, 'hi', 'sat', { lessonId: u.lessonId }),
      ])
      if (active) {
        setMulti({
          hi: hiTr,
          en: enTr,
          hoc: cls.lang === 'hoc' ? u.translation : hocTr,
          unr: cls.lang === 'unr' ? u.translation : unrTr,
          sat: cls.lang === 'sat' ? u.translation : satTr,
        })
      }
    }
    void loadAll()
    return () => {
      active = false
    }
  }, [u, cls.lang, detected.lang])

  const clipMap: Partial<Record<TribalLang, Set<string> | undefined>> = {
    sat: clipsSat,
    hoc: clipsHoc,
    unr: clipsUnr,
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <LatencyBadge ms={u.latencyMs} />
        <Chip>{u.source === 'speech' ? '🎙️' : u.source === 'tap' ? '👆' : '⌨️'}</Chip>
        <Chip tone="good">🌐 {t('पहचानी गई भाषा', 'Detected')}: {t(detected.labelHi, detected.labelEn)}</Chip>
      </div>

      {/* Clickable language bar to reorder all 5 languages instantly */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {langOrder.map((code, idx) => {
          const meta = ALL_LANGS.find((l) => l.code === code)!
          return (
            <button
              key={code}
              type="button"
              onClick={() => onPromoteLang(code)}
              className={cx(
                'rounded-full border px-3 py-1 text-xs font-bold transition',
                idx === 0
                  ? 'border-terra bg-terra text-white'
                  : 'border-cream-deep bg-cream text-ink hover:border-terra',
              )}
            >
              {idx + 1}. {t(meta.hi, meta.en)}
            </button>
          )
        })}
      </div>

      {/* All 5 languages displayed together in one place */}
      <div className="mt-3 space-y-2">
        {langOrder.map((code, idx) => {
          const meta = ALL_LANGS.find((l) => l.code === code)!
          const tr = multi[code]
          const isTribalCode = code === 'sat' || code === 'hoc' || code === 'unr'
          const hasAudio = isTribalCode
            ? !!(clipMap[code]?.has(`${code}|${tr?.audioKey ?? ''}`) || tr?.native || tr?.alt)
            : true

          return (
            <div
              key={code}
              onClick={() => onPromoteLang(code)}
              className={cx(
                'cursor-pointer rounded-xl border p-3 transition',
                idx === 0
                  ? 'border-terra bg-terra-soft/40'
                  : 'border-cream-deep bg-cream/40 hover:border-terra/50',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                    {t(meta.hi, meta.en)} · {meta.script}
                  </span>
                  {tr?.verified && <Chip tone="good">✓ {t('सत्यापित', 'Verified')}</Chip>}
                </div>
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {hasAudio && (
                    <Btn
                      variant="soft"
                      className="min-h-9 px-2.5 py-1 text-sm"
                      onClick={() =>
                        tts.speak(
                          (tr?.native || tr?.alt || u.hi),
                          code,
                          multi.hi?.native || u.hi,
                        )
                      }
                    >
                      🔊 {t('सुनें', 'Play')}
                    </Btn>
                  )}
                  {isTribalCode && (
                    <Btn
                      variant="outline"
                      className="min-h-9 px-2.5 py-1 text-sm"
                      onClick={() => setFixingLang(code)}
                    >
                      ✏️
                    </Btn>
                  )}
                </div>
              </div>

              <div className="mt-1">
                {isTribalCode && tr ? (
                  <TribalText
                    lang={code}
                    native={tr.native}
                    alt={tr.alt}
                    verified={tr.verified}
                    className={idx === 0 ? 'text-2xl text-leaf-dark' : 'text-lg text-ink'}
                  />
                ) : (
                  <p className={cx('font-bold', idx === 0 ? 'text-xl text-terra-dark' : 'text-base text-ink')}>
                    {tr?.native || u.hi}
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {fixingLang && (
        <CorrectDialog
          lang={fixingLang}
          hi={multi.hi?.native || u.hi}
          author={author}
          onClose={() => setFixingLang(null)}
          onSaved={() => sendUtterance(cls, u.hi, u.source, performance.now(), { lessonId: u.lessonId, id: u.id })}
        />
      )}
    </Card>
  )
}

export default function LiveTeach() {
  const t = useT()
  const uiLang = usePrefs((s) => s.uiLang)
  const { user, cls, lesson } = useTeach()
  const online = useOnline()
  const { onlineAsr, set } = usePrefs()
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [detectedBadge, setDetectedBadge] = useState('')
  const [typed, setTyped] = useState('')
  const [asrError, setAsrError] = useState('')
  const [langOrder, setLangOrder] = useState<LangCode[]>(['hi', 'en', 'hoc', 'unr', 'sat'])
  const handle = useRef<{ stop: () => void } | null>(null)

  const clipsSat = useClips('sat')
  const clipsHoc = useClips('hoc')
  const clipsUnr = useClips('unr')

  const feed = useLiveQuery(
    async () => (cls ? (await db.utterances.where('classId').equals(cls.id).sortBy('at')).reverse().slice(0, 15) : []),
    [cls?.id],
  )

  useEffect(() => () => handle.current?.stop(), [])

  if (!cls) return null
  if (!lesson) {
    return (
      <Empty>
        {t('पहले डैशबोर्ड पर एक पाठ चुनें।', 'Choose a lesson on the dashboard first.')}{' '}
        <Link className="font-bold text-terra-dark underline" to="/teacher">{t('डैशबोर्ड', 'Dashboard')}</Link>
      </Empty>
    )
  }

  function promoteLang(code: LangCode) {
    setLangOrder((prev) => [code, ...prev.filter((c) => c !== code)])
  }

  const send = (text: string, source: Utterance['source'], t0: number) => {
    const clean = text.trim()
    if (!clean) return
    const det = detectLang(clean)
    setDetectedBadge(t(det.labelHi, det.labelEn))
    void sendUtterance(cls, clean, source, t0, { lessonId: lesson.id })
  }

  function toggleMic() {
    if (listening) return handle.current?.stop()
    setAsrError('')
    setListening(true)
    handle.current = liveAsr.listen(uiLang === 'en' ? 'en' : 'hi', {
      interim: (txt) => {
        setInterim(txt)
        if (txt.trim()) {
          const det = detectLang(txt)
          setDetectedBadge(t(det.labelHi, det.labelEn))
        }
      },
      final: (tr, endedAt) => {
        const det = detectLang(tr.text)
        setDetectedBadge(t(det.labelHi, det.labelEn))
        send(tr.text, 'speech', endedAt)
      },
      error: setAsrError,
      end: () => {
        setListening(false)
        setInterim('')
      },
    })
  }

  const micReady = liveAsr.supported() && online && onlineAsr

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
      <section aria-label={t('पाठ', 'Lesson script')}>
        <Card className="lg:sticky lg:top-3">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <span aria-hidden>{lesson.emoji}</span> {uiLang === 'en' ? lesson.titleEn : lesson.titleHi}
          </h2>
          <p className="mb-3 text-sm text-ink-soft">
            {displayText(cls.name, uiLang)} · {t('वाक्य छूकर सभी 5 भाषाओं में अनुवाद देखें', 'tap a line to translate into all 5 languages')}
          </p>
          <ul className="max-h-[62dvh] space-y-2 overflow-y-auto pr-1">
            {lesson.items.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => send(it.hi, 'tap', performance.now())}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl border-2 border-cream-deep bg-cream/60 px-3 py-2 text-left text-base hover:border-leaf hover:bg-leaf-soft"
                >
                  <span aria-hidden className="w-7 text-center text-xl">{it.emoji ?? (it.digit ? it.digit : '💬')}</span>
                  <span>
                    {uiLang === 'en' && it.en ? it.en : it.hi}
                    {uiLang === 'en' && it.en && <span className="block text-xs text-ink-soft">{it.hi}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section aria-label={t('लाइव अनुवाद', 'Live translation')} className="space-y-3">
        <Card className="text-center">
          {!liveAsr.supported() ? (
            <Chip tone="warn">{t('इस ब्राउज़र में आवाज़ पहचान नहीं है — वाक्य छूकर पढ़ाएँ', 'No speech recognition in this browser — teach by tapping lines')}</Chip>
          ) : !onlineAsr ? (
            <div className="space-y-2 text-left">
              <p className="font-bold">🎙️ {t('बोलकर पढ़ाना (ऑनलाइन)', 'Teach by speaking (online)')}</p>
              <p className="text-sm text-ink-soft">
                {t(
                  'बोलें और शब्द अपने आप हिंदी, अंग्रेज़ी, हो, मुंडारी और संथाली में बदल जाएगा।',
                  'Speak any word or sentence and convert it automatically into Hindi, English, Ho, Mundari, and Santali.',
                )}
              </p>
              <Btn variant="outline" onClick={() => set({ onlineAsr: true })}>{t('ठीक है, चालू करें', 'OK, turn it on')}</Btn>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMic}
                disabled={!micReady}
                aria-pressed={listening}
                aria-label={listening ? t('रोकें', 'Stop listening') : t('बोलें', 'Speak')}
                className={cx(
                  'mx-auto flex size-24 items-center justify-center rounded-full text-4xl text-white shadow-lg transition disabled:opacity-40',
                  listening ? 'animate-pulse bg-leaf' : 'bg-terra hover:bg-terra-dark',
                )}
              >
                {listening ? '⏹️' : '🎙️'}
              </button>
              <p className="mt-2 font-bold">
                {!online
                  ? t('ऑफ़लाइन — वाक्य छूकर पढ़ाएँ', 'Offline — teach by tapping lines')
                  : listening
                    ? t('सुन रहा हूँ… बोलें (सभी 5 भाषाओं में अनुवाद होगा)', 'Listening… speak (translates into all 5 languages)')
                    : t('बोलने के लिए दबाएँ', 'Tap to speak')}
              </p>
              <p className="mt-1 flex flex-wrap items-center justify-center gap-2 text-sm">
                <Chip tone="good">Hindi · English · Ho · Mundari · Santali</Chip>
                {detectedBadge && <Chip tone="warn">🌐 {t('पहचानी गई भाषा', 'Detected')}: {detectedBadge}</Chip>}
                <button type="button" className="underline" onClick={() => { handle.current?.stop(); set({ onlineAsr: false }) }}>{t('बंद करें', 'turn off')}</button>
              </p>
              {interim && <p className="mt-2 text-lg italic text-ink-soft" aria-live="polite">{interim}…</p>}
              {asrError && <p className="mt-2"><Chip tone="bad">{t('आवाज़ पहचान में दिक्कत', 'Speech recognition problem')}: {asrError}</Chip></p>}
            </>
          )}
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              send(typed, 'typed', performance.now())
              setTyped('')
            }}
          >
            <input
              className={inputCls}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={t('कोई नया शब्द या वाक्य लिखें (हिंदी / अंग्रेज़ी)…', 'Type any new word or sentence (Hindi / English)…')}
              aria-label={t('वाक्य लिखें', 'Sentence')}
            />
            <Btn type="submit" variant="leaf" disabled={!typed.trim()}>{t('अनुवाद करें', 'Translate')}</Btn>
          </form>
        </Card>

        {feed?.length ? (
          feed.map((u) => (
            <UtteranceCard
              key={u.id}
              u={u}
              cls={cls}
              author={user?.name ?? 'teacher'}
              clipsSat={clipsSat}
              clipsHoc={clipsHoc}
              clipsUnr={clipsUnr}
              langOrder={langOrder}
              onPromoteLang={promoteLang}
            />
          ))
        ) : (
          <Empty>{t('बोलें या कोई वाक्य छुएँ — सभी 5 भाषाओं में अनुवाद एक साथ दिखेगा।', 'Speak or tap a line — translations in all 5 languages appear together here.')}</Empty>
        )}
      </section>
    </div>
  )
}