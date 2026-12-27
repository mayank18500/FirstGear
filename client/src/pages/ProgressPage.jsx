import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Copy, Loader2, Share2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError, progressApi } from '../services/api';

const SKILL_LABELS = [
  ['clutchControl', 'Clutch & Gear Control'],
  ['steeringControl', 'Steering Control'],
  ['brakingSmoothness', 'Braking Smoothness'],
  ['laneDiscipline', 'Lane Discipline'],
  ['parkingSkill', 'Parking Skill'],
  ['trafficAwareness', 'Traffic Awareness'],
  ['roadSignCompliance', 'Road-Sign Compliance'],
];

export default function ProgressPage({ parentMode = false, selfMode = false }) {
  const { role } = useAuth();
  const canManageParentAccess = role === 'ADMIN' || role === 'STAFF' || role === 'LEARNER';
  const { learnerId, shareToken } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [shareMsg, setShareMsg] = useState(null);
  const [updatingShare, setUpdatingShare] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let res;
      if (parentMode) {
        res = await progressApi.getParentView(shareToken);
      } else if (selfMode) {
        res = await progressApi.getMe();
      } else {
        res = await progressApi.getLearner(learnerId);
      }
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load driving progress.'));
    } finally {
      setLoading(false);
    }
  }, [parentMode, selfMode, learnerId, shareToken]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleParentSharing = async (enabled) => {
    if (!data?.learner?.id) return;
    setUpdatingShare(true);
    setShareMsg(null);
    try {
      await progressApi.updateParentAccess(data.learner.id, { enabled });
      setShareMsg(enabled ? 'Parent progress link enabled.' : 'Parent progress link disabled.');
      await load();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update parent sharing.'));
    } finally {
      setUpdatingShare(false);
    }
  };

  const copyShareUrl = () => {
    if (!data?.learner?.parentShareToken) return;
    const url = `${window.location.origin}/parent/${data.learner.parentShareToken}`;
    navigator.clipboard.writeText(url);
    setShareMsg('Share link copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <span>{error || 'Progress record not found.'}</span>
      </div>
    );
  }

  const shareUrl = data.learner.parentShareToken
    ? `${window.location.origin}/parent/${data.learner.parentShareToken}`
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            {parentMode ? 'Authorized Parent View (Read-Only)' : 'Driving Progress'}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-navy-900">{data.learner.fullName}</h2>
          <p className="mt-0.5 font-mono text-xs text-slate-500">
            {data.learner.learnerCode} · Status: {data.learner.status}
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-500">Overall Skill Average</p>
          <p className="text-2xl font-bold text-navy-900">
            {data.skillSummary.overallAverage !== null
              ? `${data.skillSummary.overallAverage} / 5`
              : '—'}
          </p>
          {data.skillSummary.readyForTest && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Marked Ready for Test
            </span>
          )}
        </div>
      </div>

      {/* Enrollments Progress */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.enrollments.map((enr) => (
          <div key={enr.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-navy-900">{enr.course.name}</h3>
              <span className="text-xs font-semibold text-brand-700">{enr.completionPercent}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-600 transition-all"
                style={{ width: `${enr.completionPercent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Lessons: {enr.lessonsUsed}/{enr.lessonsTotal}
              {enr.simulatorSessionsTotal > 0
                ? ` · Simulator: ${enr.simulatorSessionsUsed}/${enr.simulatorSessionsTotal}`
                : ''}
            </p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Skill Breakdown */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">
            Skill Averages (1–5)
          </h3>
          <div className="mt-4 space-y-3">
            {SKILL_LABELS.map(([key, label]) => {
              const val = data.skillSummary.skills[key];
              const pct = val !== null ? (val / 5) * 100 : 0;
              return (
                <div key={key}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{label}</span>
                    <span className="font-mono text-slate-500">{val !== null ? `${val}/5` : '—'}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Instructor Feedback */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">
            Instructor Feedback
          </h3>
          {data.assessments.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No lesson assessments recorded yet.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {data.assessments.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy-900">
                      {a.lessonCode} · {a.instructorName}
                    </span>
                    <span className="font-mono font-semibold text-brand-700">{a.overallScore}/5</span>
                  </div>
                  {a.feedback && <p className="mt-1.5 text-slate-700">{a.feedback}</p>}
                  {a.homework && (
                    <p className="mt-1 text-slate-500">
                      <strong>Practice focus:</strong> {a.homework}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Parent Access Sharing Control (hidden in parentMode and for INSTRUCTOR) */}
      {!parentMode && canManageParentAccess && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Share2 className="mt-0.5 h-5 w-5 text-brand-600" />
              <div>
                <h3 className="text-sm font-semibold text-navy-900">Parent Read-Only Access</h3>
                <p className="text-xs text-slate-500">
                  Share driving progress and test scores securely without exposing private documents.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={updatingShare}
              onClick={() => toggleParentSharing(!data.learner.parentAccessEnabled)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold ${
                data.learner.parentAccessEnabled
                  ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'bg-brand-600 text-white hover:bg-brand-700'
              }`}
            >
              {data.learner.parentAccessEnabled ? 'Disable Link' : 'Enable Parent Link'}
            </button>
          </div>
          {shareMsg && <p className="mt-2 text-xs text-brand-700">{shareMsg}</p>}
          {shareUrl && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 bg-transparent font-mono text-xs text-slate-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={copyShareUrl}
                className="inline-flex items-center gap-1 rounded bg-white px-2.5 py-1 text-xs font-medium text-navy-900 shadow-sm hover:bg-slate-100"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
