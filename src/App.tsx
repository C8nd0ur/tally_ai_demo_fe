import { useState } from 'react';
import { LogOut } from 'lucide-react';
import TabBar, { type Tab } from './components/layout/TabBar';
import ChatView  from './components/chat/ChatView';
import VoiceView from './components/voice/VoiceView';
import FAQsView  from './components/faqs/FAQsView';
import ScanView  from './components/scan/ScanView';
import SignInView from './components/auth/SignInView';
import { getToken, clearToken } from './lib/auth';

export default function App() {
  const [tab,     setTab]     = useState<Tab>('chat');
  const [authed,  setAuthed]  = useState(() => !!getToken());

  const handleSignIn = () => setAuthed(true);

  const handleSignOut = () => {
    clearToken();
    setAuthed(false);
  };

  if (!authed) {
    return <SignInView onSuccess={handleSignIn} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-6 bg-[#f0f4f2]">
      <div className="w-full max-w-2xl bg-white border border-[#e8edeb] rounded-2xl overflow-hidden flex flex-col shadow-sm" style={{ height: 'min(640px, calc(100vh - 48px))' }}>

        {/* Topbar */}
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[#e8edeb] bg-[#f5f7f6] flex-shrink-0">
          <div className="w-8 h-8 rounded-full bg-[#1D9E75] flex items-center justify-center flex-shrink-0">
            <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
              <path d="M3 8h10M8 3l5 5-5 5" stroke="#E1F5EE" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div className="flex-1">
            <div className="text-sm font-medium text-[#111815]">Digit-Tally AI</div>
            <div className="text-[11px] text-[#5a6b65]">Accounting · Finance · Nigeria Tax</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#1D9E75]">
              <span className="w-2 h-2 rounded-full bg-[#1D9E75]" />
              Online
            </div>
            <button
              onClick={handleSignOut}
              title="Sign out"
              className="p-1.5 rounded-lg text-[#9aaba5] hover:text-[#c0392b] hover:bg-[#fff0f0] transition-colors"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <TabBar active={tab} onChange={setTab} />

        {/* View */}
        <div className="flex-1 flex flex-col min-h-0">
          {tab === 'chat'  && <ChatView />}
          {tab === 'voice' && <VoiceView />}
          {tab === 'faqs'  && <FAQsView />}
          {tab === 'scan'  && <ScanView />}
        </div>
      </div>
    </div>
  );
}
