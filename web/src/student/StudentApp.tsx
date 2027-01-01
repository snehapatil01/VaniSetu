import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Btn, cx, Modal } from '@/components/ui'
import { db } from '@/lib/db'
import { displayText } from '@/lib/lang'
import { useLive } from '@/lib/channel'
import { useLearn } from '@/lib/hooks'
import { useOnline, usePrefs, useSessions } from '@/lib/store'
import { RURAL_LANG_CHOICES, stopLoginSpeech } from '@/pages/Login'
import type { TribalLang, User } from '@/lib/types'
import AskDoubt from './AskDoubt'
import Home from './Home'
import { STUDENT_UI } from './kid'
import LessonView from './LessonView'
import Listen from './Listen'
import Play from './Play'
import Practice from './Practice'
import Stars from './Stars'

const iconBtn = 'flex size-12 items-center justify-center rounded-2xl border-2 border-cream-deep bg-white text-2xl hover:bg-cream-deep'

export default function StudentApp() {
  const { user, cls, studentLang } = useLearn()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const online = useOnline()
  const setPrefs = usePrefs((s) => s.set)
  const logout = useSessions((s) => s.logout)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    stopLoginSpeech()
    const saved = (user as (User & { preferredLang?: TribalLang }) | undefined)?.preferredLang
    if (saved) {
      setPrefs({ studentLang: saved, studentLangLocked: true, showTribal: true })
    }
  }, [user?.id, setPrefs])

  useLive((msg) => {
    if (msg.type === 'quiz' && msg.classId === cls?.id) navigate(`/student/play?mode=quiz&lesson=${msg.lessonId}`)
  })

  if (!user || !cls) return null
  const activeTribal: TribalLang = studentLang === 'sat' || studentLang === 'hoc' || studentLang === 'unr' ? studentLang : 'sat'
  const ruralInfo = RURAL_LANG_CHOICES.find((r) => r.code === activeTribal) ?? RURAL_LANG_CHOICES[0]
  const ui = STUDENT_UI[activeTribal]

  async function changeRuralLang(code: TribalLang) {
    await db.users.update(user!.id, { preferredLang: code } as Partial<User>)
    setPrefs({ studentLang: code, studentLangLocked: true, showTribal: true, altScript: false })
    setSettingsOpen(false)
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b-4 border-leaf-soft bg-white p-2">
        {pathname !== '/student' && (
          <Link to="/student" aria-label={ui.home} className={iconBtn}>{'\uD83C\uDFE0'}</Link>
        )}
        <span className="flex items-center gap-2 text-lg font-bold">
          <span className="text-3xl" aria-hidden>{user.avatar}</span>
          <span>{displayText(user.name, 'hi')}</span>
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-leaf bg-leaf-soft/60 px-3 py-1.5 text-sm font-bold text-leaf-dark">
            <span lang={ruralInfo.code}>{ruralInfo.nativeName}</span>
            <span>+ {'\u0939\u093F\u0928\u094D\u0926\u0940'} + English</span>
          </span>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex min-h-11 items-center gap-1 rounded-2xl border-2 border-cream-deep bg-white px-3 text-sm font-bold hover:border-terra"
            aria-label="Language Settings"
          >
            {'\u2699\uFE0F'} Settings
          </button>

          <span aria-label={online ? 'Online' : 'Offline'} role="status" className={cx('mx-1 size-3.5 rounded-full', online ? 'bg-leaf' : 'bg-saffron')} />
          <button
            type="button"
            className={iconBtn}
            aria-label="Log out"
            onClick={() => {
              logout('student')
              navigate('/login')
            }}
          >
            {'\uD83D\uDEAA'}
          </button>
        </div>
      </header>

      {settingsOpen && (
        <Modal title="Settings" onClose={() => setSettingsOpen(false)}>
          <div className="space-y-4">
            <p className="rounded-2xl bg-leaf-soft/50 p-3 text-sm font-bold text-leaf-dark">
              {'\u0939\u093F\u0928\u094D\u0926\u0940'} &amp; English are mandatory for all lessons. Update your rural mother tongue below if selected by mistake:
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              {RURAL_LANG_CHOICES.map((rc) => {
                const selected = activeTribal === rc.code
                return (
                  <button
                    key={rc.code}
                    type="button"
                    onClick={() => void changeRuralLang(rc.code)}
                    className={cx(
                      'flex items-center justify-between rounded-2xl border-4 p-4 text-left transition',
                      selected ? 'border-leaf bg-leaf text-white' : 'border-cream-deep bg-white hover:border-leaf',
                    )}
                  >
                    <div>
                      <span lang={rc.code} className="text-2xl font-bold">{rc.nativeName}</span>
                      <span className={cx('ml-2 text-sm font-bold', selected ? 'text-white/90' : 'text-ink-soft')}>
                        ({rc.hi} / {rc.en})
                      </span>
                    </div>
                    <span className="text-xs font-bold uppercase">{selected ? '\u2713 Active' : rc.scriptLabel}</span>
                  </button>
                )
              })}
            </div>
            <Btn variant="ghost" className="w-full" onClick={() => setSettingsOpen(false)}>
              {'\u092C\u0902\u0926 \u0915\u0930\u0947\u0902'} / Close
            </Btn>
          </div>
        </Modal>
      )}

      <main className="mx-auto w-full max-w-3xl flex-1 p-3">
        <Routes>
          <Route index element={<Home />} />
          <Route path="listen" element={<Listen />} />
          <Route path="ask" element={<AskDoubt />} />
          <Route path="lesson" element={<LessonView />} />
          <Route path="play" element={<Play />} />
          <Route path="practice" element={<Practice />} />
          <Route path="stars" element={<Stars />} />
        </Routes>
      </main>
    </div>
  )
}