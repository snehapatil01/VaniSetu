import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from '@/components/ui'
import { tts } from '@/lib/providers'
import { BUILTIN_BY_HI, hindiToEnglish } from '@/lib/providers/translation'
import { normHi } from '@/lib/lang'
import { usePrefs } from '@/lib/store'
import type { GlossaryEntry, LangCode, LessonItem } from '@/lib/types'

export const STUDENT_UI: Record<
  LangCode,
  {
    langName: string
    pathshala: string
    listenTeacher: string
    askDoubt: string
    abhyas: string
    stars: string
    practiceNow: string
    play: string
    worksheet: string
    listenAgain: string
    holdToSpeak: string
    speaking: string
    sent: string
    typeDoubtPlaceholder: string
    send: string
    myQuestion: string
    waitingTeacher: string
    waitingTeacherLive: string
    next: string
    playAgain: string
    home: string
    addCustomWord: string
    add: string
    praise: string[]
  }
> = {
  sat: {
    langName: 'ᱥᱟᱱᱛᱟᱲᱤ',
    pathshala: 'ᱯᱟᱴᱷᱥᱟᱞᱟ',
    listenTeacher: 'ᱢᱟᱪᱮᱛ ᱟᱸᱡᱚᱢ ᱢᱮ',
    askDoubt: 'ᱠᱩᱠᱞᱤ ᱠᱩᱞᱤ ᱢᱮ',
    abhyas: 'ᱟᱵᱷᱭᱟᱥ',
    stars: 'ᱤᱧᱟᱜ ᱤᱯᱤᱞ',
    practiceNow: 'ᱟᱵᱷᱭᱟᱥ ᱢᱮ',
    play: 'ᱮᱱᱮᱡ ᱢᱮ',
    worksheet: 'ᱚᱞ ᱠᱟᱜᱚᱡᱽ',
    listenAgain: 'ᱟᱨᱦᱚᱸ ᱟᱸᱡᱚᱢ ᱢᱮ',
    holdToSpeak: 'ᱚᱛᱟ ᱠᱟᱛᱮ ᱨᱚᱲ ᱢᱮ',
    speaking: 'ᱨᱚᱲ ᱢᱮ…',
    sent: 'ᱠᱩᱞ ᱮᱱᱟ',
    typeDoubtPlaceholder: 'ᱥᱟᱱᱛᱟᱲᱤ ᱛᱮ ᱠᱩᱠᱞᱤ ᱚᱞ ᱢᱮ…',
    send: 'ᱠᱩᱞ ᱢᱮ',
    myQuestion: 'ᱤᱧᱟᱜ ᱠᱩᱠᱞᱤ',
    waitingTeacher: 'ᱢᱟᱪᱮᱛ ᱛᱮᱞᱟ ᱛᱟᱹᱜᱤ',
    waitingTeacherLive: 'ᱢᱟᱪᱮᱛ ᱛᱟᱹᱜᱤ ᱢᱮ…',
    next: 'ᱞᱟᱦᱟ ᱥᱮᱫ',
    playAgain: 'ᱟᱨᱦᱚᱸ ᱮᱱᱮᱡ ᱢᱮ',
    home: 'ᱚᱲᱟᱜ',
    addCustomWord: 'ᱱᱟᱣᱟ ᱟᱹᱲᱟᱹ ᱚᱞ ᱢᱮ…',
    add: 'ᱥᱮᱞᱮᱫ ᱢᱮ',
    praise: ['ᱥᱟᱵᱟᱥ!', 'ᱟᱹᱰᱤ ᱱᱟᱯᱟᱭ!', 'ᱵᱮᱥ ᱜᱮ!'],
  },
  hoc: {
    langName: '𑢹𑢩',
    pathshala: '𑢸𑢡𑢲𑢹𑢾𑢡𑢺𑢡',
    listenTeacher: '𑢶𑢡𑢯𑢨𑢵 𑢡𑢥𑢣𑢶 𑢶𑢨',
    askDoubt: '𑢬𑢣𑢺𑢢 𑢶𑢨',
    abhyas: '𑢡𑢷𑢹𑢥𑢡𑢾',
    stars: '𑢡𑢢𑢭𑢡 𑢢𑢸𑢢𑢺',
    practiceNow: '𑢡𑢷𑢹𑢥𑢡𑢾 𑢶𑢨',
    play: '𑢢𑢳𑢣𑢪 𑢶𑢨',
    worksheet: '𑢩𑢺 𑢬𑢡𑢫𑢩𑢮',
    listenAgain: '𑢡𑢼𑢩 𑢡𑢥𑢣𑢶 𑢶𑢨',
    holdToSpeak: '𑢩𑢵𑢡 𑢬𑢡𑢵𑢨 𑢬𑢡𑢮𑢢 𑢶𑢨',
    speaking: '𑢬𑢡𑢮𑢢 𑢶𑢨…',
    sent: '𑢬𑢣𑢺 𑢨𑢳𑢡',
    typeDoubtPlaceholder: '𑢹𑢩 𑢵𑢨 𑢬𑢣𑢺𑢢 𑢩𑢺 𑢶𑢨…',
    send: '𑢬𑢣𑢺 𑢶𑢨',
    myQuestion: '𑢡𑢢𑢭𑢡 𑢬𑢣𑢺𑢢',
    waitingTeacher: '𑢶𑢡𑢯𑢨𑢵 𑢵𑢨𑢺𑢡 𑢵𑢡𑢫𑢢',
    waitingTeacherLive: '𑢶𑢡𑢯𑢨𑢵 𑢵𑢡𑢫𑢢 𑢶𑢨…',
    next: '𑢡𑢥𑢡𑢼',
    playAgain: '𑢡𑢼𑢩 𑢢𑢳𑢣𑢪 𑢶𑢨',
    home: '𑢩𑢻𑢡',
    addCustomWord: '𑢳𑢡𑢤𑢡 𑢬𑢡𑢮𑢢 𑢩𑢺 𑢶𑢨…',
    add: '𑢮𑢩𑢻𑢡 𑢶𑢨',
    praise: ['𑢾𑢡𑢷𑢡𑢾!', '𑢡𑢴𑢢 𑢷𑢣𑢫𑢢𑢳!', '𑢷𑢣𑢫𑢢𑢳!'],
  },
  unr: {
    langName: 'मुंडारी',
    pathshala: 'पाठशाला',
    listenTeacher: 'माचेत अयुम मे',
    askDoubt: 'कुलि मे',
    abhyas: 'अभ्यास',
    stars: 'अइञाः इपिल',
    practiceNow: 'अभ्यास मे',
    play: 'इनुङ मे',
    worksheet: 'ओल कागोज',
    listenAgain: 'अरो अयुम मे',
    holdToSpeak: 'ओता कते काजि मे',
    speaking: 'काजि मे…',
    sent: 'कुल जना',
    typeDoubtPlaceholder: 'मुंडारी ते कुलि ओल मे…',
    send: 'कुल मे',
    myQuestion: 'अइञाः कुलि',
    waitingTeacher: 'माचेत तेला तागि',
    waitingTeacherLive: 'माचेत तागि मे…',
    next: 'अयार',
    playAgain: 'अरो इनुङ मे',
    home: 'ओड़ाः',
    addCustomWord: 'नवा काजि ओल मे…',
    add: 'जोड़ मे',
    praise: ['साबास!', 'अड़ि बुगिन!', 'बुगिन गे!'],
  },
  hi: {
    langName: 'हिन्दी',
    pathshala: 'पाठशाला',
    listenTeacher: 'शिक्षक को सुनें',
    askDoubt: 'सवाल पूछें',
    abhyas: 'अभ्यास',
    stars: 'मेरे तारे',
    practiceNow: 'अभ्यास करें',
    play: 'खेलें',
    worksheet: 'वर्कशीट',
    listenAgain: 'फिर से सुनें',
    holdToSpeak: 'दबाकर बोलें',
    speaking: 'बोलें…',
    sent: 'भेज दिया गया',
    typeDoubtPlaceholder: 'हिन्दी में अपना सवाल लिखें…',
    send: 'भेजें',
    myQuestion: 'मेरा सवाल',
    waitingTeacher: 'शिक्षक के जवाब की प्रतीक्षा',
    waitingTeacherLive: 'शिक्षक की प्रतीक्षा करें…',
    next: 'आगे बढ़ें',
    playAgain: 'फिर से खेलें',
    home: 'घर',
    addCustomWord: 'नया शब्द लिखें…',
    add: 'जोड़ें',
    praise: ['शाबाश!', 'बहुत बढ़िया!', 'वाह!'],
  },
  en: {
    langName: 'English',
    pathshala: 'Pathshala',
    listenTeacher: 'Listen to Teacher',
    askDoubt: 'Ask a Doubt',
    abhyas: 'Practice',
    stars: 'My Stars',
    practiceNow: 'Practice Now',
    play: 'Play',
    worksheet: 'Worksheet',
    listenAgain: 'Listen Again',
    holdToSpeak: 'Hold to Speak',
    speaking: 'Speak now…',
    sent: 'Sent to Teacher',
    typeDoubtPlaceholder: 'Type your question in English…',
    send: 'Send',
    myQuestion: 'My Question',
    waitingTeacher: 'Waiting for teacher reply',
    waitingTeacherLive: 'Waiting for teacher…',
    next: 'Next',
    playAgain: 'Play Again',
    home: 'Home',
    addCustomWord: 'Type a new word…',
    add: 'Add',
    praise: ['Well done!', 'Great job!', 'Awesome!'],
  },
}

