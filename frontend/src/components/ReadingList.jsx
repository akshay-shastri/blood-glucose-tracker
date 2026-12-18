import React from 'react';
import { Edit2, Trash2, Calendar, Clock, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { SLOTS } from './ReadingForm';

export function getGlucoseCategory(val) {
  if (val < 70) return { label: 'Low', className: 'pill-low' };
  if (val <= 140) return { label: 'In Range', className: 'pill-normal' };
  if (val <= 180) return { label: 'Elevated', className: 'pill-elevated' };
  return { label: 'High', className: 'pill-high' };
}

export default function ReadingList({
  readings,
  pagination,
  currentPage,
  onPageChange,
  onEditReading,
  onDeleteReading,
  slotFilter,
  onSlotFilterChange,
  loading,
}) {
  return (
    <div className="surface-card">
      <div className="surface-card-header flex-between">
        <div>
          <h3>Logged Readings</h3>
          <p className="card-subtitle">
            {pagination.total} {pagination.total === 1 ? 'entry' : 'entries'} recorded in your journal
          </p>
        </div>

        <div className="filter-pill-group">
          <label htmlFor="slot-filter">Slot</label>
          <select
            id="slot-filter"
            value={slotFilter}
            onChange={(e) => onSlotFilterChange(e.target.value)}
            className="select-compact"
          >
            <option value="">All Slots</option>
            {SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Loading readings...</div>
      ) : readings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon-wrap">
            <Inbox size={28} />
          </div>
          <p className="empty-title">No readings found</p>
          <p className="empty-desc">
            {slotFilter
              ? `No readings recorded for "${slotFilter}". Reset the filter or add a reading.`
              : 'Your journal is empty. Add your first glucose reading from the Overview tab.'}
          </p>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="journal-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time Slot</th>
                  <th>Value</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((r) => {
                  const cat = getGlucoseCategory(r.glucose_value);
                  return (
                    <tr key={r.id}>
                      <td>
                        <div className="date-cell mono">
                          <Calendar size={14} />
                          <span>{r.reading_date}</span>
                        </div>
                      </td>
                      <td>
                        <div className="slot-chip">
                          <Clock size={12} />
                          <span>{r.time_slot}</span>
                        </div>
                      </td>
                      <td>
                        <span className="value-cell mono">{r.glucose_value}</span>
                        <span className="unit-cell"> mg/dl</span>
                      </td>
                      <td>
                        <span className={`status-pill ${cat.className}`}>{cat.label}</span>
                      </td>
                      <td className="text-right">
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn-icon btn-edit"
                            onClick={() => onEditReading(r)}
                            title="Edit reading"
                            aria-label={`Edit reading on ${r.reading_date} ${r.time_slot}`}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon btn-delete"
                            onClick={() => onDeleteReading(r.id)}
                            title="Delete reading"
                            aria-label={`Delete reading on ${r.reading_date} ${r.time_slot}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span className="pagination-info">
              Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> ·{' '}
              {pagination.total} records
            </span>
            <div className="pagination-nav">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={currentPage <= 1}
                onClick={() => onPageChange(currentPage - 1)}
              >
                <ChevronLeft size={15} /> Previous
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={currentPage >= pagination.totalPages}
                onClick={() => onPageChange(currentPage + 1)}
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
