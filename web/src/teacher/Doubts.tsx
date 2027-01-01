import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Btn, Card, Chip, Empty, inputCls, TribalText } from '@/components/ui'
import { db, save } from '@/lib/db'
import { convertTribalTextToHiEn, DOUBT_CARDS, replyToDoubt, translateTeacherReply } from '@/lib/doubts'
import { useTeach } from '@/lib/hooks'
import { displayText, LANGS } from '@/lib/lang'
import { API_URL, clipAsr, liveAsr } from '@/lib/providers'
import { hindiToEnglish } from '@/lib/providers/translation'
import { playBlob } from '@/lib/providers/tts'
import { useOnline, usePrefs, useT } from '@/lib/store'
import type { Doubt, LangCode, User } from '@/lib/types'

const QUICK: Record<LangCode, string[]> = {
  en: ['Listen again.', 'Listen carefully.', 'Speak with me.', 'Very good question.'],
  hi: [
    '\u092B\u093F\u0930 \u0938\u0947 \u0938\u0941\u0928\u094B\u0964',
    '\u0927\u094D\u092F\u093E\u0928 \u0938\u0947 \u0938\u0941\u0928\u094B\u0964',
    '\u092E\u0947\u0930\u0947 \u0938\u093E\u0925 \u092C\u094B\u0932\u094B\u0964',
    '\u092C\u0939\u0941\u0924 \u0905\u091A\u094D\u091B\u093E \u0938\u0935\u093E\u0932 \u0939\u0948\u0964',
  ],
  sat: [
    '\u1C5F\u1C68\u1C66\u1C5A\u1C78 \u1C5F\u1C78\u1C61\u1C5A\u1C62 \u1C62\u1C6E\u1C7E',
    '\u1C62\u1C5A\u1C71 \u1C5E\u1C5F\u1C5C\u1C5F\u1C63 \u1C60\u1C5F\u1C5B\u1C6E \u1C5F\u1C78\u1C61\u1C5A\u1C62 \u1C62\u1C6E\u1C7E',
    '\u1C64\u1C67 \u1C65\u1C5F\u1C76 \u1C68\u1C5A\u1C72 \u1C62\u1C6E\u1C7E',
    '\u1C5F\u1C79\u1C70\u1C64 \u1C71\u1C5F\u1C6F\u1C5F\u1C6D \u1C60\u1C69\u1C60\u1C5E\u1C64 \u1C60\u1C5F\u1C71\u1C5F\u1C7E',
  ],
  hoc: [
    '\uD806\uDCA1\uD806\uDCBC\uD806\uDCA9 \uD806\uDCA1\uD806\uDCA5\uD806\uDCA3\uD806\uDCB6 \uD806\uDCB6\uD806\uDCA8\u0964',
    '\uD806\uDCB6\uD806\uDCA9\uD806\uDCB3\uD806\uDCA8 \uD806\uDCBA\uD806\uDCA1\uD806\uDCAB\uD806\uDCA1\uD806\uDCA4 \uD806\uDCAC\uD806\uDCA1\uD806\uDCB5\uD806\uDCA8 \uD806\uDCA1\uD806\uDCA5\uD806\uDCA3\uD806\uDCB6 \uD806\uDCB6\uD806\uDCA8\u0964',
    '\uD806\uDCA1\uD806\uDCA2\uD806\uDC9D \uD806\uDCBE\uD806\uDCA1\uD806\uDCA4 \uD806\uDCAC\uD806\uDCA1\uD806\uDCAE\uD806\uDCA2 \uD806\uDCB6\uD806\uDCA8\u0964',
    '\uD806\uDCA1\uD806\uDCB4\uD806\uDCA2 \uD806\uDCB7\uD806\uDCA3\uD806\uDCAB\uD806\uDCA2\uD806\uDCB3 \uD806\uDCAC\uD806\uDCA3\uD806\uDCBA\uD806\uDCA2 \uD806\uDCAC\uD806\uDCA1\uD806\uDCB3\uD806\uDCA1\u0964',
  ],
  unr: [
    '\u0905\u0930\u094B \u0905\u092F\u0941\u092E \u092E\u0947\u0964',
    '\u092E\u094B\u0928 \u0932\u0917\u093E\u0935 \u0915\u0924\u0947 \u0905\u092F\u0941\u092E \u092E\u0947\u0964',
    '\u0905\u0907\u091E \u0932\u094B\u0903 \u0915\u093E\u091C\u093F \u092E\u0947\u0964',
    '\u0905\u0921\u093C\u093F \u092C\u0941\u0917\u093F\u0928 \u0915\u0941\u0932\u093F \u0924\u0928\u093E\u0964',
  ],
}

