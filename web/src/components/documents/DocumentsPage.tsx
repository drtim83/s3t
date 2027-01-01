import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderUp, Upload, FileText, Sparkles, Eye, Download, Trash2,
  Search, CheckCircle2, Loader2, ArrowRight, FileSpreadsheet, ClipboardCheck,
} from 'lucide-react';
import { useUIStore, useAuthStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import type {
  DocumentCategory,
  DocumentReviewStatus,
  ProjectDocument,
} from '../../lib/calculations';
import { extractDocumentText } from '../../lib/documentTextExtractor';
import {
  dataUrlToBlob,
  deleteFileBlob,
  getFileBlob,
  INLINE_TEXT_LIMIT,
  MAX_ATTACHMENT_BYTES,
  saveFileBlob,
  TEXT_PREVIEW_LIMIT,
  triggerBlobDownload,
} from '../../lib/fileBlobStore';
import { Modal } from '../ui/Modal';

const DOC_CATEGORIES: DocumentCategory[] = [
  'RFP',
  'RFP Response',
  'SOW',
  'BoQ / Pricing',
  'Addendum / Q&A',
];

const DOC_STATUSES: DocumentReviewStatus[] = [
  'Draft',
  'In Review',
  'Submitted',
  'Approved',
];

const CATEGORY_STYLES: Record<DocumentCategory, string> = {
  RFP: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  'RFP Response': 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  SOW: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  'BoQ / Pricing': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  'Addendum / Q&A': 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsPage() {
  const { activeProject } = useUIStore();
  const { user } = useAuthStore();
  const { getDocuments, setDocuments } = useEngagementStore();
  const { success, error: toastError, info } = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const pid = activeProject?.id ?? '';
  const documents = getDocuments(pid);

  const [category, setCategory] = useState<DocumentCategory>('RFP');
  const [version, setVersion] = useState('v1.0');
  const [owner, setOwner] = useState(user?.full_name ?? 'Pre-Sales Lead');
  const [status, setStatus] = useState<DocumentReviewStatus>('Draft');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [filterCat, setFilterCat] = useState<'All' | DocumentCategory>('All');
  const [search, setSearch] = useState('');
  const [previewDoc, setPreviewDoc] = useState<ProjectDocument | null>(null);
  const [previewFullText, setPreviewFullText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents
      .filter(d => filterCat === 'All' || d.category === filterCat)
      .filter(d =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.owner.toLowerCase().includes(q) ||
        d.version.toLowerCase().includes(q) ||
        (d.notes ?? '').toLowerCase().includes(q) ||
        (d.extracted_text ?? '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));
  }, [documents, filterCat, search]);

  const counts = useMemo(() => ({
    total: documents.length,
    rfps: documents.filter(d => d.category === 'RFP').length,
    responses: documents.filter(d => d.category === 'RFP Response').length,
    parsed: documents.filter(d => Boolean(d.parsed_at)).length,
  }), [documents]);

  async function processFiles(files: FileList | File[]) {
    if (!pid) return;
    const rawList = Array.from(files);
    if (rawList.length === 0) return;

    const ALLOWED_EXT = /\.(pdf|docx|xlsx|xls|csv|txt|md)$/i;
    const valid = rawList.filter(f => ALLOWED_EXT.test(f.name));
    const rejected = rawList.filter(f => !ALLOWED_EXT.test(f.name));
    if (rejected.length > 0) {
      toastError(
        'Unsupported file type',
        `Rejected: ${rejected.map(f => f.name).join(', ')}. Allowed: PDF, DOCX, XLSX, XLS, CSV, TXT, MD.`
      );
    }
    if (valid.length === 0) {
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      const added: ProjectDocument[] = [];
      const existingNames = new Set(documents.map(d => d.name.toLowerCase()));
      let duplicateCount = 0;

      for (const file of valid) {
        if (file.size === 0) {
          toastError('Empty file rejected', `${file.name} is 0 bytes and cannot be uploaded.`);
          continue;
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
          toastError('File too large', `${file.name} exceeds the 25 MB upload limit.`);
          continue;
        }
        if (/\.(docx|xlsx)$/i.test(file.name)) {
          const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
          const isZip = head.length >= 2 && head[0] === 0x50 && head[1] === 0x4b;
          if (!isZip) {
            toastError('Corrupt Office file', `${file.name} is not a valid ZIP/Office archive (missing PK signature).`);
            continue;
          }
        }
        if (existingNames.has(file.name.toLowerCase())) {
          duplicateCount++;
        }
        existingNames.add(file.name.toLowerCase());

        const extractedText = await extractDocumentText(file);
        const docId = `doc-${crypto.randomUUID().slice(0, 8)}`;
        const blobId = `bin-${docId}`;
        const storedBin = await saveFileBlob({
          id: blobId,
          projectId: pid,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          blob: file,
        });

        let textBlobId: string | undefined;
        let inlineText = extractedText;
        if (extractedText.length > INLINE_TEXT_LIMIT) {
          const candidateTextId = `txt-${docId}`;
          const storedText = await saveFileBlob({
            id: candidateTextId,
            projectId: pid,
            name: `${file.name}.extracted.txt`,
            mimeType: 'text/plain;charset=utf-8',
            size: extractedText.length,
            text: extractedText,
          });
          if (storedText) {
            textBlobId = candidateTextId;
            inlineText = extractedText.slice(0, TEXT_PREVIEW_LIMIT);
          }
        }

        added.push({
          id: docId,
          project_id: pid,
          name: file.name,
          category,
          version: version.trim() || 'v1.0',
          owner: owner.trim() || user?.full_name || 'Pre-Sales Lead',
          status,
          mime_type: file.type || 'application/octet-stream',
          size: file.size,
          uploaded_at: new Date().toISOString(),
          notes: notes.trim() || undefined,
          extracted_text: inlineText,
          text_length: extractedText.length,
          ...(textBlobId ? { text_blob_id: textBlobId } : {}),
          ...(storedBin ? { blob_id: blobId } : {}),
        });
      }

      if (added.length > 0) {
        setDocuments(pid, [...added, ...documents]);
        setNotes('');
        if (duplicateCount > 0) {
          info(
            'Duplicate filename uploaded',
            `${duplicateCount} file(s) shared a name with an existing Vault document. Both versions are kept.`
          );
        }
        success(
          `${added.length} document${added.length > 1 ? 's' : ''} uploaded`,
          'Stored in IndexedDB and ready for AI RFP / SOW Parsing.'
        );
      }
    } catch (err) {
      toastError('Upload failed', err instanceof Error ? err.message : 'Could not process document');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function updateDocStatus(id: string, nextStatus: DocumentReviewStatus) {
    setDocuments(pid, documents.map(d => d.id === id ? { ...d, status: nextStatus } : d));
  }

  function deleteDoc(id: string) {
    const target = documents.find(d => d.id === id);
    if (!target) return;
    if (!window.confirm(`Delete "${target.name}" from the Document Vault?`)) return;
    if (target.blob_id) void deleteFileBlob(target.blob_id, pid);
    if (target.text_blob_id) void deleteFileBlob(target.text_blob_id, pid);
    setDocuments(pid, documents.filter(d => d.id !== id));
    success('Document removed');
  }

  async function openPreview(doc: ProjectDocument) {
    setPreviewDoc(doc);
    setPreviewFullText(doc.extracted_text);
    if (doc.text_blob_id) {
      setPreviewLoading(true);
      const rec = await getFileBlob(doc.text_blob_id, pid);
      if (rec?.text) {
        setPreviewFullText(rec.text);
      }
      setPreviewLoading(false);
    }
  }

  async function downloadDoc(doc: ProjectDocument) {
    if (doc.blob_id) {
      const rec = await getFileBlob(doc.blob_id, pid);
      if (rec?.blob) {
        triggerBlobDownload(rec.blob, doc.name);
        return;
      }
    }
    if (doc.data_url) {
      const blob = dataUrlToBlob(doc.data_url);
      if (blob) {
        triggerBlobDownload(blob, doc.name);
        return;
      }
    }
    let textContent = doc.extracted_text;
    if (doc.text_blob_id) {
      const rec = await getFileBlob(doc.text_blob_id, pid);
      if (rec?.text) textContent = rec.text;
    }
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${doc.name}.extracted.txt`);
  }

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">RFP & Proposal Document Vault</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project first to upload RFP documents.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shrink-0">
            <FolderUp className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">RFP & Proposal Document Vault</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeProject.name} · Upload client RFPs, RFP Responses, SOWs, BoQs & Addenda and send directly to the AI Parser
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/compliance')}
            className="btn-secondary"
          >
            <ClipboardCheck className="w-4 h-4 text-indigo-400" />
            Compliance Matrix
          </button>
          <button
            type="button"
            onClick={() => navigate('/ai-parser')}
            className="btn-secondary"
          >
            <Sparkles className="w-4 h-4 text-brand-400" />
            Open AI Parser
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Documents</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">{counts.total}</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-blue-400">Client RFPs</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">{counts.rfps}</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-purple-400">RFP Responses</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">{counts.responses}</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">Parsed to WBS / RAID</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">{counts.parsed}</p>
        </div>
      </div>

      {/* Upload Panel */}
      <div className="card p-6 space-y-4 border-brand-500/20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="label text-xs">Document Category</label>
            <select
              className="input text-xs"
              value={category}
              onChange={e => setCategory(e.target.value as DocumentCategory)}
            >
              {DOC_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label text-xs">Version</label>
            <input
              className="input text-xs"
              value={version}
              onChange={e => setVersion(e.target.value)}
              placeholder="e.g. v1.0, BAFO"
            />
          </div>
          <div>
            <label className="label text-xs">Owner (Sales / Pre-Sales)</label>
            <input
              className="input text-xs"
              value={owner}
              onChange={e => setOwner(e.target.value)}
              placeholder="Owner name"
            />
          </div>
          <div>
            <label className="label text-xs">Review Status</label>
            <select
              className="input text-xs"
              value={status}
              onChange={e => setStatus(e.target.value as DocumentReviewStatus)}
            >
              {DOC_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label text-xs">Notes / Bid Context (optional)</label>
          <input
            className="input text-xs"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="e.g. Client submission deadline, clarifications, addendum notes…"
          />
        </div>

        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files?.length) {
              void processFiles(e.dataTransfer.files);
            }
          }}
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
            dragOver
              ? 'border-brand-500 bg-brand-500/10'
              : 'border-border hover:border-brand-500/50 bg-secondary/20'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md"
            className="hidden"
            onChange={e => {
              if (e.target.files?.length) {
                void processFiles(e.target.files);
              }
            }}
          />
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-500/15 flex items-center justify-center">
              {uploading ? (
                <Loader2 className="w-6 h-6 text-brand-400 animate-spin" />
              ) : (
                <Upload className="w-6 h-6 text-brand-400" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {uploading ? 'Extracting text from uploaded document…' : 'Drop RFP, RFP Response, SOW, or BoQ files here'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Supports PDF, DOCX, XLSX, CSV, TXT, and Markdown · Text is extracted client-side for immediate AI Parsing
              </p>
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="btn-primary btn-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              Select Files to Upload
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...DOC_CATEGORIES] as const).map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                filterCat === cat
                  ? 'border-brand-500 bg-brand-500/15 text-foreground'
                  : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            className="input pl-8 py-1.5 text-xs"
            placeholder="Search documents…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Document List */}
      <div className="space-y-3">
        {filteredDocs.length === 0 ? (
          <div className="card p-12 text-center space-y-2">
            <FileText className="w-8 h-8 text-muted-foreground/60 mx-auto" />
            <p className="text-sm font-medium text-foreground">No matching documents yet</p>
            <p className="text-xs text-muted-foreground">Upload an RFP, RFP Response, SOW, or BoQ file above to start.</p>
          </div>
        ) : (
          filteredDocs.map(doc => (
            <div key={doc.id} className="card p-4 flex flex-col lg:flex-row lg:items-center gap-4 hover:border-brand-500/30 transition-colors">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                  {doc.name.endsWith('.xlsx') || doc.name.endsWith('.csv') ? (
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <FileText className="w-5 h-5 text-brand-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground truncate">{doc.name}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${CATEGORY_STYLES[doc.category]}`}>
                      {doc.category}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                      {doc.version}
                    </span>
                    {doc.parsed_at && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-3 h-3" />
                        Parsed
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Owner: <span className="text-foreground/90 font-medium">{doc.owner}</span>
                    {' · '}{formatFileSize(doc.size)}
                    {' · '}{(doc.text_length ?? doc.extracted_text.length).toLocaleString()} chars extracted
                    {' · '}{new Date(doc.uploaded_at).toLocaleDateString()}
                  </p>
                  {doc.notes && (
                    <p className="text-xs text-muted-foreground/90 italic">{doc.notes}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label={`Status for ${doc.name}`}
                  className="bg-secondary border border-input rounded-lg px-2 py-1 text-xs text-foreground outline-none"
                  value={doc.status}
                  onChange={e => updateDocStatus(doc.id, e.target.value as DocumentReviewStatus)}
                >
                  {DOC_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>

                <button
                  type="button"
                  onClick={() => navigate(`/ai-parser?docId=${encodeURIComponent(doc.id)}`)}
                  className="btn-primary btn-sm text-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Parse in AI Parser →
                </button>

                {/\.(docx|xlsx|xls|csv)$/i.test(doc.name) && (
                  <button
                    type="button"
                    onClick={() => navigate('/compliance')}
                    className="btn-secondary btn-sm text-xs"
                    title="Open Compliance Matrix to import this schedule"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-indigo-400" />
                    Compliance
                  </button>
                )}

                {doc.category === 'BoQ / Pricing' && (
                  <button
                    type="button"
                    onClick={() => navigate('/procurement')}
                    className="btn-secondary btn-sm text-xs"
                    title="Open Procurement to import BoQ spreadsheet"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    BoQ
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void openPreview(doc)}
                  className="btn-ghost btn-sm"
                  title="Preview extracted text"
                  aria-label={`Preview ${doc.name}`}
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void downloadDoc(doc)}
                  className="btn-ghost btn-sm"
                  title="Download"
                  aria-label={`Download ${doc.name}`}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteDoc(doc.id)}
                  className="btn-ghost btn-sm text-red-600 dark:text-red-400 hover:bg-red-500/15"
                  title="Delete"
                  aria-label={`Delete ${doc.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        open={Boolean(previewDoc)}
        onClose={() => { setPreviewDoc(null); setPreviewFullText(null); }}
        title={previewDoc ? `${previewDoc.name} — Extracted Text` : 'Preview'}
        size="lg"
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{previewDoc.category} · {previewDoc.version} · {(previewDoc.text_length ?? previewFullText?.length ?? previewDoc.extracted_text.length).toLocaleString()} characters</span>
              <button
                type="button"
                onClick={() => {
                  const id = previewDoc.id;
                  setPreviewDoc(null);
                  setPreviewFullText(null);
                  navigate(`/ai-parser?docId=${encodeURIComponent(id)}`);
                }}
                className="btn-primary btn-sm text-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Parse in AI Parser →
              </button>
            </div>
            <pre className="bg-secondary/60 border border-border rounded-xl p-4 text-xs font-mono whitespace-pre-wrap max-h-[60vh] overflow-y-auto text-foreground/90 leading-relaxed">
              {previewLoading ? 'Loading full text from IndexedDB…' : (previewFullText ?? previewDoc.extracted_text)}
            </pre>
          </div>
        )}
      </Modal>
    </div>
  );
}