export const LESSON_TITLES: Record<string, Record<LangCode, string>> = {
  'l-greet': { sat: 'ᱡᱚᱦᱟᱨ', hoc: '𑢮𑢩𑢹𑢡𑢼', unr: 'जोहार', hi: 'अभिवादन', en: 'Greetings' },
  'l-family': { sat: 'ᱤᱧᱟᱜ ᱜᱷᱟᱨᱚᱸᱡᱽ', hoc: '𑢡𑢢𑢭𑢡 𑢫𑢹𑢡𑢼𑢩𑢳𑢮', unr: 'अइञाः घारोंज', hi: 'मेरा परिवार', en: 'My Family' },
  'l-numbers': { sat: 'ᱞᱮᱠᱷᱟ ᱑ ᱠᱷᱚᱱ ᱑᱐', hoc: '𑢺𑢨𑢬𑢡 1 𑢬𑢩𑢳 10', unr: 'लेखा 1 खोन 10', hi: 'गिनती 1 से 10', en: 'Numbers 1 to 10' },
  'l-body': { sat: 'ᱦᱚᱲᱢᱚ ᱨᱮᱱᱟᱜ ᱦᱟᱹᱴᱤᱧ', hoc: '𑢹𑢩𑢻𑢶𑢩 𑢼𑢨𑢳𑢡 𑢹𑢡𑢲𑢢𑢭', unr: 'होड़मो रेनाः हटिञ', hi: 'शरीर के अंग', en: 'Parts of the Body' },
  'l-nature': { sat: 'ᱡᱚ ᱟᱨ ᱡᱟᱱᱣᱟᱨ', hoc: '𑢮𑢩 𑢡𑢼 𑢮𑢡𑢳𑢤𑢡𑢼', unr: 'जो आर जानवार', hi: 'फल और जानवर', en: 'Fruits and Animals' },
  'l-colours': { sat: 'ᱨᱚᱝ ᱠᱚ', hoc: '𑢼𑢩𑢪 𑢬𑢩', unr: 'रोंग को', hi: 'रंग', en: 'Colours' },
}

