import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Newspaper } from 'lucide-react';
import { useStore } from '../store/useStore';
import { ToastContainer } from './Toast';

const Layout = ({ children }) => {
  const location = useLocation();
  const isProcessing = useStore(state => state.isProcessing);
  
  return (
    <div className="min-h-screen flex flex-col pt-16">
      {/* Top Loading Indicator for fake API calls */}
      {isProcessing && (
        <div className="fixed top-0 left-0 right-0 h-1 bg-[var(--color-bg-tertiary)] z-[60]">
          <div className="h-full bg-white/80 animate-[pulse_1s_ease-in-out_infinite]" style={{ width: '40%', animationDuration: '1s', transformOrigin: 'left', animation: 'indeterminate 1.5s infinite linear' }} />
          <style>{`
            @keyframes indeterminate {
              0% { transform: translateX(-100%) scaleX(0.2); }
              50% { transform: translateX(0) scaleX(0.5); }
              100% { transform: translateX(200%) scaleX(0.2); }
            }
          `}</style>
        </div>
      )}

      <header className="fixed top-0 inset-x-0 h-16 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-primary)]/80 backdrop-blur-md z-50 flex items-center px-6">
        <Link to="/" className="flex items-center gap-2 text-[var(--color-text-primary)] hover:text-white transition-colors">
          <Newspaper size={20} className="text-white/80" />
          <span className="font-display text-2xl font-medium tracking-wide translate-y-[2px]">Fetemi Content Automation</span>
        </Link>
        <div className="ml-auto flex items-center gap-6">
          <Link to="/" className={`text-sm tracking-wide transition-colors ${location.pathname === '/' ? 'text-white' : 'text-[var(--color-text-secondary)] hover:text-white'}`}>
            Campaigns
          </Link>
          <Link to="/new" className={`text-sm tracking-wide transition-colors ${location.pathname === '/new' ? 'text-white' : 'text-[var(--color-text-secondary)] hover:text-white'}`}>
            New Campaign
          </Link>
        </div>
      </header>
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12">
        {children}
      </main>
      <ToastContainer />
    </div>
  );
};

export default Layout;
