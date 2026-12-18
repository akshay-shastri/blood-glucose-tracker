import React from 'react';
import { Calendar, ArrowUpRight, ArrowDownRight, Activity, Clock, Inbox } from 'lucide-react';
import { getGlucoseCategory } from './ReadingList';

function ReportCard({ title, periodLabel, summary, readings, showList = false, accentClass = '' }) {
  const hasData = summary && summary.count > 0;

  return (
    <div className={`report-panel ${accentClass}`}>
      <div className="report-panel-head">
        <div>
          <h4>{title}</h4>
          <span className="report-period">{periodLabel}</span>
        </div>
        <span className={`count-pill ${hasData ? 'count-active' : 'count-empty'}`}>
          {summary ? summary.count : 0} {summary && summary.count === 1 ? 'reading' : 'readings'}
        </span>
      </div>

      {!hasData ? (
        <div className="report-empty">
          <Inbox size={26} />
          <p className="report-empty-title">No readings yet</p>
          <span>Nothing logged for this period.</span>
        </div>
      ) : (
        <>
          <div className="report-metrics">
            <div className="metric-block metric-featured">
              <span className="metric-label">
                <Activity size={13} /> Average
              </span>
              <span className="metric-number mono">
                {summary.average !== null ? Number(summary.average).toFixed(1) : '-'}
              </span>
              <span className="metric-unit">mg/dl</span>
            </div>

            <div className="metric-block">
              <span className="metric-label text-danger">
                <ArrowUpRight size={13} /> Highest
              </span>
              <span className="metric-number mono">{summary.highest}</span>
              <span className="metric-unit">mg/dl</span>
            </div>

            <div className="metric-block">
              <span className="metric-label text-success">
                <ArrowDownRight size={13} /> Lowest
              </span>
              <span className="metric-number mono">{summary.lowest}</span>
              <span className="metric-unit">mg/dl</span>
            </div>
          </div>

          {showList && readings && readings.length > 0 && (
            <div className="daily-breakdown">
              <span className="breakdown-label">Daily slot breakdown</span>
              <div className="breakdown-list">
                {readings.map((r) => {
                  const cat = getGlucoseCategory(r.glucose_value);
                  return (
                    <div key={r.id} className="breakdown-row">
                      <span className="breakdown-slot">
                        <Clock size={13} />
                        {r.time_slot}
                      </span>
                      <div className="breakdown-right">
                        <span className="mono breakdown-val">{r.glucose_value} mg/dl</span>
                        <span className={`status-pill pill-xs ${cat.className}`}>{cat.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ReportsView({
  reportsData,
  selectedDate,
  onDateChange,
  loading,
  compact = false,
}) {
  const daily = reportsData?.daily;
  const monthToDate = reportsData?.monthToDate;
  const monthly = reportsData?.monthly;

  return (
    <div className={compact ? 'reports-section-compact' : 'surface-card'}>
      <div className={`surface-card-header flex-between ${compact ? 'compact-head' : ''}`}>
        <div>
          <h3>{compact ? 'Report Snapshot' : 'Glucose Reports'}</h3>
          <p className="card-subtitle">
            Daily, month-to-date, and full previous month statistics
          </p>
        </div>

        <div className="date-toolbar">
          <label htmlFor="report-date-selector" className="date-toolbar-label">
            <Calendar size={14} /> Date
          </label>
          <input
            id="report-date-selector"
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="date-input mono"
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onDateChange('2026-10-15')}
            title="Jump to sample date (15 Oct 2026)"
          >
            15 Oct 2026
          </button>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Calculating reports...</div>
      ) : (
        <div className="reports-grid">
          <ReportCard
            title="Daily"
            periodLabel={daily?.dateRange?.label || selectedDate}
            summary={daily?.summary}
            readings={daily?.readings}
            showList={!compact}
            accentClass="panel-primary"
          />

          <ReportCard
            title="Month-to-Date"
            periodLabel={monthToDate?.dateRange?.label || '1st to selected date'}
            summary={monthToDate?.summary}
            accentClass="panel-primary-light"
          />

          <ReportCard
            title="Monthly"
            periodLabel={monthly?.dateRange?.label || 'Previous month'}
            summary={monthly?.summary}
            accentClass="panel-ink"
          />
        </div>
      )}
    </div>
  );
}
