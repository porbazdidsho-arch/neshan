import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  FileText,
  MessageSquare,
  Printer,
  Send,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { equateScore, INDICATOR_MAP } from '../engine/scoring';
import { Course, CourseEnrollment, CourseTrack, EvaluationRecord } from '../types';
import { formatJalaliDate, formatJalaliShort, toPersianDigits } from '../utils/jalali';
import { JudicialEmblem } from '../components/JudicialEmblem';
import { StatusLabel } from '../components/TierBadge';

type CourseInnerTab = 'content' | 'quiz' | 'assignments' | 'webinar_qa';

export const EducationPage: React.FC = () => {
  const { state, activeRole, updateState, notify, currentActorName } = useNeshan();

  const [track, setTrack] = useState<CourseTrack>('school');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(state.courses[1]?.id ?? state.courses[0]?.id ?? '');
  const [innerTab, setInnerTab] = useState<CourseInnerTab>('content');

  // Interactive Quiz State
  const [quizParticipant, setQuizParticipant] = useState('SD-1405-00822');
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [essayAnswer, setEssayAnswer] = useState('');
  const [quizResult, setQuizResult] = useState<number | null>(null);

  // Assignment Upload State
  const [assignParticipant, setAssignParticipant] = useState('SD-1405-00823');
  const [assignTitle, setAssignTitle] = useState('');

  // Mentor Q&A State
  const [qaQuestion, setQaQuestion] = useState('');

  // Certificate Preview Modal
  const [certData, setCertData] = useState<{ course: Course; enrollment: CourseEnrollment } | null>(null);

  const trackCourses = useMemo(
    () => state.courses.filter((c) => c.track === track),
    [state.courses, track]
  );

  const selectedCourse = useMemo(() => {
    const found = trackCourses.find((c) => c.id === selectedCourseId);
    return found ?? trackCourses[0] ?? null;
  }, [trackCourses, selectedCourseId]);

  const eligibleParticipants = useMemo(() => {
    if (track === 'referrer') return state.referrers.map((r) => ({ code: r.code, label: `${r.code} — ${r.name}` }));
    if (track === 'school') return state.talents.filter((t) => t.cohort === 'SD').map((t) => ({ code: t.code, label: t.code }));
    return state.talents.filter((t) => t.cohort === 'SJ').map((t) => ({ code: t.code, label: t.code }));
  }, [track, state.referrers, state.talents]);

  const canApproveEdu =
    activeRole === 'super_admin' ||
    activeRole === 'edu_manager' ||
    activeRole === 'eval_manager';

  const handleTrackSwitch = (newTrack: CourseTrack) => {
    setTrack(newTrack);
    const first = state.courses.find((c) => c.track === newTrack);
    if (first) setSelectedCourseId(first.id);
    setQuizResult(null);
    if (newTrack === 'referrer') {
      setQuizParticipant(state.referrers[0]?.code ?? '');
      setAssignParticipant(state.referrers[0]?.code ?? '');
    } else if (newTrack === 'school') {
      setQuizParticipant(state.talents.find((t) => t.cohort === 'SD')?.code ?? '');
      setAssignParticipant(state.talents.find((t) => t.cohort === 'SD')?.code ?? '');
    } else {
      setQuizParticipant(state.talents.find((t) => t.cohort === 'SJ')?.code ?? '');
      setAssignParticipant(state.talents.find((t) => t.cohort === 'SJ')?.code ?? '');
    }
  };

  const handleSubmitQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !quizParticipant) return;
    let earned = 0;
    let maxPoints = 0;
    for (const q of selectedCourse.quiz) {
      maxPoints += q.points;
      if (q.type === 'mcq' && mcqAnswers[q.id] === q.correctOptionIndex) {
        earned += q.points;
      } else if (q.type === 'essay' && essayAnswer.trim().length >= 15) {
        // Provisional automatic credit for substantive essay response pending instructor review
        earned += Math.round(q.points * 0.85);
      }
    }
    const pct = maxPoints > 0 ? Math.round((earned / maxPoints) * 100) : 0;
    setQuizResult(pct);

    updateState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => {
        if (c.id !== selectedCourse.id) return c;
        const exists = c.enrollments.some((en) => en.participantCode === quizParticipant);
        const updatedEnrollments = exists
          ? c.enrollments.map((en) =>
              en.participantCode === quizParticipant
                ? { ...en, quizScore: pct, essayAnswer: essayAnswer.trim() || en.essayAnswer, progressPercent: Math.max(en.progressPercent, 85) }
                : en
            )
          : [
              ...c.enrollments,
              {
                participantCode: quizParticipant,
                progressPercent: 85,
                quizScore: pct,
                essayAnswer: essayAnswer.trim(),
                evaluatorApproved: false,
              },
            ];
        return { ...c, enrollments: updatedEnrollments };
      }),
    }));

    notify(`آزمون آنلاین تصحیح خودکار شد! نمره کسب‌شده برای ${quizParticipant}: ${toPersianDigits(pct)} از ۱۰۰`, 'success');
  };

  const handleSubmitAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !assignParticipant || !assignTitle.trim()) return;
    const nowIso = new Date().toISOString();

    updateState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => {
        if (c.id !== selectedCourse.id) return c;
        const exists = c.enrollments.some((en) => en.participantCode === assignParticipant);
        const updated = exists
          ? c.enrollments.map((en) =>
              en.participantCode === assignParticipant
                ? {
                    ...en,
                    assignmentTitle: assignTitle.trim(),
                    assignmentSubmittedAt: nowIso,
                    assignmentGrade: 88,
                    progressPercent: 100,
                  }
                : en
            )
          : [
              ...c.enrollments,
              {
                participantCode: assignParticipant,
                progressPercent: 100,
                assignmentTitle: assignTitle.trim(),
                assignmentSubmittedAt: nowIso,
                assignmentGrade: 88,
                evaluatorApproved: false,
              },
            ];
        return { ...c, enrollments: updated };
      }),
    }));
    notify('تکلیف و فایل پژوهشی با موفقیت بارگذاری شد.', 'success');
    setAssignTitle('');
  };

  // Indicator Linkage: Approve course completion & push equated score to talent report card
  const handleApproveAndLinkIndicator = (enrollment: CourseEnrollment) => {
    if (!selectedCourse) return;
    const finalScore = Math.round(
      ((enrollment.quizScore ?? 85) + (enrollment.assignmentGrade ?? 88)) / 2
    );
    const nowIso = new Date().toISOString();
    const talent = state.talents.find((t) => t.code === enrollment.participantCode);

    const linkedEvals: EvaluationRecord[] = [];
    if (talent) {
      for (const indId of selectedCourse.linkedIndicatorIds) {
        const ind = INDICATOR_MAP[indId];
        if (!ind) continue;
        const eq = equateScore(finalScore, 76, 10, 20);
        linkedEvals.push({
          id: `EV-EDU-${selectedCourse.code}-${talent.code}-${indId}-${Date.now()}`,
          talentCode: talent.code,
          cohort: talent.cohort,
          cycleId: `EDU-${selectedCourse.code}`,
          programTitle: `دوره آموزشی: ${selectedCourse.title}`,
          axis: ind.axis,
          indicatorId: indId,
          date: nowIso,
          raters: [
            {
              evaluatorCode: 'AR-000052',
              score: finalScore,
              evidence: `اتصال خودکار نمره دوره آموزشی ${selectedCourse.code} (آزمون + تکلیف) پس از تأیید ارزیاب`,
              submittedAt: nowIso,
            },
          ],
          adjudicationStatus: 'توافق ارزیابان',
          rawScore: finalScore,
          equatedScore: eq,
          programStats: { mean: 76, sd: 10, n: 20 },
          verificationStatus: ind.axis === 'O' ? 'احرازشده' : undefined,
          finalized: true,
          approvedBy: currentActorName,
          approvedAt: nowIso,
          revisions: [],
        });
      }
    }

    updateState(
      (prev) => ({
        ...prev,
        evaluations: [...linkedEvals, ...prev.evaluations],
        courses: prev.courses.map((c) =>
          c.id === selectedCourse.id
            ? {
                ...c,
                enrollments: c.enrollments.map((en) =>
                  en.participantCode === enrollment.participantCode
                    ? {
                        ...en,
                        progressPercent: 100,
                        evaluatorApproved: true,
                        certificateIssuedAt: nowIso,
                        pushedToReportCard: linkedEvals.length > 0,
                      }
                    : en
                ),
              }
            : c
        ),
      }),
      {
        action: `تأیید دوره ${selectedCourse.code} و اتصال به کارنامه (${enrollment.participantCode})`,
        category: 'برنامه',
        targetCode: enrollment.participantCode,
        details: `گواهی صادر شد و ${linkedEvals.length} سنجه ارزیابی در کارنامه نشان‌دار به‌روزرسانی گردید.`,
      }
    );

    notify(
      linkedEvals.length > 0
        ? `دوره تأیید، گواهی صادر و نمره به سنجه‌های کارنامه ${enrollment.participantCode} متصل شد!`
        : `دوره تأیید و گواهی پایان دوره برای ${enrollment.participantCode} صادر شد.`,
      'success'
    );
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !qaQuestion.trim()) return;
    updateState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === selectedCourse.id
          ? {
              ...c,
              qaList: [
                {
                  id: `qa-${Date.now()}`,
                  authorLabel: currentActorName,
                  question: qaQuestion.trim(),
                  answer: 'پرسش شما برای مدرس دوره ارسال شد و در جلسه وبینار پاسخ داده خواهد شد.',
                  askedAt: new Date().toISOString(),
                },
                ...c.qaList,
              ],
            }
          : c
      ),
    }));
    setQaQuestion('');
    notify('پرسش آموزشی شما ثبت شد.', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#0F2942]">آموزش و توانمندسازی (۳ مسیر تفکیک‌شده)</h1>
        <p className="text-xs text-slate-500 mt-1">
          کتابخانه محتوا، آزمون آنلاین خودکار، بارگذاری تکلیف، وبینار، پرسش‌وپاسخ، گواهی قابل چاپ و اتصال مستقیم به سنجه‌های کارنامه
        </p>
      </div>

      {/* 3 Separate Tracks */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { id: 'referrer', label: '۱. آموزش نشانگرها' },
            { id: 'school', label: '۲. آموزش دانش‌آموزی (SD)' },
            { id: 'university', label: '۳. آموزش دانشجویی (SJ)' },
          ] as Array<{ id: CourseTrack; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleTrackSwitch(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors ${
              track === t.id ? 'bg-[#0F2942] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {selectedCourse && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Course Header */}
          <div className="p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#0F2942]">{selectedCourse.code}</span>
                <span>·</span>
                <span className="text-slate-600">مدرس: {selectedCourse.instructor}</span>
                <span>·</span>
                <span className="tabular-nums text-slate-600">{toPersianDigits(selectedCourse.durationHours)} ساعت</span>
              </div>
              <h2 className="text-base font-bold text-[#0F2942]">{selectedCourse.title}</h2>
              <p className="text-xs text-slate-600">{selectedCourse.description}</p>
            </div>
            <div className="text-xs bg-white border border-slate-200 rounded-lg p-3 shrink-0">
              <div className="text-[11px] font-semibold text-[#B48A3E] mb-1">اتصال مستقیم به سنجه‌های ارزیابی:</div>
              <div className="font-semibold text-[#0F2942]">
                {selectedCourse.linkedIndicatorIds
                  .map((id) => INDICATOR_MAP[id]?.title ?? id)
                  .join(' · ')}
              </div>
            </div>
          </div>

          {/* Inner Course Tabs */}
          <div className="px-5 pt-3 border-b border-slate-200 flex flex-wrap gap-4 text-xs font-semibold">
            {(
              [
                { id: 'content', label: 'کتابخانه محتوا و جزوات', icon: BookOpen },
                { id: 'quiz', label: 'آزمون آنلاین (چهارگزینه‌ای + تشریحی)', icon: FileText },
                { id: 'assignments', label: 'تکالیف، تأیید ارزیاب و گواهی پایان دوره', icon: Award },
                { id: 'webinar_qa', label: 'وبینار و پرسش‌وپاسخ مربی', icon: Video },
              ] as Array<{ id: CourseInnerTab; label: string; icon: React.FC<{ className?: string }> }>
            ).map((it) => {
              const Icon = it.icon;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setInnerTab(it.id)}
                  className={`pb-3 inline-flex items-center gap-1.5 border-b-2 transition-colors ${
                    innerTab === it.id
                      ? 'border-[#0F2942] text-[#0F2942]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{it.label}</span>
                </button>
              );
            })}
          </div>

          {/* Inner Body */}
          <div className="p-5">
            {innerTab === 'content' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {selectedCourse.contents.map((item) => (
                  <div key={item.id} className="p-4 border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <StatusLabel label={item.kind} tone="blue" />
                      <span className="text-slate-500 tabular-nums">{item.durationOrPages}</span>
                    </div>
                    <h3 className="text-sm font-bold text-[#0F2942]">{item.title}</h3>
                    <p className="text-slate-600 leading-relaxed">{item.summary}</p>
                  </div>
                ))}
              </div>
            )}

            {innerTab === 'quiz' && (
              <form onSubmit={handleSubmitQuiz} className="space-y-4 max-w-2xl text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="font-semibold text-slate-700">شرکت‌کننده آزمون:</label>
                  <select
                    value={quizParticipant}
                    onChange={(e) => setQuizParticipant(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white font-mono"
                  >
                    {eligibleParticipants.map((p) => (
                      <option key={p.code} value={p.code}>{p.label}</option>
                    ))}
                  </select>
                </div>

                {selectedCourse.quiz.map((q, idx) => (
                  <div key={q.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="font-bold text-[#0F2942]">
                      سؤال {toPersianDigits(idx + 1)} ({toPersianDigits(q.points)} نمره): {q.question}
                    </div>
                    {q.type === 'mcq' && q.options ? (
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => (
                          <label key={optIdx} className="flex items-center gap-2 cursor-pointer text-slate-700">
                            <input
                              type="radio"
                              name={q.id}
                              checked={mcqAnswers[q.id] === optIdx}
                              onChange={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                              className="accent-[#0F2942]"
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={essayAnswer}
                        onChange={(e) => setEssayAnswer(e.target.value)}
                        placeholder="پاسخ تشریحی تحلیلی خود را بنویسید..."
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    )}
                  </div>
                ))}

                <div className="flex items-center justify-between">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ثبت پاسخنامه و تصحیح خودکار</span>
                  </button>
                  {quizResult !== null && (
                    <span className="font-extrabold text-emerald-700 tabular-nums">
                      نتیجه ثبت‌شده: {toPersianDigits(quizResult)} از ۱۰۰
                    </span>
                  )}
                </div>
              </form>
            )}

            {innerTab === 'assignments' && (
              <div className="space-y-5 text-xs">
                {/* Upload Assignment */}
                <form onSubmit={handleSubmitAssignment} className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <div className="sm:w-52">
                    <label className="block font-semibold text-slate-700 mb-1">کد فراگیر</label>
                    <select
                      value={assignParticipant}
                      onChange={(e) => setAssignParticipant(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                    >
                      {eligibleParticipants.map((p) => (
                        <option key={p.code} value={p.code}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="block font-semibold text-slate-700 mb-1">عنوان تکلیف، مقاله یا پروژه ارسالی</label>
                    <input
                      required
                      value={assignTitle}
                      onChange={(e) => setAssignTitle(e.target.value)}
                      placeholder="مثلاً: تحلیل پرونده فرضی حقوق شهروندی — فایل PDF"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>بارگذاری تکلیف</span>
                  </button>
                </form>

                {/* Enrollments, Indicator Linkage & Printable Certificates */}
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-start">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2.5 px-4 text-start">کد شرکت‌کننده</th>
                        <th className="py-2.5 px-4 text-start">پیشرفت</th>
                        <th className="py-2.5 px-4 text-start">آزمون / تکلیف</th>
                        <th className="py-2.5 px-4 text-start">وضعیت تأیید و اتصال به کارنامه</th>
                        <th className="py-2.5 px-4 text-start">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedCourse.enrollments.map((en) => (
                        <tr key={en.participantCode}>
                          <td className="py-3 px-4 font-mono font-bold text-[#0F2942]">{en.participantCode}</td>
                          <td className="py-3 px-4 tabular-nums font-semibold">{toPersianDigits(en.progressPercent)}٪</td>
                          <td className="py-3 px-4">
                            <div className="tabular-nums">آزمون: {en.quizScore ? toPersianDigits(en.quizScore) : '—'}</div>
                            <div className="text-[11px] text-slate-500">{en.assignmentTitle ?? 'تکلیف ارسال نشده'}</div>
                          </td>
                          <td className="py-3 px-4">
                            {en.evaluatorApproved ? (
                              <StatusLabel
                                label={en.pushedToReportCard ? 'تأییدشده + متصل به کارنامه' : 'تأییدشده + گواهی صادر شد'}
                                tone="emerald"
                              />
                            ) : (
                              <StatusLabel label="در انتظار تأیید ارزیاب" tone="amber" />
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              {!en.evaluatorApproved && canApproveEdu && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveAndLinkIndicator(en)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 text-white rounded-lg font-semibold hover:bg-emerald-800 whitespace-nowrap"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>تأیید و اتصال به کارنامه</span>
                                </button>
                              )}
                              {en.certificateIssuedAt && (
                                <button
                                  type="button"
                                  onClick={() => setCertData({ course: selectedCourse, enrollment: en })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#B48A3E]/15 border border-[#B48A3E]/40 text-[#8A6522] rounded-lg font-semibold hover:bg-[#B48A3E]/25 whitespace-nowrap"
                                >
                                  <Award className="w-3.5 h-3.5" />
                                  <span>گواهی پایان دوره</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {innerTab === 'webinar_qa' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                <div className="space-y-3">
                  <h3 className="font-bold text-[#0F2942]">برنامه جلسات آنلاین و وبینارها</h3>
                  {selectedCourse.webinars.map((w) => (
                    <div key={w.id} className="p-4 border border-slate-200 rounded-xl space-y-1.5">
                      <div className="flex justify-between">
                        <span className="font-bold text-slate-900">{w.title}</span>
                        <StatusLabel label={w.status} tone="blue" />
                      </div>
                      <div className="text-slate-600">مدرس: {w.instructor}</div>
                      <div className="text-slate-500 tabular-nums">زمان برگزاری: {formatJalaliDate(w.scheduledAt)}</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <h3 className="font-bold text-[#0F2942] flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#B48A3E]" />
                    <span>پرسش و پاسخ با مدرس و مربی</span>
                  </h3>
                  <form onSubmit={handleAddQuestion} className="flex gap-2">
                    <input
                      value={qaQuestion}
                      onChange={(e) => setQaQuestion(e.target.value)}
                      placeholder="سؤال آموزشی خود را مطرح کنید..."
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
                    />
                    <button type="submit" className="px-3.5 py-2 bg-[#0F2942] text-white font-semibold rounded-lg">
                      ارسال
                    </button>
                  </form>
                  <div className="space-y-2">
                    {selectedCourse.qaList.map((qa) => (
                      <div key={qa.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-[#0F2942]">{qa.authorLabel}</span>
                          <span className="tabular-nums">{formatJalaliShort(qa.askedAt)}</span>
                        </div>
                        <div className="font-semibold text-slate-800">{qa.question}</div>
                        {qa.answer && <div className="text-slate-600 pt-1 border-t border-slate-200/70">پاسخ مربی: {qa.answer}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Official Certificate Modal */}
      {certData && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="print-container bg-white rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden border-2 border-[#B48A3E]">
            <div className="no-print px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F2942]">گواهی رسمی پایان دوره آموزشی</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F2942] text-white rounded-lg text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>چاپ / PDF</span>
                </button>
                <button type="button" onClick={() => setCertData(null)}>
                  <X className="w-4 h-4 text-slate-500" />
                </button>
              </div>
            </div>
            <div className="p-8 text-center space-y-5">
              <div className="flex justify-center">
                <JudicialEmblem className="w-16 h-16" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#B48A3E]">
                  اداره نشان‌گذاری و استعدادسنجی قوه قضاییه — سامانه ملی نشان
                </div>
                <h2 className="text-2xl font-extrabold text-[#0F2942] mt-1">گواهی پایان دوره آموزشی</h2>
              </div>
              <p className="text-sm text-slate-700 leading-8 max-w-lg mx-auto">
                بدین‌وسیله گواهی می‌شود دارنده شناسه اختصاصی{' '}
                <strong className="font-mono text-[#0F2942] px-1.5">{certData.enrollment.participantCode}</strong>{' '}
                دوره آموزشی <strong>«{certData.course.title}»</strong> به مدت{' '}
                <strong>{toPersianDigits(certData.course.durationHours)} ساعت</strong> را با موفقیت و تأیید ارزیاب تخصصی به پایان رسانده است.
              </p>
              <div className="flex items-center justify-around pt-6 border-t border-slate-200 text-xs text-slate-600">
                <div>
                  <div className="font-bold text-[#0F2942]">تاریخ صدور</div>
                  <div className="tabular-nums mt-1">
                    {formatJalaliDate(certData.enrollment.certificateIssuedAt ?? new Date())}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-[#0F2942]">کد دوره</div>
                  <div className="font-mono mt-1">{certData.course.code}</div>
                </div>
                <div>
                  <div className="font-bold text-[#0F2942]">مهر و تأیید</div>
                  <div className="text-[#B48A3E] font-semibold mt-1">مدیریت آموزش سامانه نشان</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
