import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Plus,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  courseApi,
  documentApi,
  enrollmentApi,
  extractApiError,
  learnerApi,
} from '../services/api';

const docBadge = {
  PENDING: 'bg-amber-50 text-amber-700',
  VERIFIED: 'bg-brand-50 text-brand-700',
  REJECTED: 'bg-red-50 text-red-700',
};

export default function LearnerDetailPage({ selfMode = false }) {
  const { id } = useParams();
  const { role } = useAuth();
  const canManage = role === 'ADMIN' || role === 'STAFF';

  const [learner, setLearner] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [profileForm, setProfileForm] = useState({
    phone: '',
    address: '',
    pickupAddress: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    prefersHomePickup: false,
    prefersWomanInstructor: false,
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [assignCourseId, setAssignCourseId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [uploadMeta, setUploadMeta] = useState({
    documentType: 'ID_PROOF',
    documentNumber: '',
    expiryDate: '',
  });
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadLearner = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profile, courseList] = await Promise.all([
        selfMode ? learnerApi.getMe() : learnerApi.get(id),
        canManage ? courseApi.list() : Promise.resolve([]),
      ]);
      setLearner(profile);
      setCourses(courseList);
      setAssignCourseId((prev) => prev || courseList[0]?.id || '');
      setProfileForm({
        phone: profile.user?.phone || '',
        address: profile.address || '',
        pickupAddress: profile.pickupAddress || '',
        emergencyContactName: profile.emergencyContactName || '',
        emergencyContactPhone: profile.emergencyContactPhone || '',
        prefersHomePickup: Boolean(profile.prefersHomePickup),
        prefersWomanInstructor: Boolean(profile.prefersWomanInstructor),
      });
    } catch (err) {
      setError(extractApiError(err, 'Unable to load learner profile.'));
    } finally {
      setLoading(false);
    }
  }, [id, selfMode, canManage]);

  useEffect(() => {
    loadLearner();
  }, [loadLearner]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSavingProfile(true);
    try {
      if (selfMode) {
        await learnerApi.updateMe(profileForm);
      } else {
        await learnerApi.update(learner.id, profileForm);
      }
      setSuccess('Profile updated successfully.');
      await loadLearner();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setError(null);
    setSuccess(null);
    try {
      await learnerApi.updateStatus(learner.id, nextStatus);
      setSuccess(`Learner status updated to ${nextStatus}.`);
      await loadLearner();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update status.'));
    }
  };

  const handleAssignCourse = async (e) => {
    e.preventDefault();
    if (!assignCourseId) return;
    setError(null);
    setSuccess(null);
    setAssigning(true);
    try {
      await enrollmentApi.create({ learnerId: learner.id, courseId: assignCourseId });
      setSuccess('Course assigned successfully.');
      await loadLearner();
    } catch (err) {
      setError(extractApiError(err, 'Unable to assign course.'));
    } finally {
      setAssigning(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      setError('Please choose a PDF, JPG, PNG, or WEBP file.');
      return;
    }
    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('documentType', uploadMeta.documentType);
      if (uploadMeta.documentNumber.trim()) {
        fd.append('documentNumber', uploadMeta.documentNumber.trim());
      }
      if (uploadMeta.expiryDate) {
        fd.append('expiryDate', uploadMeta.expiryDate);
      }
      await learnerApi.uploadDocument(learner.id, fd);
      setUploadFile(null);
      setUploadMeta({ documentType: 'ID_PROOF', documentNumber: '', expiryDate: '' });
      setSuccess('Document uploaded successfully.');
      await loadLearner();
    } catch (err) {
      setError(extractApiError(err, 'Unable to upload document.'));
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async (docId, status) => {
    setError(null);
    setSuccess(null);
    try {
      await documentApi.verify(docId, {
        verificationStatus: status,
        ...(status === 'REJECTED' ? { rejectionReason: 'Please re-upload a clearer copy.' } : {}),
      });
      setSuccess(`Document marked as ${status}.`);
      await loadLearner();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update document status.'));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      </div>
    );
  }

  if (!learner) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || 'Learner profile could not be loaded.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          {canManage && !selfMode && (
            <Link
              to="/learners"
              className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-navy-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Learners</span>
            </Link>
          )}
          <h2 className="text-xl font-semibold text-navy-900">{learner.user?.fullName}</h2>
          <p className="mt-1 text-sm text-slate-500">
            <span className="font-mono text-xs">{learner.learnerCode}</span> · {learner.user?.email}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Status:</span>
          {canManage ? (
            <select
              value={learner.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-navy-900"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="DROPPED">DROPPED</option>
            </select>
          ) : (
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              {learner.status}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-sm text-brand-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">
            Profile &amp; Preferences
          </h3>
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-600">Phone</label>
              <input
                value={profileForm.phone}
                onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Residential Address</label>
              <input
                value={profileForm.address}
                onChange={(e) => setProfileForm((f) => ({ ...f, address: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Pickup Address</label>
              <input
                value={profileForm.pickupAddress}
                onChange={(e) => setProfileForm((f) => ({ ...f, pickupAddress: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Emergency Contact Name
                </label>
                <input
                  value={profileForm.emergencyContactName}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, emergencyContactName: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Emergency Contact Phone
                </label>
                <input
                  value={profileForm.emergencyContactPhone}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, emergencyContactPhone: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={profileForm.prefersHomePickup}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, prefersHomePickup: e.target.checked }))
                  }
                />
                <span>Prefers home pickup</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={profileForm.prefersWomanInstructor}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, prefersWomanInstructor: e.target.checked }))
                  }
                />
                <span>Prefers woman instructor</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Save Profile</span>
            </button>
          </form>
        </section>

        {/* Enrollment History & Assignment */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">
            Enrollment History
          </h3>

          {canManage && courses.length > 0 && (
            <form onSubmit={handleAssignCourse} className="mt-4 flex gap-2">
              <select
                value={assignCourseId}
                onChange={(e) => setAssignCourseId(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — ₹{c.feeInr}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={assigning}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {assigning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                <span>Assign</span>
              </button>
            </form>
          )}

          <div className="mt-4 space-y-3">
            {learner.enrollments?.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">
                No course enrollments yet.
              </p>
            ) : (
              learner.enrollments.map((enr) => (
                <div
                  key={enr.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-navy-900">{enr.course.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">{enr.enrollmentCode}</p>
                    </div>
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                      {enr.status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>Fee: ₹{enr.agreedFeeInr}</span>
                    <span>
                      Lessons: {enr.lessonsUsed}/{enr.lessonsTotal}
                    </span>
                    {enr.simulatorSessionsTotal > 0 && (
                      <span>
                        Simulator: {enr.simulatorSessionsUsed}/{enr.simulatorSessionsTotal}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Private Documents Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">
          Documents (Private &amp; Access-Controlled)
        </h3>

        <form onSubmit={handleUpload} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5">
          <select
            value={uploadMeta.documentType}
            onChange={(e) => setUploadMeta((m) => ({ ...m, documentType: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ID_PROOF">ID Proof</option>
            <option value="ADDRESS_PROOF">Address Proof</option>
            <option value="PHOTO">Passport Photo</option>
            <option value="LEARNERS_LICENCE">Learner&apos;s Licence</option>
            <option value="MEDICAL_CERTIFICATE">Medical Certificate</option>
            <option value="OTHER">Other</option>
          </select>
          <input
            placeholder="Document number (optional)"
            value={uploadMeta.documentNumber}
            onChange={(e) => setUploadMeta((m) => ({ ...m, documentNumber: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={uploadMeta.expiryDate}
            onChange={(e) => setUploadMeta((m) => ({ ...m, expiryDate: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1 file:text-xs"
          />
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>Upload</span>
          </button>
        </form>

        <div className="mt-4 divide-y divide-slate-100">
          {learner.documents?.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No documents uploaded yet. Accepted formats: PDF, JPG, PNG, WEBP (max 5 MB).
            </p>
          ) : (
            learner.documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-sm font-medium text-navy-900">
                      {doc.documentType.replace(/_/g, ' ')} — {doc.fileName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {(doc.fileSizeBytes / 1024).toFixed(1)} KB
                      {doc.documentNumber ? ` · #${doc.documentNumber}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      docBadge[doc.verificationStatus] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {doc.verificationStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => documentApi.download(doc.id, doc.fileName)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                  {canManage && doc.verificationStatus !== 'VERIFIED' && (
                    <button
                      type="button"
                      onClick={() => handleVerify(doc.id, 'VERIFIED')}
                      className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verify</span>
                    </button>
                  )}
                  {canManage && doc.verificationStatus !== 'REJECTED' && (
                    <button
                      type="button"
                      onClick={() => handleVerify(doc.id, 'REJECTED')}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
