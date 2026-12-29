import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Loader2,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteResource,
  replaceResourceFile,
  updateResource,
  uploadResource,
} from '../api/admin.js';
import {
  listResources,
  listSections,
  listSemesters,
  listSubjects,
} from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import AdminSubnav from '../components/AdminSubnav.jsx';
import Pager from '../components/Pager.jsx';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import { DownloadButton, HoldConfirmButton, RippleButton } from '../components/AeroControls.jsx';
import { AeroBannerHeader, AeroOrbIcon } from '../components/AeroVisuals.jsx';
import { formatDate, formatFileSize } from '../components/format.js';
import { useToast } from '../components/ToastProvider.jsx';

const MAX_PDF_MB = 25;
const MAX_PDF_BYTES = MAX_PDF_MB * 1024 * 1024;
const RESOURCES_PER_PAGE = 20;

function validatePdfFile(file) {
  if (!file) return 'Choose a PDF file to upload.';
  const isPdfName = /\.pdf$/i.test(file.name || '');
  const isPdfMime = !file.type || file.type === 'application/pdf';
  if (!isPdfName || !isPdfMime) {
    return `"${file.name}" is not a valid PDF file. Only .pdf files (application/pdf) are allowed.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty. Choose a valid PDF file.`;
  }
  if (file.size > MAX_PDF_BYTES) {
    return `"${file.name}" is ${formatFileSize(file.size)}, which exceeds the ${MAX_PDF_MB} MB upload limit.`;
  }
  return null;
}

