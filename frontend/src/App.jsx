import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import ReadingForm, { SLOTS, getTodayString } from './components/ReadingForm';
import ReadingList from './components/ReadingList';
import ReportsView from './components/ReportsView';
import GlucoseChart from './components/GlucoseChart';
import { readingApi, reportApi } from './services/api';
import {
  Droplet,
  LayoutDashboard,
  BarChart3,
  ListChecks,
  LogOut,
  ShieldCheck,
  Clock,
  Sparkles,
  CheckCircle2,
  Circle,
  AlertCircle,
  CheckCircle,
  Activity,
  ArrowRight,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'history', label: 'Log History', icon: ListChecks },
];

export default function App() {
  const { user, loading: authLoading, login, logout } = useAuth();

  // Navigation tab inside authenticated dashboard
  const [activeTab, setActiveTab] = useState('overview');

  // Auth modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  // Readings state
  const [readings, setReadings] = useState([]);
  const [todayReadings, setTodayReadings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [currentPage, setCurrentPage] = useState(1);
  const [slotFilter, setSlotFilter] = useState('');
  const [editingReading, setEditingReading] = useState(null);
  const [readingsLoading, setReadingsLoading] = useState(false);

  // Reports state
  const [selectedReportDate, setSelectedReportDate] = useState(getTodayString());
  const [reportsData, setReportsData] = useState(null);
  const [reportsLoading, setReportsLoading] = useState(false);

  // Toast notifications
  const [notification, setNotification] = useState(null);

  const showNotification = (msg, type = 'info') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchReadings = useCallback(async () => {
    if (!user) return;
    setReadingsLoading(true);
    try {
      const res = await readingApi.getReadings({
        page: currentPage,
        limit: 10,
        slot: slotFilter || undefined,
      });
      setReadings(res.readings);
      setPagination(res.pagination);
    } catch (err) {
      showNotification(err.message, 'error');
    } finally {
      setReadingsLoading(false);
    }
  }, [user, currentPage, slotFilter]);

  const fetchTodaySlots = useCallback(async () => {
    if (!user) return;
    try {
      const today = getTodayString();
      const res = await readingApi.getReadings({
        startDate: today,
        endDate: today,
        limit: 10,
      });
      setTodayReadings(res.readings);
    } catch {
      // Non-blocking UI widget
    }
  }, [user]);

  const fetchReports = useCallback(async () => {
    if (!user) return;
    setReportsLoading(true);
    try {
      const res = await reportApi.getReports(selectedReportDate);
      setReportsData(res.reports);
    } catch (err) {
      showNotification(err.message, 'error');
    } finally {
      setReportsLoading(false);
    }
  }, [user, selectedReportDate]);

  useEffect(() => {
    if (user) {
      fetchReadings();
      fetchTodaySlots();
      fetchReports();
    } else {
      setReadings([]);
      setTodayReadings([]);
      setReportsData(null);
      setEditingReading(null);
    }
  }, [user, fetchReadings, fetchTodaySlots, fetchReports]);

  const handleReadingSaved = () => {
    fetchReadings();
    fetchTodaySlots();
    fetchReports();
    setEditingReading(null);
  };

  const handleDeleteReading = async (id) => {
    if (!window.confirm('Delete this glucose reading?')) return;
    try {
      await readingApi.deleteReading(id);
      showNotification('Reading deleted.', 'success');
      fetchReadings();
      fetchTodaySlots();
      fetchReports();
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  const handleEditReading = (reading) => {
    setEditingReading(reading);
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAuth = (mode = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const handleQuickDemoLogin = async () => {
    try {
      await login('demo@sweety.app', 'Password123!');
      showNotification('Signed in to demo journal.', 'success');
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  if (authLoading) {
    return (
      <div className="full-screen-loader">
        <Activity className="spinner-icon" size={32} />
        <p>Opening your journal...</p>
      </div>
    );
  }

  const todayMap = new Map(todayReadings.map((r) => [r.time_slot, r]));
  const loggedCount = todayReadings.length;
  const userInitial = user?.name ? user.name.trim().charAt(0).toUpperCase() : 'S';

  return (
    <div className="app-root">
      {notification && (
        <div className={`toast toast-${notification.type}`} role="status">
          {notification.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle size={17} />}
          <span>{notification.msg}</span>
        </div>
      )}

      {!user ? (
        /* ============ GUEST SPLIT LANDING ============ */
        <div className="guest-shell">
          <Navbar onOpenAuth={handleOpenAuth} />

          <main className="guest-hero">
            <div className="hero-left">
              <div className="eyebrow">
                <Sparkles size={13} /> Personal Blood Glucose Journal
              </div>
              <h1 className="hero-heading">
                Calm, clear tracking for every <span>daily reading.</span>
              </h1>
              <p className="hero-copy">
                Log up to four meal-time blood glucose values each day with built-in clinical
                validation, and review daily, month-to-date, and monthly summaries in seconds.
              </p>

              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={handleQuickDemoLogin}
                >
                  Try Demo Journal <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-lg"
                  onClick={() => handleOpenAuth('register')}
                >
                  Sign Up Free
                </button>
              </div>

              <div className="hero-pillars">
                <div className="pillar-item">
                  <Clock size={18} />
                  <div>
                    <strong>4 Meal Slots</strong>
                    <span>Fasting, breakfast, lunch &amp; dinner</span>
                  </div>
                </div>
                <div className="pillar-item">
                  <BarChart3 size={18} />
                  <div>
                    <strong>3 Smart Reports</strong>
                    <span>Daily, MTD &amp; previous month</span>
                  </div>
                </div>
                <div className="pillar-item">
                  <ShieldCheck size={18} />
                  <div>
                    <strong>Private &amp; Secure</strong>
                    <span>bcrypt hashing + isolated accounts</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="hero-right" aria-hidden="true">
              <div className="preview-shell">
                <div className="preview-top">
                  <div>
                    <span className="preview-kicker">SAMPLE DAILY SNAPSHOT</span>
                    <h3>15 Oct 2026</h3>
                  </div>
                  <span className="preview-pill">4 / 4 Logged</span>
                </div>

                <div className="preview-kpi-row">
                  <div className="preview-kpi">
                    <span>Avg</span>
                    <strong className="mono">126.3</strong>
                    <small>mg/dl</small>
                  </div>
                  <div className="preview-kpi">
                    <span>High</span>
                    <strong className="mono text-coral-soft">152</strong>
                    <small>mg/dl</small>
                  </div>
                  <div className="preview-kpi">
                    <span>Low</span>
                    <strong className="mono text-mint-soft">94</strong>
                    <small>mg/dl</small>
                  </div>
                </div>

                <div className="preview-slots">
                  {[
                    { slot: 'Morning (fasting)', val: '94' },
                    { slot: 'After breakfast', val: '132' },
                    { slot: 'After lunch', val: '152' },
                    { slot: 'After dinner', val: '127' },
                  ].map((item) => (
                    <div key={item.slot} className="preview-slot-row">
                      <span>{item.slot}</span>
                      <strong className="mono">{item.val} mg/dl</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </main>

          <footer className="guest-footer">
            <span>Sweety &copy; 2026</span>
            <span>Node.js · Express · PostgreSQL · React</span>
          </footer>
        </div>
      ) : (
        /* ============ AUTHENTICATED SIDEBAR WORKSPACE ============ */
        <div className="workspace-shell">
          <aside className="sidebar">
            <div className="sidebar-brand">
              <div className="brand-icon brand-icon-dark">
                <Droplet size={20} strokeWidth={2.4} />
              </div>
              <div>
                <span className="sidebar-title">Sweety</span>
                <span className="sidebar-sub">Glucose Journal</span>
              </div>
            </div>

            <nav className="sidebar-nav" aria-label="Main navigation">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`nav-link ${activeTab === id ? 'active' : ''}`}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>

            <div className="sidebar-footer">
              <div className="sidebar-user">
                <div className="user-avatar">{userInitial}</div>
                <div className="user-meta">
                  <span className="user-meta-name">{user.name}</span>
                  <span className="user-meta-email">{user.email}</span>
                </div>
              </div>
              <button type="button" className="btn-logout" onClick={logout}>
                <LogOut size={16} />
                <span>Log out</span>
              </button>
            </div>
          </aside>

          <div className="workspace-main">
            {/* Mobile top navigation */}
            <div className="mobile-tabs" role="tablist">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  className={`mobile-tab ${activeTab === id ? 'active' : ''}`}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <header className="workspace-header">
              <div>
                <h2>
                  {activeTab === 'overview' && `Good to see you, ${user.name.split(' ')[0]}`}
                  {activeTab === 'reports' && 'Clinical Reports'}
                  {activeTab === 'history' && 'Reading History'}
                </h2>
                <p className="workspace-date mono">{getTodayString()}</p>
              </div>
              <div className="today-chip">
                <span className="today-chip-dot" />
                <span>
                  Today: <strong className="mono">{loggedCount}/4</strong> logged
                </span>
              </div>
            </header>

            <main className="workspace-content">
              {activeTab === 'overview' && (
                <>
                  {/* Today's 4-slot checklist strip */}
                  <section className="slots-strip" aria-label="Today's reading slots">
                    {SLOTS.map((slot) => {
                      const entry = todayMap.get(slot);
                      return (
                        <div
                          key={slot}
                          className={`slot-status-card ${entry ? 'is-logged' : ''}`}
                        >
                          <div className="slot-status-top">
                            <span className="slot-status-name">{slot}</span>
                            {entry ? (
                              <CheckCircle2 size={16} className="slot-check-icon" />
                            ) : (
                              <Circle size={16} className="slot-empty-icon" />
                            )}
                          </div>
                          {entry ? (
                            <div className="slot-status-val mono">
                              {entry.glucose_value} <span>mg/dl</span>
                            </div>
                          ) : (
                            <div className="slot-status-pending">Pending</div>
                          )}
                        </div>
                      );
                    })}
                  </section>

                  <ReadingForm
                    onReadingSaved={handleReadingSaved}
                    editingReading={editingReading}
                    onCancelEdit={() => setEditingReading(null)}
                  />

                  <ReportsView
                    reportsData={reportsData}
                    selectedDate={selectedReportDate}
                    onDateChange={setSelectedReportDate}
                    loading={reportsLoading}
                    compact
                  />

                  {reportsData?.monthToDate?.readings?.length > 0 && (
                    <GlucoseChart
                      readings={reportsData.monthToDate.readings}
                      dateLabel={reportsData.monthToDate.dateRange.label}
                    />
                  )}
                </>
              )}

              {activeTab === 'reports' && (
                <>
                  <ReportsView
                    reportsData={reportsData}
                    selectedDate={selectedReportDate}
                    onDateChange={setSelectedReportDate}
                    loading={reportsLoading}
                  />

                  {reportsData?.monthToDate?.readings?.length > 0 && (
                    <GlucoseChart
                      readings={reportsData.monthToDate.readings}
                      dateLabel={reportsData.monthToDate.dateRange.label}
                    />
                  )}
                </>
              )}

              {activeTab === 'history' && (
                <ReadingList
                  readings={readings}
                  pagination={pagination}
                  currentPage={currentPage}
                  onPageChange={setCurrentPage}
                  onEditReading={handleEditReading}
                  onDeleteReading={handleDeleteReading}
                  slotFilter={slotFilter}
                  onSlotFilterChange={(s) => {
                    setSlotFilter(s);
                    setCurrentPage(1);
                  }}
                  loading={readingsLoading}
                />
              )}
            </main>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
