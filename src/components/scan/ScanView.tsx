import { useState, useRef, useCallback } from 'react';
import { ScanLine, Upload, X, FileText, Loader, AlertCircle, CheckCircle } from 'lucide-react';
import { scanDocument, getJobStatus, type OcrJobResponse } from '../../lib/api';

type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

interface ScanJob {
  jobId: string;
  filename: string;
  status: JobStatus;
  result?: {
    documentType: string;
    confidence: number;
    extractedData: Record<string, unknown>;
    rawText?: string;
    source?: string;
  };
  error?: string;
}

const POLL_INTERVAL = 2500;
const MAX_POLLS = 40;

function flattenData(data: Record<string, unknown>): { key: string; value: string }[] {
  const rows: { key: string; value: string }[] = [];
  const walk = (obj: unknown, prefix = '') => {
    if (obj === null || obj === undefined) return;
    if (typeof obj !== 'object') {
      rows.push({ key: prefix, value: String(obj) });
      return;
    }
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const label = prefix ? `${prefix}.${k}` : k;
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        walk(v, label);
      } else if (Array.isArray(v)) {
        v.forEach((item, i) => walk(item, `${label}[${i}]`));
      } else {
        rows.push({ key: label, value: v == null ? '—' : String(v) });
      }
    }
  };
  walk(data);
  return rows;
}

