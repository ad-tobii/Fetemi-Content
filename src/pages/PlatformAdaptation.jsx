import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Mail, Wand2 } from 'lucide-react';

const TwitterIcon = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

const LinkedinIcon = ({ size, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
);

export default function PlatformPostsPage() {
  const { id, articleId } = useParams();
  const navigate = useNavigate();
  const { fetchPlatformContent, platformData, isProcessing, generateAdaptations } = useStore();
  
  useEffect(() => {
    fetchPlatformContent(articleId);
  }, [articleId, fetchPlatformContent]);

  if (!platformData) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center animate-in fade-in">
        <div className="w-20 h-20 bg-[var(--color-bg-tertiary)] rounded-full flex items-center justify-center mb-8 border border-[var(--color-border-subtle)] shadow-[0_0_40px_rgba(170,59,255,0.15)]">
           <Wand2 size={28} className="text-[#aa3bff]" />
        </div>
        <h2 className="text-4xl font-display text-white mb-4 tracking-tight">Loading Output...</h2>
        <p className="text-[var(--color-text-secondary)] max-w-lg mx-auto mb-10 font-light text-[16px] leading-relaxed">
          Retrieving adapted platform concepts. Please wait.
        </p>
      </div>
    );
  }

  const platforms = [
    { 
      id: 'twitter', 
      name: 'X (Twitter)', 
      icon: TwitterIcon, 
      colorClass: 'bg-gradient-to-b from-[#141414] to-[#050505]',
      shadowClass: 'shadow-[0_20px_40px_-15px_rgba(255,255,255,0.05)] hover:shadow-[0_25px_50px_-15px_rgba(255,255,255,0.1)]',
      borderClass: 'border-[#27272a]',
      iconColor: 'text-white'
    },
    { 
      id: 'linkedin', 
      name: 'LinkedIn', 
      icon: LinkedinIcon, 
      colorClass: 'bg-gradient-to-b from-[#0b1f3c] to-[#051021]',
      shadowClass: 'shadow-[0_20px_40px_-15px_rgba(10,102,194,0.15)] hover:shadow-[0_25px_50px_-15px_rgba(10,102,194,0.3)]',
      borderClass: 'border-[#1e3a8a]',
      iconColor: 'text-[#0A66C2]'
    },
    { 
      id: 'newsletter', 
      name: 'Email Newsletter', 
      icon: Mail, 
      colorClass: 'bg-gradient-to-b from-[#132c21] to-[#07140f]',
      shadowClass: 'shadow-[0_20px_40px_-15px_rgba(16,185,129,0.15)] hover:shadow-[0_25px_50px_-15px_rgba(16,185,129,0.3)]',
      borderClass: 'border-[#065f46]',
      iconColor: 'text-[#10b981]'
    },
  ];

  return (
    <div className="animate-in fade-in max-w-5xl mx-auto pb-24">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-16 gap-6 pb-6 border-b border-[var(--color-border-subtle)]">
        <div>
           <h1 className="text-4xl md:text-5xl font-display text-white mb-3">Platform Adaptations</h1>
           <h2 className="text-[15px] text-[#a1a1aa] font-light tracking-wide">Select a generated platform post to review and edit.</h2>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        {platforms.map(plat => {
          return (
            <div key={plat.id}
              onClick={() => navigate(`/campaign/${id}/adapt/${articleId}/${plat.id}`)}
              className={`group relative h-[420px] rounded-[2rem] cursor-pointer flex flex-col items-center justify-center border transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] hover:-translate-y-3 ${plat.colorClass} ${plat.shadowClass} ${plat.borderClass}`}
            >
              {/* Inner ambient glow on hover */}
              <div className="absolute inset-0 rounded-[2rem] opacity-0 group-hover:opacity-100 transition-opacity duration-700 bg-gradient-to-t from-white/5 to-transparent pointer-events-none" />
              
              <div className="relative z-20 flex flex-col items-center justify-center transform transition-transform duration-500 group-hover:scale-110">
                <plat.icon size={80} className={`${plat.iconColor} drop-shadow-xl mb-8`} />
                <h3 className="font-display tracking-tight text-3xl text-white group-hover:text-[#fafafa] transition-colors">
                  {plat.name}
                </h3>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