const RESPONSE_LANGS: { code: LangCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: '\u0939\u093F\u0928\u094D\u0926\u0940' },
  { code: 'sat', label: '\u1C65\u1C5F\u1C71\u1C5B\u1C5F\u1C72\u1C64 (Santali)' },
  { code: 'hoc', label: '\uD806\uDCB9\uD806\uDCA9 (Ho)' },
  { code: 'unr', label: '\u092E\u0941\u0902\u0921\u093E\u0930\u0940 (Mundari)' },
]

function DoubtCard({ d, student }: { d: Doubt; student?: User }) {
  const t = useT()
  const uiLang = usePrefs((s) => s.uiLang)
  const online = useOnline()
  const onlineAsr = usePrefs((s) => s.onlineAsr)
  const [reply, setReply] = useState('')
  const [replyLang, setReplyLang] = useState<LangCode>(uiLang === 'en' ? 'en' : 'hi')
  const [dictating, setDictating] = useState(false)
  const [asr, setAsr] = useState<'idle' | 'busy' | 'none'>('idle')
  const [translating, setTranslating] = useState(false)
  const [viewLang, setViewLang] = useState<'hi' | 'en'>(uiLang === 'en' ? 'en' : 'hi')
  const handle = useRef<{ stop: () => void } | null>(null)
  const card = DOUBT_CARDS.find((c) => c.id === d.cardId)
  const lang = LANGS[d.lang]

  useEffect(() => {
    setViewLang(uiLang === 'en' ? 'en' : 'hi')
  }, [uiLang])

  useEffect(() => {
    if (!card && (d.rawText || d.hi)) {
      void convertNow()
    } else if (!card && d.audio && !d.rawText && !d.hi && API_URL && online && asr === 'idle') {
      void transcribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.id, online])

  async function convertNow() {
    const source = d.rawText || d.hi
    if (!source) return
    setTranslating(true)
    try {
      const converted = await convertTribalTextToHiEn(source, d.lang)
      await save('doubts', d.id, {
        ...d,
        rawText: d.rawText || source,
        hi: converted.hi,
        en: converted.en,
      })
    } finally {
      setTranslating(false)
    }
  }

  async function switchReplyLanguage(nextLang: LangCode) {
    setReplyLang(nextLang)
    if (reply.trim()) {
      const converted = await translateTeacherReply(reply.trim(), nextLang)
      if (converted) setReply(converted)
    }
  }

  function dictate() {
    if (dictating) return handle.current?.stop()
    setDictating(true)
    handle.current = liveAsr.listen(replyLang === 'en' ? 'en' : 'hi', {
      interim: () => {},
      final: (tr) => {
        setReply((r) => `${r} ${tr.text}`.trim())
        handle.current?.stop()
      },
      error: () => {},
      end: () => setDictating(false),
    })
  }

  async function transcribe() {
    setAsr('busy')
    try {
      const tr = await clipAsr.transcribe(d.audio!, d.lang)
      if (tr.text) {
        const converted = await convertTribalTextToHiEn(tr.text, d.lang)
        await save('doubts', d.id, { ...d, rawText: tr.text, hi: converted.hi, en: converted.en })
      }
      setAsr(tr.text ? 'idle' : 'none')
    } catch {
      setAsr('none')
    }
  }

  const originalTribal = card ? card[d.lang] : d.rawText
  const hiText = card ? card.hi : d.hi || ''
  const enText = card ? card.en : d.en || (hiText ? hindiToEnglish(hiText) : '')
  const displayedText = viewLang === 'en' ? enText || hiText : hiText

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-4xl" aria-hidden>{student?.avatar ?? '\uD83E\uDDD2'}</span>
        <span className="text-lg font-bold">{displayText(student?.name, uiLang)}</span>
        <Chip>{t(lang.hi, lang.en)}</Chip>
        <span className="text-sm text-ink-soft">{new Date(d.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        <span className="ml-auto">
          {d.status === 'new' ? <Chip tone="warn">{t('\u0928\u092F\u093E', 'New')}</Chip> : <Chip tone="good">{'\u2713'} {t('\u091C\u0935\u093E\u092C \u0926\u093F\u092F\u093E', 'Answered')}</Chip>}
        </span>
      </div>

      <div className="mt-3 rounded-xl bg-cream-deep/60 p-3">
        {d.audio && (
          <Btn variant="soft" className="mb-2" onClick={() => playBlob(d.audio!)}>
            {'\u25B6\uFE0F'} {t('\u092C\u091A\u094D\u091A\u0947 \u0915\u0940 \u0906\u0935\u093E\u091C\u093C \u0938\u0941\u0928\u0947\u0902', "Play the child's recording")}
          </Btn>
        )}

        {(card || d.hi || d.rawText) ? (
          <div className="space-y-2">
            {originalTribal && originalTribal !== displayedText && (
              <p lang={d.lang} className="text-base font-bold text-leaf-dark">
                {t(lang.hi, lang.en)}: {originalTribal}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xl">
                {card && <span className="mr-2" aria-hidden>{card.icon}</span>}
                <strong>{displayedText}</strong>
              </p>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewLang('hi')}
                  className={`min-h-9 rounded-xl border px-2.5 text-xs font-bold ${viewLang === 'hi' ? 'border-terra bg-terra text-white' : 'border-cream-deep bg-white'}`}
                >
                  {'\u0939\u093F\u0928\u094D\u0926\u0940'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewLang('en')}
                  className={`min-h-9 rounded-xl border px-2.5 text-xs font-bold ${viewLang === 'en' ? 'border-terra bg-terra text-white' : 'border-cream-deep bg-white'}`}
                >
                  English
                </button>

                {!card && (
                  <button
                    type="button"
                    disabled={translating}
                    onClick={() => void convertNow()}
                    className="min-h-9 rounded-xl border border-saffron bg-saffron-soft px-2.5 text-xs font-bold hover:bg-saffron"
                  >
                    {'\uD83D\uDD04'} {translating ? '\u2026' : t('\u0905\u0928\u0941\u0935\u093E\u0926 \u0915\u0930\u0947\u0902', 'Convert')}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-soft">
            {d.audio && API_URL && online && (
              <Btn variant="outline" className="mb-2 mr-2" disabled={asr === 'busy'} onClick={transcribe}>
                {'\uD83D\uDD24'} {t('\u0939\u093F\u0928\u094D\u0926\u0940 \u092E\u0947\u0902 \u092C\u0926\u0932\u0947\u0902', 'Convert to Hindi')}
              </Btn>
            )}
            {asr === 'none' && <Chip tone="warn">{t('\u0911\u092B\u093C\u0932\u093E\u0907\u0928 \u0911\u0921\u093F\u092F\u094B \u0915\u094D\u0932\u093F\u092A', 'Offline voice clip')}</Chip>}{' '}
            {t(
              `\u092C\u091A\u094D\u091A\u0947 \u0928\u0947 ${lang.hi} \u092E\u0947\u0902 \u0938\u0935\u093E\u0932 \u092D\u0947\u091C\u093E \u0939\u0948 \u2014 \u0930\u093F\u0915\u0949\u0930\u094D\u0921\u093F\u0902\u0917 \u0938\u0941\u0928\u0947\u0902 \u092F\u093E \u0928\u0940\u091A\u0947 \u091C\u0935\u093E\u092C \u092D\u0947\u091C\u0947\u0902\u0964`,
              `Student asked in ${lang.en} \u2014 play the recording above or send a reply below.`,
            )}
          </p>
        )}
      </div>

      {d.status === 'answered' ? (
        <div className="mt-3 border-l-4 border-leaf pl-3">
          <p className="text-lg font-bold text-leaf-dark">{d.replyText || d.replyHi}</p>
          {d.replyTr && d.replyTr.native !== (d.replyText || d.replyHi) && (
            <TribalText lang={d.lang} native={d.replyTr.native} alt={d.replyTr.alt} verified={true} className="text-xl text-leaf-dark" />
          )}
        </div>
      ) : (
        <form
          className="mt-3 space-y-2.5"
          onSubmit={(e) => {
            e.preventDefault()
            if (reply.trim()) {
              void replyToDoubt(d, reply.trim(), replyLang)
              setReply('')
            }
          }}
        >
          {/* Response language selector: respects teacher's selected language without forcing Hindi */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold uppercase text-ink-soft">
              {t('\u091C\u0935\u093E\u092C \u0915\u0940 \u092D\u093E\u0937\u093E:', 'Response language:')}
            </span>
            {RESPONSE_LANGS.map((rl) => (
              <button
                key={rl.code}
                type="button"
                onClick={() => void switchReplyLanguage(rl.code)}
                className={`min-h-9 rounded-xl border px-2.5 text-xs font-bold transition ${
                  replyLang === rl.code
                    ? 'border-leaf bg-leaf text-white'
                    : 'border-cream-deep bg-white text-ink hover:border-leaf'
                }`}
              >
                {rl.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK[replyLang].map((sentence) => (
              <button
                key={sentence}
                type="button"
                className="min-h-12 rounded-full bg-saffron-soft px-3 font-bold hover:bg-saffron"
                onClick={() => setReply(sentence)}
              >
                {sentence}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              lang={replyLang}
              className={inputCls}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={
                replyLang === 'en'
                  ? 'Type reply in English\u2026'
                  : replyLang === 'hi'
                    ? '\u0939\u093F\u0928\u094D\u0926\u0940 \u092E\u0947\u0902 \u091C\u0935\u093E\u092C \u0932\u093F\u0916\u0947\u0902\u2026'
                    : `${LANGS[replyLang].en} \u092E\u0947\u0902 \u091C\u0935\u093E\u092C \u0932\u093F\u0916\u0947\u0902\u2026`
              }
              aria-label={t('\u091C\u0935\u093E\u092C', 'Reply')}
            />
            {liveAsr.supported() && onlineAsr && online && (
              <Btn variant={dictating ? 'primary' : 'outline'} onClick={dictate} aria-pressed={dictating} aria-label={t('\u092C\u094B\u0932\u0915\u0930 \u091C\u0935\u093E\u092C \u0926\u0947\u0902', 'Dictate the reply')}>
                {'\uD83C\uDF99\uFE0F'}
              </Btn>
            )}
            <Btn type="submit" variant="leaf" disabled={!reply.trim()}>{t('\u092D\u0947\u091C\u0947\u0902', 'Send')}</Btn>
          </div>
        </form>
      )}
    </Card>
  )
}

export default function Doubts() {
  const t = useT()
  const uiLang = usePrefs((s) => s.uiLang)
  const { cls, students } = useTeach()
  const doubts = useLiveQuery(
    async () => (cls ? (await db.doubts.where('classId').equals(cls.id).sortBy('at')).reverse() : []),
    [cls?.id],
  )
  if (!cls || !doubts) return null
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">{'\uD83D\uDE4B'} {t('\u092C\u091A\u094D\u091A\u094B\u0902 \u0915\u0947 \u0938\u0935\u093E\u0932', "Children's doubts")} {'\u00B7'} {displayText(cls.name, uiLang)}</h1>
      {doubts.length ? (
        doubts.map((d) => <DoubtCard key={d.id} d={d} student={students?.find((s) => s.id === d.studentId)} />)
      ) : (
        <Empty>{t('\u0905\u092D\u0940 \u0915\u094B\u0908 \u0938\u0935\u093E\u0932 \u0928\u0939\u0940\u0902\u0964 \u092C\u091A\u094D\u091A\u0947 \u0905\u092A\u0928\u0947 \u091F\u0948\u092C\u0932\u0947\u091F \u0938\u0947 \u092E\u093E\u0924\u0943\u092D\u093E\u0937\u093E \u092E\u0947\u0902 \u092A\u0942\u091B \u0938\u0915\u0924\u0947 \u0939\u0948\u0902\u0964', 'No doubts yet. Children can ask in their mother tongue from their tablets.')}</Empty>
      )}
    </div>
  )
}