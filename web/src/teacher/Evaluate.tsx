import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Btn, Card, Chip, cx, Empty, entryFor, Pic, TribalText, useGlossary } from '@/components/ui'
import { post } from '@/lib/channel'
import { db, save } from '@/lib/db'
import { useTeach } from '@/lib/hooks'
import { displayText, LANGS, uid } from '@/lib/lang'
import { sendUtterance } from '@/lib/live'
import { nextStep, PASS, pct, STEP_LABEL } from '@/lib/progress'
import { tts } from '@/lib/providers'
import { usePrefs, useT } from '@/lib/store'
import type { Attempt, Evaluation, LessonItem } from '@/lib/types'

export default function Evaluate() {
  const t = useT()
  const uiLang = usePrefs((s) => s.uiLang)
  const { cls, lesson, students } = useTeach()
  const glossary = useGlossary(cls?.lang)
  const [quizOpen, setQuizOpen] = useState(false)
  const [quizStudentId, setQuizStudentId] = useState<string>('')
  const [qIdx, setQIdx] = useState(0)
  const [qScore, setQScore] = useState(0)
  const [pickedOpt, setPickedOpt] = useState<string | null>(null)
  const [quizDone, setQuizDone] = useState(false)

  const attempts = useLiveQuery(
    async () => (cls && lesson ? (await db.attempts.where('classId').equals(cls.id).toArray()).filter((a) => a.lessonId === lesson.id) : []),
    [cls?.id, lesson?.id],
  )
  const evaluations = useLiveQuery(
    () => (lesson ? db.evaluations.where('lessonId').equals(lesson.id).toArray() : []),
    [lesson?.id],
  )

  const quizQuestions = useMemo(() => {
    if (!lesson) return []
    const words = lesson.items.filter((i) => i.kind === 'word')
    const pool = words.length >= 2 ? words : lesson.items
    return pool.slice(0, 5).map((item, idx) => {
      const distractors = pool.filter((w) => w.id !== item.id).slice(0, 2)
      const options: LessonItem[] = [...distractors]
      options.splice(idx % (options.length + 1), 0, item)
      return { item, options }
    })
  }, [lesson])

  if (!cls) return null
  if (!lesson) {
    return (
      <Empty>
        {t('पहले डैशबोर्ड पर एक पाठ चुनें।', 'Choose a lesson on the dashboard first.')}{' '}
        <Link className="font-bold text-terra-dark underline" to="/teacher">{t('डैशबोर्ड', 'Dashboard')}</Link>
      </Empty>
    )
  }

  const mark = (studentId: string, understood: boolean) => {
    const ev: Evaluation = { id: `${lesson.id}|${studentId}`, lessonId: lesson.id, studentId, classId: cls.id, understood, at: Date.now() }
    return save('evaluations', ev.id, ev)
  }
  const latestQuiz = (studentId: string): Attempt | undefined =>
    attempts?.filter((a) => a.studentId === studentId && a.kind === 'quiz').sort((a, b) => b.at - a.at)[0]

  function launchQuiz() {
    post({ type: 'quiz', classId: cls!.id, lessonId: lesson!.id })
    setQuizStudentId(students?.[0]?.id ?? '')
    setQIdx(0)
    setQScore(0)
    setPickedOpt(null)
    setQuizDone(false)
    setQuizOpen(true)
  }

  async function pickAnswer(optId: string) {
    if (pickedOpt) return
    const current = quizQuestions[qIdx]
    const isRight = optId === current.item.id
    const nextScore = isRight ? qScore + 1 : qScore
    setPickedOpt(optId)
    setQScore(nextScore)

    setTimeout(async () => {
      if (qIdx + 1 < quizQuestions.length) {
        setQIdx((i) => i + 1)
        setPickedOpt(null)
      } else {
        setQuizDone(true)
        if (quizStudentId) {
          const id = uid()
          await save('attempts', id, {
            id,
            studentId: quizStudentId,
            classId: cls!.id,
            lessonId: lesson!.id,
            kind: 'quiz',
            correct: nextScore,
            total: quizQuestions.length,
            at: Date.now(),
          })
          await mark(quizStudentId, nextScore / quizQuestions.length >= PASS)
        }
      }
    }, 700)
  }

  const questions = lesson.items.filter((i) => i.kind === 'sentence' && i.hi.includes('?'))
  const activities = lesson.items.filter((i) => i.kind === 'sentence' && !i.hi.includes('?'))
  const say = (hi: string) => sendUtterance(cls, hi, 'tap', performance.now(), { lessonId: lesson.id })
  const quizzed = students?.filter((s) => latestQuiz(s.id)) ?? []

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">
        ✅ {t('पाठ का मूल्यांकन', 'Lesson evaluation')} · <span aria-hidden>{lesson.emoji}</span> {uiLang === 'en' ? lesson.titleEn : lesson.titleHi}
      </h1>

      <div className="grid gap-3 md:grid-cols-3">
        <Card>
          <h2 className="mb-2 font-bold">🗣️ {t('मौखिक प्रश्न', 'Oral questions')}</h2>
          {questions.length ? questions.map((q) => (
            <button key={q.id} type="button" onClick={() => say(q.hi)} className="mb-2 block min-h-12 w-full rounded-xl bg-cream-deep/60 px-3 py-2 text-left hover:bg-leaf-soft">
              {uiLang === 'en' && q.en ? q.en : q.hi}
            </button>
          )) : <p className="text-sm text-ink-soft">{t('इस पाठ में प्रश्न नहीं हैं।', 'This lesson has no question lines.')}</p>}
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">🤸 {t('गतिविधि जाँच', 'Activity check')}</h2>
          {activities.slice(0, 3).map((a) => (
            <button key={a.id} type="button" onClick={() => say(a.hi)} className="mb-2 block min-h-12 w-full rounded-xl bg-cream-deep/60 px-3 py-2 text-left hover:bg-leaf-soft">
              {uiLang === 'en' && a.en ? a.en : a.hi}
            </button>
          ))}
          <p className="text-sm text-ink-soft">{t('देखें कि बच्चे करके दिखा पाते हैं या नहीं।', 'Watch whether the children can act on it.')}</p>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">⚡ {t('क्विज़', 'Quick quiz')}</h2>
          <Btn className="w-full" onClick={launchQuiz}>{t('कक्षा के लिए क्विज़ शुरू करें', 'Start quiz for the class')}</Btn>
          <p className="mt-2 text-sm text-ink-soft" role="status">
            {quizQuestions.length} {t('चित्र प्रश्न तैयार हैं।', 'picture questions ready.')}{' '}
            {quizzed.length}/{students?.length ?? 0} {t('ने पूरा किया', 'finished')}
          </p>
          <Btn
            variant="outline"
            className="mt-2 w-full"
            disabled={!quizzed.length}
            onClick={() => quizzed.forEach((s) => mark(s.id, pct(latestQuiz(s.id)!) >= PASS))}
          >
            {t('क्विज़ से भरें', 'Fill in from quiz')}
          </Btn>
        </Card>
      </div>

      {quizOpen && quizQuestions.length > 0 && (
        <Card className="border-2 border-terra bg-white">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-terra-dark">
              ⚡ {t('लाइव छात्र क्विज़', 'Live Student Quiz')} ({t(LANGS[cls.lang].hi, LANGS[cls.lang].en)})
            </h2>
            <div className="flex items-center gap-2">
              <label className="text-sm font-bold text-ink-soft">
                {t('विद्यार्थी:', 'Student:')}{' '}
                <select
                  value={quizStudentId}
                  onChange={(e) => setQuizStudentId(e.target.value)}
                  className="ml-1 rounded-xl border border-cream-deep bg-cream px-3 py-1.5 font-bold text-ink"
                >
                  {students?.map((s) => (
                    <option key={s.id} value={s.id}>{displayText(s.name, uiLang)}</option>
                  ))}
                </select>
              </label>
              <Btn variant="ghost" onClick={() => setQuizOpen(false)}>✕ {t('बंद करें', 'Close')}</Btn>
            </div>
          </div>

          {quizDone ? (
            <div className="rounded-2xl bg-leaf-soft/70 p-5 text-center">
              <p className="text-3xl font-bold text-leaf-dark">
                🎉 {t('स्कोर', 'Score')}: {qScore} / {quizQuestions.length}
              </p>
              <p className="mt-1 text-ink-soft">
                {t('परिणाम विद्यार्थी के रिकॉर्ड में सहेज दिया गया है।', 'Result saved to the student record.')}
              </p>
              <Btn className="mt-3" onClick={launchQuiz}>{t('अगले विद्यार्थी के लिए फिर चलाएँ', 'Run again for next student')}</Btn>
            </div>
          ) : (
            (() => {
              const cur = quizQuestions[qIdx]
              const entry = entryFor(glossary, cur.item.hi)
              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-cream p-4">
                    <div>
                      <p className="text-sm font-bold text-ink-soft">
                        {t('प्रश्न', 'Question')} {qIdx + 1} / {quizQuestions.length}
                      </p>
                      <p className="text-2xl font-bold text-ink">
                        {uiLang === 'en' && cur.item.en ? `${cur.item.en} (${cur.item.hi})` : cur.item.hi}
                      </p>
                      {entry && (
                        <TribalText lang={cls.lang} native={entry.native} alt={entry.alt} verified={entry.verified} className="text-xl text-leaf-dark" />
                      )}
                    </div>
                    <Btn variant="soft" onClick={() => tts.speak(entry?.native || entry?.alt || cur.item.hi, cls.lang, cur.item.hi)}>
                      🔊 {t('आवाज़ सुनें', 'Listen')}
                    </Btn>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {cur.options.map((opt) => {
                      const isPicked = pickedOpt === opt.id
                      const isCorrect = opt.id === cur.item.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void pickAnswer(opt.id)}
                          className={cx(
                            'flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center font-bold transition',
                            !pickedOpt && 'border-cream-deep bg-white hover:border-terra',
                            pickedOpt && isCorrect && 'border-leaf bg-leaf-soft text-leaf-dark',
                            isPicked && !isCorrect && 'border-terra bg-terra-soft text-terra-dark',
                          )}
                        >
                          <Pic item={opt} lang={cls.lang} className="text-5xl" />
                          <span>{uiLang === 'en' && opt.en ? opt.en : opt.hi}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })()
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-bold">{t('हर बच्चे के लिए चुनें', 'Mark each child')}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {students?.map((s) => {
            const ev = evaluations?.find((e) => e.studentId === s.id)
            const quiz = latestQuiz(s.id)
            const step = STEP_LABEL[nextStep(ev, attempts?.filter((a) => a.studentId === s.id) ?? [])]
            return (
              <li key={s.id} className="rounded-2xl border-2 border-cream-deep p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-3xl" aria-hidden>{s.avatar}</span>
                  <span className="text-lg font-bold">{displayText(s.name, uiLang)}</span>
                  {quiz && <Chip>⚡ {quiz.correct}/{quiz.total}</Chip>}
                  <Chip tone={step === STEP_LABEL.remedial ? 'warn' : 'neutral'}>{step.emoji} {t(step.hi, step.en)}</Chip>
                </div>
                <div className="mt-2 flex gap-2">
                  <Btn
                    variant={ev?.understood === true ? 'leaf' : 'outline'}
                    className="flex-1"
                    onClick={() => void mark(s.id, true)}
                  >
                    👍 {t('समझ गया', 'Understood')}
                  </Btn>
                  <Btn
                    variant={ev?.understood === false ? 'primary' : 'outline'}
                    className="flex-1"
                    onClick={() => void mark(s.id, false)}
                  >
                    🔁 {t('दोहराना है', 'Needs support')}
                  </Btn>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-sm text-ink-soft">
          {t(
            'समझ गया → अभ्यास → जाँच → अगला कदम। नहीं समझा → उपचारात्मक अभ्यास (मातृभाषा ऑडियो)।',
            'Understood → Practice → Check → next step. Not understood → Remedial (simpler example, mother-tongue audio) → Practice.',
          )}
        </p>
      </Card>
    </div>
  )
}