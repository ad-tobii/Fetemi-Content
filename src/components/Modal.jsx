import React from 'react';
import { X } from 'lucide-react';

export const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border-subtle)] rounded-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)] w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-6 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-secondary)]">
          <h2 className="text-2xl font-display text-white">{title}</h2>
          <button onClick={onClose} className="text-[var(--color-text-secondary)] hover:text-white transition-colors bg-[var(--color-bg-tertiary)] p-2 rounded-full hover:bg-[#3f3f46]">
            <X size={18} />
          </button>
        </div>
        <div className="p-8">
          {children}
        </div>
      </div>
    </div>
  );
};
