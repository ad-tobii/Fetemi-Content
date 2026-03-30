import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import NewCampaign from './pages/NewCampaign';
import CampaignManagement from './pages/CampaignManagement';
import ArticleView from './pages/ArticleView';
import PlatformAdaptation from './pages/PlatformAdaptation';
import PlatformPostView from './pages/PlatformPostView';

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new" element={<NewCampaign />} />
          <Route path="/campaign/:id" element={<CampaignManagement />} />
          <Route path="/campaign/:id/article/:articleId" element={<ArticleView />} />
          <Route path="/campaign/:id/adapt/:articleId" element={<PlatformAdaptation />} />
          <Route path="/campaign/:id/adapt/:articleId/:platformId" element={<PlatformPostView />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
