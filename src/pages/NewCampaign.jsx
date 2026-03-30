import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Button } from '../components/Button';
import { FileText, Link as LinkIcon, Plus, X, Image as ImageIcon, Sparkles, AlertCircle, Loader2, XCircle, AlertTriangle } from 'lucide-react';

async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export default function NewCampaign() {
  const navigate = useNavigate();
  const { checkDuplicateCampaign, checkRunError, submitCampaignToN8n, fetchArticles } = useStore();

  const [inputType, setInputType] = useState('url'); 
  const [url, setUrl] = useState('');
  const [idea, setIdea] = useState('');
  const [angles, setAngles] = useState(['']);
  const [imageOpt, setImageOpt] = useState('generate');
  const [imageInstr, setImageInstr] = useState('');

  // 'idle', 'hashing', 'submitting', 'polling', 'fatal', 'timeout', 'duplicate_prompt'
  const [phase, setPhase] = useState('idle');
  const [duplicateData, setDuplicateData] = useState(null);
  const [pollCount, setPollCount] = useState(0);
  const [warningMessage, setWarningMessage] = useState('');
  const [fatalMessage, setFatalMessage] = useState('');
  
  const pollIntervalRef = useRef(null);

  const cleanupPolling = () => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
  };

  useEffect(() => {
    return cleanupPolling;
  }, []);

  const addAngle = () => setAngles([...angles, '']);
  const updateAngle = (index, val) => {
    const newAngles = [...angles];
    newAngles[index] = val;
    setAngles(newAngles);
  };
  const removeAngle = (index) => setAngles(angles.filter((_, i) => i !== index));

  const startPolling = (hashHex, runId) => {
    setPhase('polling');
    setPollCount(0);
    setWarningMessage('');
    
    let currentPolls = 0;
    const MAX_POLLS = 18;

    pollIntervalRef.current = setInterval(async () => {
      currentPolls += 1;
      setPollCount(currentPolls);

      const [dupCheck, errorCheck] = await Promise.all([
        checkDuplicateCampaign(hashHex),
        checkRunError(runId)
      ]);

      if (errorCheck.hasError && errorCheck.severity === 'Fatal') {
        cleanupPolling();
        setFatalMessage(errorCheck.summary);
        setPhase('fatal');
        return;
      }

      if (errorCheck.hasError && errorCheck.severity === 'Warning') {
        setWarningMessage(errorCheck.summary);
      }

      if (dupCheck.isDuplicate) {
        cleanupPolling();
        await fetchArticles(dupCheck.campaignId);
        navigate(`/campaign/${dupCheck.campaignId}`);
        return;
      }

      if (currentPolls >= MAX_POLLS) {
        cleanupPolling();
        setPhase('timeout');
      }
    }, 10000);
  };

  const proceedWithPayload = async (hashHex) => {
    setPhase('submitting');
    const runId = `run_${Date.now()}`;

    const payload = {
      [inputType === 'url' ? 'url' : 'idea']: inputType === 'url' ? url : idea,
      angles: angles.filter(a => a.trim() !== ''),
      generate_image: imageOpt === 'generate',
      image_instructions: imageInstr || "",
      input_type: inputType === 'url' ? 'url' : 'text',
      campaign_hash: hashHex,
      run_id: runId
    };

    const success = await submitCampaignToN8n(payload);
    
    if (success) {
      startPolling(hashHex, runId);
    } else {
      setPhase('idle');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPhase('hashing');

    const inputString = inputType === 'url' ? url : idea;
    const stripped = inputString.replace(/[^a-zA-Z0-9\s]/g, '').toLowerCase();
    const hashHex = await sha256(stripped);

    const dupCheck = await checkDuplicateCampaign(hashHex);

    if (dupCheck.isDuplicate) {
      setDuplicateData({ name: dupCheck.campaignName, hash: hashHex });
      setPhase('duplicate_prompt');
    } else {
      await proceedWithPayload(hashHex);
    }
  };

  const isFormValid = inputType === 'url' ? url.trim() !== '' : idea.trim() !== '';

  return (
    <div className="animate-in fade-in duration-500 max-w-3xl mx-auto relative isolate">
      
      {/* FULL SCREEN OVERLAYS */}
      {phase === 'fatal' && (
        <div className="fixed inset-0 z-[100] bg-[#0a0a0b] flex flex-col items-center justify-center p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
           <XCircle size={64} className="text-red-500 mb-6 drop-shadow-[0_0_15px_rgba(239,68,68,0.5)]" />
           <h3 className="text-3xl font-display text-white mb-4">Pipeline Failure</h3>
           <p className="text-[#a1a1aa] text-lg max-w-lg mx-auto text-center mb-10 leading-relaxed font-medium">{fatalMessage}</p>
           <Button onClick={() => navigate('/')} className="px-10 py-5 rounded-2xl tracking-[0.2em] uppercase font-bold text-xs bg-white text-black hover:bg-[#e4e4e7] shadow-2xl">
             Return Home
           </Button>
        </div>
      )}

      {phase === 'timeout' && (
        <div className="fixed inset-0 z-[100] bg-[#0a0a0b] flex flex-col items-center justify-center p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
           <AlertCircle size={64} className="text-[#a1a1aa] mb-6 drop-shadow-lg" />
           <h3 className="text-3xl font-display text-white mb-4">Pipeline Timeout</h3>
           <p className="text-[#a1a1aa] text-lg max-w-lg mx-auto text-center mb-10 leading-relaxed font-medium">Something went wrong. We couldn't confirm your campaign was created over the network.</p>
           <Button onClick={() => navigate('/')} className="px-10 py-5 rounded-2xl tracking-[0.2em] uppercase font-bold text-xs bg-white text-black hover:bg-[#e4e4e7] shadow-2xl">
             Return Home
           </Button>
        </div>
      )}

      {(phase === 'hashing' || phase === 'submitting' || phase === 'polling') && (
        <div className="fixed inset-0 z-50 bg-[#0a0a0b]/90 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in px-6">
           <div className="w-16 h-16 rounded-full border border-[#aa3bff]/30 flex items-center justify-center mb-6 bg-[#aa3bff]/10">
             <Loader2 size={32} className="text-[#aa3bff] animate-spin" />
           </div>
           
           <h3 className="text-2xl font-display text-white mb-2 text-center">
             {phase === 'hashing' && "Analyzing payload..."}
             {phase === 'submitting' && "Sending your campaign to the automation pipeline…"}
             {phase === 'polling' && "Processing your campaign… checking for updates"}
           </h3>

           {phase === 'polling' && (
             <div className="flex gap-1.5 mt-2 mb-6">
               <div className="w-1.5 h-1.5 rounded-full bg-[#aa3bff] animate-bounce" style={{ animationDelay: '0ms' }} />
               <div className="w-1.5 h-1.5 rounded-full bg-[#aa3bff] animate-bounce" style={{ animationDelay: '150ms' }} />
               <div className="w-1.5 h-1.5 rounded-full bg-[#aa3bff] animate-bounce" style={{ animationDelay: '300ms' }} />
             </div>
           )}

           {phase === 'polling' && warningMessage && (
             <div className="mt-8 p-6 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-4 text-amber-500 max-w-xl animate-in fade-in slide-in-from-bottom-4 shadow-xl">
               <AlertTriangle size={24} className="mt-0.5 shrink-0" />
               <div>
                 <h4 className="font-bold tracking-widest uppercase text-[10px] mb-2 text-amber-500/80">Active Warning</h4>
                 <p className="text-sm font-medium opacity-90 leading-relaxed text-amber-100">{warningMessage}</p>
               </div>
             </div>
           )}
        </div>
      )}

      {/* Duplicate Prompt */}
      {phase === 'duplicate_prompt' && duplicateData && (
        <div className="fixed inset-0 z-50 bg-[#0a0a0b]/80 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in">
           <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border-subtle)] max-w-md w-full rounded-[24px] p-10 shadow-2xl flex flex-col items-center text-center scale-in-center">
              <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-full flex items-center justify-center mb-6 border border-amber-500/20 shadow-inner">
                <AlertCircle size={28} />
              </div>
              <h3 className="text-3xl font-display text-white mb-4 leading-tight">Our system has flagged this as a duplicate campaign</h3>
              <p className="text-[#a1a1aa] text-[15px] mb-8 leading-relaxed">
                Duplicate found: <strong className="text-white font-medium block mt-1">{duplicateData.name}</strong><br/>Do you still want to proceed and generate new variants?
              </p>
              <div className="flex w-full gap-4">
                 <Button variant="secondary" onClick={() => setPhase('idle')} className="flex-1 py-4 tracking-widest uppercase font-bold text-[11px] shadow-sm border-white/10 hover:bg-white/5 object-cover shrink-0">
                   Cancel
                 </Button>
                 <Button onClick={() => proceedWithPayload(duplicateData.hash)} className="flex-1 py-4 tracking-widest uppercase font-bold text-[11px] shadow-md bg-white text-black hover:bg-[#e4e4e7] shrink-0">
                   Proceed
                 </Button>
              </div>
           </div>
        </div>
      )}

      <div className="mb-12 pb-6 border-b border-[var(--color-border-subtle)] text-center">
        <h1 className="text-5xl md:text-6xl font-display text-white mb-4">New Campaign</h1>
        <h2 className="text-lg text-[var(--color-text-secondary)] font-light tracking-wide max-w-xl mx-auto">Provide raw context—a URL or unfiltered idea—and configure creative directives.</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-12">
        <section className="editorial-card rounded-[24px] p-8 md:p-10 shadow-lg">
          <h3 className="text-[12px] uppercase tracking-[0.2em] font-semibold text-[#a1a1aa] mb-6 flex items-center gap-2">
            <span className="w-6 h-px bg-[#3f3f46]"></span> 1. Source Material
          </h3>
          
          <div className="flex bg-[var(--color-bg-tertiary)] p-1.5 rounded-xl border border-[var(--color-border-subtle)] mb-8 max-w-sm">
            {[
              { id: 'url', label: 'Web URL', icon: LinkIcon },
              { id: 'idea', label: 'Raw Idea', icon: FileText }
            ].map(type => (
              <label key={type.id} className="flex-1 flex justify-center items-center gap-2 cursor-pointer text-[13px] font-medium text-white py-3 rounded-lg transition-all has-[:checked]:bg-[#3f3f46] has-[:checked]:shadow-md">
                <input type="radio" checked={inputType === type.id} onChange={() => setInputType(type.id)} className="sr-only" />
                <type.icon size={16} className={inputType === type.id ? "text-[#aa3bff]" : "text-[#a1a1aa]"} />
                {type.label}
              </label>
            ))}
          </div>

          <div className="animate-in slide-in-from-bottom-2 fade-in">
            {inputType === 'url' ? (
              <input
                type="url"
                required
                placeholder="https://example.com/source-material"
                value={url}
                onChange={e => setUrl(e.target.value)}
                className="w-full bg-[var(--color-bg-tertiary)] border border-[var(--color-border-subtle)] rounded-xl px-5 py-5 text-white focus:outline-none focus:border-[#aa3bff] transition-colors placeholder:text-[#52525b] text-[15px] shadow-inner"
              />
            ) : (
              <textarea
                required
                rows={5}
                placeholder="Brainstorm your core concept, thesis, or rough draft here..."
                value={idea}
                onChange={e => setIdea(e.target.value)}
                className="w-full bg-[var(--color-bg-tertiary)] border border-[var(--color-border-subtle)] rounded-xl px-5 py-5 text-white focus:outline-none focus:border-[#aa3bff] resize-none transition-colors placeholder:text-[#52525b] text-[15px] leading-relaxed shadow-inner"
              />
            )}
          </div>
        </section>

        <section className="editorial-card rounded-[24px] p-8 md:p-10 shadow-lg">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-[12px] uppercase tracking-[0.2em] font-semibold text-[#a1a1aa] flex items-center gap-2">
              <span className="w-6 h-px bg-[#3f3f46]"></span> 2. Narrative Angles
            </h3>
            <span className="text-[11px] text-[#52525b] font-mono tracking-wider">OPTIONAL</span>
          </div>
          
          <div className="space-y-4 mb-6">
            {angles.map((angle, index) => (
              <div key={index} className="flex gap-3 group animate-in slide-in-from-left-2 fade-in">
                <input
                  type="text"
                  placeholder="E.g., Contrarian take on industry standards"
                  value={angle}
                  onChange={e => updateAngle(index, e.target.value)}
                  className="flex-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border-subtle)] rounded-xl px-5 py-4 text-white focus:outline-none focus:border-[#aa3bff] transition-colors placeholder:text-[#52525b] text-[15px]"
                />
                {angles.length > 1 && (
                  <button 
                    type="button" 
                    onClick={() => removeAngle(index)}
                    className="shrink-0 w-14 flex items-center justify-center text-[#52525b] hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors border border-transparent hover:border-red-500/20"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <Button type="button" variant="secondary" onClick={addAngle} className="gap-2 rounded-xl text-[12px] uppercase tracking-widest font-bold py-3 px-5 border-dashed border-[#52525b] hover:border-[#aa3bff] text-[#a1a1aa] hover:text-white bg-transparent hover:bg-[#aa3bff]/5 box-border">
            <Plus size={16} /> Add Another Angle
          </Button>
        </section>

        <section className="editorial-card rounded-[24px] p-8 md:p-10 shadow-lg">
           <h3 className="text-[12px] uppercase tracking-[0.2em] font-semibold text-[#a1a1aa] mb-6 flex items-center gap-2">
            <span className="w-6 h-px bg-[#3f3f46]"></span> 3. Visual Assets
          </h3>

          <div className="flex bg-[var(--color-bg-tertiary)] p-1.5 rounded-xl border border-[var(--color-border-subtle)] mb-8 max-w-sm">
            {[
              { id: 'generate', label: 'Generate Cover', icon: Sparkles },
              { id: 'none', label: 'No Image', icon: ImageIcon }
            ].map(type => (
              <label key={type.id} className="flex-1 flex justify-center items-center gap-2 cursor-pointer text-[13px] font-medium text-white py-3 rounded-lg transition-all has-[:checked]:bg-[#3f3f46] has-[:checked]:shadow-md">
                <input type="radio" checked={imageOpt === type.id} onChange={() => setImageOpt(type.id)} className="sr-only" />
                <type.icon size={16} className={imageOpt === type.id ? "text-[#aa3bff]" : "text-[#a1a1aa]"} />
                {type.label}
              </label>
            ))}
          </div>

          {imageOpt === 'generate' && (
             <div className="animate-in slide-in-from-top-2 fade-in relative">
               <textarea
                  rows={3}
                  placeholder="Optional art direction. Leave blank for AI to infer from context..."
                  value={imageInstr}
                  onChange={e => setImageInstr(e.target.value)}
                  className="w-full bg-[var(--color-bg-tertiary)] border border-[var(--color-border-subtle)] rounded-xl px-5 py-5 text-white focus:outline-none focus:border-[#aa3bff] resize-none transition-colors placeholder:text-[#52525b] text-[15px] leading-relaxed shadow-inner"
               />
               <span className="absolute top-4 right-4 text-[10px] text-[#52525b] font-mono tracking-wider">OPTIONAL</span>
             </div>
          )}
        </section>

        <div className="pt-8">
          <Button 
            type="submit" 
            disabled={!isFormValid || phase !== 'idle'} 
            className="w-full py-7 rounded-2xl text-[14px] uppercase tracking-[0.2em] font-bold shadow-[0_4px_30px_rgba(170,59,255,0.2)] hover:shadow-[0_4px_40px_rgba(170,59,255,0.4)] transition-all bg-[#aa3bff] hover:bg-[#902bd6] text-white border-none"
          >
            {phase !== 'idle' ? "Processing Request..." : "Begin Processing"}
          </Button>
        </div>
      </form>
    </div>
  );
}