export default function AdminUploadPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const [semesterId, setSemesterId] = useState(() => searchParams.get('semesterId') || '');
  const [subjectId, setSubjectId] = useState(() => searchParams.get('subjectId') || '');
  const [sectionId, setSectionId] = useState(() => searchParams.get('sectionId') || '');
  const [page, setPage] = useState(1);

  // Upload form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [uploadSuccess, setUploadSuccess] = useState(null);

  // Cascading hierarchy loaded via existing public academic API calls
  const semestersQuery = useAsync(listSemesters, []);
  const subjectsQuery = useAsync(
    () => (semesterId ? listSubjects(semesterId) : Promise.resolve(null)),
    [semesterId],
  );
  const sectionsQuery = useAsync(
    () => (subjectId ? listSections(subjectId) : Promise.resolve(null)),
    [subjectId],
  );
  const resourcesQuery = useAsync(
    () => (sectionId ? listResources(sectionId, { page, limit: RESOURCES_PER_PAGE }) : Promise.resolve(null)),
    [sectionId, page],
  );

  const semesters = semestersQuery.data || [];
  const subjects = subjectsQuery.data?.subjects || [];
  const sections = sectionsQuery.data?.sections || [];
  const validSemesterId =
    !semestersQuery.loading && semestersQuery.data && !semesters.some((s) => s.id === semesterId)
      ? ''
      : semesterId;
  const validSubjectId =
    !validSemesterId || (!subjectsQuery.loading && subjectsQuery.data?.subjects && !subjects.some((s) => s.id === subjectId))
      ? ''
      : subjectId;
  const validSectionId =
    !validSubjectId || (!sectionsQuery.loading && sectionsQuery.data?.sections && !sections.some((s) => s.id === sectionId))
      ? ''
      : sectionId;
  const selectedSemester = semesters.find((s) => s.id === validSemesterId) || null;
  const selectedSubject = subjects.find((s) => s.id === validSubjectId) || null;
  const selectedSection = sections.find((s) => s.id === validSectionId) || null;

  // Keep query params synchronized with the chosen hierarchy node
  useEffect(() => {
    const next = new URLSearchParams();
    if (validSemesterId) next.set('semesterId', validSemesterId);
    if (validSubjectId) next.set('subjectId', validSubjectId);
    if (validSectionId) next.set('sectionId', validSectionId);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [validSemesterId, validSubjectId, validSectionId, searchParams, setSearchParams]);

  function handleSemesterChange(e) {
    setSemesterId(e.target.value);
    setSubjectId('');
    setSectionId('');
    setPage(1);
    setUploadError(null);
    setUploadSuccess(null);
    setFieldErrors((prev) => ({ ...prev, section: undefined }));
  }

  function handleSubjectChange(e) {
    setSubjectId(e.target.value);
    setSectionId('');
    setPage(1);
    setUploadError(null);
    setUploadSuccess(null);
    setFieldErrors((prev) => ({ ...prev, section: undefined }));
  }

  function handleSectionChange(e) {
    setSectionId(e.target.value);
    setPage(1);
    setUploadError(null);
    setUploadSuccess(null);
    setFieldErrors((prev) => ({ ...prev, section: undefined }));
  }

  function pickFile(candidate) {
    setUploadError(null);
    setUploadSuccess(null);
    if (!candidate) {
      setFile(null);
      setFieldErrors((prev) => ({ ...prev, file: undefined }));
      return;
    }
    const err = validatePdfFile(candidate);
    if (err) {
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFieldErrors((prev) => ({ ...prev, file: err }));
      return;
    }
    setFile(candidate);
    setFieldErrors((prev) => ({ ...prev, file: undefined }));
  }

  function clearFile() {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFieldErrors((prev) => ({ ...prev, file: undefined }));
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragActive(false);
    if (uploading) return;
    const dropped = e.dataTransfer?.files?.[0] || null;
    if (dropped) pickFile(dropped);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!validSectionId) errs.section = 'Select a semester, subject, and section first.';
    const trimmedTitle = title.trim();
    if (!trimmedTitle) errs.title = 'Enter a title for this resource.';
    else if (trimmedTitle.length > 255) errs.title = 'Title must be 255 characters or fewer.';
    const trimmedDesc = description.trim();
    if (trimmedDesc.length > 5000) errs.description = 'Description must be 5,000 characters or fewer.';
    const fileErr = validatePdfFile(file);
    if (fileErr) errs.file = fileErr;

    setFieldErrors(errs);
    setUploadError(null);
    setUploadSuccess(null);
    if (Object.keys(errs).length > 0) return;

    const uploadedFileName = file.name;
    setUploading(true);
    try {
      const resource = await uploadResource(validSectionId, {
        title: trimmedTitle,
        description: trimmedDesc,
        file,
      });
      setTitle('');
      setDescription('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFieldErrors({});
      setUploadSuccess({
        fileName: uploadedFileName,
        resource,
      });
      toast.success(`Uploaded "${uploadedFileName}".`);
      setPage(1);
      resourcesQuery.reload();
    } catch (err) {
      setUploadError(err);
      toast.error(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  const resources = resourcesQuery.data?.resources || [];
  const pagination = resourcesQuery.data?.pagination || null;

  return (
    <section className="space-y-6">
      <AeroBannerHeader className="p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
              Administration
            </p>
            <h1 className="font-display mt-1 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
              Upload & manage PDFs
            </h1>
            <p className="mt-1.5 max-w-xl text-sm" style={{ color: 'var(--text-muted)' }}>
              Pick a section to upload new PDF study materials, edit metadata, replace existing files, or remove
              outdated resources.
            </p>
          </div>
          <Link
            to="/admin/content"
            className="aero-btn-secondary self-start rounded-full px-4 py-2 text-xs sm:self-auto"
          >
            Manage semesters & sections
          </Link>
        </div>
      </AeroBannerHeader>

      <AdminSubnav />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload resource form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="aero-glass rounded-[1.75rem] p-6 sm:p-8 lg:col-span-7 space-y-5"
        >
          <div className="flex items-center gap-3">
            <AeroOrbIcon size="sm" background="var(--accent-gradient)">
              <FileUp className="h-4 w-4" aria-hidden="true" />
            </AeroOrbIcon>
            <div>
              <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                Upload resource
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                PDF files only, up to {MAX_PDF_MB} MB. The server verifies PDF contents on upload.
              </p>
            </div>
          </div>

          {/* Section selector: Semester -> Subject -> Section */}
          <fieldset className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
              Target section
            </legend>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="upload-semester" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Semester
                </label>
                <select
                  id="upload-semester"
                  value={validSemesterId}
                  onChange={handleSemesterChange}
                  disabled={uploading || semestersQuery.loading}
                  aria-invalid={Boolean(fieldErrors.section && !validSemesterId)}
                  className="aero-input text-sm"
                >
                  <option value="">
                    {semestersQuery.loading
                      ? 'Loading…'
                      : semesters.length === 0
                        ? 'No semesters'
                        : 'Select semester'}
                  </option>
                  {semesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="upload-subject" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Subject
                </label>
                <select
                  id="upload-subject"
                  value={validSubjectId}
                  onChange={handleSubjectChange}
                  disabled={uploading || !validSemesterId || subjectsQuery.loading}
                  aria-invalid={Boolean(fieldErrors.section && validSemesterId && !validSubjectId)}
                  className="aero-input text-sm"
                >
                  <option value="">
                    {!validSemesterId
                      ? 'Select semester first'
                      : subjectsQuery.loading
                        ? 'Loading…'
                        : subjects.length === 0
                          ? 'No subjects'
                          : 'Select subject'}
                  </option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="upload-section" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Section
                </label>
                <select
                  id="upload-section"
                  value={validSectionId}
                  onChange={handleSectionChange}
                  disabled={uploading || !validSubjectId || sectionsQuery.loading}
                  aria-invalid={Boolean(fieldErrors.section && validSubjectId && !validSectionId)}
                  className="aero-input text-sm"
                >
                  <option value="">
                    {!validSubjectId
                      ? 'Select subject first'
                      : sectionsQuery.loading
                        ? 'Loading…'
                        : sections.length === 0
                          ? 'No sections'
                          : 'Select section'}
                  </option>
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {semestersQuery.error && <ErrorMessage error={semestersQuery.error} onRetry={semestersQuery.reload} />}
            {subjectsQuery.error && <ErrorMessage error={subjectsQuery.error} onRetry={subjectsQuery.reload} />}
            {sectionsQuery.error && <ErrorMessage error={sectionsQuery.error} onRetry={sectionsQuery.reload} />}

            {!semestersQuery.loading && !semestersQuery.error && semesters.length === 0 && (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No semesters found yet.{' '}
                <Link to="/admin/content" className="font-semibold underline" style={{ color: 'var(--accent-text)' }}>
                  Create a semester, subject, and section
                </Link>{' '}
                in Content manager first.
              </p>
            )}

            {fieldErrors.section && (
              <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {fieldErrors.section}
              </p>
            )}
          </fieldset>

          {/* Title */}
          <div>
            <label htmlFor="upload-title" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Title <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              id="upload-title"
              type="text"
              required
              maxLength={255}
              value={title}
              disabled={uploading}
              aria-invalid={Boolean(fieldErrors.title)}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g. Unit 3 — Trees & Traversal Notes"
              className="aero-input text-sm"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {fieldErrors.title}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="upload-description" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Description <span className="font-normal" style={{ color: 'var(--text-subtle)' }}>(optional)</span>
            </label>
            <textarea
              id="upload-description"
              rows={3}
              maxLength={5000}
              value={description}
              disabled={uploading}
              aria-invalid={Boolean(fieldErrors.description)}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) setFieldErrors((prev) => ({ ...prev, description: undefined }));
              }}
              placeholder="Brief overview of the topics, chapters, or practical exercises covered."
              className="aero-input resize-y text-sm"
            />
            <div className="mt-1 flex items-center justify-between gap-2 text-xs">
              {fieldErrors.description ? (
                <span className="font-medium" style={{ color: 'var(--danger)' }}>
                  {fieldErrors.description}
                </span>
              ) : (
                <span />
              )}
              <span className="tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                {description.length}/5000
              </span>
            </div>
          </div>

          {/* PDF file input */}
          <div>
            <label htmlFor="upload-file" className="mb-1.5 block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              PDF file <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!uploading) setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`relative rounded-2xl border-2 border-dashed p-5 transition-colors ${
                dragActive ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-strong)] bg-[var(--surface-glass-soft)]'
              }`}
              style={fieldErrors.file ? { borderColor: 'var(--danger)' } : undefined}
            >
              <input
                ref={fileInputRef}
                id="upload-file"
                type="file"
                accept="application/pdf,.pdf"
                disabled={uploading}
                aria-invalid={Boolean(fieldErrors.file)}
                onChange={(e) => pickFile(e.target.files?.[0] || null)}
                className="sr-only"
              />

              {file ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                      aria-hidden="true"
                    >
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {file.name}
                      </p>
                      <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {formatFileSize(file.size)} · PDF
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="upload-file"
                      className={`aero-btn-secondary rounded-full px-3.5 py-1.5 text-xs ${uploading ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}
                    >
                      Change
                    </label>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={clearFile}
                      aria-label="Remove selected file"
                      className="aero-btn-secondary h-8 w-8 rounded-full !p-0"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="upload-file"
                  className={`flex flex-col items-center justify-center gap-2 text-center ${uploading ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}
                >
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-full"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    aria-hidden="true"
                  >
                    <Upload className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Choose a PDF file or drag it here
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Only .pdf files up to {MAX_PDF_MB} MB
                  </span>
                </label>
              )}
            </div>
            {fieldErrors.file && (
              <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--danger)' }}>
                {fieldErrors.file}
              </p>
            )}
          </div>

          {/* Submit */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <RippleButton
              type="submit"
              variant="primary"
              disabled={uploading}
              className="px-6 py-2.5 text-sm"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              {uploading ? 'Uploading PDF…' : 'Upload resource'}
            </RippleButton>
            {(title || description || file) && !uploading && (
              <RippleButton
                type="button"
                variant="secondary"
                onClick={() => {
                  setTitle('');
                  setDescription('');
                  clearFile();
                  setFieldErrors({});
                  setUploadError(null);
                  setUploadSuccess(null);
                }}
                className="px-4 py-2.5 text-sm"
              >
                Clear form
              </RippleButton>
            )}
          </div>

          {/* Success banner */}
          <AnimatePresence>
            {uploadSuccess && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                role="status"
                className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
                style={{
                  background: 'var(--success-bg)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--success)' }} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      Uploaded <span className="break-all">{uploadSuccess.fileName}</span>
                    </p>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      Saved as &ldquo;{uploadSuccess.resource.title}&rdquo; ({formatFileSize(uploadSuccess.resource.fileSize)}).
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    to={`/resources/${uploadSuccess.resource.id}/read`}
                    className="aero-btn-secondary rounded-full px-3.5 py-1.5 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Read
                  </Link>
                  <Link
                    to={`/resources/${uploadSuccess.resource.id}`}
                    className="aero-btn-secondary rounded-full px-3.5 py-1.5 text-xs"
                  >
                    Details
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <ErrorMessage error={uploadError} />
        </form>

        {/* Destination summary side card */}
        <aside className="lg:col-span-5">
          <div className="aero-card rounded-[1.75rem] p-6 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
              Upload destination
            </p>
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-strong)] p-4">
              <div className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  aria-hidden="true"
                >
                  <BookOpen className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="truncate font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {selectedSection ? selectedSection.name : 'No section selected'}
                  </p>
                  <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                    {selectedSemester && selectedSubject
                      ? `${selectedSemester.name} → ${selectedSubject.name}`
                      : selectedSemester
                        ? selectedSemester.name
                        : 'Choose semester, subject, and section'}
                  </p>
                </div>
              </div>

              {selectedSection && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {resourcesQuery.data?.pagination?.total ?? selectedSection.resourceCount ?? 0} existing resources
                  </span>
                  <Link
                    to={`/sections/${selectedSection.id}`}
                    className="font-semibold hover:underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Open student view
                  </Link>
                </div>
              )}
            </div>

            <ul className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              <li>• Uploaded PDFs are checked for valid PDF headers on the server.</li>
              <li>• Use &ldquo;Replace file&rdquo; below to swap a PDF without changing its link, bookmarks, or history.</li>
              <li>• Press and hold Delete to safely remove a resource and its stored PDF.</li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Existing resources for the selected section */}
      <div className="aero-glass rounded-[1.75rem] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
              Resources in this section
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {selectedSection
                ? `Managing PDFs in ${selectedSemester?.name ? `${selectedSemester.name} → ` : ''}${selectedSubject?.name ? `${selectedSubject.name} → ` : ''}${selectedSection.name}`
                : 'Select a section above to view, edit, replace, or delete its PDF resources.'}
            </p>
          </div>
          {validSectionId && (
            <RippleButton
              type="button"
              variant="secondary"
              disabled={resourcesQuery.loading}
              onClick={resourcesQuery.reload}
              className="px-3.5 py-1.5 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resourcesQuery.loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </RippleButton>
          )}
        </div>

        {!validSectionId && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] px-5 py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Select a semester, subject, and section above to list existing resources.
          </div>
        )}

        {validSectionId && resourcesQuery.loading && (
          <Loading variant="list" count={3} label="Loading section resources…" />
        )}

        {validSectionId && <ErrorMessage error={resourcesQuery.error} onRetry={resourcesQuery.reload} />}

        {validSectionId && !resourcesQuery.loading && !resourcesQuery.error && resources.length === 0 && (
          <Empty title="No resources in this section yet">
            Use the upload form above to add the first PDF to this section.
          </Empty>
        )}

        {validSectionId && !resourcesQuery.loading && resources.length > 0 && (
          <>
            <div className="space-y-3">
              {resources.map((resource) => (
                <ResourceManageRow
                  key={resource.id}
                  resource={resource}
                  onChanged={resourcesQuery.reload}
                />
              ))}
            </div>
            <Pager pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>
    </section>
  );
}

function ResourceManageRow({ resource, onChanged }) {
  const toast = useToast();
  const replaceInputRef = useRef(null);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(resource.title);
  const [editDescription, setEditDescription] = useState(resource.description || '');
  const [savingEdit, setSavingEdit] = useState(false);

  const [replacing, setReplacing] = useState(false);
  const [rowError, setRowError] = useState(null);
  const [rowSuccess, setRowSuccess] = useState(null);

  async function handleSaveEdit(e) {
    e.preventDefault();
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setRowError({ message: 'Title is required.' });
      return;
    }
    if (trimmedTitle.length > 255) {
      setRowError({ message: 'Title must be 255 characters or fewer.' });
      return;
    }
    const trimmedDesc = editDescription.trim();
    if (trimmedDesc.length > 5000) {
      setRowError({ message: 'Description must be 5,000 characters or fewer.' });
      return;
    }

    setRowError(null);
    setRowSuccess(null);
    setSavingEdit(true);
    try {
      await updateResource(resource.id, {
        title: trimmedTitle,
        description: trimmedDesc || null,
      });
      setEditing(false);
      setRowSuccess('Changes saved.');
      toast.success(`Updated "${trimmedTitle}".`);
      onChanged?.();
    } catch (err) {
      setRowError(err);
      toast.error(err.message || 'Could not update resource.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleReplaceFile(e) {
    const nextFile = e.target.files?.[0] || null;
    e.target.value = '';
    if (!nextFile) return;

    setRowError(null);
    setRowSuccess(null);
    const validationErr = validatePdfFile(nextFile);
    if (validationErr) {
      setRowError({ message: validationErr });
      toast.error(validationErr);
      return;
    }

    setReplacing(true);
    try {
      await replaceResourceFile(resource.id, nextFile);
      setRowSuccess(`Replaced PDF with "${nextFile.name}".`);
      toast.success(`Replaced PDF for "${resource.title}" with "${nextFile.name}".`);
      onChanged?.();
    } catch (err) {
      setRowError(err);
      toast.error(err.message || 'Could not replace PDF file.');
    } finally {
      setReplacing(false);
    }
  }

  async function handleDelete() {
    setRowError(null);
    setRowSuccess(null);
    try {
      await deleteResource(resource.id);
      toast.info(`Deleted "${resource.title}".`);
      onChanged?.();
    } catch (err) {
      setRowError(err);
      toast.error(err.message || 'Could not delete resource.');
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 space-y-3">
      {!editing ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              aria-hidden="true"
            >
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <Link
                to={`/resources/${resource.id}`}
                className="block truncate text-sm font-semibold hover:underline"
                style={{ color: 'var(--text-primary)' }}
              >
                {resource.title}
              </Link>
              {resource.description && (
                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {resource.description}
                </p>
              )}
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                <span>{formatFileSize(resource.fileSize)}</span>
                {resource.updatedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatDate(resource.updatedAt)}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={`/resources/${resource.id}/read`}
              className="aero-btn-secondary rounded-full px-3 py-1.5 text-xs"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              View
            </Link>

            <DownloadButton
              resourceId={resource.id}
              label="Download"
              compact
              onError={(err) => {
                setRowError(err);
                toast.error(err.message || 'Download failed.');
              }}
            />

            <RippleButton
              type="button"
              variant="secondary"
              disabled={replacing}
              onClick={() => {
                setEditTitle(resource.title);
                setEditDescription(resource.description || '');
                setRowError(null);
                setRowSuccess(null);
                setEditing(true);
              }}
              className="px-3 py-1.5 text-xs"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </RippleButton>

            <input
              ref={replaceInputRef}
              type="file"
              accept="application/pdf,.pdf"
              aria-label={`Replace PDF for ${resource.title}`}
              className="sr-only"
              onChange={handleReplaceFile}
            />
            <RippleButton
              type="button"
              variant="secondary"
              disabled={replacing}
              onClick={() => replaceInputRef.current?.click()}
              className="px-3 py-1.5 text-xs"
            >
              {replacing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {replacing ? 'Replacing…' : 'Replace file'}
            </RippleButton>

            <HoldConfirmButton
              holdLabel="Hold…"
              disabled={replacing}
              aria-label={`Hold to delete ${resource.title}`}
              onConfirm={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </HoldConfirmButton>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <div>
            <label
              htmlFor={`edit-title-${resource.id}`}
              className="mb-1 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Title
            </label>
            <input
              id={`edit-title-${resource.id}`}
              type="text"
              required
              maxLength={255}
              value={editTitle}
              disabled={savingEdit}
              onChange={(e) => setEditTitle(e.target.value)}
              className="aero-input text-sm"
            />
          </div>
          <div>
            <label
              htmlFor={`edit-desc-${resource.id}`}
              className="mb-1 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              Description <span className="font-normal" style={{ color: 'var(--text-subtle)' }}>(optional)</span>
            </label>
            <textarea
              id={`edit-desc-${resource.id}`}
              rows={2}
              maxLength={5000}
              value={editDescription}
              disabled={savingEdit}
              onChange={(e) => setEditDescription(e.target.value)}
              className="aero-input resize-y text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RippleButton type="submit" variant="primary" disabled={savingEdit} className="px-4 py-1.5 text-xs">
              {savingEdit ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {savingEdit ? 'Saving…' : 'Save changes'}
            </RippleButton>
            <RippleButton
              type="button"
              variant="secondary"
              disabled={savingEdit}
              onClick={() => {
                setEditTitle(resource.title);
                setEditDescription(resource.description || '');
                setRowError(null);
                setEditing(false);
              }}
              className="px-4 py-1.5 text-xs"
            >
              Cancel
            </RippleButton>
          </div>
        </form>
      )}

      {rowSuccess && (
        <p role="status" className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--success)' }}>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{rowSuccess}</span>
        </p>
      )}
      <ErrorMessage error={rowError} />
    </div>
  );
}
