import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, FolderPlus, Plus, Trash2, Upload } from 'lucide-react';
import {
  createSection,
  createSemester,
  createSubject,
  deleteResource,
  deleteSection,
  deleteSemester,
  deleteSubject,
  updateSemester,
  uploadResource,
} from '../api/admin.js';
import { listResources, listSections, listSemesters, listSubjects } from '../api/academic.js';
import { useAsync } from '../hooks/useAsync.js';
import { Empty, ErrorMessage, Loading } from '../components/StatusMessage.jsx';
import AdminSubnav from '../components/AdminSubnav.jsx';
import { HoldConfirmButton, RippleButton } from '../components/AeroControls.jsx';
import { Accordion, SmartTooltip } from '../components/AeroMotion.jsx';
import { formatFileSize } from '../components/format.js';
import { useToast } from '../components/ToastProvider.jsx';

// Full academic hierarchy manager wired directly to the existing src/api/admin.js endpoints.
// Micro-interactions: #18 Accordion unfold, #20 Reorder glide (displayOrder persisted via PATCH),
// #2 Hold-to-confirm deletes (honoring server 409 non-empty refusals), #12 Plus/Minus icon morph.
export default function AdminContentPage() {
  const toast = useToast();
  const { data: serverSemesters, error, loading, reload } = useAsync(listSemesters, []);
  const [semesters, setSemesters] = useState([]);
  const [newName, setNewName] = useState('');
  const [actionError, setActionError] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (serverSemesters) setSemesters(serverSemesters);
  }, [serverSemesters]);

  async function handleAddSemester(event) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setActionError(null);
    setCreating(true);
    try {
      await createSemester({ name });
      setNewName('');
      toast.success(`Added semester "${name}".`);
      reload();
    } catch (err) {
      setActionError(err);
      toast.error(err.message || 'Could not add semester.');
    } finally {
      setCreating(false);
    }
  }

  // Reorder glide (#20): optimistically swaps order, persists displayOrder via PATCH, rolls back on failure.
  async function moveSemester(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= semesters.length) return;
    const prev = [...semesters];
    const next = [...semesters];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setSemesters(next);
    setActionError(null);
    try {
      await Promise.all([
        updateSemester(next[index].id, { displayOrder: index + 1 }),
        updateSemester(next[targetIdx].id, { displayOrder: targetIdx + 1 }),
      ]);
      toast.success('Semester order saved.');
      reload();
    } catch (err) {
      setSemesters(prev);
      setActionError(err);
      toast.error(err.message || 'Could not reorder semesters.');
    }
  }

  async function handleDeleteSemester(sem) {
    setActionError(null);
    try {
      await deleteSemester(sem.id);
      toast.info(`Deleted "${sem.name}".`);
      reload();
    } catch (err) {
      setActionError(err);
      toast.error(err.message || 'Could not delete semester.');
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--text-muted)' }}>
            Administration
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold sm:text-4xl" style={{ color: 'var(--text-primary)' }}>
            Content manager
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            Organize semesters, subjects, sections, and PDF uploads. Deleting non-empty nodes is blocked safely by the
            server.
          </p>
        </div>
        <Link to="/admin/upload" className="aero-btn-primary self-start rounded-full px-5 py-2.5 text-sm sm:self-auto">
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload PDF
        </Link>
      </div>

      <AdminSubnav />

      {/* Add semester bar */}
      <form onSubmit={handleAddSemester} className="aero-glass flex flex-col gap-3 rounded-[1.75rem] p-5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <FolderPlus
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-subtle)' }}
            aria-hidden="true"
          />
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New semester name (e.g. Semester 1)"
            aria-label="New semester name"
            className="aero-input !rounded-full !pl-10 !pr-4 text-sm"
          />
        </div>
        <RippleButton type="submit" variant="primary" disabled={creating || !newName.trim()} className="px-5 py-2.5 text-sm">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add semester
        </RippleButton>
      </form>

      <ErrorMessage error={actionError} />
      {loading && <Loading variant="list" count={3} label="Loading semesters…" />}
      <ErrorMessage error={error} onRetry={reload} />

      {!loading && !error && semesters.length === 0 && (
        <Empty title="No semesters yet">
          Create your first semester above to begin adding subjects, sections, and PDF notes.
        </Empty>
      )}

      {semesters.length > 0 && (
        <div className="space-y-3">
          {semesters.map((sem, idx) => (
            <motion.div key={sem.id} layout transition={{ type: 'spring', stiffness: 400, damping: 32 }}>
              <Accordion
                title={sem.name}
                meta={`${sem.subjectCount} ${sem.subjectCount === 1 ? 'subject' : 'subjects'}`}
                actions={
                  <>
                    <SmartTooltip content="Move up">
                      <button
                        type="button"
                        aria-label={`Move ${sem.name} up`}
                        disabled={idx === 0}
                        onClick={() => moveSemester(idx, -1)}
                        className="aero-btn-secondary h-8 w-8 rounded-full !p-0"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </SmartTooltip>
                    <SmartTooltip content="Move down">
                      <button
                        type="button"
                        aria-label={`Move ${sem.name} down`}
                        disabled={idx === semesters.length - 1}
                        onClick={() => moveSemester(idx, 1)}
                        className="aero-btn-secondary h-8 w-8 rounded-full !p-0"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </SmartTooltip>
                    <HoldConfirmButton
                      holdLabel="Hold…"
                      aria-label={`Hold to delete ${sem.name}`}
                      onConfirm={() => handleDeleteSemester(sem)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </HoldConfirmButton>
                  </>
                }
              >
                <SemesterPanel semester={sem} onChanged={reload} />
              </Accordion>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}

function SemesterPanel({ semester, onChanged }) {
  const toast = useToast();
  const subjects = useAsync(() => listSubjects(semester.id), [semester.id]);
  const [name, setName] = useState('');
  const [err, setErr] = useState(null);

  async function addSubject(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setErr(null);
    try {
      await createSubject(semester.id, { name: name.trim() });
      setName('');
      toast.success('Subject created.');
      subjects.reload();
      onChanged?.();
    } catch (error) {
      setErr(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={addSubject} className="flex flex-1 flex-wrap items-center gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add subject…"
            aria-label={`New subject in ${semester.name}`}
            className="aero-input max-w-xs !rounded-full !py-1.5 text-sm"
          />
          <RippleButton type="submit" variant="secondary" disabled={!name.trim()} className="px-3.5 py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add subject
          </RippleButton>
        </form>
        <Link to={`/semesters/${semester.id}`} className="text-xs font-semibold hover:underline" style={{ color: 'var(--accent-text)' }}>
          View page
        </Link>
      </div>

      <ErrorMessage error={err} />
      {subjects.loading && <Loading variant="inline" label="Loading subjects…" />}
      <ErrorMessage error={subjects.error} onRetry={subjects.reload} />

      {subjects.data?.subjects?.length === 0 && (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          No subjects in {semester.name} yet.
        </p>
      )}

      {subjects.data?.subjects?.map((sub) => (
        <SubjectRow
          key={sub.id}
          semesterId={semester.id}
          subject={sub}
          onChanged={() => { subjects.reload(); onChanged?.(); }}
        />
      ))}
    </div>
  );
}

function SubjectRow({ semesterId, subject, onChanged }) {
  const toast = useToast();
  const [expanded, setExpanded] = useState(false);
  const sections = useAsync(() => (expanded ? listSections(subject.id) : Promise.resolve(null)), [subject.id, expanded]);
  const [secName, setSecName] = useState('');
  const [err, setErr] = useState(null);

  async function addSection(e) {
    e.preventDefault();
    if (!secName.trim()) return;
    setErr(null);
    try {
      await createSection(subject.id, { name: secName.trim() });
      setSecName('');
      toast.success('Section created.');
      sections.reload();
      onChanged?.();
    } catch (error) {
      setErr(error);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold cursor-pointer"
          style={{ color: 'var(--text-primary)' }}
        >
          <span className="truncate">{subject.name}</span>
          <span className="shrink-0 text-xs font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
            · {subject.sectionCount} sections
          </span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-xs font-medium hover:underline cursor-pointer"
            style={{ color: 'var(--accent-text)' }}
          >
            {expanded ? 'Hide sections' : 'Manage sections'}
          </button>
          <HoldConfirmButton
            holdLabel="Hold…"
            aria-label={`Hold to delete ${subject.name}`}
            onConfirm={async () => {
              setErr(null);
              try {
                await deleteSubject(subject.id);
                toast.info(`Deleted "${subject.name}".`);
                onChanged?.();
              } catch (error) {
                setErr(error);
                toast.error(error.message || 'Could not delete subject.');
              }
            }}
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
          </HoldConfirmButton>
        </div>
      </div>

      <ErrorMessage error={err} />

      {expanded && (
        <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3">
          <form onSubmit={addSection} className="flex flex-wrap items-center gap-2">
            <input
              value={secName}
              onChange={(e) => setSecName(e.target.value)}
              placeholder="Add section (e.g. Unit 1 Notes)…"
              aria-label={`New section in ${subject.name}`}
              className="aero-input max-w-xs !rounded-full !py-1.5 text-xs"
            />
            <RippleButton type="submit" variant="secondary" disabled={!secName.trim()} className="px-3 py-1.5 text-xs">
              <Plus className="h-3 w-3" aria-hidden="true" />
              Add section
            </RippleButton>
          </form>

          {sections.loading && <Loading variant="inline" label="Loading sections…" />}
          <ErrorMessage error={sections.error} onRetry={sections.reload} />

          {sections.data?.sections?.map((sec) => (
            <SectionRow
              key={sec.id}
              semesterId={semesterId}
              subjectId={subject.id}
              section={sec}
              onChanged={() => { sections.reload(); onChanged?.(); }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SectionRow({ semesterId, subjectId, section, onChanged }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const res = useAsync(() => (open ? listResources(section.id, { limit: 50 }) : Promise.resolve(null)), [section.id, open]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState(null);

  async function handleUpload(e) {
    e.preventDefault();
    if (!title.trim() || !file) return;
    setErr(null);
    setUploading(true);
    try {
      await uploadResource(section.id, { title: title.trim(), description: description.trim(), file });
      setTitle('');
      setDescription('');
      setFile(null);
      toast.success('PDF uploaded.');
      res.reload();
      onChanged?.();
    } catch (error) {
      setErr(error);
      toast.error(error.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-left text-xs font-semibold cursor-pointer"
          style={{ color: 'var(--text-primary)' }}
        >
          {section.name}{' '}
          <span className="font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
            · {section.resourceCount} files
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/admin/upload?semesterId=${encodeURIComponent(semesterId)}&subjectId=${encodeURIComponent(subjectId)}&sectionId=${encodeURIComponent(section.id)}`}
            className="text-xs font-medium hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Full uploader
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="text-xs font-medium hover:underline cursor-pointer"
            style={{ color: 'var(--accent-text)' }}
          >
            {open ? 'Hide files' : 'Upload / manage'}
          </button>
          <HoldConfirmButton
            holdLabel="Hold…"
            aria-label={`Hold to delete ${section.name}`}
            onConfirm={async () => {
              setErr(null);
              try {
                await deleteSection(section.id);
                toast.info(`Deleted "${section.name}".`);
                onChanged?.();
              } catch (error) {
                setErr(error);
                toast.error(error.message || 'Could not delete section.');
              }
            }}
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
          </HoldConfirmButton>
        </div>
      </div>

      <ErrorMessage error={err} />

      {open && (
        <div className="mt-3 space-y-3 border-t border-[var(--border-subtle)] pt-3">
          <form onSubmit={handleUpload} className="grid gap-2 sm:grid-cols-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resource title"
              aria-label="Resource title"
              className="aero-input !py-1.5 text-xs"
            />
            <input
              type="file"
              accept="application/pdf,.pdf"
              aria-label="PDF file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="aero-input !py-1 text-xs"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description (optional)"
              aria-label="Resource description"
              className="aero-input !py-1.5 text-xs sm:col-span-2"
            />
            <div className="sm:col-span-2">
              <RippleButton
                type="submit"
                variant="primary"
                disabled={uploading || !title.trim() || !file}
                className="px-4 py-1.5 text-xs"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? 'Uploading…' : 'Upload PDF'}
              </RippleButton>
            </div>
          </form>

          {res.loading && <Loading variant="inline" label="Loading resources…" />}
          {res.data?.resources?.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-xs">
              <div className="min-w-0">
                <Link to={`/resources/${r.id}`} className="truncate font-medium hover:underline" style={{ color: 'var(--text-primary)' }}>
                  {r.title}
                </Link>
                <span className="ml-2 tabular-nums" style={{ color: 'var(--text-subtle)' }}>
                  {formatFileSize(r.fileSize)}
                </span>
              </div>
              <HoldConfirmButton
                holdLabel="Hold…"
                aria-label={`Hold to delete ${r.title}`}
                onConfirm={async () => {
                  try {
                    await deleteResource(r.id);
                    toast.info(`Deleted "${r.title}".`);
                    res.reload();
                    onChanged?.();
                  } catch (error) {
                    setErr(error);
                    toast.error(error.message || 'Could not delete resource.');
                  }
                }}
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </HoldConfirmButton>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