export function ruralLessonTitle(lesson: { id: string; titleHi: string; titleEn?: string }, lang: LangCode): string {
  return LESSON_TITLES[lesson.id]?.[lang] ?? (lang === 'en' ? lesson.titleEn || lesson.titleHi : lesson.titleHi)
}

export function ruralWordFor(item: Pick<LessonItem, 'hi' | 'en'>, lang: LangCode, entry?: GlossaryEntry): string {
  if (lang === 'hi') return item.hi
  if (lang === 'en') {
    if (item.en) return item.en
    const built = BUILTIN_BY_HI.get(normHi(item.hi))
    return built?.en || hindiToEnglish(item.hi)
  }
  if (entry?.native) return entry.native
  const built = BUILTIN_BY_HI.get(normHi(item.hi))
  if (built) return built[lang].native
  return entry?.alt || item.hi
}

export function sayRural(text: string, lang: LangCode, fallbackHi?: string) {
  void tts.speak(text, lang, fallbackHi ?? text)
}

export function sayHindi(text: string) {
  void tts.speak(text, 'hi')
}

export function sayWord(lang: LangCode, item: Pick<LessonItem, 'hi' | 'en'>, entry?: GlossaryEntry) {
  const targetText = ruralWordFor(item, lang, entry)
  void tts.speak(targetText, lang, item.hi)
}

