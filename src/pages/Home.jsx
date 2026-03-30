import React, { useEffect, useState, useMemo } from 'react';
import { useStore } from '../store/useStore';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { Plus, Search, AlertCircle } from 'lucide-react';

export default function Home() {
  const { campaigns, fetchCampaigns, isProcessing, error } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all', 'today', 'week', 'month'

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter(camp => {
      const matchesSearch = camp.name.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;
      
      if (dateFilter === 'all') return true;
      
      const created = new Date(camp.createdAt);
      const now = new Date();
      const diffTime = Math.abs(now - created);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (dateFilter === 'today') return diffDays <= 1;
      if (dateFilter === 'week') return diffDays <= 7;
      if (dateFilter === 'month') return diffDays <= 30;
      
      return true;
    });
  }, [campaigns, searchQuery, dateFilter]);

  return (
    <div className="animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-6">
        <div>
          <h1 className="text-5xl md:text-6xl font-display text-white mb-3">Fetemi Content Automation</h1>
          <h2 className="text-xl md:text-2xl text-[var(--color-text-secondary)] font-light tracking-wide">Open Campaigns</h2>
        </div>
        <Link to="/new" className="shrink-0 mb-2">
          <Button size="lg" className="gap-2 shadow-[0_4px_20px_rgba(170,59,255,0.15)] hover:shadow-[0_4px_30px_rgba(170,59,255,0.3)] transition-all">
            <Plus size={18} />
            Start Campaign
          </Button>
        </Link>
      </div>

      {error && (
        <div className="mb-8 p-4 bg-red-950/40 border border-red-900/50 rounded-xl flex items-start gap-4 text-red-400 animate-in slide-in-from-top-2">
          <AlertCircle size={22} className="mt-0.5 shrink-0" />
          <div>
             <h4 className="font-semibold tracking-wide">Failed to sync with Airtable</h4>
             <p className="text-sm opacity-80 mt-1">{error}. Currently displaying localized fallback data.</p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4 mb-10 pb-8 border-b border-[var(--color-border-subtle)]">
        <div className="relative flex-1 max-w-md">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#52525b]" />
          <input 
            type="text" 
            placeholder="Search campaigns by name..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-[var(--color-bg-secondary)] border border-[var(--color-border-subtle)] rounded-xl pl-11 pr-4 py-3 text-white focus:outline-none focus:border-[#aa3bff] transition-colors placeholder:text-[#52525b] shadow-sm"
          />
        </div>
        <select 
          value={dateFilter}
          onChange={e => setDateFilter(e.target.value)}
          className="bg-[var(--color-bg-secondary)] border border-[var(--color-border-subtle)] rounded-xl px-5 py-3 text-white focus:outline-none focus:border-[#aa3bff] transition-colors appearance-none min-w-[170px] cursor-pointer shadow-sm"
        >
          <option value="all">Any time</option>
          <option value="today">Past 24 hours</option>
          <option value="week">Past week</option>
          <option value="month">Past month</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredCampaigns.map(camp => (
          <Link to={`/campaign/${camp.id}`} key={camp.id} className="block group">
            <div className="editorial-card h-[340px] rounded-2xl overflow-hidden relative isolate">
              {camp.imageUrl ? (
                <img src={camp.imageUrl} alt={camp.name} className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105 opacity-80 group-hover:opacity-100" />
              ) : (
                <div className="absolute inset-0 w-full h-full bg-[#aa3bff]/10 transition-transform duration-1000 group-hover:scale-105" />
              )}
              <div className="absolute inset-0 dark-gradient-overlay z-10" />
              <div className="absolute inset-0 p-8 flex flex-col justify-end z-20">
                <div className="mb-3 opacity-60 text-[11px] font-mono tracking-widest uppercase text-[#fafafa] bg-black/40 w-max px-3 py-1 rounded-md backdrop-blur-sm">
                  {camp.createdAt ? new Date(camp.createdAt).toLocaleDateString() : 'Draft'}
                </div>
                <h3 className="font-display text-4xl leading-[1.05] text-white group-hover:text-[#fafafa] transition-colors drop-shadow-md">{camp.name}</h3>
              </div>
            </div>
          </Link>
        ))}
      </div>
      
      {!isProcessing && filteredCampaigns.length === 0 && (
        <div className="py-24 text-center border border-dashed border-[var(--color-border-subtle)] rounded-2xl bg-[var(--color-bg-secondary)]/50">
          <p className="text-[var(--color-text-secondary)] text-lg font-light tracking-wide">No campaigns align with this filter.</p>
        </div>
      )}
    </div>
  );
}
