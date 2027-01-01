import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Btn, Card, Chip, cx, inputCls, LangToggle, Logo } from '@/components/ui'
import { unlockWithPin } from '@/lib/crypto'
import { db } from '@/lib/db'
import { displayText } from '@/lib/lang'
import { tts } from '@/lib/providers'
import { DEMO_ADMIN_PIN, DEMO_TEACHER_PIN } from '@/lib/seed'
import { usePrefs, useSessions, useT } from '@/lib/store'
import type { Role, TribalLang, User } from '@/lib/types'

let loginSpeechGen = 0

export function stopLoginSpeech() {
  loginSpeechGen++
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

const ROLES: { role: Role; icon: string; hi: string; en: string }[] = [
  { role: 'teacher', icon: '\uD83D\uDC69\u200D\uD83C\uDFEB', hi: '\u0936\u093F\u0915\u094D\u0937\u0915', en: 'Teacher' },
  { role: 'student', icon: '\uD83E\uDDD2', hi: '\u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u0940', en: 'Student' },
  { role: 'admin', icon: '\uD83E\uDDD1\u200D\uD83D\uDCBC', hi: '\u090F\u0921\u092E\u093F\u0928', en: 'Admin' },
]

export const RURAL_LANG_CHOICES: {
  code: TribalLang
  nativeName: string
  scriptLabel: string
  hi: string
  en: string
  loginTitle: string
  idLabel: string
  pinLabel: string
  loginBtn: string
  speechPrompt: string
}[] = [
  {
    code: 'sat',
    nativeName: '\u1C65\u1C5F\u1C71\u1C5B\u1C5F\u1C72\u1C64',
    scriptLabel: 'Ol Chiki',
    hi: '\u0938\u0902\u0925\u093E\u0932\u0940',
    en: 'Santali',
    loginTitle: '\u1C66\u1C5F\u1C5B\u1C5F\u1C63\u1C5F\u1C71 \u1C62\u1C5F\u1C71\u1C6E\u1C6F\u1C64 \u1C70\u1C5A\u1C5C\u1C64\u1C71',
    idLabel: '\u1C62\u1C5F\u1C71\u1C6E\u1C6F\u1C64 ID',
    pinLabel: '\u1C6F\u1C5F\u1C65\u1C63\u1C5F\u1C68\u1C70',
    loginBtn: '\u1C70\u1C5A\u1C5C\u1C64\u1C71 \u1C62\u1C6E',
    speechPrompt: '\u1C5F\u1C62\u1C5F\u1C5C \u1C62\u1C5F\u1C71\u1C6E\u1C6F\u1C64 ID \u1C5F\u1C68 PIN \u1C5A\u1C5E \u1C62\u1C6E',
  },
  {
    code: 'hoc',
    nativeName: '\uD806\uDCB9\uD806\uDCA9',
    scriptLabel: 'Warang Citi',
    hi: '\u0939\u094B',
    en: 'Ho',
    loginTitle: '\uD806\uDCB6\uD806\uDCA1\uD806\uDCB3\uD806\uDCA2\uD806\uDCB6\uD806\uDCA8 \uD806\uDCB3\uD806\uDCA9\uD806\uDCBF\uD806\uDCA2\uD806\uDCB3',
    idLabel: '\uD806\uDCB6\uD806\uDCA1\uD806\uDCB3\uD806\uDCA2\uD806\uDCB6\uD806\uDCA8 ID',
    pinLabel: '\uD806\uDCAC\uD806\uDCA1\uD806\uDCBE\uD806\uDCA3\uD806\uDCA1',
    loginBtn: '\uD806\uDCB3\uD806\uDCA9\uD806\uDCBF\uD806\uDCA2\uD806\uDCB3 \uD806\uDCB6\uD806\uDCA8',
    speechPrompt: '\uD806\uDCA1\uD806\uDCB6\uD806\uDCA1\uD806\uDCA2 \uD806\uDCB6\uD806\uDCA1\uD806\uDCB3\uD806\uDCA2\uD806\uDCB6\uD806\uDCA8 ID \uD806\uDCA9\uD806\uDCA3\uD806\uDCA9 PIN \uD806\uDCA9\uD806\uDCBA \uD806\uDCB6\uD806\uDCA8',
  },
  {
    code: 'unr',
    nativeName: '\u092E\u0941\u0902\u0921\u093E\u0930\u0940',
    scriptLabel: 'Devanagari',
    hi: '\u092E\u0941\u0902\u0921\u093E\u0930\u0940',
    en: 'Mundari',
    loginTitle: '\u0938\u093F\u0915\u0928\u093E\u0924\u0928 \u0932\u0949\u0917\u093F\u0928',
    idLabel: '\u0938\u093F\u0915\u0928\u093E\u0924\u0928 ID',
    pinLabel: '\u092A\u093E\u0938\u0935\u0930\u094D\u0921',
    loginBtn: '\u0932\u0949\u0917\u093F\u0928 \u092E\u0947',
    speechPrompt: '\u0905\u092A\u0928\u093E \u0938\u093F\u0915\u0928\u093E\u0924\u0928 ID \u0914\u0930 PIN \u0921\u093E\u0932\u0947\u0902',
  },
]

function PinPad({ user, onBack }: { user: User; onBack: () => void }) {
  const t = useT()
  const uiLang = usePrefs((s) => s.uiLang)
  const navigate = useNavigate()
  const login = useSessions((s) => s.login)
  const [pin, setPin] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | 'wrong'>('idle')

  async function press(d: string) {
    if (state === 'checking') return
    const next = (state === 'wrong' ? '' : pin) + d
    setState('idle')
    setPin(next)
    if (next.length < 4) return
    setState('checking')
    const dataKey = await unlockWithPin(next, user)
    if (!dataKey) {
      setState('wrong')
      setPin('')
      return
    }
    login({ userId: user.id, role: user.role, dataKey })
    navigate(`/${user.role}`)
  }

  return (
    <Card className="mx-auto max-w-sm text-center">
      <div className="text-5xl" aria-hidden>{user.avatar}</div>
      <h2 className="mt-1 text-xl font-bold">{displayText(user.name, uiLang)}</h2>
      <p className="mt-3 text-ink-soft">{t('\u0905\u092A\u0928\u093E 4 \u0905\u0902\u0915\u094B\u0902 \u0915\u093E PIN \u0921\u093E\u0932\u0947\u0902', 'Enter your 4-digit PIN')}</p>
      <div className="my-4 flex justify-center gap-3" aria-label={`${pin.length} / 4`} role="status">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cx('size-4 rounded-full border-2 border-terra', i < pin.length && 'bg-terra')} />
        ))}
      </div>
      {state === 'wrong' && (
        <p className="mb-3 font-bold text-terra-dark" role="alert">
          {t('PIN \u0917\u0932\u0924 \u0939\u0948, \u092B\u093F\u0930 \u0915\u094B\u0936\u093F\u0936 \u0915\u0930\u0947\u0902', 'Wrong PIN, try again')}
        </p>
      )}
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <Btn key={d} variant="soft" className="min-h-16 text-2xl" onClick={() => press(d)}>{d}</Btn>
        ))}
        <Btn variant="ghost" className="min-h-16" onClick={onBack}>{'\u2190'}</Btn>
        <Btn variant="soft" className="min-h-16 text-2xl" onClick={() => press('0')}>0</Btn>
        <Btn variant="ghost" className="min-h-16" onClick={() => setPin((p) => p.slice(0, -1))} aria-label={t('\u092E\u093F\u091F\u093E\u090F\u0901', 'Delete')}>
          {'\u232B'}
        </Btn>
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        {t('\u0921\u0947\u092E\u094B PIN', 'Demo PIN')}: {user.role === 'admin' ? DEMO_ADMIN_PIN : DEMO_TEACHER_PIN}
      </p>
    </Card>
  )
}

