import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, FileQuestion, Loader2, RotateCcw, XCircle } from 'lucide-react';
import { extractApiError, theoryApi } from '../services/api';

const categories = [
  ['', 'All Categories'],
  ['ROAD_SIGNS', 'Road Signs'],
  ['TRAFFIC_RULES', 'Traffic Rules'],
  ['RIGHT_OF_WAY', 'Right of Way'],
  ['SAFETY', 'Safety'],
  ['PENALTIES', 'Penalties'],
];

export default function TheoryTestPage() {
  const [category, setCategory] = useState('');
  const [quiz, setQuiz] = useState({ passThresholdPercent: 70, questions: [] });
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [error, setError] = useState(null);

  const loadQuizAndHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers({});
    try {
      const [quizData, history] = await Promise.all([
        theoryApi.getQuestions({ limit: 10, ...(category ? { category } : {}) }),
        theoryApi.myAttempts(),
      ]);
      setQuiz(quizData);
      setAttempts(history);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load theory practice test.'));
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    loadQuizAndHistory();
  }, [loadQuizAndHistory]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const entries = Object.entries(answers).map(([questionId, selectedIndex]) => ({
      questionId,
      selectedIndex: Number(selectedIndex),
    }));
    if (entries.length === 0) {
      setError('Please answer at least one question before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const attempt = await theoryApi.submit(entries);
      setResult(attempt);
      const history = await theoryApi.myAttempts();
      setAttempts(history);
    } catch (err) {
      setError(extractApiError(err, 'Unable to grade test.'));
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Theory Practice Tests</h2>
          <p className="mt-1 text-sm text-slate-500">
            Practice road-sign and traffic-rule questions. Pass mark:{' '}
            <strong>{quiz.passThresholdPercent}%</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {categories.map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadQuizAndHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            <span>New Set</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div
          className={`rounded-xl border p-5 ${
            result.passed
              ? 'border-brand-200 bg-brand-50 text-brand-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {result.passed ? (
                <CheckCircle2 className="h-7 w-7 text-brand-600" />
              ) : (
                <XCircle className="h-7 w-7 text-amber-600" />
              )}
              <div>
                <h3 className="text-lg font-bold">
                  {result.passed ? 'Passed!' : 'Keep Practicing'} — {result.scorePercent}%
                </h3>
                <p className="text-sm">
                  {result.correctAnswers} of {result.totalQuestions} correct (Pass threshold:{' '}
                  {result.passThresholdPercent}%)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadQuizAndHistory}
              className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white hover:bg-navy-800"
            >
              Take Another Test
            </button>
          </div>

          <div className="mt-4 space-y-2.5 border-t border-black/10 pt-4">
            {result.answers.map((a, idx) => (
              <div key={a.questionId} className="rounded-lg bg-white p-3 text-xs text-slate-700">
                <p className="font-semibold text-navy-900">
                  {idx + 1}. {a.questionText}
                </p>
                <p className="mt-1">
                  Your answer:{' '}
                  <span className={a.isCorrect ? 'font-semibold text-brand-700' : 'font-semibold text-red-600'}>
                    {a.options[a.selectedIndex]}
                  </span>
                  {!a.isCorrect && (
                    <>
                      {' · '}Correct:{' '}
                      <span className="font-semibold text-brand-700">{a.options[a.correctIndex]}</span>
                    </>
                  )}
                </p>
                <p className="mt-1 text-slate-500">{a.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {!result && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {loading ? (
            <div className="flex min-h-[30vh] items-center justify-center rounded-xl border border-slate-200 bg-white">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : quiz.questions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              <FileQuestion className="mx-auto mb-2 h-6 w-6 text-slate-300" />
              No questions found for this category.
            </div>
          ) : (
            <>
              {quiz.questions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-navy-900">
                      {idx + 1}. {q.questionText}
                    </p>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      {q.category.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const checked = Number(answers[q.id]) === optIdx;
                      return (
                        <label
                          key={optIdx}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                            checked
                              ? 'border-brand-600 bg-brand-50 text-brand-900'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={checked}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className="h-4 w-4 text-brand-600"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="text-xs text-slate-500">
                  Answered {answeredCount} of {quiz.questions.length} questions
                </span>
                <button
                  type="submit"
                  disabled={submitting || answeredCount === 0}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Submit Test</span>
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Attempt History */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">
          Recent Test History
        </h3>
        {attempts.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No attempts yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 text-sm">
            {attempts.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-navy-900">
                    {a.correctAnswers}/{a.totalQuestions} correct ({a.scorePercent}%)
                  </p>
                  <p className="text-xs text-slate-400">
                    {new Date(a.submittedAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    a.passed ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {a.passed ? 'PASS' : 'RETRY'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
