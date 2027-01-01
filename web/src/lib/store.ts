import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { LangCode, Role, Subject } from './types'

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

interface Prefs {
  uiLang: 'hi' | 'en'
  altScript: boolean
  showTribal: boolean
  studentLang: LangCode
  studentLangLocked: boolean
  offlineMode: boolean
  onlineAsr: boolean
  teach: { classId?: string; subject?: Subject; lessonId?: string }
  set: (p: Partial<Omit<Prefs, 'set' | 'setTeach'>>) => void
  setTeach: (t: Partial<Prefs['teach']>) => void
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      uiLang: 'hi',
      altScript: false,
      showTribal: true,
      studentLang: 'sat',
      studentLangLocked: false,
      offlineMode: false,
      onlineAsr: false,
      teach: {},
      set: (p) => set(p),
      setTeach: (t) => set((s) => ({ teach: { ...s.teach, ...t } })),
    }),
    { name: 'VaniSetu.prefs' },
  ),
)

export interface Session {
  userId: string
  role: Role
  dataKey?: string
}

interface Sessions {
  sessions: Partial<Record<Role, Session>>
  demo: boolean
  login: (s: Session) => void
  logout: (role: Role) => void
  setDemo: (demo: boolean) => void
}

export const useSessions = create<Sessions>()(
  persist(
    (set) => ({
      sessions: {},
      demo: false,
      login: (s) => set((st) => ({ sessions: { ...st.sessions, [s.role]: s } })),
      logout: (role) => set((st) => ({ sessions: { ...st.sessions, [role]: undefined } })),
      setDemo: (demo) => set({ demo }),
    }),
    { name: 'VaniSetu.sessions', storage: createJSONStorage(() => sessionStorage) },
  ),
)

export function useT() {
  const uiLang = usePrefs((s) => s.uiLang)
  return (hi: string, en: string) => (uiLang === 'hi' ? hi : en)
}

export function useOnline() {
  const offlineMode = usePrefs((s) => s.offlineMode)
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online && !offlineMode
}

export const isOnline = () => navigator.onLine && !usePrefs.getState().offlineMode