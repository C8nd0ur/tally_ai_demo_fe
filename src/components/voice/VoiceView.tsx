import { useState, useRef, useCallback } from 'react';
import { Mic, Square } from 'lucide-react';
import { uploadVoice, fetchStream } from '../../lib/api';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useTypewriter } from '../../hooks/useTypewriter';

type MicState = 'idle' | 'recording' | 'processing';

interface Message {
  id: string;
  role: 'user' | 'bot';
  text: string;
  isVoice?: boolean;
  streaming?: boolean;
}

export default function VoiceView() {
  const [messages,  setMessages]  = useState<Message[]>([]);
  const [micState,  setMicState]  = useState<MicState>('idle');
  const [streaming, setStreaming] = useState(false);
  const [error,     setError]     = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef     = useRef<MediaStream | null>(null);
  const audioChunksRef   = useRef<Blob[]>([]);
  const botIdRef         = useRef('');
  const messagesEndRef   = useRef<HTMLDivElement>(null);

  const scrollBottom = () =>
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  const showError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(''), 4000);
  };

  const updateBotText = useCallback((text: string) => {
    setMessages(prev =>
      prev.map(m => m.id === botIdRef.current ? { ...m, text } : m)
    );
    scrollBottom();
  }, []);

  const { push, finish, reset } = useTypewriter(updateBotText);

  const sendText = useCallback(async (question: string, voiceLabel: string) => {
    const botId = `bot-${Date.now()}`;
    botIdRef.current = botId;

    setMessages(prev => [
      ...prev,
      { id: `usr-${Date.now()}`, role: 'user', text: voiceLabel, isVoice: true },
      { id: botId, role: 'bot', text: '', streaming: true },
    ]);
    setStreaming(true);
    reset();
    scrollBottom();

    try {
      const res = await fetchStream(question);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream') && res.body) {
        const reader  = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '', currentEvent = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop()!;

          for (const line of lines) {
            if (line.startsWith('event: ')) { currentEvent = line.slice(7).trim(); continue; }
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (!raw || currentEvent !== 'content_block_delta') continue;
            try {
              const p = JSON.parse(raw);
              if (p?.delta?.text) push(p.delta.text);
            } catch { /* ignore */ }
          }
        }
      } else {
        const data = await res.json();
        push(data?.data?.response || data?.response || '');
      }
      await finish();
    } catch (err) {
      await finish();
      setMessages(prev =>
        prev.map(m => m.id === botId
          ? { ...m, text: m.text || 'Could not reach the server.' }
          : m
        )
      );
    } finally {
      setMessages(prev =>
        prev.map(m => m.id === botId ? { ...m, streaming: false } : m)
      );
      setStreaming(false);
    }
  }, [push, finish, reset]);

  // WebSocket: receive STT result
  useWebSocket(useCallback((data) => {
    if (data.type === 'stt_complete' && typeof data.data === 'object') {
      const transcription = (data.data as { transcription?: string }).transcription || '';
      if (transcription) sendText(transcription, transcription);
    }
    if (data.type === 'job_failed') showError('Voice transcription failed');
  }, [sendText]));

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showError('Microphone not available. Serve over HTTP.');
      return;
    }
    try {
      micStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']
        .find(t => MediaRecorder.isTypeSupported(t)) || '';
      const mr = new MediaRecorder(micStreamRef.current, mimeType ? { mimeType } : {});
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = sendVoice;
      mr.start(200);
      setMicState('recording');
    } catch (err: unknown) {
      showError('Microphone error: ' + (err instanceof Error ? err.message : 'unknown'));
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    micStreamRef.current?.getTracks().forEach(t => t.stop());
    micStreamRef.current = null;
    setMicState('processing');
  };

  const sendVoice = async () => {
    const chunks = audioChunksRef.current;
    if (!chunks.length) { setMicState('idle'); return; }
    const mimeType = chunks[0].type || 'audio/webm';
    const ext      = mimeType.includes('ogg') ? 'ogg' : 'webm';
    const blob     = new Blob(chunks, { type: mimeType });

    try {
      await uploadVoice(blob, ext);
      // Response arrives via WebSocket stt_complete event
    } catch (err: unknown) {
      showError('Upload failed: ' + (err instanceof Error ? err.message : 'unknown'));
    } finally {
      setMicState('idle');
    }
  };

  const toggleRecording = () => {
    if (micState === 'recording') stopRecording();
    else if (micState === 'idle' && !streaming) startRecording();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto custom-scroll px-4 py-5 flex flex-col gap-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center flex-1 gap-3 text-[#5a6b65] text-sm text-center px-6 fade-in">
            <div className="w-12 h-12 rounded-full bg-[#E1F5EE] flex items-center justify-center">
              <Mic size={22} color="#0F6E56" />
            </div>
            <p className="font-medium text-[#111815]">Voice Assistant</p>
            <p className="text-xs max-w-xs">Press the mic button below to record your question. Your voice will be transcribed and answered automatically.</p>
          </div>
        )}

        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex flex-col gap-1 max-w-[88%] fade-in ${
              msg.role === 'user' ? 'self-end items-end' : 'self-start items-start'
            }`}
          >
            <div
              className={`px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#0F6E56] text-[#E1F5EE] rounded-2xl rounded-br-sm flex items-center gap-2'
                  : 'bg-[#f5f7f6] border border-[#e8edeb] rounded-sm rounded-tr-2xl rounded-br-2xl rounded-bl-2xl font-mono-dm text-[12.5px] whitespace-pre-wrap text-[#111815]'
              }`}
            >
              {msg.role === 'user' && msg.isVoice && (
                <span className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <Mic size={11} color="#E1F5EE" />
                </span>
              )}
              {msg.text}
              {msg.streaming && msg.role === 'bot' && (
                <span className="inline-block w-0.5 h-3.5 bg-[#0F6E56] ml-0.5 align-middle cursor-blink" />
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Error bar */}
      {error && (
        <div className="text-xs text-[#c0392b] bg-[#fff0f0] border-t border-[#f5c6c2] px-4 py-2">
          {error}
        </div>
      )}

      {/* Mic control bar */}
      <div className="flex items-center justify-center gap-4 px-4 py-5 border-t border-[#e8edeb] bg-white flex-shrink-0">
        {micState === 'processing' ? (
          <div className="flex flex-col items-center gap-2 text-[#5a6b65] text-xs">
            <div className="w-14 h-14 rounded-full bg-[#e8f5f0] border border-[#1D9E75] flex items-center justify-center relative">
              <div className="absolute inset-[-3px] rounded-full border-2 border-t-[#1D9E75] border-[#e8f5f0] spin" />
              <Mic size={20} color="#1D9E75" />
            </div>
            <span>Transcribing…</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={toggleRecording}
              disabled={streaming}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                micState === 'recording'
                  ? 'bg-[#fde8e8] border-2 border-[#e53e3e] mic-recording'
                  : 'bg-[#f5f7f6] border border-[#d4deda] hover:bg-[#E1F5EE] hover:border-[#1D9E75]'
              }`}
            >
              {micState === 'recording'
                ? <Square size={18} fill="#e53e3e" color="#e53e3e" />
                : <Mic size={20} color="#5a6b65" />
              }
            </button>
            <span className="text-xs text-[#5a6b65]">
              {micState === 'recording' ? 'Tap to stop' : 'Tap to record'}
            </span>
          </div>
        )}

        {streaming && (
          <div className="flex items-center gap-1.5 text-xs text-[#1D9E75]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1D9E75] pulse-dot" />
            Responding…
          </div>
        )}
      </div>
    </div>
  );
}
