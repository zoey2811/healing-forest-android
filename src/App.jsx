import React, { useState } from 'react';
import { getCurrentUser, logout } from './core/account-service.js';
import LoginPage from './pages/LoginPage.jsx';
import ForestHomePage from './pages/ForestHomePage.jsx';
import ZoneScenePage from './pages/ZoneScenePage.jsx';
import TrainHubPage from './pages/TrainHubPage.jsx';
import TrainPage from './pages/TrainPage.jsx';
import PkPage from './pages/PkPage.jsx';
import { FriendsPage, ChatPage, VisitForestPage } from './pages/SocialPages.jsx';
import { AnalysisPage, TherapistPage, ProfilePage } from './pages/ClinicalPages.jsx';

const PATIENT_TABS = [
  { id: 'home', label: '森林', icon: '🌲' },
  { id: 'train-hub', label: '训练', icon: '🎯' },
  { id: 'pk', label: 'PK', icon: '🏆' },
  { id: 'friends', label: '好友', icon: '💬' },
  { id: 'profile', label: '我的', icon: '👤' },
];

export default function App() {
  const [user, setUser] = useState(() => getCurrentUser());
  const [route, setRoute] = useState(() => {
    const u = getCurrentUser();
    if (!u) return { name: 'login', params: {} };
    return { name: u.role === 'therapist' ? 'therapist' : 'home', params: {} };
  });
  const [history, setHistory] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(String(msg || ''));
    clearTimeout(window.__hfToastTimer);
    window.__hfToastTimer = setTimeout(() => setToast(''), 2200);
  };

  const navigate = (name, params = {}) => {
    setHistory((h) => [...h.slice(-8), route]);
    setRoute({ name, params });
    window.scrollTo(0, 0);
  };

  const goBack = () => {
    setHistory((h) => {
      if (h.length === 0) {
        setRoute({ name: user && user.role === 'therapist' ? 'therapist' : 'home', params: {} });
        return [];
      }
      const prev = h[h.length - 1];
      setRoute(prev);
      return h.slice(0, -1);
    });
  };

  const handleLoginSuccess = (u) => {
    setUser(u);
    setHistory([]);
    setRoute({ name: u.role === 'therapist' ? 'therapist' : 'home', params: {} });
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    setHistory([]);
    setRoute({ name: 'login', params: {} });
  };

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  const showBottomTab =
    user &&
    user.role === 'patient' &&
    ['home', 'train-hub', 'pk', 'friends', 'profile'].includes(route.name);

  return (
    <div className={`app-shell ${showBottomTab ? '' : 'no-tab'}`}>
      {toast && <div className="toast-banner">{toast}</div>}

      {!user || route.name === 'login' ? (
        <LoginPage onLoginSuccess={handleLoginSuccess} showToast={showToast} />
      ) : route.name === 'home' ? (
        <ForestHomePage
          user={user}
          onNavigate={navigate}
          refreshKey={refreshKey}
          onRefresh={triggerRefresh}
          showToast={showToast}
        />
      ) : route.name === 'zone-scene' ? (
        <ZoneScenePage
          zoneId={route.params.zoneId}
          ownerId={route.params.ownerId || user.id}
          readonly={!!route.params.readonly}
          onBack={goBack}
          onRefresh={triggerRefresh}
          showToast={showToast}
        />
      ) : route.name === 'train-hub' ? (
        <TrainHubPage user={user} onNavigate={navigate} />
      ) : route.name === 'train' ? (
        <TrainPage
          user={user}
          params={route.params}
          onBack={goBack}
          onRefresh={triggerRefresh}
          showToast={showToast}
        />
      ) : route.name === 'pk' ? (
        <PkPage user={user} onRefresh={triggerRefresh} showToast={showToast} />
      ) : route.name === 'friends' ? (
        <FriendsPage user={user} onNavigate={navigate} showToast={showToast} />
      ) : route.name === 'chat' ? (
        <ChatPage
          user={user}
          peerId={route.params.peerId}
          onNavigate={navigate}
          onBack={goBack}
          showToast={showToast}
        />
      ) : route.name === 'visit-forest' ? (
        <VisitForestPage
          user={user}
          friendId={route.params.friendId}
          onNavigate={navigate}
          onBack={goBack}
          onRefresh={triggerRefresh}
          showToast={showToast}
        />
      ) : route.name === 'analysis' ? (
        <AnalysisPage patientId={route.params.patientId || user.id} onBack={goBack} />
      ) : route.name === 'therapist' ? (
        <TherapistPage
          user={user}
          onNavigate={navigate}
          onLogout={handleLogout}
          showToast={showToast}
        />
      ) : (
        <ProfilePage
          user={user}
          onUserUpdated={setUser}
          onLogout={handleLogout}
          onBack={user.role === 'therapist' ? goBack : null}
          showToast={showToast}
        />
      )}

      {showBottomTab && (
        <nav className="bottom-nav">
          {PATIENT_TABS.map((t) => (
            <div
              key={t.id}
              className={`nav-item ${route.name === t.id ? 'active' : ''}`}
              onClick={() => {
                setHistory([]);
                setRoute({ name: t.id, params: {} });
                window.scrollTo(0, 0);
              }}
            >
              <span className="nav-icon">{t.icon}</span>
              <span>{t.label}</span>
            </div>
          ))}
        </nav>
      )}
    </div>
  );
}
