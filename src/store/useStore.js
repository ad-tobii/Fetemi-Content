import { create } from 'zustand';
import axios from 'axios';
import { DUMMY_CAMPAIGNS, DUMMY_ARTICLES, DUMMY_PLATFORM_CONTENT } from '../data/dummy';

const simulatedDelay = (data, ms = 1000) => new Promise(resolve => setTimeout(() => resolve(data), ms));

const airtableApi = axios.create({
  baseURL: 'https://api.airtable.com/v0/appdoMkyuVxh8cnMS',
  headers: {
    Authorization: `Bearer ${import.meta.env.VITE_AIRTABLE_BEARER}`
  }
});

export const useStore = create((set, get) => ({
  campaigns: [],
  currentCampaign: null,
  articlesData: [], 
  platformData: null,
  isProcessing: false,
  error: null,
  toasts: [],

  addToast: (message) => {
    const id = Date.now();
    set(state => ({ toasts: [...state.toasts, { id, message }] }));
    setTimeout(() => {
      set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }));
    }, 4000);
  },

  checkRunError: async (runId) => {
    try {
      const response = await airtableApi.get('/tblnqydRLmSo3YfQJ', {
        params: {
          filterByFormula: `{Run ID}="${runId}"`
        }
      });
      if (response.data.records && response.data.records.length > 0) {
        return { 
          hasError: true, 
          severity: response.data.records[0].fields["Severity"], 
          summary: response.data.records[0].fields["Error Summary"] 
        };
      }
      return { hasError: false };
    } catch (e) {
      console.error(e);
      return { hasError: false };
    }
  },

  checkDuplicateCampaign: async (hash) => {
    try {
      const response = await airtableApi.get('/tblsLVOo67KuKu795', {
        params: {
          filterByFormula: `{Campaign Hash}="${hash}"`
        }
      });
      if (response.data.records && response.data.records.length > 0) {
        const sorted = response.data.records.sort((a,b) => new Date(b.createdTime) - new Date(a.createdTime));
        return { 
          isDuplicate: true, 
          campaignName: sorted[0].fields["Campaign Name"],
          campaignId: sorted[0].fields["Campaign ID"] || sorted[0].id
        };
      }
      return { isDuplicate: false };
    } catch (e) {
      console.error(e);
      return { isDuplicate: false };
    }
  },

  submitCampaignToN8n: async (payload) => {
    try {
      await axios.post('https://cohort2pod2.app.n8n.cloud/webhook/3b7a0752-002b-4155-a65c-13339b3a0cb8', payload);
      return true;
    } catch (e) {
      console.error(e);
      get().addToast("Something went wrong submitting your campaign. Please try again.");
      return false;
    }
  },

  fetchRecord: async (tableId, recordId) => {
    try {
      const response = await airtableApi.get(`/${tableId}/${recordId}`);
      return response.data;
    } catch (e) {
      console.error(e);
      return null;
    }
  },
  
  fetchCampaigns: async () => {
    set({ isProcessing: true, error: null });
    try {
      const response = await airtableApi.get('/tblsLVOo67KuKu795');
      const mapped = response.data.records.map(r => ({
        id: r.fields["Campaign ID"] || r.id, 
        name: r.fields["Campaign Name"] || "Unnamed Campaign",
        imageUrl: r.fields["Generated Image"]?.[0]?.thumbnails?.large?.url || null,
        createdAt: r.fields["Created At"] || r.createdTime,
        _recordId: r.id
      }));
      
      // Sort desc by create date generally
      mapped.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      set({ campaigns: mapped, isProcessing: false });
    } catch (err) {
      console.error("Airtable fetchCampaigns error:", err);
      // Fallback to dummy data
      set({ error: err.message, campaigns: DUMMY_CAMPAIGNS, isProcessing: false });
    }
  },

  createCampaign: async (payload) => {
    set({ isProcessing: true, error: null });
    await simulatedDelay(true, 1500); 
    const newCamp = {
      id: `camp_${Date.now()}`,
      name: payload.idea ? payload.idea.slice(0, 25) + "..." : "New Campaign",
      imageUrl: payload.imageInstr ? `https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=800&auto=format&fit=crop&sig=${Date.now()}` : null,
      createdAt: new Date().toISOString()
    };
    DUMMY_CAMPAIGNS.unshift(newCamp);
    
    const angles = payload.angles && payload.angles.length > 0 ? payload.angles : ["Default AI Angle"];
    DUMMY_ARTICLES[newCamp.id] = angles.map((ang, i) => ({
       id: `art_${Date.now()}_${i}`,
       angle: ang,
       snippet: `This is a generated snippet for the angle: ${ang}...`,
       seoOptions: ["automation", "content", "ai"],
       status: "Not Selected",
       versions: [{ id: "v1", content: `Full generated article text for ${ang}.`, timestamp: new Date().toISOString() }]
    }));
    
    // We only update dummy list, subsequent fetch requires navigating to a valid state
    // If the API isn't writing, we can just prepend to state here to mock it.
    set(state => ({ campaigns: [newCamp, ...state.campaigns], isProcessing: false }));
    return newCamp.id;
  },

  fetchArticles: async (campaignId) => {
    set({ isProcessing: true, currentCampaign: campaignId, error: null });
    try {
      const query = `FIND("${campaignId}", {Campaign Link})`;
      const response = await airtableApi.get('/tblCDVXfw4z5QYjbk', {
        params: { filterByFormula: query }
      });

      const mapped = response.data.records.map(r => {
        let versions = [];
        try {
          if (r.fields["Version Vault"]) {
            versions = JSON.parse(r.fields["Version Vault"]).map(v => ({
              id: `v${v.v || v.version || Math.random().toString().slice(2,5)}`,
              content: v.content,
              timestamp: v.timestamp
            }));
            versions.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
          }
        } catch (e) { console.error("Error parsing Version Vault", e); }
        
        if (versions.length === 0 && r.fields["Current Content"]) {
          versions = [{ id: "v1", content: r.fields["Current Content"], timestamp: r.createdTime }];
        }
        
        let seoWords = [];
        if (r.fields["SEO Keywords"]) {
           if (Array.isArray(r.fields["SEO Keywords"])) seoWords = r.fields["SEO Keywords"];
           else if (typeof r.fields["SEO Keywords"] === 'string') seoWords = r.fields["SEO Keywords"].split(',').map(s=>s.trim());
        }

        return {
          id: r.id, 
          angle: r.fields["Angle"] || "Untitled Angle",
          snippet: (r.fields["Current Content"] || "No content").slice(0, 150) + "...",
          seoOptions: seoWords,
          status: r.fields["Status"] || "Not Selected",
          versions,
          _rawContent: r.fields["Current Content"] || ""
        };
      });
      // Fallback if mapped results are empty (simulate empty array or try dummy)
      if (mapped.length === 0 && DUMMY_ARTICLES[campaignId]) {
         set({ articlesData: DUMMY_ARTICLES[campaignId], isProcessing: false });
      } else {
         set({ articlesData: mapped, isProcessing: false });
      }
    } catch (err) {
      console.error("Airtable fetchArticles error:", err);
      set({ error: err.message, articlesData: DUMMY_ARTICLES[campaignId] || [], isProcessing: false });
    }
  },

  saveArticleVersion: async (articleId, newContent) => {
    set({ isProcessing: true });
    await simulatedDelay(true, 800); 
    set((state) => {
      const arts = state.articlesData.map(a => {
        if (a.id === articleId) {
          const v = { id: `v${a.versions.length + 1}`, content: newContent, timestamp: new Date().toISOString() };
          return { ...a, versions: [v, ...a.versions] };
        }
        return a;
      });
      return { articlesData: arts, isProcessing: false };
    });
  },

  reviewWithAI: async (payload) => {
    set({ isProcessing: true });
    await simulatedDelay(true, 1500); 
    set({ isProcessing: false });
  },

  fetchPlatformContent: async (articleId) => {
    set({ isProcessing: true, error: null });
    try {
      const query = `FIND("${articleId}", {Article_Link})`;
      const response = await airtableApi.get('/tblSAK7GcfvWzrY6f', {
        params: { filterByFormula: query }
      });
      
      const mapped = { twitter: [], linkedin: [], newsletter: [] };
      
      response.data.records.forEach(r => {
        let platformId = r.fields["Platform"] ? r.fields["Platform"].toString().toLowerCase() : "";
        if (platformId.includes("twitter") || platformId === 'x') platformId = 'twitter';
        else if (platformId.includes("linkedin")) platformId = 'linkedin';
        else if (platformId.includes("newsletter") || platformId.includes("email")) platformId = 'newsletter';
        else return;

        let versions = [];
        try {
          if (r.fields["Version Vault"]) {
            versions = JSON.parse(r.fields["Version Vault"]).map(v => ({
              id: `v${v.v || v.version || Math.random().toString().slice(2,5)}`,
              content: v.content,
              timestamp: v.timestamp
            }));
            versions.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
          }
        } catch (e) { console.error("Error parsing Version Vault", e); }
        
        if (versions.length === 0 && r.fields["Current Content"]) {
          versions = [{ id: "v1", content: r.fields["Current Content"], timestamp: r.createdTime }];
        }
        if (versions.length > 0) {
           mapped[platformId] = versions; 
           mapped[`${platformId}RecordId`] = r.id;
        }
        
        mapped[`${platformId}Record`] = {
          id: r.id,
          platform: r.fields["Platform"] || platformId,
          content: r.fields["Current Content"],
          status: r.fields["Status"] || "Not Selected",
          scheduledTime: r.fields["Scheduled Time"],
          lastModified: r.fields["Last Modified Time"] || r.createdTime
        };
      });
      
      const hasContent = mapped.twitter.length > 0 || mapped.linkedin.length > 0 || mapped.newsletter.length > 0;
      
      if (!hasContent && DUMMY_PLATFORM_CONTENT[articleId]) {
         set({ platformData: DUMMY_PLATFORM_CONTENT[articleId], isProcessing: false });
      } else if (!hasContent) {
        set({ platformData: null, isProcessing: false });
      } else {
        set({ platformData: mapped, isProcessing: false });
      }

    } catch (err) {
      console.error("Airtable fetchPlatformContent error:", err);
      // Fallback
      set({ error: err.message, platformData: DUMMY_PLATFORM_CONTENT[articleId] || null, isProcessing: false });
    }
  },

  generateAdaptations: async (articleId) => {
    set({ isProcessing: true });
    await simulatedDelay(true, 2000);
    const fakeData = {
      twitter: [{ id: 'v1', content: 'Auto-generated tweet adapted from article.', timestamp: new Date().toISOString() }],
      linkedin: [{ id: 'v1', content: 'Auto-generated professional LinkedIn post detailing the key points of the article.', timestamp: new Date().toISOString() }],
      newsletter: [{ id: 'v1', content: 'Hello Subscribers,\n\nHere is a newly generated newsletter summary.', timestamp: new Date().toISOString() }]
    };
    DUMMY_PLATFORM_CONTENT[articleId] = fakeData;
    set({ platformData: fakeData, isProcessing: false });
  },
  
  savePlatformContent: async (articleId, platform, newContent) => {
    set({ isProcessing: true });
    await simulatedDelay(true, 800);
    set((state) => {
      if (!state.platformData) return state;
      const pd = { ...state.platformData };
      const v = { id: `v${pd[platform].length + 1}`, content: newContent, timestamp: new Date().toISOString() };
      pd[platform] = [v, ...pd[platform]];
      return { platformData: pd, isProcessing: false };
    });
  },

  publishPlatformAction: async (platform) => {
    set({ isProcessing: true });
    await simulatedDelay(true, 1000);
    set({ isProcessing: false });
  },
  
  schedulePlatformAction: async (platform, date) => {
    set({ isProcessing: true });
    await simulatedDelay(true, 1000);
    set({ isProcessing: false });
  }

}));
