export { Logo } from './base'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type ReactNode } from 'react'
import { useRecorder } from '@/lib/audio'
import { db } from '@/lib/db'
import { LANGS, nativeDigits, normHi } from '@/lib/lang'
import { usePrefs, useT } from '@/lib/store'
import type { GlossaryEntry, LessonItem, TribalLang, LangCode } from '@/lib/types'

export function cx(...classes: (string | undefined | false | null)[]) {
  return classes.filter(Boolean).join(' ')
}

export function Btn({
  variant = 'primary',
  className,
  children,
  ...props
}: {
  variant?: 'primary' | 'secondary' | 'leaf' | 'soft' | 'outline' | 'ghost'
  className?: string
  children: ReactNode
  [key: string]: any
}) {
  const base = 'inline-flex items-center justify-center rounded-2xl font-bold transition-all px-4 py-2.5 text-base cursor-pointer disabled:opacity-50'
  const variants: Record<string, string> = {
    primary: 'bg-terra text-white hover:bg-terra-dark shadow-sm',
    secondary: 'bg-cream-deep text-ink hover:bg-cream',
    leaf: 'bg-leaf text-white hover:bg-leaf-dark shadow-sm',
    soft: 'bg-cream-deep/60 text-ink hover:bg-cream-deep',
    outline: 'border-2 border-cream-deep bg-white text-ink hover:bg-cream-deep/40',
    ghost: 'bg-transparent text-ink hover:bg-cream-deep/50',
  }
  return (
    <button type="button" className={cx(base, variants[variant], className)} {...props}>
      {children}
    </button>
  )
}

export function Card({ className, children, ...props }: { className?: string; children: ReactNode; [key: string]: any }) {
  return (
    <div className={cx('rounded-3xl border-2 border-cream-deep bg-white p-6 shadow-sm', className)} {...props}>
      {children}
    </div>
  )
}

export function Chip({ tone = 'neutral', children }: { tone?: 'neutral' | 'good' | 'warn' | 'bad'; children: ReactNode }) {
  const tones = {
    neutral: 'bg-cream-deep text-ink',
    good: 'bg-leaf/20 text-leaf-dark border border-leaf/30',
    warn: 'bg-terra/10 text-terra-dark border border-terra/20',
    bad: 'bg-red-100 text-red-800 border border-red-200',
  }
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold', tones[tone])}>{children}</span>
}


export function LangToggle() {
  const { uiLang, set } = usePrefs()
  return (
    <div className="inline-flex rounded-2xl border-2 border-cream-deep bg-white p-1">
      {(['hi', 'en'] as LangCode[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => set({ uiLang: l as any })}
          className={cx('rounded-xl px-3 py-1 text-sm font-bold transition', uiLang === l ? 'bg-terra text-white' : 'text-ink-soft hover:text-ink')}
        >
          {l === 'hi' ? 'हिन्दी' : 'English'}
        </button>
      ))}
    </div>
  )
}

/** The verification state of a piece of tribal-language text. */
export function VerifyTag({ verified = true }: { verified?: boolean }) {
  const t = useT()
  return verified ? (
    <Chip tone="good">✓ {t('समुदाय-सत्यापित', 'community-verified')}</Chip>
  ) : (
    <Chip tone="warn">⚠️ {t('जांच बाकी', 'needs verification')}</Chip>
  )
}

export function TribalText({
  lang,
  native,
  alt,
  verified = true,
  className = 'text-2xl',
}: {
  lang: TribalLang
  native?: string
  alt?: string
  verified?: boolean
  className?: string
}) {
  const t = useT()
  const text = native || alt || ''
  if (!text) {
    return <Chip tone="neutral">⃰ {t('अनुवाद ऑफलाइन उपलब्ध नहीं', 'translation not available offline')}</Chip>
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span lang={lang} className={cx('font-bold leading-relaxed', className)}>
        {text}
      </span>
      <VerifyTag verified={verified} />
    </span>
  )
}

export function ScriptToggle({ lang }: { lang: TribalLang }) {
  const { altScript, set } = usePrefs()
  const info = LANGS[lang]
  if (!info?.altScript) return null
  return (
    <button
      type="button"
      onClick={() => set({ altScript: !altScript })}
      className="min-h-12 rounded-xl border-2 border-cream-deep bg-white px-3 text-sm font-bold hover:bg-cream-deep"
    >
      🔤 {altScript ? info.altScript : info.nativeScript}
    </button>
  )
}

export function LatencyBadge({ ms }: { ms: number }) {
  const tone = ms < 1500 ? 'good' : ms < 3000 ? 'warn' : 'bad'
  return (
    <Chip tone={tone}>
      <span aria-hidden>⚡</span> {ms} ms
    </Chip>
  )
}

export function useGlossary(lang?: TribalLang) {
  return useLiveQuery(async () => {
    const map = new Map<string, GlossaryEntry>()
    if (lang) await db.glossary.where('lang').equals(lang).each((e) => map.set(e.hiNorm, e))
    return map
  }, [lang])
}

export const entryFor = (g: Map<string, GlossaryEntry> | undefined, hi: string) => g?.get(normHi(hi))

export function useClips(lang?: TribalLang) {
  return useLiveQuery(
    async () => new Set(lang ? await db.audio.where('lang').equals(lang).primaryKeys() : []),
    [lang],
  )
}

function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export function Pic({ item, lang, className = 'text-6xl' }: { item: LessonItem; lang?: TribalLang; className?: string }) {
  const media = useLiveQuery(() => (item.imageId ? db.media.get(item.imageId) : undefined), [item.imageId])
  const url = useObjectUrl(media?.blob)
  if (url) return <img src={url} alt={item.en ?? item.hi} className="size-24 rounded-xl object-cover" />
  if (item.digit) {
    return (
      <span className="flex flex-col items-center" role="img" aria-label={String(item.digit)}>
        <span className={cx('font-bold text-terra-dark', className)}>
          {lang ? nativeDigits(lang, item.digit) : item.digit}
          {lang && <span className="ml-2 text-[0.5em] text-ink-soft">{item.digit}</span>}
        </span>
        <span className="max-w-40 text-center text-xl leading-tight">{'🍎'.repeat(item.digit)}</span>
      </span>
    )
  }
  return (
    <span role="img" aria-label={item.en ?? item.hi} className={cx('leading-none', className)}>
      {item.emoji ?? '🔤'}
    </span>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <Btn variant="ghost" onClick={onClose} aria-label="Close">
            ✕
          </Btn>
        </div>
        {children}
      </div>
    </div>
  )
}

export function RecordBtn({ onDone, label }: { onDone: (blob: Blob) => void; label: string }) {
  const t = useT()
  const { recording, error, start, stop } = useRecorder(onDone)
  return (
    <span className="inline-flex items-center gap-2">
      <Btn variant={recording ? 'primary' : 'outline'} onClick={recording ? stop : start} aria-pressed={recording}>
        {recording ? `⏹ ${t('रोकें', 'Stop')}` : `🎙 ${label}`}
      </Btn>
      {error && <Chip tone="bad">{t('माइक नहीं मिला', 'No microphone')}</Chip>}
    </span>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-bold text-ink-soft">{label}</span>
      {children}
    </label>
  )
}

export const inputCls =
  'min-h-12 w-full rounded-xl border-2 border-cream-deep bg-white px-3 py-2 text-lg focus:border-terra'

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-cream-deep/60 p-6 text-center text-ink-soft">{children}</p>
}