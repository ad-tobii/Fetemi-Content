import React from 'react';
import { useStore } from '../store/useStore';
import { CheckCircle2 } from 'lucide-react';

export const ToastContainer = () => {
  const toasts = useStore(state => state.toasts);
  
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-3 pointer-events-none">
      {toasts.map(toast => (
        <div key={toast.id} className="animate-in slide-in-from-bottom-5 fade-in duration-300 pointer-events-auto flex items-center gap-3 bg-[#111113] text-white border border-[#27272a] shadow-[0_10px_40px_-5px_rgba(0,0,0,0.8)] rounded-full px-5 py-3 min-w-[280px]">
          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
          <p className="text-[13px] tracking-wide font-medium font-sans text-white">{toast.message}</p>
        </div>
      ))}
    </div>
  );
};