export function Say({ hi, onSay, className }: { hi: string; onSay?: () => void; className?: string }) {
  const studentLang = usePrefs((s) => s.studentLang)
  return (
    <button
      type="button"
      aria-label={hi}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (onSay) onSay()
        else sayRural(hi, studentLang, hi)
      }}
      className={cx('flex size-16 shrink-0 items-center justify-center rounded-full bg-saffron-soft text-3xl hover:bg-saffron', className)}
    >
      🔊
    </button>
  )
}

const TONES = {
  terra: 'bg-terra-soft border-terra',
  leaf: 'bg-leaf-soft border-leaf',
  saffron: 'bg-saffron-soft border-saffron',
  cream: 'bg-white border-cream-deep',
}

export function KidTile({
  to,
  icon,
  hi,
  tone = 'cream',
  badge,
  children,
}: {
  to: string
  icon: string
  hi: string
  tone?: keyof typeof TONES
  badge?: ReactNode
  children?: ReactNode
}) {
  const studentLang = usePrefs((s) => s.studentLang)
  return (
    <div className={cx('relative flex min-h-40 flex-col rounded-3xl border-4', TONES[tone])}>
      <Link to={to} aria-label={hi} className="flex flex-1 flex-col items-center justify-center gap-1 rounded-3xl p-4 text-center">
        <span className="text-7xl leading-none" aria-hidden>{icon}</span>
        <span className="text-xl font-bold">{hi}</span>
        {children}
      </Link>
      <Say hi={hi} onSay={() => sayRural(hi, studentLang)} className="absolute right-2 top-2" />
      {badge && <span className="absolute left-2 top-2 rounded-full bg-terra px-3 py-1 text-lg font-bold text-white">{badge}</span>}
    </div>
  )
}

export function KidBtn({
  icon,
  label,
  onClick,
  tone = 'terra',
  disabled,
}: {
  icon: string
  label: string
  onClick: () => void
  tone?: 'terra' | 'leaf' | 'soft'
  disabled?: boolean
}) {
  const cls = { terra: 'bg-terra text-white', leaf: 'bg-leaf text-white', soft: 'bg-cream-deep text-ink' }[tone]
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cx('inline-flex min-h-16 min-w-16 items-center justify-center gap-2 rounded-2xl px-5 text-2xl font-bold disabled:opacity-40', cls)}
    >
      <span aria-hidden>{icon}</span>
      <span className="text-lg">{label}</span>
    </button>
  )
}