import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { cx } from '@/components/ui'
import { db } from '@/lib/db'
import { useLearn } from '@/lib/hooks'
import { SUBJECTS } from '@/lib/lang'
import { stars } from '@/lib/progress'
import { usePrefs } from '@/lib/store'
import { RURAL_LANG_CHOICES } from '@/pages/Login'
import type { LangCode, Subject, TribalLang, User } from '@/lib/types'
import { KidTile, ruralLessonTitle, STUDENT_UI } from './kid'

const SUBJECT_LABELS: Record<string, Record<LangCode, string>> = {
  hindi: {
    sat: '\u1C6F\u1C5F\u1C72\u1C6E\u1C63\u1C5F',
    hoc: '\uD806\uDCB3\uD806\uDCA9\uD806\uDCBE\uD806\uDCA1\uD806\uDCB6',
    unr: '\u091C\u0917\u0930 / \u092D\u093E\u0937\u093E',
    hi: '\u0939\u093F\u0928\u094D\u0926\u0940 \u092D\u093E\u0937\u093E',
    en: 'Language',
  },
  maths: {
    sat: '\u1C6E\u1C5E\u1C5F\u1C6D\u1C5A\u1C71',
    hoc: '\uD806\uDCB7\uD806\uDCA1\uD806\uDCB3\uD806\uDCA2\uD806\uDCA1',
    unr: '\u0917\u0923\u093F\u0924',
    hi: '\u0917\u0923\u093F\u0924',
    en: 'Math',
  },
  evs: {
    sat: '\u1C65\u1C5F\u1C71\u1C5F\u1C62\u1C70\u1C5F',
    hoc: '\uD806\uDCB2\uD806\uDCA1\uD806\uDCB3\uD806\uDCA9\uD806\uDCBD',
    unr: '\u0938\u093F\u0930\u091C\u0928 / \u092A\u0930\u094D\u092F\u093E\u0935\u0930\u0923',
    hi: '\u092A\u0930\u094D\u092F\u093E\u0935\u0930\u0923',
    en: 'EVS',
  },
}

export default function Home() {
  const { user, cls, lessons, lesson: defaultLesson, studentLang } = useLearn()
  const setPrefs = usePrefs((s) => s.set)
  const [selectedSubject, setSelectedSubject] = useState<Subject | 'all'>('all')
  const [pickedLessonId, setPickedLessonId] = useState<string>()

  const attempts = useLiveQuery(() => (user ? db.attempts.where('studentId').equals(user.id).toArray() : []), [user?.id])
  const replies = useLiveQuery(
    async () =>
      user ? (await db.doubts.where('studentId').equals(user.id).toArray()).filter((d) => d.status === 'answered' && !d.heard).length : 0,
    [user?.id],
  )
  if (!user || !cls || !lessons || !defaultLesson || !attempts) return null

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
  const visibleLessons = selectedSubject === 'all' ? lessons : lessons.filter((l) => l.subject === selectedSubject)
  const activeLesson = visibleLessons.find((l) => l.id === pickedLessonId) ?? visibleLessons[0] ?? defaultLesson
  const title = ruralLessonTitle(activeLesson, studentLang)

  return (
    <div className="space-y-4">
      {/* 3-Way Script & Language Switcher (Assigned Rural Language / Hindi / English) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border-2 border-cream-deep bg-white p-2.5">
        <span className="px-2 text-xs font-bold uppercase text-ink-soft">
          {studentLang === 'en' ? 'Script / Language' : '\u0932\u093F\u092A\u093F / \u092D\u093E\u0937\u093E'}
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
                  ? 'border-leaf bg-leaf text-white'
                  : 'border-cream-deep bg-cream/60 text-ink hover:border-leaf',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Student Subject & Lesson Selector */}
      <div className="space-y-2.5 rounded-3xl border-2 border-cream-deep bg-white p-3">
        <p className="text-sm font-bold text-ink-soft">
          {`${ui.pathshala} (${studentLang === "en" ? "Choose Subject & Lesson" : "\u0935\u093F\u0937\u092F \u0914\u0930 \u092A\u093E\u0920 \u091A\u0941\u0928\u0947\u0902"}):`}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={cx(
              'rounded-xl border-2 px-3 py-1.5 text-xs font-bold',
              selectedSubject === 'all' ? 'border-terra bg-terra text-white' : 'border-cream-deep bg-cream/50 text-ink',
            )}
          >
            {studentLang === "en" ? "All Subjects" : studentLang === "hi" ? "\u0938\u092D\u0940 \u0935\u093F\u0937\u092F" : `${ui.pathshala} (All)`}
          </button>
          {(Object.keys(SUBJECTS) as Subject[]).map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSelectedSubject(sub)}
              className={cx(
                'rounded-xl border-2 px-3 py-1.5 text-xs font-bold',
                selectedSubject === sub ? 'border-terra bg-terra text-white' : 'border-cream-deep bg-cream/50 text-ink',
              )}
            >
              {SUBJECTS[sub].emoji} {SUBJECT_LABELS[sub]?.[studentLang] ?? (studentLang === "en" ? SUBJECTS[sub].en : SUBJECTS[sub].hi)}
            </button>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {visibleLessons.map((l) => {
            const active = l.id === activeLesson.id
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setPickedLessonId(l.id)}
                className={cx(
                  'flex shrink-0 items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left text-sm font-bold transition',
                  active ? 'border-leaf bg-leaf-soft text-leaf-dark' : 'border-cream-deep bg-white hover:border-leaf',
                )}
              >
                <span className="text-xl" aria-hidden>{l.emoji}</span>
                <span>{ruralLessonTitle(l, studentLang)}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="col-span-2">
          <KidTile to={`/student/lesson?lesson=${activeLesson.id}`} icon={activeLesson.emoji} hi={`${ui.pathshala} \u00B7 ${title}`} tone="leaf" />
        </div>
        <KidTile to="/student/listen" icon={"\uD83D\uDC42"} hi={ui.listenTeacher} tone="terra" />
        <KidTile to="/student/ask" icon={"\uD83D\uDE4B"} hi={ui.askDoubt} tone="saffron" badge={replies ? `\uD83D\uDCAC ${replies}` : undefined} />
        <KidTile to="/student/practice" icon={"\u270F\uFE0F"} hi={ui.abhyas} tone="leaf" />
        <KidTile to="/student/stars" icon={"\u2B50"} hi={`${ui.stars} \u00B7 ${stars(attempts)}`} tone="saffron" />
      </div>
    </div>
  )
}