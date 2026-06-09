import { getToken } from './auth';

export const BASE = 'https://stgnexus.digit-tally.io/api/v1/tally';
export const API_KEY = 'dgt-anon-eyuwyiwuiwi';

export const SESSION_ID = 'sess-' + Math.random().toString(36).slice(2, 10);

export const headers = (extra: Record<string, string> = {}) => {
  const token = getToken();
  return {
    'x-api-access-key': API_KEY,
    'X-Session-Id': SESSION_ID,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};

// ── Chatbot ──────────────────────────────────────────────────────────────────

export async function fetchStream(question: string): Promise<Response> {
  return fetch(`${BASE}/ask`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ question }),
  });
}

export async function fetchFAQs() {
  const r = await fetch(`${BASE}/faqs`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const json = await r.json();
  return json.data as { id: number; question: string; answer: string }[];
}

export async function submitFeedback(interactionId: number, sentiment: 'positive' | 'negative' | 'neutral', text?: string) {
  const r = await fetch(`${BASE}/feedback`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ interaction_id: interactionId, sentiment, text }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

// ── Voice ────────────────────────────────────────────────────────────────────

export async function uploadVoice(blob: Blob, ext: string) {
  const fd = new FormData();
  fd.append('audio', blob, `voice.${ext}`);
  const r = await fetch(`${BASE}/voice`, {
    method: 'POST',
    headers: headers(),
    body: fd,
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const json = await r.json();
  return json.data as { job_id: string; session_id: string; status: string };
}

// ── OCR ──────────────────────────────────────────────────────────────────────

export async function scanDocument(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const r = await fetch(`${BASE}/scan`, {
    method: 'POST',
    headers: headers(),
    body: fd,
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const json = await r.json();
  return json.data as { job_id: string; session_id: string; status: string; message: string };
}

export interface OcrJobResponse {
  job_id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  result_payload?: {
    extraction?: {
      text: string;
      source: string;
      confidence: number;
      pages?: number;
    };
    structured?: {
      document_type: string;
      /** Python backend uses `data` for extracted fields */
      data?: Record<string, unknown>;
      confidence?: number;
      raw_text?: string;
    };
  };
  error_message?: string | null;
}

export async function getJobStatus(jobId: string): Promise<OcrJobResponse> {
  const r = await fetch(`${BASE}/jobs/${jobId}`, { headers: headers() });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const json = await r.json();
  return json.data as OcrJobResponse;
}
