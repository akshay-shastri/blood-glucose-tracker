import React, { useState, useEffect, useRef } from 'react';
import { Calendar, Clock, Activity, AlertCircle, CheckCircle, Plus, Edit2 } from 'lucide-react';
import { readingApi } from '../services/api';

export const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

export function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function ReadingForm({ onReadingSaved, editingReading, onCancelEdit }) {
  const [date, setDate] = useState(getTodayString());
  const [slot, setSlot] = useState(SLOTS[0]);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const cancelTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (cancelTimerRef.current) {
        clearTimeout(cancelTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (editingReading) {
      setDate(editingReading.reading_date);
      setSlot(editingReading.time_slot);
      setValue(String(editingReading.glucose_value));
      setError('');
      setSuccess('');
    } else {
      setDate(getTodayString());
      setSlot(SLOTS[0]);
      setValue('');
    }
  }, [editingReading]);

  const validateForm = () => {
    // Rule 1: Value is required
    if (value === undefined || value === null || String(value).trim() === '') {
      return 'Please enter a glucose value.';
    }

    // Rule 2: Value must be a whole number between 40 and 600
    const num = Number(value);
    if (!Number.isInteger(num) || num < 40 || num > 600) {
      return 'Value must be between 40 and 600 mg/dl.';
    }

    if (!date) {
      return 'Please select a date.';
    }

    // Rule 5: Date cannot be in the future
    if (date > getTodayString()) {
      return 'Date cannot be in the future.';
    }

    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        date,
        slot,
        value: Number(value),
      };

      if (editingReading) {
        await readingApi.updateReading(editingReading.id, payload);
        setSuccess('Reading updated successfully!');
      } else {
        await readingApi.createReading(payload);
        setSuccess('Reading saved successfully!');
        setValue('');
      }

      if (onReadingSaved) {
        onReadingSaved();
      }

      if (editingReading && onCancelEdit) {
        cancelTimerRef.current = setTimeout(() => {
          onCancelEdit();
        }, 1000);
      }
    } catch (err) {
      setError(err.message || 'Failed to save reading.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`surface-card reading-form-card ${editingReading ? 'is-editing' : ''}`}>
      <div className="surface-card-header">
        <div className="card-title-row">
          <div className={`title-icon-badge ${editingReading ? 'badge-amber' : 'badge-indigo'}`}>
            {editingReading ? <Edit2 size={16} /> : <Plus size={18} />}
          </div>
          <div>
            <h3>{editingReading ? 'Edit Glucose Reading' : 'Log New Reading'}</h3>
            <p className="card-subtitle">
              {editingReading
                ? `Updating ${editingReading.reading_date} · ${editingReading.time_slot}`
                : 'Record up to 4 readings per day across meal slots'}
            </p>
          </div>
        </div>
        {editingReading && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelEdit}>
            Cancel Edit
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success" role="status">
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="reading-form-grid">
        <div className="form-group">
          <label htmlFor="reading-date">
            <Calendar size={14} /> Date
          </label>
          <input
            id="reading-date"
            type="date"
            max={getTodayString()}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setError('');
            }}
            required
          />
          <small className="form-hint">Today or earlier</small>
        </div>

        <div className="form-group">
          <label htmlFor="reading-slot">
            <Clock size={14} /> Time Slot
          </label>
          <select
            id="reading-slot"
            value={slot}
            onChange={(e) => {
              setSlot(e.target.value);
              setError('');
            }}
            required
          >
            {SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <small className="form-hint">1 reading per slot</small>
        </div>

        <div className="form-group">
          <label htmlFor="reading-value">
            <Activity size={14} /> Glucose Value (mg/dl)
          </label>
          <input
            id="reading-value"
            type="number"
            placeholder="e.g. 112"
            className="mono-input"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError('');
            }}
            min="40"
            max="600"
            step="1"
          />
          <small className="form-hint">Whole number, 40–600</small>
        </div>

        <div className="form-submit-cell">
          <button
            type="submit"
            className={`btn ${editingReading ? 'btn-amber' : 'btn-primary'} btn-submit`}
            disabled={submitting}
          >
            {submitting
              ? 'Saving...'
              : editingReading
              ? 'Update Reading'
              : 'Add Reading'}
          </button>
        </div>
      </form>
    </div>
  );
}
