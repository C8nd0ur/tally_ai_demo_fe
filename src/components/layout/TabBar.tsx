import { MessageSquare, Mic, HelpCircle, ScanLine } from 'lucide-react';

export type Tab = 'chat' | 'voice' | 'faqs' | 'scan';

const TABS: { id: Tab; label: string; Icon: React.ElementType }[] = [
  { id: 'chat',  label: 'Chat',      Icon: MessageSquare },
  { id: 'voice', label: 'Voice',     Icon: Mic },
  { id: 'faqs',  label: 'FAQs',      Icon: HelpCircle },
  { id: 'scan',  label: 'Scan Docs', Icon: ScanLine },
];

interface Props {
  active: Tab;
  onChange: (t: Tab) => void;
}

export default function TabBar({ active, onChange }: Props) {
  return (
    <div className="flex border-b border-[#e8edeb] bg-[#f5f7f6] flex-shrink-0">
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`flex items-center gap-1.5 px-4 py-3 text-xs font-medium transition-colors border-b-2 ${
            active === id
              ? 'border-[#1D9E75] text-[#0F6E56] bg-white'
              : 'border-transparent text-[#5a6b65] hover:text-[#111815] hover:bg-[#edf1ef]'
          }`}
        >
          <Icon size={14} />
          {label}
        </button>
      ))}
    </div>
  );
}
