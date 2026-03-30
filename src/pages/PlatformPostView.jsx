import React, { useEffect, useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { Save, Sparkles, Clock, History, AlertTriangle, XCircle, Loader2, Send, Calendar, CalendarClock } from 'lucide-react';
import axios from 'axios';

const TABS = {
  'twitter': 'X (Twitter)',
  'linkedin': 'LinkedIn',
  'newsletter': 'Email Newsletter'
};

export default function PlatformPostView() {
  const { id, articleId, platformId } = useParams();
  const { fetchPlatformContent, platformData, isProcessing, fetchRecord, checkRunError, addToast } = useStore();
  
  const [content, setContent] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState('');
  
  const [pollingState, setPollingState] = useState('idle'); // 'idle' | 'saving' | 'ai_review' | 'publishing' | 'scheduling'
  const [runId, setRunId] = useState(null);
  const [sentAt, setSentAt] = useState(null);
  const [pollCount, setPollCount] = useState(0);
  const [pollingWarning, setPollingWarning] = useState(null);
  const [fatalError, setFatalError] = useState(null);
  const [timeoutError, setTimeoutError] = useState(false);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reviewInstr, setReviewInstr] = useState('');

  // Scheduling inline UI states
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduleError, setScheduleError] = useState('');

  useEffect(() => {
    // Relying on data existing, or fetching it if deep-linked
    if (!platformData) {
      fetchPlatformContent(articleId);
    }
  }, [articleId, fetchPlatformContent, platformData]);

  const activeContentVersions = useMemo(() => {
    return platformData ? platformData[platformId] || [] : [];
  }, [platformData, platformId]);

  const platformRecord = platformData ? platformData[`${platformId}Record`] : null;
  const status = platformRecord?.status || 'Draft';
  const scheduledTime = platformRecord?.scheduledTime || null;

  useEffect(() => {
    if (activeContentVersions.length > 0 && !selectedVersionId) {
      setSelectedVersionId(activeContentVersions[0].id);
      setContent(activeContentVersions[0].content);
    }
  }, [activeContentVersions, selectedVersionId]);
  
  const handleVersionChange = (e) => {
    const vId = e.target.value;
    setSelectedVersionId(vId);
    const ver = activeContentVersions.find(v => v.id === vId);
    if (ver) setContent(ver.content);
  };

  const currentVersionContent = activeContentVersions?.find(v => v.id === selectedVersionId)?.content || '';
  const isDirty = content !== currentVersionContent;
  const currentRecordId = platformData ? platformData[`${platformId}RecordId`] : null;

  useEffect(() => {
    if (scheduleDate && scheduleTime) {
      const selectedDate = new Date(`${scheduleDate}T${scheduleTime}:00`);
      if (selectedDate <= new Date()) {
        setScheduleError("Please select a future date and time");
      } else {
        setScheduleError('');
      }
    } else {
      setScheduleError('');
    }
  }, [scheduleDate, scheduleTime]);

  const closeOverlays = () => {
    setFatalError(null);
    setTimeoutError(false);
  };

  const baseWebhookAndPollingStart = async (newPollingState, run_id) => {
    setPollingState(newPollingState);
    setPollingWarning(null);
    setFatalError(null);
    setTimeoutError(false);
    setRunId(run_id);
    setSentAt(Date.now());
    setPollCount(0);
  };

  const startWebhookAndPolling = async (isAi, payload) => {
    try {
      const newRunId = `run_${Date.now()}`;
      await baseWebhookAndPollingStart(isAi ? 'ai_review' : 'saving', newRunId);
      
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
    if (!currentRecordId) return;
    await startWebhookAndPolling(false, {
      editor: "human",
      content_id: currentRecordId,
      content_type: "platform",
      new_content: content
    });
  };

  const handleReviewSubmit = async () => {
    if (!currentRecordId) return;
    setIsModalOpen(false);
    await startWebhookAndPolling(true, {
      editor: "ai",
      content_id: currentRecordId,
      content_type: "platform",
      revision_instruction: reviewInstr,
      image_instruction: '',
      focus: 'text'
    });
    setReviewInstr('');
  };

  const handlePublish = async () => {
    if (!currentRecordId) return;
    try {
      const newRunId = `run_${Date.now()}`;
      await baseWebhookAndPollingStart('publishing', newRunId);
      
      const payload = {
        record: currentRecordId,
        action: "publish",
        run_id: newRunId
      };
      await axios.post('https://cohort2pod2.app.n8n.cloud/webhook/f0cbc668-38bf-4bba-a88a-531ee580ecd6', payload);
    } catch (e) {
      console.error(e);
      setPollingState('idle');
      addToast("Failed to start publish process.");
    }
  };

  const handleScheduleConfirm = async () => {
    if (!currentRecordId || scheduleError || !scheduleDate || !scheduleTime) return;
    
    // Format strictly MM/DD/YYYY HH:mm
    const [year, month, day] = scheduleDate.split('-');
    const formattedDate = `${month}/${day}/${year} ${scheduleTime}`;

    try {
      setIsScheduling(false);
      const newRunId = `run_${Date.now()}`;
      await baseWebhookAndPollingStart('scheduling', newRunId);
      
      const payload = {
        record: currentRecordId,
        run_id: newRunId,
        scheduleAt: formattedDate
      };
      
      await axios.post('https://cohort2pod2.app.n8n.cloud/webhook/f0cbc668-38bf-4bba-a88a-531ee580ecd6', payload);
    } catch (e) {
      console.error(e);
      setPollingState('idle');
      addToast("Failed to start schedule process.");
    }
  };

  useEffect(() => {
    let interval;
    if (runId && sentAt && pollingState !== 'idle' && !fatalError && !timeoutError && currentRecordId) {
      interval = setInterval(async () => {
        if (pollCount >= 18) {
           setPollingState('idle');
           setTimeoutError(true);
           clearInterval(interval);
           return;
        }
        
        setPollCount(prev => prev + 1);

        const [record, errorLog] = await Promise.all([
          fetchRecord('tblSAK7GcfvWzrY6f', currentRecordId),
          checkRunError(runId)
        ]);

        if (record) {
           const modified = record.fields["Last Modified Time"] || record.createdTime;
           const currentStatus = record.fields["Status"];
           
           if (pollingState === 'publishing' && currentStatus === "Published") {
              setPollingState('idle');
              addToast("Post published successfully");
              clearInterval(interval);
              window.setTimeout(() => fetchPlatformContent(articleId), 500);
              return;
           } else if (pollingState === 'scheduling' && currentStatus === "Scheduled") {
              setPollingState('idle');
              // The requested success toast:
              const formattedTime = record.fields["Scheduled Time"] || "future";
              addToast(`Post scheduled for ${formattedTime}`);
              clearInterval(interval);
              window.setTimeout(() => fetchPlatformContent(articleId), 500);
              return;
           } else if ((pollingState === 'saving' || pollingState === 'ai_review') && new Date(modified).getTime() > sentAt) {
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

              window.setTimeout(() => fetchPlatformContent(articleId), 500);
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
  }, [runId, sentAt, pollingState, pollCount, currentRecordId, fetchRecord, checkRunError, fatalError, timeoutError, articleId, fetchPlatformContent, addToast]);

  if (!platformData) return <div className="text-center py-20 text-[var(--color-text-secondary)] font-mono text-sm tracking-widest lowercase">Loading post...</div>;

  const platformName = TABS[platformId] || "Platform";
  
  // Format Scheduled Time DD/MM/YYYY HH:mm
  const formatScheduledTime = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${mins}`;
  };

  const getPollingText = () => {
    if (pollingState === 'saving') return 'Saving changes...';
    if (pollingState === 'ai_review') return 'AI is reviewing your content...';
    if (pollingState === 'publishing') return 'Publishing...';
    if (pollingState === 'scheduling') return 'Scheduling...';
    return '';
  };

  const isButtonsDisabled = pollingState !== 'idle' || isProcessing;

  return (
    <div className="animate-in fade-in max-w-4xl mx-auto pb-24 relative">
      
      {/* Overlays */}
      {fatalError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#18181b] border border-[#ef4444]/30 rounded-2xl p-8 max-w-md w-full shadow-2xl relative">
             <div className="flex flex-col items-center text-center">
               <div className="w-16 h-16 bg-[#ef4444]/10 rounded-full flex items-center justify-center mb-6">
                 <XCircle className="text-[#ef4444] w-8 h-8" />
               </div>
               <h3 className="text-xl font-semibold text-white mb-2">Process Failed</h3>
               <p className="text-[15px] text-[#a1a1aa] leading-relaxed mb-8">{fatalError}</p>
               <Button onClick={closeOverlays} className="w-full bg-[#3f3f46] hover:bg-[#52525b] text-white py-6">
                 Dismiss & Continue
               </Button>
             </div>
          </div>
        </div>
      )}

      {timeoutError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-[#18181b] border border-[var(--color-border-subtle)] rounded-2xl p-8 max-w-md w-full shadow-2xl relative">
             <div className="flex flex-col items-center text-center">
               <div className="w-16 h-16 bg-[var(--color-bg-tertiary)] rounded-full flex items-center justify-center mb-6">
                 <AlertTriangle className="text-[#a1a1aa] w-8 h-8" />
               </div>
               <h3 className="text-xl font-semibold text-white mb-2">Timeout</h3>
               <p className="text-[15px] text-[#a1a1aa] leading-relaxed mb-8">
                 {pollingState === 'publishing' ? "Publish could not be confirmed. Please try again." : 
                  pollingState === 'scheduling' ? "Schedule could not be confirmed. Please try again." : 
                  "Action could not be confirmed."}
               </p>
               <Button onClick={closeOverlays} className="w-full bg-[#3f3f46] hover:bg-[#52525b] text-white py-6">
                 Dismiss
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
              {getPollingText()} 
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

      {/* Editor Main Top Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10 pb-8 border-b border-[var(--color-border-subtle)]">
        <div className="flex items-center gap-4 bg-[var(--color-bg-secondary)] px-4 py-2 rounded-lg border border-[var(--color-border-subtle)]">
          <Clock size={16} className="text-[#aa3bff]" />
          <div className="w-[1px] h-4 bg-[var(--color-border-subtle)]"></div>
          {activeContentVersions && activeContentVersions.length > 0 ? (
            <select 
              value={selectedVersionId} 
              onChange={handleVersionChange}
              className="bg-transparent text-white text-[15px] focus:outline-none appearance-none cursor-pointer pr-4 font-medium tracking-wide"
            >
              {activeContentVersions.map(v => (
                <option key={v.id} value={v.id} className="bg-[var(--color-bg-tertiary)]">
                  Version {v.id.replace('v', '')} • {new Date(v.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </option>
              ))}
            </select>
          ) : (
             <span className="text-[14px] text-[#a1a1aa] font-medium tracking-wide">No versions found</span>
          )}
        </div>
        
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          <Button disabled={isButtonsDisabled} variant="ghost" onClick={() => setIsModalOpen(true)} className="flex-1 md:flex-none gap-2 text-[#aa3bff] hover:text-[#c084fc] hover:bg-[#aa3bff]/10 bg-[#aa3bff]/5 border border-[#aa3bff]/20 py-5 px-6 rounded-xl">
            <Sparkles size={16} /> AI Editor
          </Button>

          {activeContentVersions.length > 0 && selectedVersionId !== activeContentVersions[0]?.id && (
            <Button disabled variant="secondary" className="flex-1 md:flex-none gap-2 shadow-sm border-white/10 hover:border-white/20 py-5 px-6 rounded-xl text-[#a1a1aa]">
              {/* TODO: Add n8n webhook call for restoring version to Airtable here */}
              <History size={16} /> Restore Version
            </Button>
          )}

          <Button onClick={handleSave} disabled={!isDirty || isButtonsDisabled} className="flex-1 md:flex-none gap-2 shadow-xl py-5 px-6 rounded-xl">
            <Save size={16} /> Save Draft
          </Button>
        </div>
      </div>

      {/* Main Text Area */}
      <div className="mb-10 bg-[var(--color-bg-tertiary)] rounded-2xl p-10 border border-[var(--color-border-subtle)] shadow-2xl relative focus-within:ring-2 focus-within:ring-[#aa3bff]/50 focus-within:border-[#aa3bff]/50 transition-all">
         <textarea
           value={content}
           onChange={e => setContent(e.target.value)}
           className="w-full min-h-[400px] bg-transparent text-xl leading-[1.8] text-[#fafafa] font-body resize-y focus:outline-none placeholder:text-[#52525b] disabled:opacity-50"
           placeholder={`Drafting context for ${platformName}...`}
           disabled={activeContentVersions.length === 0 || pollingState !== 'idle'}
         />
      </div>

      {/* Deployment / Status Bar */}
      <div className="flex flex-col gap-6 bg-[var(--color-bg-secondary)] p-8 rounded-2xl border border-[var(--color-border-subtle)] shadow-lg mb-10">
        
        {/* Status Blocks */}
        <div className="flex flex-col md:flex-row justify-between gap-8">
          <div className="flex gap-8">
            <div>
              <span className="text-[11px] uppercase tracking-[0.2em] text-[#a1a1aa] font-semibold mb-3 block">Platform Target</span>
              <span className="inline-block px-5 py-2 bg-[#27272a] border border-[#3f3f46] rounded-full text-[13px] font-medium text-white tracking-wide">
                {platformName}
              </span>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-[0.2em] text-[#a1a1aa] font-semibold mb-3 block">Post Status</span>
              <span className="inline-block pl-6 pr-5 py-2 bg-[#18181b] border border-[#27272a] rounded-full text-[13px] font-medium text-white tracking-wide relative overflow-hidden">
                 <span className={`absolute left-0 top-0 bottom-0 w-1 ${status === 'Published' ? 'bg-emerald-500' : status === 'Scheduled' ? 'bg-amber-500' : 'bg-[#aa3bff]'}`}></span>
                {status}
              </span>
            </div>
          </div>
          
          <div className="flex flex-col md:items-end gap-3">
             <div className="flex gap-4">
               {(status === 'Pending' || status === 'Draft' || status === 'Not Selected') && (
                 <>
                   <Button 
                     onClick={() => setIsScheduling(!isScheduling)} 
                     disabled={isButtonsDisabled}
                     variant="secondary"
                     className="gap-2 bg-white/5 hover:bg-white/10 text-white backdrop-blur-md border border-white/20 tracking-[0.2em] font-semibold text-[11px] uppercase transition-all py-3 shadow-sm"
                   >
                     <CalendarClock size={15}/> Schedule
                   </Button>
                   <Button 
                     onClick={handlePublish}
                     disabled={isButtonsDisabled}
                     className="gap-2 bg-white hover:bg-[#e4e4e7] text-black tracking-[0.2em] font-bold text-[11px] uppercase transition-all py-3 shadow-xl"
                   >
                     <Send size={15}/> Publish
                   </Button>
                 </>
               )}
               {status === 'Published' && (
                 <>
                   <Button 
                     disabled
                     variant="secondary"
                     className="opacity-50 cursor-not-allowed gap-2 bg-white/5 text-white backdrop-blur-md border border-white/5 tracking-[0.2em] font-semibold text-[11px] uppercase transition-all py-3 shadow-sm"
                   >
                     <CalendarClock size={15}/> Schedule
                   </Button>
                   <Button 
                     disabled
                     className="opacity-50 cursor-not-allowed gap-2 bg-[#e4e4e7] text-[#a1a1aa] tracking-[0.2em] font-bold text-[11px] uppercase transition-all py-3 shadow-none"
                   >
                     <Send size={15}/> Publish
                   </Button>
                 </>
               )}
               {status === 'Scheduled' && (
                 <div className="flex flex-col items-end gap-2">
                   <Button 
                     onClick={() => setIsScheduling(!isScheduling)} 
                     disabled={isButtonsDisabled}
                     variant="secondary"
                     className="gap-2 bg-white/5 hover:bg-white/10 text-white backdrop-blur-md border border-white/20 tracking-[0.2em] font-semibold text-[11px] uppercase transition-all py-3 shadow-sm"
                   >
                     <CalendarClock size={15}/> Reschedule
                   </Button>
                   {scheduledTime && (
                     <span className="text-[12px] tracking-widest text-[#a1a1aa] font-medium uppercase mt-1">
                       {formatScheduledTime(scheduledTime)}
                     </span>
                   )}
                 </div>
               )}
             </div>
          </div>
        </div>

        {/* Inline Schedule Details UI */}
        {isScheduling && (
           <div className="mt-4 pt-6 border-t border-white/10 animate-in slide-in-from-top-2 flex flex-col items-end w-full">
             <div className="flex gap-4 w-full md:w-auto">
                <div className="flex-1 md:flex-none">
                  <label className="text-[11px] uppercase tracking-[0.2em] text-[#a1a1aa] font-semibold mb-2 block">Date</label>
                  <input 
                    type="date"
                    value={scheduleDate}
                    onChange={e => setScheduleDate(e.target.value)}
                    className="w-full md:w-48 bg-[#18181b] border border-[#27272a] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#aa3bff] transition-colors font-sans text-sm"
                  />
                </div>
                <div className="flex-1 md:flex-none">
                  <label className="text-[11px] uppercase tracking-[0.2em] text-[#a1a1aa] font-semibold mb-2 block">Time (24h)</label>
                  <input 
                    type="time"
                    value={scheduleTime}
                    onChange={e => setScheduleTime(e.target.value)}
                    className="w-full md:w-40 bg-[#18181b] border border-[#27272a] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#aa3bff] transition-colors font-sans text-sm"
                  />
                </div>
             </div>
             
             {scheduleError && (
               <p className="text-red-400 text-sm mt-3 font-medium bg-red-400/10 px-3 py-1.5 rounded-md border border-red-400/20">
                 {scheduleError}
               </p>
             )}
             
             <div className="mt-4 w-full md:w-auto">
               <Button 
                 onClick={handleScheduleConfirm} 
                 disabled={!!scheduleError || !scheduleDate || !scheduleTime || isButtonsDisabled}
                 className="w-full md:w-[calc(12rem+10rem+1rem)] shadow-[0_0_20px_rgba(170,59,255,0.2)] py-4 text-xs uppercase tracking-widest font-bold text-white bg-[#aa3bff] hover:bg-[#902bd6] border-none"
               >
                 Confirm Schedule
               </Button>
             </div>
           </div>
        )}

      </div>


      {/* Modals */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={`AI Review for ${platformName}`}>
         <div className="space-y-6">
           <div className="space-y-4">
             <label className="text-[11px] uppercase tracking-[0.2em] text-[var(--color-text-secondary)] font-semibold">Copy Directives</label>
             <textarea value={reviewInstr} onChange={e => setReviewInstr(e.target.value)} rows={4} className="w-full bg-[var(--color-bg-tertiary)] border border-[var(--color-border-subtle)] rounded-xl px-5 py-4 text-white focus:outline-none focus:border-[#aa3bff] resize-none text-[15px] leading-relaxed" placeholder="E.g. Make the hook more aggressive, keep it under 280 characters..." />
           </div>

           <div className="p-3 bg-white/5 border border-white/10 rounded-lg">
              <label className="flex items-center gap-3 cursor-pointer">
                 <input type="checkbox" checked disabled className="accent-[#aa3bff] w-4 h-4 rounded-sm border-white/20" />
                 <span className="text-sm font-medium text-white/90">Text Analysis Only</span>
              </label>
           </div>

           <div className="pt-4 border-t border-[var(--color-border-subtle)]">
             <Button onClick={handleReviewSubmit} disabled={isProcessing || !currentRecordId} className="w-full py-6 text-[13px] tracking-[0.2em] uppercase font-bold rounded-xl">
               {isProcessing ? "Analyzing..." : "Execute Review"}
             </Button>
           </div>
         </div>
      </Modal>

    </div>
  );
}
