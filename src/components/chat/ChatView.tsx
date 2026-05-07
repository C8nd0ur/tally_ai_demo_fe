import { useState, useRef, useCallback, useEffect } from 'react';
import { Send, ThumbsUp, ThumbsDown } from 'lucide-react';
import { fetchStream, submitFeedback } from '../../lib/api';
import { useTypewriter } from '../../hooks/useTypewriter';

interface Message {
  id: string;
  role: 'user' | 'bot';
  text: string;
  streaming?: boolean;
  interactionId?: number;
  feedback?: 'positive' | 'negative';
}

const CHIPS = [
  'What is accounting?',
  'How does VAT work in Nigeria?',
  'What is double-entry bookkeeping?',
  'How do I record payroll?',
];

export default function ChatView() {
  const [messages,   setMessages]   = useState<Message[]>([]);
  const [input,      setInput]      = useState('');
  const [streaming,  setStreaming]  = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef    = useRef<HTMLTextAreaElement>(null);
  const botIdRef       = useRef('');

  const scrollBottom = () =>
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  const updateBotText = useCallback((text: string) => {
    setMessages(prev =>
      prev.map(m => m.id === botIdRef.current ? { ...m, text } : m)
    );
    scrollBottom();
  }, []);

  const { push, finish, reset } = useTypewriter(updateBotText);

  const send = useCallback(async (question: string) => {
    if (!question.trim() || streaming) return;
    setInput('');

    const userId = `msg-${Date.now()}`;
    const botId  = `bot-${Date.now()}`;
    botIdRef.current = botId;

    setMessages(prev => [
      ...prev,
      { id: userId, role: 'user', text: question },
      { id: botId,  role: 'bot',  text: '', streaming: true },
    ]);
    setStreaming(true);
    reset();
    scrollBottom();

    let interactionId = -1;

    try {
      const res = await fetchStream(question);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && res.body) {
        const reader  = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop()!;

          for (const line of lines) {
            if (line.startsWith('event: ')) {
              currentEvent = line.slice(7).trim();
              continue;
            }
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (!raw) continue;

            if (currentEvent === 'content_block_delta') {
              try {
                const p = JSON.parse(raw);
                const token = p?.delta?.text;
                if (token) push(token);
              } catch { /* ignore */ }
            }
            if (currentEvent === 'message_stop') {
              try {
                const p = JSON.parse(raw);
                if (p?.interaction_id != null) interactionId = p.interaction_id;
              } catch { /* ignore */ }
            }
          }
        }
      } else {
        const data = await res.json();
        push(data?.data?.response || data?.response || JSON.stringify(data));
        if (data?.data?.interaction_id != null) interactionId = data.data.interaction_id;
      }

      await finish();
    } catch (err) {
      await finish();
      setMessages(prev =>
        prev.map(m =>
          m.id === botId
            ? { ...m, text: m.text || 'Failed to reach the server. Make sure the API is running.' }
            : m
        )
      );
    } finally {
      setMessages(prev =>
        prev.map(m =>
          m.id === botId ? { ...m, streaming: false, interactionId } : m
        )
      );
      setStreaming(false);
      textareaRef.current?.focus();
    }
  }, [streaming, push, finish, reset]);

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  const autoResize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  };

  const onFeedback = async (msg: Message, sentiment: 'positive' | 'negative') => {
    if (!msg.interactionId || msg.interactionId < 0 || msg.feedback) return;
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, feedback: sentiment } : m));
    try { await submitFeedback(msg.interactionId, sentiment); } catch { /* ignore */ }
  };

  useEffect(() => { scrollBottom(); }, [messages.length]);

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto custom-scroll px-4 py-5 flex flex-col gap-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center flex-1 gap-3 text-[#5a6b65] text-sm text-center px-6 fade-in">
            <div className="w-10 h-10 rounded-full bg-[#E1F5EE] flex items-center justify-center">
              <svg viewBox="0 0 20 20" fill="none" className="w-5 h-5">
                <path d="M10 2a8 8 0 100 16A8 8 0 0010 2z" stroke="#0F6E56" strokeWidth="1.2"/>
                <path d="M10 7v3l2 2" stroke="#0F6E56" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
            </div>
            <p>Ask me about accounting, Digit-Tally, or Nigerian tax law.</p>
            <div className="flex flex-wrap gap-2 justify-center mt-1">
              {CHIPS.map(c => (
                <button
                  key={c}
                  onClick={() => send(c)}
                  className="text-xs px-3 py-1.5 rounded-full border border-[#d4deda] text-[#5a6b65] hover:bg-[#f5f7f6] hover:text-[#111815] transition-colors"
                >
                  {c}
                </button>
              ))}
            </div>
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
                  ? 'bg-[#0F6E56] text-[#E1F5EE] rounded-2xl rounded-br-sm'
                  : 'bg-[#f5f7f6] border border-[#e8edeb] rounded-sm rounded-tr-2xl rounded-br-2xl rounded-bl-2xl font-mono-dm text-[12.5px] whitespace-pre-wrap text-[#111815]'
              }`}
            >
              {msg.text}
              {msg.streaming && msg.role === 'bot' && (
                <span className="inline-block w-0.5 h-3.5 bg-[#0F6E56] ml-0.5 align-middle cursor-blink" />
              )}
            </div>

            {/* Feedback buttons for bot messages */}
            {msg.role === 'bot' && !msg.streaming && msg.interactionId && msg.interactionId > 0 && (
              <div className="flex gap-1 mt-0.5 px-1">
                <button
                  onClick={() => onFeedback(msg, 'positive')}
                  className={`p-1 rounded transition-colors ${
                    msg.feedback === 'positive'
                      ? 'text-[#1D9E75]'
                      : 'text-[#9aaba5] hover:text-[#1D9E75]'
                  }`}
                  title="Helpful"
                >
                  <ThumbsUp size={12} />
                </button>
                <button
                  onClick={() => onFeedback(msg, 'negative')}
                  className={`p-1 rounded transition-colors ${
                    msg.feedback === 'negative'
                      ? 'text-[#c0392b]'
                      : 'text-[#9aaba5] hover:text-[#c0392b]'
                  }`}
                  title="Not helpful"
                >
                  <ThumbsDown size={12} />
                </button>
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <div className="flex items-end gap-2 px-4 py-3 border-t border-[#e8edeb] bg-white flex-shrink-0">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => { setInput(e.target.value); autoResize(e.target); }}
          onKeyDown={handleKey}
          placeholder="Ask about accounting, invoices, payroll…"
          rows={1}
          disabled={streaming}
          className="flex-1 resize-none border border-[#d4deda] rounded-xl px-3 py-2.5 text-sm font-['Sora',sans-serif] bg-[#f5f7f6] text-[#111815] outline-none min-h-[38px] max-h-[120px] overflow-y-auto transition-colors focus:border-[#1D9E75] placeholder-[#9aaba5] disabled:opacity-50 disabled:cursor-not-allowed"
        />
        <button
          onClick={() => send(input)}
          disabled={streaming || !input.trim()}
          className="w-9 h-9 rounded-full bg-[#1D9E75] flex items-center justify-center flex-shrink-0 transition-colors hover:bg-[#0F6E56] disabled:bg-[#d4deda] disabled:cursor-not-allowed"
        >
          <Send size={14} color="white" />
        </button>
      </div>
    </div>
  );
}
