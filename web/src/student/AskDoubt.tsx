import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Chip, cx } from '@/components/ui'
import { useRecorder } from '@/lib/audio'
import { db } from '@/lib/db'
import { askDoubt, DOUBT_CARDS, translateTeacherReply } from '@/lib/doubts'
import { useLearn } from '@/lib/hooks'
import { tts } from '@/lib/providers'
import { playBlob } from '@/lib/providers/tts'
import { usePrefs } from '@/lib/store'
import { RURAL_LANG_CHOICES } from '@/pages/Login'
import type { Doubt, LangCode, TribalLang, User } from '@/lib/types'
import { KidBtn, Say, sayRural, STUDENT_UI } from './kid'

function Reply({ d, lang }: { d: Doubt; lang: LangCode }) {
  const ui = STUDENT_UI[lang]
  const [convertedReply, setConvertedReply] = useState('')

  useEffect(() => {
    let active = true
    async function resolveAndAutoSpeak() {
      const teacherSource = d.replyText || d.replyHi || d.replyTr?.native || ''
      if (!teacherSource) return
      const translated = await translateTeacherReply(teacherSource, lang)
      const finalText = translated || teacherSource
      if (!active) return
      setConvertedReply(finalText)
      if (!d.heard) {
        void db.doubts.update(d.id, { heard: true })
        const hiFallback = await translateTeacherReply(teacherSource, 'hi')
        void tts.speak(finalText, lang, hiFallback || d.replyHi)
      }
    }
    void resolveAndAutoSpeak()
    return () => {
      active = false
    }
  }, [d.id, d.heard, d.replyText, d.replyHi, d.replyTr, lang])

  const shown = convertedReply || d.replyText || d.replyHi || ''

  async function speakInSelectedTab() {
    const teacherSource = d.replyText || d.replyHi || ''
    const hiFallback = teacherSource ? await translateTeacherReply(teacherSource, 'hi') : d.replyHi
    void tts.speak(shown, lang, hiFallback || d.replyHi)
  }

  return (
    <div className="rounded-3xl border-4 border-leaf bg-leaf-soft p-4 text-center">
      <p className="text-4xl" aria-hidden>{'\uD83D\uDC69\u200D\uD83C\uDFEB\uD83D\uDCAC'}</p>
      <p lang={lang} className="my-2 text-3xl font-bold leading-relaxed text-leaf-dark">
        {shown}
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-3">
        <KidBtn
          icon={"\uD83D\uDD0A"}
          label={ui.listenAgain}
          tone="leaf"
          onClick={() => void speakInSelectedTab()}
        />
      </div>
    </div>
  )
}

