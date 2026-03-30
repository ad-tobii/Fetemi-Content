export const DUMMY_CAMPAIGNS = [
  {
    id: "camp_1",
    name: "Q4 Marketing Push (AI Tools)",
    imageUrl: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "camp_2",
    name: "SaaS Launch Announcement",
    imageUrl: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=800&auto=format&fit=crop",
  },
  {
    id: "camp_3",
    name: "Internal Engineering Newsletter",
    imageUrl: null,
  }
];

export const DUMMY_ARTICLES = {
  camp_1: [
    {
      id: "art_1",
      angle: "Technical Deep Dive",
      snippet: "Exploring the intricate architecture behind modern AI toolchains and web applications.",
      seoOptions: ["architecture", "web", "performance"],
      versions: [
        { id: "v1", content: "Exploring the intricate architecture behind modern web applications. This covers scalable databases, prompt optimization, and low-latency LLM inference architectures. By leaning into these paradigms, we unlock 10x performance improvements.", timestamp: "2023-10-01T10:00:00Z" }
      ]
    },
    {
      id: "art_2",
      angle: "Business Case",
      snippet: "How adopting AI-first architecture saves 40% in operational costs.",
      seoOptions: ["roi", "cost-saving", "management"],
      versions: [
        { id: "v1", content: "How moving to the new stack saves 40% in operational costs. We cover exact metrics, budget allocations, and case studies proving that an AI-driven overhaul is a financial necessity, not merely a tech upgrade.", timestamp: "2023-10-01T11:00:00Z" }
      ]
    },
    {
      id: "art_3",
      angle: "Founder's Vision",
      snippet: "Why we decided to rebuild from scratch instead of refactoring.",
      seoOptions: ["vision", "startup", "leadership"],
      versions: [
        { id: "v2", content: "Our company faced a critical juncture. Why we decided to rebuild from scratch instead of refactoring. It was the hardest decision of the year, but absolutely necessary to future-proof the business against rapid AI advancements.", timestamp: "2023-10-02T09:00:00Z" },
        { id: "v1", content: "Why we decided to rebuild from scratch instead of refactoring. It was hard.", timestamp: "2023-10-01T12:00:00Z" }
      ]
    }
  ],
  camp_2: [
    {
      id: "art_4",
      angle: "Product Launch",
      snippet: "Announcing the unified dashboard for 10x productivity.",
      seoOptions: ["launch", "product", "saas"],
      versions: [
        { id: "v1", content: "Announcing our new unified dashboard designed for ultimate workflow efficiency.", timestamp: "2023-10-05T08:00:00Z" }
      ]
    }
  ]
};

export const DUMMY_PLATFORM_CONTENT = {
  "art_1": {
    "twitter": [
      { id: "v1", content: "Just published a deep dive on our new AI architecture! 🚀 #webperf #ai", timestamp: "2023-10-01T10:30:00Z" }
    ],
    "linkedin": [
      { id: "v1", content: "Thrilled to share our latest architecture teardown. Read about how we scaled to 1M users using localized LLM caching and semantic routing grids.", timestamp: "2023-10-01T10:30:00Z" }
    ],
    "newsletter": [
      { id: "v1", content: "Hello Subscribers,\n\nThis week we explore the intricate architecture that powers our new capabilities. Find out how moving to a semantic layer reduced load times by 50%.\n\nBest,\nThe Engineering Team", timestamp: "2023-10-01T10:30:00Z" }
    ]
  }
};