export default function Login() {
  const t = useT()
  const uiLang = usePrefs((s) => s.uiLang)
  const setPrefs = usePrefs((s) => s.set)
  const navigate = useNavigate()
  const login = useSessions((s) => s.login)

  const [role, setRole] = useState<Role>()
  const [selectedRuralLang, setSelectedRuralLang] = useState<TribalLang>()
  const [studentIdInput, setStudentIdInput] = useState('')
  const [studentPinInput, setStudentPinInput] = useState('')
  const [loginError, setLoginError] = useState('')
  const [pickedStaff, setPickedStaff] = useState<User>()

  const users = useLiveQuery(() => db.users.toArray())
  const staff = users?.filter((u) => u.role === role) ?? []
  const activeRural = RURAL_LANG_CHOICES.find((r) => r.code === selectedRuralLang)

  async function speakOne(text: string, lang: 'sat' | 'hoc' | 'unr' | 'hi' | 'en', gen: number) {
    if (gen !== loginSpeechGen) return
    await tts.speak(text, lang)
    if (gen !== loginSpeechGen) {
      stopLoginSpeech()
      return
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      await new Promise<void>((resolve) => {
        const started = Date.now()
        const timer = window.setInterval(() => {
          if (gen !== loginSpeechGen || !window.speechSynthesis.speaking || Date.now() - started > 4500) {
            window.clearInterval(timer)
            if (gen !== loginSpeechGen) window.speechSynthesis.cancel()
            resolve()
          }
        }, 100)
      })
    }
  }

  async function speakLoginGuide(rural: typeof RURAL_LANG_CHOICES[number]) {
    stopLoginSpeech()
    const gen = loginSpeechGen
    await speakOne(rural.speechPrompt, rural.code, gen)
    if (gen !== loginSpeechGen) return
    await speakOne('\u0905\u092A\u0928\u093E \u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u0940 ID \u0914\u0930 PIN \u0921\u093E\u0932\u0947\u0902', 'hi', gen)
    if (gen !== loginSpeechGen) return
    await speakOne('Enter your Student ID and PIN to log in', 'en', gen)
  }

  function pickRuralLanguage(rural: typeof RURAL_LANG_CHOICES[number]) {
    setSelectedRuralLang(rural.code)
    setPrefs({ studentLang: rural.code, showTribal: true })
    void speakLoginGuide(rural)
  }

  async function handleStudentLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoginError('')
    const query = studentIdInput.trim().toLowerCase()
    const found = users?.find(
      (u) =>
        u.role === 'student' &&
        (u.id.toLowerCase() === query || u.name.toLowerCase().includes(query)),
    )
    if (!found) {
      setLoginError(
        `${activeRural?.nativeName ?? ''} \u2022 \u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u0940 ID \u0928\u0939\u0940\u0902 \u092E\u093F\u0932\u0940 \u2022 Student ID not found`,
      )
      return
    }
    const enteredPin = studentPinInput.trim()
    if (!enteredPin) {
      setLoginError(
        `${activeRural?.nativeName ?? ''} \u2022 \u092A\u093E\u0938\u0935\u0930\u094D\u0921 / PIN \u0921\u093E\u0932\u0947\u0902 \u2022 Enter Password / PIN`,
      )
      return
    }
    if (found.pinHash) {
      const ok = await unlockWithPin(enteredPin, found)
      if (!ok) {
        setLoginError(
          `${activeRural?.nativeName ?? ''} \u2022 \u092A\u093E\u0938\u0935\u0930\u094D\u0921 / PIN \u0917\u0932\u0924 \u0939\u0948 \u2022 Incorrect Password / PIN`,
        )
        return
      }
    } else if (enteredPin.length < 4) {
      setLoginError(
        `${activeRural?.nativeName ?? ''} \u2022 \u0915\u092E \u0938\u0947 \u0915\u092E 4 \u0905\u0902\u0915 \u0921\u093E\u0932\u0947\u0902 \u2022 Password / PIN must be at least 4 characters`,
      )
      return
    }

    const existingLang = (found as User & { preferredLang?: TribalLang }).preferredLang
    const finalLang: TribalLang = selectedRuralLang ?? existingLang ?? 'sat'

    if (!existingLang || selectedRuralLang) {
      await db.users.update(found.id, { preferredLang: finalLang } as Partial<User>)
    }

    stopLoginSpeech()
    setPrefs({ studentLang: finalLang, studentLangLocked: true, showTribal: true })
    login({ userId: found.id, role: 'student' })
    navigate('/student')
  }

  return (
    <div className="sohrai-dots min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <Link to="/" aria-label="VaniSetu home"><Logo /></Link>
        <LangToggle />
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-10">
        {pickedStaff ? (
          <PinPad user={pickedStaff} onBack={() => setPickedStaff(undefined)} />
        ) : !role ? (
          <>
            <h1 className="mb-5 text-center text-3xl font-bold">{t('\u0906\u092A \u0915\u094C\u0928 \u0939\u0948\u0902?', 'Who are you?')}</h1>
            <div className="grid gap-4 sm:grid-cols-3">
              {ROLES.map((r) => (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => {
                    setRole(r.role)
                    setSelectedRuralLang(undefined)
                    setLoginError('')
                  }}
                  className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-cream-deep bg-white p-6 text-2xl font-bold shadow-sm hover:border-terra"
                >
                  <span className="text-7xl" aria-hidden>{r.icon}</span>
                  {t(r.hi, r.en)}
                </button>
              ))}
            </div>
            <p className="mt-6 text-center">
              <Link to="/demo" className="font-bold text-terra-dark underline">
                {t('\u092C\u093F\u0928\u093E \u0932\u0949\u0917\u093F\u0928 \u0921\u0947\u092E\u094B \u0926\u0947\u0916\u0947\u0902', 'Try the demo without logging in')}
              </Link>
            </p>
          </>
        ) : role === 'student' && !activeRural ? (
          <div className="mx-auto max-w-lg space-y-4">
            <Btn variant="ghost" onClick={() => setRole(undefined)}>
              {'\u2190'} {t('\u0935\u093E\u092A\u0938', 'Back')}
            </Btn>
            <Card className="space-y-4 text-center">
              <div className="text-5xl" aria-hidden>{'\uD83E\uDDD2'}</div>
              <h2 className="text-2xl font-bold">
                {t('\u0905\u092A\u0928\u0940 \u0917\u094D\u0930\u093E\u092E\u0940\u0923 \u092E\u093E\u0924\u0943\u092D\u093E\u0937\u093E \u091A\u0941\u0928\u0947\u0902', 'Choose Your Rural Mother Tongue')}
              </h2>
              <p className="rounded-2xl bg-leaf-soft/60 p-3 text-sm font-bold text-leaf-dark">
                {'\u2705'} {t(
                  '\u0939\u093F\u0928\u094D\u0926\u0940 \u0914\u0930 English \u0938\u092D\u0940 \u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u093F\u092F\u094B\u0902 \u0915\u0947 \u0932\u093F\u090F \u0905\u0928\u093F\u0935\u093E\u0930\u094D\u092F \u0939\u0948\u0902\u0964 \u0905\u092A\u0928\u0940 \u091C\u0928\u091C\u093E\u0924\u0940\u092F \u092D\u093E\u0937\u093E \u091A\u0941\u0928\u0947\u0902 (\u0938\u0947\u091F\u093F\u0902\u0917\u094D\u0938 \u092E\u0947\u0902 \u092C\u093E\u0926 \u092E\u0947\u0902 \u092C\u0926\u0932 \u0938\u0915\u0924\u0947 \u0939\u0948\u0902):',
                  'Hindi & English are mandatory for every student. Select your 1 rural language below (permanently assigned, updatable later in Settings):',
                )}
              </p>

              <div className="grid grid-cols-1 gap-3">
                {RURAL_LANG_CHOICES.map((rc) => (
                  <button
                    key={rc.code}
                    type="button"
                    onClick={() => pickRuralLanguage(rc)}
                    className="flex items-center justify-between rounded-2xl border-4 border-cream-deep bg-white p-4 text-left transition hover:border-leaf hover:bg-leaf-soft/30"
                  >
                    <div>
                      <span lang={rc.code} className="text-3xl font-bold text-leaf-dark">{rc.nativeName}</span>
                      <span className="ml-3 text-base font-bold text-ink">{rc.hi} / {rc.en}</span>
                    </div>
                    <div className="text-right">
                      <span className="block text-xs font-bold uppercase text-ink-soft">{rc.scriptLabel}</span>
                      <span className="text-xs font-bold text-leaf-dark">+ Hindi + English</span>
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          </div>
        ) : role === 'student' && activeRural ? (
          <div className="mx-auto max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <Btn variant="ghost" onClick={() => setSelectedRuralLang(undefined)}>
                {'\u2190'} {activeRural.nativeName} / {t('\u092D\u093E\u0937\u093E \u092C\u0926\u0932\u0947\u0902', 'Change Language')}
              </Btn>
              <Btn variant="soft" onClick={() => void speakLoginGuide(activeRural)} aria-label="Listen login instructions">
                {'\uD83D\uDD0A'} {t('\u0938\u0941\u0928\u0947\u0902', 'Listen')}
              </Btn>
            </div>

            <Card className="space-y-4">
              <div className="rounded-2xl bg-leaf-soft/50 p-3 text-center">
                <p lang={activeRural.code} className="text-2xl font-bold text-leaf-dark">{activeRural.loginTitle}</p>
                <p className="text-base font-bold text-ink">{'\u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u0940 \u0932\u0949\u0917\u093F\u0928'} &bull; Student Login</p>
                <p className="mt-1 text-xs font-bold text-leaf-dark">
                  {activeRural.nativeName} ({activeRural.en}) + {'\u0939\u093F\u0928\u094D\u0926\u0940'} + English
                </p>
              </div>

              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div>
                  <label className="mb-1 block font-bold">
                    <span lang={activeRural.code} className="text-leaf-dark">{activeRural.idLabel}</span>
                    {' / \u0935\u093F\u0926\u094D\u092F\u093E\u0930\u094D\u0925\u0940 ID / Student ID'}
                  </label>
                  <input
                    className={inputCls}
                    value={studentIdInput}
                    onChange={(e) => setStudentIdInput(e.target.value)}
                    placeholder="s1, s2..."
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">
                    <span lang={activeRural.code} className="text-leaf-dark">{activeRural.pinLabel}</span>
                    {' / \u092A\u093E\u0938\u0935\u0930\u094D\u0921 / PIN'}
                  </label>
                  <input
                    type="password"
                    className={inputCls}
                    value={studentPinInput}
                    onChange={(e) => setStudentPinInput(e.target.value)}
                    placeholder="****" required
                  />
                </div>
                {loginError && (
                  <p className="font-bold text-terra-dark" role="alert">
                    {loginError}
                  </p>
                )}
                <Btn type="submit" variant="leaf" className="w-full py-4 text-lg font-bold">
                  <span lang={activeRural.code}>{activeRural.loginBtn}</span> &bull; {'\u0932\u0949\u0917\u093F\u0928 \u0915\u0930\u0947\u0902'} &bull; Log In {'\u2794'}
                </Btn>
              </form>
            </Card>
          </div>
        ) : (
          <>
            <Btn variant="ghost" className="mb-3" onClick={() => setRole(undefined)}>
              {'\u2190'} {t('\u0935\u093E\u092A\u0938', 'Back')}
            </Btn>
            <div className="grid gap-4 sm:grid-cols-2">
              {staff.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setPickedStaff(u)}
                  className="flex min-h-36 items-center gap-4 rounded-3xl border-2 border-cream-deep bg-white p-5 text-left text-2xl font-bold hover:border-terra"
                >
                  <span className="text-6xl" aria-hidden>{u.avatar}</span>
                  <span>{displayText(u.name, uiLang)}</span>
                </button>
              ))}
            </div>
            <p className="mt-4">
              <Chip>{t('PIN \u0907\u0938\u0940 \u091F\u0948\u092C\u0932\u0947\u091F \u092A\u0930 \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924 \u0930\u0939\u0924\u093E \u0939\u0948', 'PINs are checked on this tablet only')}</Chip>
            </p>
          </>
        )}
      </main>
    </div>
  )
}