export default function AskDoubt() {
  const { user, cls, studentLang } = useLearn()
  const setPrefs = usePrefs((s) => s.set)
  const [sent, setSent] = useState(false)
  const [doubtText, setDoubtText] = useState('')
  const mine = useLiveQuery(
    async () => (user ? (await db.doubts.where('studentId').equals(user.id).sortBy('at')).reverse().slice(0, 6) : []),
    [user?.id],
  )
  const flash = () => {
    setSent(true)
    setTimeout(() => setSent(false), 2500)
  }
  const { recording, error, start, stop } = useRecorder((audio) => {
    if (user && cls) void askDoubt(user, cls, { audio, lang: studentLang }).then(flash)
  })
  if (!user || !cls) return null

  const savedTribal: TribalLang =
    ((user as User & { preferredLang?: TribalLang }).preferredLang) ??
    (studentLang === 'sat' || studentLang === 'hoc' || studentLang === 'unr' ? studentLang : 'sat')
  const ruralInfo = RURAL_LANG_CHOICES.find((r) => r.code === savedTribal) ?? RURAL_LANG_CHOICES[0]

  const switchOptions: { code: LangCode; label: string }[] = [
    { code: savedTribal, label: ruralInfo.nativeName },
    { code: 'hi', label: '\u0939\u093F\u0928\u094D\u0926\u0940' },
    { code: 'en', label: 'English' },
  ]

  const ui = STUDENT_UI[studentLang]

  async function submitTextDoubt(e: React.FormEvent) {
    e.preventDefault()
    const raw = doubtText.trim()
    if (!raw || !user || !cls) return
    setDoubtText('')
    await askDoubt(user, cls, { text: raw, lang: studentLang })
    flash()
  }

  return (
    <div className="flex flex-col items-center gap-5 py-2">
      {/* 3-Way Script & Language Switcher inside Doubt Section */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-3xl border-2 border-cream-deep bg-white p-2.5">
        <span lang={studentLang} className="px-2 text-xs font-bold uppercase text-ink-soft">
          {studentLang === 'en' ? 'Doubt Script' : studentLang === 'hi' ? '\u0938\u0935\u093E\u0932 \u0915\u0940 \u0932\u093F\u092A\u093F' : studentLang === 'sat' ? '\u1C60\u1C69\u1C60\u1C5E\u1C64 \u1C5E\u1C64\u1C6F\u1C64' : studentLang === 'hoc' ? '\uD806\uDCAC\uD806\uDCA3\uD806\uDCBA\uD806\uDCA2 \uD806\uDCBA\uD806\uDCA2\uD806\uDCB8\uD806\uDCA2' : '\u0915\u0941\u0932\u093F \u0932\u093F\u092A\u093F'}
        </span>
        <div className="flex gap-1.5">
          {switchOptions.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setPrefs({ studentLang: opt.code, showTribal: true })}
              className={cx(
                'min-h-10 rounded-2xl border-2 px-3 text-sm font-bold transition',
                studentLang === opt.code
                  ? 'border-terra bg-terra text-white'
                  : 'border-cream-deep bg-cream/60 text-ink hover:border-terra',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        aria-label={ui.holdToSpeak}
        aria-pressed={recording}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          void start()
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && void start()}
        onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && stop()}
        onContextMenu={(e) => e.preventDefault()}
        className={cx(
          'flex size-40 touch-none select-none items-center justify-center rounded-full text-7xl text-white shadow-xl',
          recording ? 'scale-110 animate-pulse bg-leaf' : 'bg-terra',
        )}
      >
        {'\uD83C\uDF99\uFE0F'}
      </button>
      <div className="flex items-center gap-2">
        <p lang={studentLang} className="text-2xl font-bold">{recording ? ui.speaking : ui.holdToSpeak}</p>
        <Say hi={ui.holdToSpeak} onSay={() => sayRural(ui.holdToSpeak, studentLang)} />
      </div>
      {error && <Chip tone="bad">{'\uD83C\uDF99\uFE0F\u2715'}</Chip>}
      {sent && <p lang={studentLang} className="rounded-full bg-leaf px-6 py-2 text-2xl font-bold text-white" role="status">{'\u2713'} {ui.sent}</p>}

      <form onSubmit={submitTextDoubt} className="flex w-full gap-2">
        <input
          value={doubtText}
          onChange={(e) => setDoubtText(e.target.value)}
          placeholder={ui.typeDoubtPlaceholder}
          className="min-h-14 flex-1 rounded-2xl border-4 border-cream-deep bg-white px-4 text-xl font-bold focus:border-terra"
        />
        <button
          type="submit"
          disabled={!doubtText.trim()}
          className="min-h-14 rounded-2xl bg-terra px-5 text-lg font-bold text-white disabled:opacity-40"
        >
          {'\uD83D\uDCE4'} {ui.send}
        </button>
      </form>

      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
        {DOUBT_CARDS.map((c) => {
          const cardLabel = c[studentLang]
          return (
            <div key={c.id} className="relative">
              <button
                type="button"
                aria-label={cardLabel}
                onClick={() => askDoubt(user, cls, { cardId: c.id, lang: studentLang }).then(flash)}
                className="flex min-h-36 w-full flex-col items-center justify-center gap-1 rounded-3xl border-4 border-saffron bg-saffron-soft p-2 text-center font-bold"
              >
                <span className="text-5xl" aria-hidden>{c.icon}</span>
                <span lang={studentLang} className="text-lg leading-snug">{cardLabel}</span>
              </button>
              <Say hi={cardLabel} onSay={() => sayRural(cardLabel, studentLang, c.hi)} className="absolute -right-1 -top-1 size-12 text-xl" />
            </div>
          )
        })}
      </div>

      <ul className="w-full space-y-3">
        {mine?.map((d) => (
          <li key={d.id}>
            {d.status === 'answered' ? (
              <Reply d={d} lang={studentLang} />
            ) : (
              <div className="flex items-center gap-3 rounded-3xl border-4 border-cream-deep bg-white p-3">
                <span className="text-4xl" aria-hidden>{DOUBT_CARDS.find((c) => c.id === d.cardId)?.icon ?? '\uD83C\uDF99\uFE0F'}</span>
                {d.cardId && (
                  <span lang={studentLang} className="text-xl font-bold">
                    {DOUBT_CARDS.find((c) => c.id === d.cardId)?.[studentLang]}
                  </span>
                )}
                {d.audio && <KidBtn icon={"\u25B6\uFE0F"} label={ui.myQuestion} tone="soft" onClick={() => playBlob(d.audio!)} />}
                <span className="ml-auto text-sm font-bold text-ink-soft">{'\u23F3'} {ui.waitingTeacher}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}