import React, { Component, useEffect, useRef, useState } from 'react';
import {
  getCurrentUser,
  logout,
  refreshSnapshotAsync,
  getSocialOverviewAsync,
} from './core/account-service.js';
import LoginPage from './pages/LoginPage.jsx';
import ForestHomePage from './pages/ForestHomePage.jsx';
import ZoneScenePage from './pages/ZoneScenePage.jsx';
import TrainHubPage from './pages/TrainHubPage.jsx';
import TrainPage from './pages/TrainPage.jsx';
import PkPage from './pages/PkPage.jsx';
import { FriendsPage, ChatPage, VisitForestPage } from './pages/SocialPages.jsx';
import { AnalysisPage, TherapistPage, ProfilePage } from './pages/ClinicalPages.jsx';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, msg: '' };
  }
  static getDerivedStateFromError(err) {
    return { hasError: true, msg: (err && err.message) || '页面渲染异常' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="page-pad" style={{ textAlign: 'center', paddingTop: 60 }}>
          <div style={{ fontSize: 38 }}>🌿</div>
          <div style={{ fontSize: 16, fontWeight: 800, marginTop: 10 }}>森林页面已自动保护</div>
          <div style={{ fontSize: 12, color: '#5b7b6c', margin: '8px 0 18px' }}>{this.state.msg}</div>
          <button
            className="btn btn-primary"
            onClick={() => {
              this.setState({ hasError: false, msg: '' });
              this.props.onRecover && this.props.onRecover();
            }}
          >
            🌲 返回森林首页
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// 与原微信小程序 bottom-dock 1:1 保持完全一致的 6 栏导航
const PATIENT_TABS = [
  { id: 'home', label: '森林', icon: '🏡' },
  { id: 'train-hub', label: '训练', icon: '🎯' },
  { id: 'friends', label: '好友', icon: '💬' },
  { id: 'pk', label: 'PK', icon: '⚔️' },
  { id: 'analysis', label: '报告', icon: '📊' },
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
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [switchModalOpen, setSwitchModalOpen] = useState(false);

  const showToast = (msg) => {
    setToast(String(msg || ''));
    clearTimeout(window.__hfToastTimer);
    window.__hfToastTimer = setTimeout(() => setToast(''), 3200);
  };

  const navigate = (name, params = {}) => {
    setHistory((h) => [...h.slice(-8), route]);
    setRoute({ name, params });
    window.scrollTo(0, 0);
  };

  const goHome = () => {
    setHistory([]);
    setRoute({ name: user && user.role === 'therapist' ? 'therapist' : 'home', params: {} });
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
    setSwitchModalOpen(false);
    logout();
    setUser(null);
    setUnreadTotal(0);
    setHistory([]);
    setRoute({ name: 'login', params: {} });
  };

  const requestSwitchAccount = () => {
    setSwitchModalOpen(true);
  };

  const triggerRefresh = () => setRefreshKey((k) => k + 1);
  const lastBackTsRef = useRef(0);
  const navStateRef = useRef({ user, route, history });
  navStateRef.current = { user, route, history };

  // 拦截安卓系统返回键 / 全面屏侧滑手势 / 电视遥控器返回键（子页面返回主页，主页连按两次退出）
  useEffect(() => {
    const onBack = () => {
      const { user: curUser, route: curRoute, history: curHist } = navStateRef.current;
      const homeName = curUser && curUser.role === 'therapist' ? 'therapist' : 'home';
      const isAtRoot = !curUser || curRoute.name === 'login' || curRoute.name === homeName;

      if (!isAtRoot) {
        if (curHist.length > 0 && ['chat', 'visit-forest', 'zone-scene'].includes(curRoute.name)) {
          goBack();
        } else {
          goHome();
        }
        return;
      }

      const now = Date.now();
      if (now - lastBackTsRef.current < 2000) {
        if (window.AndroidBridge && typeof window.AndroidBridge.exitApp === 'function') {
          window.AndroidBridge.exitApp();
        }
      } else {
        lastBackTsRef.current = now;
        showToast('再按一次返回键退出治愈森林');
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') {
        e.preventDefault();
        onBack();
      }
    };

    window.addEventListener('androidBackButton', onBack);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('androidBackButton', onBack);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // 登录态下自动向 CloudBase 拉取最新云端快照与未读消息红点
  useEffect(() => {
    if (!user || !user.id) return;
    let alive = true;
    const sync = () => {
      refreshSnapshotAsync(user.id).then((snap) => {
        if (alive && snap && snap.ok && snap.user) {
          setUser(snap.user);
          setRefreshKey((k) => k + 1);
        }
      });
      getSocialOverviewAsync(user.id).then((ov) => {
        if (alive && ov && ov.ok) {
          setUnreadTotal(Number(ov.totalUnread || 0));
        }
      });
    };
    sync();
    const timer = setInterval(sync, 12000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [user && user.id, route.name]);

  const showBottomTab =
    user &&
    user.role === 'patient' &&
    ['home', 'train-hub', 'friends', 'pk', 'analysis', 'profile'].includes(route.name);

  return (
    <ErrorBoundary onRecover={goHome}>
      <div className={`app-shell ${showBottomTab ? '' : 'no-tab'}`}>
        {toast && <div className="toast-banner">{toast}</div>}

        {!user || route.name === 'login' ? (
          <LoginPage onLoginSuccess={handleLoginSuccess} showToast={showToast} />
        ) : route.name === 'home' ? (
          <ForestHomePage
            user={user}
            onNavigate={navigate}
            onLogout={requestSwitchAccount}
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
          <TrainHubPage user={user} onNavigate={navigate} onGoHome={goHome} />
        ) : route.name === 'train' ? (
          <TrainPage
            user={user}
            params={route.params}
            onBack={goHome}
            onRefresh={triggerRefresh}
            showToast={showToast}
          />
        ) : route.name === 'pk' ? (
          <PkPage
            user={user}
            inviteParams={route.params}
            onGoHome={goHome}
            onRefresh={triggerRefresh}
            showToast={showToast}
          />
        ) : route.name === 'friends' ? (
          <FriendsPage user={user} onNavigate={navigate} onGoHome={goHome} showToast={showToast} />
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
          <AnalysisPage
            patientId={route.params.patientId || user.id}
            onBack={goHome}
            backLabel={user.role === 'therapist' ? '🩺 返回工作台' : '🌲 返回森林'}
          />
        ) : route.name === 'therapist' ? (
          <TherapistPage
            user={user}
            onNavigate={navigate}
            onLogout={requestSwitchAccount}
            showToast={showToast}
          />
        ) : (
          <ProfilePage
            user={user}
            onUserUpdated={setUser}
            onLogout={requestSwitchAccount}
            onForceLogout={handleLogout}
            onBack={goHome}
            showToast={showToast}
          />
        )}

        {switchModalOpen && (
          <div className="modal-mask" onClick={() => setSwitchModalOpen(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="section-title" style={{ marginBottom: 8 }}>确认切换账号？</div>
              <div style={{ fontSize: 13, color: '#5b7b6c', lineHeight: 1.6, marginBottom: 16 }}>
                当前账号（{user && user.id}）将退出并返回初始登录界面，您的训练记录与森林进度已自动保存。
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setSwitchModalOpen(false)}>
                  取消
                </button>
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleLogout}>
                  确认切换
                </button>
              </div>
            </div>
          </div>
        )}

        {showBottomTab && (
          <nav className="bottom-nav">
            {PATIENT_TABS.map((t) => (
              <div
                key={t.id}
                className={`nav-item ${route.name === t.id ? 'active' : ''}`}
                style={{ position: 'relative' }}
                onClick={() => {
                  setHistory([]);
                  setRoute({ name: t.id, params: {} });
                  window.scrollTo(0, 0);
                }}
              >
                <span className="nav-icon">{t.icon}</span>
                {t.id === 'friends' && unreadTotal > 0 && (
                  <span
                    className="unread-dot-badge"
                    style={{ position: 'absolute', top: 0, right: '18%' }}
                  >
                    {unreadTotal > 99 ? '99+' : unreadTotal}
                  </span>
                )}
                <span>{t.label}</span>
              </div>
            ))}
          </nav>
        )}
      </div>
    </ErrorBoundary>
  );
}