export default function ScanView() {
  const [jobs,     setJobs]     = useState<ScanJob[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error,    setError]    = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const showError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(''), 5000);
  };

  const updateJob = useCallback((jobId: string, patch: Partial<ScanJob>) => {
    setJobs(prev => prev.map(j => j.jobId === jobId ? { ...j, ...patch } : j));
  }, []);

  const pollJob = useCallback(async (jobId: string, attempts = 0) => {
    if (attempts >= MAX_POLLS) {
      updateJob(jobId, { status: 'failed', error: 'Timed out waiting for result' });
      return;
    }
    try {
      const res: OcrJobResponse = await getJobStatus(jobId);
      if (res.status === 'completed' && res.result_payload) {
        const structured  = res.result_payload.structured;
        const extraction  = res.result_payload.extraction;
        // confidence from extraction (0–100 float) or structured (0–1 float)
        const rawConf     = extraction?.confidence ?? (structured?.confidence != null ? structured.confidence * 100 : 0);
        const extractedData = structured?.data ?? {};
        updateJob(jobId, {
          status: 'completed',
          result: {
            documentType:  structured?.document_type || 'unknown',
            confidence:    Math.round(rawConf),
            extractedData,
            rawText:       structured?.raw_text || extraction?.text,
            source:        extraction?.source,
          },
        });
      } else if (res.status === 'failed') {
        updateJob(jobId, { status: 'failed', error: res.error_message || 'Processing failed' });
      } else {
        updateJob(jobId, { status: res.status });
        setTimeout(() => pollJob(jobId, attempts + 1), POLL_INTERVAL);
      }
    } catch {
      setTimeout(() => pollJob(jobId, attempts + 1), POLL_INTERVAL);
    }
  }, [updateJob]);

  const processFile = useCallback(async (file: File) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      showError(`${file.name}: unsupported type. Use PNG, JPG, WEBP, or PDF.`);
      return;
    }

    const tempId = `tmp-${Date.now()}-${Math.random()}`;
    setJobs(prev => [
      { jobId: tempId, filename: file.name, status: 'pending' },
      ...prev,
    ]);

    try {
      const res = await scanDocument(file);
      setJobs(prev => prev.map(j =>
        j.jobId === tempId ? { ...j, jobId: res.job_id, status: 'processing' } : j
      ));
      pollJob(res.job_id);
    } catch (err: unknown) {
      setJobs(prev => prev.map(j =>
        j.jobId === tempId
          ? { ...j, status: 'failed', error: err instanceof Error ? err.message : 'Upload failed' }
          : j
      ));
    }
  }, [pollJob]);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach(processFile);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const StatusBadge = ({ status }: { status: JobStatus }) => {
    const map: Record<JobStatus, { label: string; className: string }> = {
      pending:    { label: 'Pending',    className: 'bg-gray-100 text-gray-500' },
      processing: { label: 'Processing', className: 'bg-blue-50 text-blue-600' },
      completed:  { label: 'Completed',  className: 'bg-[#e8f5f0] text-[#0F6E56]' },
      failed:     { label: 'Failed',     className: 'bg-red-50 text-red-600' },
    };
    const { label, className } = map[status];
    return (
      <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${className}`}>
        {(status === 'pending' || status === 'processing') && <Loader size={9} className="spin" />}
        {status === 'completed' && <CheckCircle size={9} />}
        {status === 'failed' && <AlertCircle size={9} />}
        {label}
      </span>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Upload zone */}
      <div className="p-4 border-b border-[#e8edeb] flex-shrink-0">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center gap-2 cursor-pointer transition-colors ${
            dragging
              ? 'border-[#1D9E75] bg-[#e8f5f0]'
              : 'border-[#d4deda] hover:border-[#1D9E75] hover:bg-[#f5f7f6]'
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-[#E1F5EE] flex items-center justify-center">
            <Upload size={18} color="#0F6E56" />
          </div>
          <p className="text-sm font-medium text-[#111815]">Drop files or click to upload</p>
          <p className="text-xs text-[#9aaba5]">PNG, JPG, WEBP, PDF — max 10 MB each</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          multiple
          className="hidden"
          onChange={e => handleFiles(e.target.files)}
        />
        {error && (
          <p className="mt-2 text-xs text-[#c0392b] bg-[#fff0f0] border border-[#f5c6c2] rounded-lg px-3 py-2">
            {error}
          </p>
        )}
      </div>

      {/* Results area */}
      <div className="flex-1 overflow-y-auto custom-scroll">
        {jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-[#5a6b65] text-sm">
            <ScanLine size={32} color="#d4deda" />
            <p>No documents scanned yet. Upload a file above.</p>
          </div>
        ) : (
          <div className="p-4 flex flex-col gap-4">
            {jobs.map(job => (
              <div key={job.jobId} className="border border-[#e8edeb] rounded-xl bg-white overflow-hidden fade-in">
                {/* Job header */}
                <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#e8edeb] bg-[#f5f7f6]">
                  <FileText size={14} color="#5a6b65" className="flex-shrink-0" />
                  <span className="text-xs font-medium text-[#111815] flex-1 truncate">{job.filename}</span>
                  <StatusBadge status={job.status} />
                  <button
                    onClick={() => setJobs(prev => prev.filter(j => j.jobId !== job.jobId))}
                    className="text-[#9aaba5] hover:text-[#c0392b] transition-colors"
                  >
                    <X size={13} />
                  </button>
                </div>

                {/* Pending / processing state */}
                {(job.status === 'pending' || job.status === 'processing') && (
                  <div className="px-4 py-6 flex items-center justify-center gap-2 text-xs text-[#5a6b65]">
                    <Loader size={14} className="spin" />
                    Analysing document…
                  </div>
                )}

                {/* Failed state */}
                {job.status === 'failed' && (
                  <div className="px-4 py-4 text-xs text-[#c0392b] flex items-center gap-2">
                    <AlertCircle size={14} />
                    {job.error || 'Processing failed'}
                  </div>
                )}

                {/* Completed — results table */}
                {job.status === 'completed' && job.result && (
                  <div className="overflow-x-auto">
                    {/* Summary row */}
                    <div className="px-4 py-3 flex items-center gap-4 text-xs border-b border-[#e8edeb] bg-[#e8f5f0]/40">
                      <span>
                        <span className="text-[#9aaba5]">Type: </span>
                        <span className="font-medium text-[#0F6E56] capitalize">
                          {job.result.documentType.replace(/_/g, ' ')}
                        </span>
                      </span>
                      <span>
                        <span className="text-[#9aaba5]">Confidence: </span>
                        <span className="font-medium text-[#111815]">{job.result.confidence}%</span>
                      </span>
                      {job.result.source && (
                        <span>
                          <span className="text-[#9aaba5]">Source: </span>
                          <span className="font-medium text-[#111815] capitalize">{job.result.source}</span>
                        </span>
                      )}
                    </div>

                    {/* Extracted data table */}
                    {Object.keys(job.result.extractedData).length > 0 ? (
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-[#f5f7f6] border-b border-[#e8edeb]">
                            <th className="text-left px-4 py-2 font-medium text-[#5a6b65] w-2/5">Field</th>
                            <th className="text-left px-4 py-2 font-medium text-[#5a6b65]">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {flattenData(job.result.extractedData).map(({ key, value }, i) => (
                            <tr
                              key={key}
                              className={`border-b border-[#f0f4f2] ${i % 2 === 0 ? 'bg-white' : 'bg-[#f9fbfa]'}`}
                            >
                              <td className="px-4 py-2 text-[#5a6b65] font-mono-dm capitalize">
                                {key.replace(/_/g, ' ')}
                              </td>
                              <td className="px-4 py-2 text-[#111815] font-mono-dm break-words">{value}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="px-4 py-3 text-xs text-[#9aaba5]">No structured fields extracted.</p>
                    )}

                    {/* Raw text toggle */}
                    {job.result.rawText && (
                      <details className="border-t border-[#e8edeb]">
                        <summary className="px-4 py-2.5 text-xs text-[#5a6b65] cursor-pointer hover:bg-[#f5f7f6] list-none flex items-center gap-1.5">
                          <ChevronIcon />
                          Raw extracted text
                        </summary>
                        <pre className="px-4 pb-4 text-[11px] text-[#5a6b65] whitespace-pre-wrap font-mono-dm leading-relaxed max-h-48 overflow-y-auto custom-scroll">
                          {job.result.rawText}
                        </pre>
                      </details>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ChevronIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
      <path d="M2.5 3.5L5 6l2.5-2.5" stroke="#9aaba5" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  );
}
