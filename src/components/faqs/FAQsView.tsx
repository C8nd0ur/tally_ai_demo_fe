import { useEffect, useState } from 'react';
import { ChevronDown, HelpCircle, Loader } from 'lucide-react';
import { fetchFAQs } from '../../lib/api';

interface FAQ { id: number; question: string; answer: string; }

export default function FAQsView() {
  const [faqs,    setFaqs]    = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [open,    setOpen]    = useState<number | null>(null);

  useEffect(() => {
    fetchFAQs()
      .then(setFaqs)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex-1 flex items-center justify-center gap-2 text-[#5a6b65] text-sm">
      <Loader size={16} className="spin" />
      Loading FAQs…
    </div>
  );

  if (error) return (
    <div className="flex-1 flex items-center justify-center text-[#c0392b] text-sm px-6 text-center">
      Failed to load FAQs: {error}
    </div>
  );

  if (!faqs.length) return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[#5a6b65] text-sm">
      <HelpCircle size={32} color="#d4deda" />
      No FAQs available yet.
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto custom-scroll px-4 py-5 flex flex-col gap-2">
      <p className="text-xs text-[#9aaba5] mb-1">
        {faqs.length} frequently asked question{faqs.length !== 1 ? 's' : ''}
      </p>
      {faqs.map(faq => (
        <div
          key={faq.id}
          className="border border-[#e8edeb] rounded-xl overflow-hidden bg-white fade-in"
        >
          <button
            onClick={() => setOpen(open === faq.id ? null : faq.id)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#f5f7f6] transition-colors"
          >
            <span className="text-sm font-medium text-[#111815] leading-snug">{faq.question}</span>
            <ChevronDown
              size={15}
              className={`flex-shrink-0 text-[#9aaba5] transition-transform ${open === faq.id ? 'rotate-180' : ''}`}
            />
          </button>
          {open === faq.id && (
            <div className="px-4 pb-4 text-sm text-[#5a6b65] leading-relaxed border-t border-[#e8edeb] pt-3 font-mono-dm text-[12.5px] whitespace-pre-wrap fade-in">
              {faq.answer}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
