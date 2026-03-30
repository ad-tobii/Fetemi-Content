import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Button } from '../components/Button';
import { AlertCircle, Loader2, XCircle, AlertTriangle } from 'lucide-react';
import axios from 'axios';

const colors = [
  'bg-emerald-950', 'bg-rose-950', 'bg-indigo-950', 'bg-amber-950', 'bg-violet-950', 'bg-cyan-950'
];

export default function CampaignManagement() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { fetchArticles, articlesData, error, isProcessing, checkRunError, addToast } = useStore();

  const [pollingState, setPollingState] = useState('idle'); // 'idle' | 'generating'
  const [runId, setRunId] = useState(null);
  const [sentAt, setSentAt] = useState(null);
  const [pollCount, setPollCount] = useState(0);
  const [pollingWarning, setPollingWarning] = useState(null);
  const [fatalError, setFatalError] = useState(null);
  const [timeoutError, setTimeoutError] = useState(false);
  const [activeArticleId, setActiveArticleId] = useState(null);

  useEffect(() => {
    fetchArticles(id);
  }, [id, fetchArticles]);

  const handleMoveForward = async (e, articleId) => {
    e.stopPropagation();
    
    // Generate run_id immediately
    const newRunId = `run_${Date.now()}`;
    const payload = {
      record: articleId,
      run_id: newRunId
    };

    // Update the article's local status to show it's selected in the UI
    // (though the prompt says show loading overlay, we do both: a global overlay and the card can spin)
    useStore.setState(state => ({
      articlesData: state.articlesData.map(a => a.id === articleId ? { ...a, status: 'Generating' } : a)
    }));

    try {
      // POST to n8n
      await axios.post('https://cohort2pod2.app.n8n.cloud/webhook/57c43e9e-3736-4928-882f-42b50c6e9651', payload);
      
      // On 200 immediately start polling
      setPollingState('generating');
      setRunId(newRunId);
      setSentAt(Date.now());
      setPollCount(0);
      setPollingWarning(null);
      setFatalError(null);
      setTimeoutError(false);
      setActiveArticleId(articleId);

    } catch (err) {
      console.error(err);
      addToast("Failed to start platform adaptations.");
      useStore.setState(state => ({
        articlesData: state.articlesData.map(a => a.id === articleId ? { ...a, status: 'Not Selected' } : a)
      }));
    }
  };

  const resetState = () => {
    setPollingState('idle');
    setFatalError(null);
    setTimeoutError(false);
    setRunId(null);
    if (activeArticleId) {
       useStore.setState(state => ({
         articlesData: state.articlesData.map(a => a.id === activeArticleId ? { ...a, status: 'Not Selected' } : a)
       }));
    }
    setActiveArticleId(null);
  };

  useEffect(() => {
    let interval;
    if (runId && sentAt && pollingState === 'generating' && !fatalError && !timeoutError) {
      interval = setInterval(async () => {
        if (pollCount >= 18) { // 3 minutes max (18 * 10s = 180s)
           setPollingState('idle');
           setTimeoutError(true);
           clearInterval(interval);
           return;
        }
        
        setPollCount(prev => prev + 1);

        try {
          // Promise.all to check Platform Posts and Error Log
          const [platformResponse, errorLog] = await Promise.all([
            axios.get('https://api.airtable.com/v0/appdoMkyuVxh8cnMS/tblSAK7GcfvWzrY6f', {
              headers: { Authorization: `Bearer ${import.meta.env.VITE_AIRTABLE_BEARER}` },
              params: { filterByFormula: `{Article_Link}="${activeArticleId}"` }
            }),
            checkRunError(runId)
          ]);

          const records = platformResponse.data.records || [];

          // POLLING DECISION LOGIC: If exactly 3 records returned
          if (records.length === 3) {
             setPollingState('idle');
             clearInterval(interval);
             
             // Update article status to Selected
             useStore.setState(state => ({
               articlesData: state.articlesData.map(a => a.id === activeArticleId ? { ...a, status: 'Selected' } : a)
             }));

             // Store the 3 platform records in state
             const mappedData = { twitter: [], linkedin: [], newsletter: [] };
             records.forEach(r => {
               const platformName = r.fields["Platform"] || "";
               let platId = "";
               if (platformName.includes("X") || platformName.includes("Twitter")) platId = "twitter";
               else if (platformName.includes("LinkedIn")) platId = "linkedin";
               else if (platformName.includes("Email") || platformName.includes("Newsletter")) platId = "newsletter";
               
               if (platId) {
                  mappedData[platId] = [{ id: "v1", content: r.fields["Current Content"] || "", timestamp: r.createdTime }];
                  mappedData[`${platId}RecordId`] = r.id;
                  mappedData[`${platId}Record`] = {
                    id: r.id,
                    platform: r.fields["Platform"],
                    content: r.fields["Current Content"],
                    status: r.fields["Status"],
                    scheduledTime: r.fields["Scheduled Time"],
                    lastModified: r.fields["Last Modified Time"] || r.createdTime
                  };
               }
             });

             useStore.setState({ platformData: mappedData });

             // Navigate to adaptation page
             navigate(`/campaign/${id}/adapt/${activeArticleId}`);
             return;
          }

          // Error log check
          if (errorLog && errorLog.hasError) {
             if (errorLog.severity === "Fatal") {
                setPollingState('idle');
                setFatalError(errorLog.summary || "A fatal error occurred.");
                clearInterval(interval);
             } else if (errorLog.severity === "Warning") {
                setPollingWarning(errorLog.summary || "Warning occurred.");
             }
          }
        } catch (e) {
          console.error("Polling error: ", e);
        }
      }, 10000);
    }
    return () => clearInterval(interval);
  }, [runId, sentAt, pollingState, pollCount, activeArticleId, checkRunError, fatalError, timeoutError, id, navigate]);


  return (
    <div className="animate-in fade-in duration-700 relative">
      
      {/* Overlays */}
      {fatalError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-[#18181b] border border-[#ef4444]/30 rounded-2xl p-8 max-w-md w-full shadow-2xl relative">
             <div className="flex flex-col items-center text-center">
               <div className="w-16 h-16 bg-[#ef4444]/10 rounded-full flex items-center justify-center mb-6">
                 <XCircle className="text-[#ef4444] w-8 h-8" />
               </div>
               <h3 className="text-xl font-semibold text-white mb-2">Process Failed</h3>
               <p className="text-[15px] text-[#a1a1aa] leading-relaxed mb-8">{fatalError}</p>
               <Button onClick={resetState} className="w-full bg-[#3f3f46] hover:bg-[#52525b] text-white py-6">
                 Dismiss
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
                 <AlertCircle className="text-[#a1a1aa] w-8 h-8" />
               </div>
               <h3 className="text-xl font-semibold text-white mb-2">Timeout</h3>
               <p className="text-[15px] text-[#a1a1aa] leading-relaxed mb-8">
                 Something went wrong. Platform adaptations could not be confirmed.
               </p>
               <Button onClick={resetState} className="w-full bg-[#3f3f46] hover:bg-[#52525b] text-white py-6">
                 Dismiss
               </Button>
             </div>
          </div>
        </div>
      )}

      {pollingState === 'generating' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in">
          <div className="w-20 h-20 bg-[#aa3bff]/10 border border-[#aa3bff]/20 rounded-2xl flex items-center justify-center mb-8 shadow-[0_0_50px_rgba(170,59,255,0.15)] flex-shrink-0 relative overflow-hidden">
             <div className="absolute inset-0 bg-gradient-to-t from-[#aa3bff]/20 to-transparent opacity-50"></div>
             <Loader2 size={36} className="text-[#aa3bff] animate-spin relative z-10" />
          </div>
          <h2 className="text-3xl font-display text-white mb-6 tracking-tight drop-shadow-lg text-center">
            Generating platform adaptations…
          </h2>
          {pollingWarning && (
            <div className="max-w-md w-full mt-4 flex items-start gap-3 bg-[#f59e0b]/10 border border-[#f59e0b]/30 rounded-xl p-4 shadow-xl animate-in slide-in-from-bottom-4">
               <AlertTriangle className="text-[#f59e0b] w-5 h-5 flex-shrink-0 mt-0.5" />
               <p className="text-[#fcd34d] text-[14px] font-medium leading-relaxed">{pollingWarning}</p>
            </div>
          )}
        </div>
      )}


      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6 pb-6 border-b border-[var(--color-border-subtle)]">
        <div>
          <h1 className="text-4xl md:text-5xl font-display text-white mb-3">Campaign Articles</h1>
          <h2 className="text-[15px] text-[var(--color-text-secondary)] font-light tracking-wide">Review drafted concepts and select an article for platform adaptation</h2>
        </div>
      </div>

      {error && (
        <div className="mb-8 p-4 bg-red-950/40 border border-red-900/50 rounded-xl flex items-start gap-4 text-red-400 animate-in slide-in-from-top-2">
          <AlertCircle size={22} className="mt-0.5 shrink-0" />
          <div>
             <h4 className="font-semibold tracking-wide">Dataset Partial Sync</h4>
             <p className="text-sm opacity-80 mt-1">{error}. Showing cached or localized draft structures.</p>
          </div>
        </div>
      )}

      {!isProcessing && articlesData.length === 0 && (
        <div className="py-24 text-center border border-dashed border-[var(--color-border-subtle)] rounded-2xl bg-[var(--color-bg-secondary)]/50">
          <p className="text-[var(--color-text-secondary)] text-lg font-light tracking-wide">No articles have been generated for this campaign yet.</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 justify-center">
        {articlesData.map((article, i) => {
          const bgColor = colors[i % colors.length];
          const hasColon = article.angle && article.angle.includes(':');
          const [angleLabelRaw, ...rest] = article.angle ? article.angle.split(':') : ['Untitled Angle'];
          const angleLabel = angleLabelRaw.trim();
          const angleDescription = hasColon && rest.length > 0 ? rest.join(':').trim() : (article._rawContent || article.snippet).slice(0, 180) + "...";

          return (
            <div key={article.id}
              onClick={() => navigate(`/campaign/${id}/article/${article.id}`)}
              className={`editorial-card group relative h-[500px] rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-end p-8 ${bgColor}`}
            >
              <div className="absolute inset-0 dark-gradient-overlay opacity-80 transition-opacity duration-700 group-hover:opacity-100 z-10" />
              
              {article.status === 'Generating' && (
                <div className="absolute inset-0 z-30 bg-[#0a0a0b]/80 backdrop-blur-sm flex flex-col items-center justify-center animate-in fade-in">
                  <div className="w-12 h-12 rounded-full border border-[#aa3bff]/30 flex items-center justify-center mb-4 bg-[#aa3bff]/10">
                    <Loader2 size={24} className="text-[#aa3bff] animate-spin" />
                  </div>
                  <span className="text-sm tracking-widest uppercase font-semibold text-white/80">Article is being adapted…</span>
                </div>
              )}

              <div className="relative z-20 flex flex-col h-full justify-between">
                <div>
                  <div className="mb-6 flex items-start justify-between gap-2">
                    <span className="inline-block px-3.5 py-1.5 bg-black/40 backdrop-blur-md border border-white/10 rounded-full text-[10px] uppercase tracking-[0.15em] text-[#e4e4e7] shadow-sm shrink-0">
                      Angle: {angleLabel}
                    </span>
                  </div>
                  <h3 className="font-display text-[2.5rem] text-white mb-5 leading-[1.05] group-hover:text-amber-50 transition-colors drop-shadow-lg">
                    {angleLabel}
                  </h3>
                  <p className="text-[#a1a1aa] leading-relaxed text-[15px] line-clamp-4 mb-8">
                   {angleDescription}
                  </p>
                </div>

                {article.status === 'Not Selected' && (
                  <Button 
                    onClick={(e) => handleMoveForward(e, article.id)}
                    className="w-full bg-white text-black hover:bg-[#e4e4e7] tracking-[0.2em] font-bold uppercase text-[11px] transition-all duration-300 py-4 h-auto shadow-xl"
                  >
                    Move Forward
                  </Button>
                )}
                
                {article.status === 'Selected' && (
                  <Button 
                    onClick={(e) => { e.stopPropagation(); navigate(`/campaign/${id}/adapt/${article.id}`); }}
                    className="w-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/20 hover:border-white/40 tracking-[0.2em] font-semibold uppercase text-[11px] transition-all duration-300 py-4 h-auto"
                  >
                    View Platform Adaptations
                  </Button>
                )}

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
