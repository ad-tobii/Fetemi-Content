import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Save, Sparkles, Clock, History, AlertTriangle, XCircle, Loader2 } from 'lucide-react';
import axios from 'axios';

export default function ArticleView() {
  const { id, articleId } = useParams();
  const { fetchArticles, articlesData, isProcessing, fetchRecord, checkRunError, addToast } = useStore();
  
  const [content, setContent] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState('');
  
  const [pollingState, setPollingState] = useState('idle'); // 'idle' | 'saving' | 'ai_review'
  const [runId, setRunId] = useState(null);
  const [sentAt, setSentAt] = useState(null);
  const [pollCount, setPollCount] = useState(0);
  const [pollingWarning, setPollingWarning] = useState(null);
  const [fatalError, setFatalError] = useState(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reviewType, setReviewType] = useState('text'); 
  const [reviewInstr, setReviewInstr] = useState('');
  const [imageInstr, setImageInstr] = useState('');

  const article = articlesData.find(a => a.id === articleId);

  useEffect(() => {
    if (articlesData.length === 0) {
      fetchArticles(id);
    }
  }, [id, fetchArticles, articlesData.length]);

  useEffect(() => {
    if (article && article.versions.length > 0 && !selectedVersionId) {
      setSelectedVersionId(article.versions[0].id);
      setContent(article.versions[0].content);
    }
  }, [article, selectedVersionId]);

  const handleVersionChange = (e) => {
    const vId = e.target.value;
    setSelectedVersionId(vId);
    const ver = article.versions.find(v => v.id === vId);
    if (ver) setContent(ver.content);
  };


  const currentVersionContent = article?.versions.find(v => v.id === selectedVersionId)?.content || '';
  const isDirty = content !== currentVersionContent;

  const startWebhookAndPolling = async (isAi, payload) => {
    try {
      setPollingState(isAi ? 'ai_review' : 'saving');
      setPollingWarning(null);
      setFatalError(null);
      const newRunId = `run_${Date.now()}`;
      setRunId(newRunId);
      setSentAt(Date.now());
      setPollCount(0);
      
      const fullPayload = {
        ...payload,
        run_id: newRunId,
      };

      await axios.post('https://cohort2pod2.app.n8n.cloud/webhook/43b5bd8b-c479-4d55-9cd9-07606e820c34', fullPayload);
    } catch (e) {
      console.error(e);
      setPollingState('idle');
      addToast("Failed to start process.");
    }
  };

  const handleSave = async () => {
    await startWebhookAndPolling(false, {
      editor: "human",
      content_id: article.id,
      content_type: "angle",
      new_content: content
    });
  };

  const handleReviewSubmit = async () => {
    setIsModalOpen(false);
    await startWebhookAndPolling(true, {
      editor: "ai",
      content_id: article.id,
      content_type: "angle",
      revision_instruction: reviewInstr,
      image_instruction: reviewType !== 'text' ? imageInstr : '',
      focus: reviewType
    });
  };

  useEffect(() => {
    let interval;
    if (runId && sentAt && pollingState !== 'idle' && !fatalError) {
      interval = setInterval(async () => {
        if (pollCount >= 18) {
           setPollingState('idle');
           setFatalError("Something went wrong. The revision could not be confirmed.");
           clearInterval(interval);
           return;
        }
        
        setPollCount(prev => prev + 1);

        const [record, errorLog] = await Promise.all([
          fetchRecord('tblCDVXfw4z5QYjbk', article.id),
          checkRunError(runId)
        ]);

        if (record) {
           const modified = record.fields["Last Modified Time"] || record.createdTime;
           if (new Date(modified).getTime() > sentAt) {
              setPollingState('idle');
              addToast("Content updated successfully");
              clearInterval(interval);

              let newVersions = [];
              try {
                if (record.fields["Version Vault"]) {
                  newVersions = JSON.parse(record.fields["Version Vault"]).map(v => ({
                    id: `v${v.v || v.version || Math.random().toString().slice(2,5)}`,
                    content: v.content,
                    timestamp: v.timestamp
                  }));
                  newVersions.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
                }
              } catch(e){}
              
              if (newVersions.length === 0 && record.fields["Current Content"]) {
                newVersions = [{ id: "v1", content: record.fields["Current Content"], timestamp: record.createdTime }];
              }

              if (newVersions.length > 0) {
                 setSelectedVersionId(newVersions[0].id);
                 setContent(newVersions[0].content);
              }

              window.setTimeout(() => {
                 fetchArticles(id);
              }, 500);
              return;
           }
        }

        if (errorLog && errorLog.hasError) {
           if (errorLog.severity === "Fatal") {
              setPollingState('idle');
              setFatalError(errorLog.summary || "A fatal error occurred.");
              clearInterval(interval);
           } else if (errorLog.severity === "Warning") {
              setPollingWarning(errorLog.summary || "Warning occurred.");
           }
        }
      }, 10000);
    }
    return () => clearInterval(interval);
  }, [runId, sentAt, pollingState, pollCount, article?.id, fetchRecord, checkRunError, fatalError, id, fetchArticles, addToast]);

  if (!article) return <div className="text-center py-20 text-[var(--color-text-secondary)] font-mono text-sm tracking-widest lowercase">Loading narrative...</div>;


  return (
    <div className="animate-in fade-in max-w-4xl mx-auto pb-24 relative">
      
      {fatalError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#18181b] border border-[#ef4444]/30 rounded-2xl p-8 max-w-md w-full shadow-2xl relative">
             <div className="flex flex-col items-center text-center">
               <div className="w-16 h-16 bg-[#ef4444]/10 rounded-full flex items-center justify-center mb-6">
                 <XCircle className="text-[#ef4444] w-8 h-8" />
               </div>
               <h3 className="text-xl font-semibold text-white mb-2">Process Failed</h3>
               <p className="text-[15px] text-[#a1a1aa] leading-relaxed mb-8">{fatalError}</p>
               <Button onClick={() => setFatalError(null)} className="w-full bg-[#3f3f46] hover:bg-[#52525b] text-white py-6">
                 Dismiss & Continue
               </Button>
             </div>
          </div>
        </div>
      )}

      {pollingState !== 'idle' && (
        <div className="mb-6 bg-[#aa3bff]/10 border border-[#aa3bff]/20 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center gap-3 w-full">
            <Loader2 className="animate-spin text-[#aa3bff] w-5 h-5 flex-shrink-0" />
            <span className="text-[14px] text-white font-medium">
              {pollingState === 'saving' ? 'Saving changes...' : 'AI is reviewing your content...'} 
              <span className="text-[#a1a1aa] ml-2 text-[12px] font-normal tracking-wide">Please wait</span>
            </span>
          </div>
          {pollingWarning && (
            <div className="flex items-start gap-2 bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded-lg p-3 w-full">
               <AlertTriangle className="text-[#f59e0b] w-4 h-4 flex-shrink-0 mt-0.5" />
               <p className="text-[#fcd34d] text-[13px] font-medium leading-relaxed">{pollingWarning}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10 pb-8 border-b border-[var(--color-border-subtle)]">
        <div className="flex items-center gap-4 bg-[var(--color-bg-secondary)] px-4 py-2 rounded-lg border border-[var(--color-border-subtle)]">
          <Clock size={16} className="text-[#aa3bff]" />
          <div className="w-[1px] h-4 bg-[var(--color-border-subtle)]"></div>
          <select 
            value={selectedVersionId} 
            onChange={handleVersionChange}
            className="bg-transparent text-white text-sm focus:outline-none appearance-none cursor-pointer pr-4 font-medium tracking-wide"
          >
            {article.versions.map(v => (
              <option key={v.id} value={v.id} className="bg-[var(--color-bg-tertiary)]">
                Version {v.id.replace('v', '')} • {new Date(v.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </option>
            ))}
          </select>
        </div>
        
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          <Button disabled={pollingState !== 'idle'} variant="ghost" onClick={() => setIsModalOpen(true)} className="flex-1 md:flex-none gap-2 text-[#aa3bff] hover:text-[#c084fc] hover:bg-[#aa3bff]/10 bg-[#aa3bff]/5 border border-[#aa3bff]/20">
            <Sparkles size={16} /> AI Editor
          </Button>

          {selectedVersionId !== article.versions[0]?.id && (
            <Button disabled variant="secondary" className="flex-1 md:flex-none gap-2 shadow-sm border-white/10 hover:border-white/20 text-[#a1a1aa]">
              {/* TODO: Add n8n webhook call for restoring version to Airtable here */}
              <History size={16}/> Restore Version
            </Button>
          )}

          <Button onClick={handleSave} disabled={!isDirty || pollingState !== 'idle' || isProcessing} className="flex-1 md:flex-none gap-2 shadow-lg">
            <Save size={16} /> Save Draft
          </Button>
        </div>
      </div>

      <div className="mb-10 bg-[var(--color-bg-tertiary)] rounded-2xl p-10 border border-[var(--color-border-subtle)] shadow-2xl relative focus-within:ring-2 focus-within:ring-[#aa3bff]/50 focus-within:border-[#aa3bff]/50 transition-all">
         <textarea
           value={content}
           onChange={e => setContent(e.target.value)}
           disabled={pollingState !== 'idle'}
           className="w-full min-h-[550px] bg-transparent text-xl leading-[1.8] text-[#fafafa] font-body resize-y focus:outline-none placeholder:text-[#52525b] disabled:opacity-50"
           placeholder="Begin typing context..."
         />
      </div>

      <div className="flex flex-col md:flex-row gap-8 justify-between bg-[var(--color-bg-secondary)] p-8 rounded-2xl border border-[var(--color-border-subtle)] shadow-lg">
        <div>
          <span className="text-[11px] uppercase tracking-[0.2em] text-[#a1a1aa] font-semibold mb-3 block">Narrative Angle</span>
          <span className="inline-block px-5 py-2 bg-[#27272a] border border-[#3f3f46] rounded-full text-[13px] font-medium text-white tracking-wide">
            {article.angle}
          </span>
        </div>
        <div>
          <span className="text-[11px] uppercase tracking-[0.2em] text-[#a1a1aa] font-semibold mb-3 block">SEO Architecture</span>
          <div className="flex flex-wrap gap-2">
            {article.seoOptions.map(seo => (
              <span key={seo} className="text-[12px] text-[#d4d4d8] font-mono px-3.5 py-2 bg-black/40 border border-white/5 rounded-md shadow-inner">#{seo}</span>
            ))}
          </div>
        </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Editorial Review">
         <div className="space-y-8">
           <div className="space-y-4">
             <label className="text-[11px] uppercase tracking-[0.2em] text-[var(--color-text-secondary)] font-semibold">Asset Focus</label>
             <div className="flex bg-[var(--color-bg-tertiary)] p-1.5 rounded-lg border border-[var(--color-border-subtle)]">
               {['text', 'image', 'both'].map(type => (
                 <label key={type} className="flex-1 flex justify-center items-center gap-2 cursor-pointer text-[13px] font-medium text-white capitalize py-2.5 rounded-md transition-all has-[:checked]:bg-[#3f3f46]">
                   <input type="radio" checked={reviewType === type} onChange={() => setReviewType(type)} className="sr-only" />
                   {type}
                 </label>
               ))}
             </div>
           </div>

           <div className="space-y-4">
             <label className="text-[11px] uppercase tracking-[0.2em] text-[var(--color-text-secondary)] font-semibold">Copy Directives</label>
             <textarea value={reviewInstr} onChange={e => setReviewInstr(e.target.value)} rows={3} className="w-full bg-[var(--color-bg-tertiary)] border border-[var(--color-border-subtle)] rounded-lg px-5 py-4 text-white focus:outline-none focus:border-[#aa3bff] resize-none text-sm leading-relaxed" placeholder="E.g. Condense the opening paragraph, emphasize ROI..." />
           </div>

           {(reviewType === 'image' || reviewType === 'both') && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <label className="text-[11px] uppercase tracking-[0.2em] text-[var(--color-text-secondary)] font-semibold">Visual Directives</label>
                <textarea value={imageInstr} onChange={e => setImageInstr(e.target.value)} rows={2} className="w-full bg-[var(--color-bg-tertiary)] border border-[var(--color-border-subtle)] rounded-lg px-5 py-4 text-white focus:outline-none focus:border-[#aa3bff] resize-none text-sm leading-relaxed" placeholder="E.g. Generate a dark-mode optimized abstract visual..." />
              </div>
           )}

           <div className="pt-4 border-t border-[var(--color-border-subtle)]">
             <Button onClick={handleReviewSubmit} disabled={isProcessing} className="w-full py-6 text-sm tracking-widest uppercase font-semibold">
               {isProcessing ? "Analyzing..." : "Execute Review"}
             </Button>
           </div>
         </div>
      </Modal>
    </div>
  );
}
