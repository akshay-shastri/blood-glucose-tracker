import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReadingForm, { getTodayString } from '../components/ReadingForm';
import { readingApi } from '../services/api';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/api', () => ({
  readingApi: {
    createReading: vi.fn(),
    updateReading: vi.fn(),
  },
}));

describe('ReadingForm Component (React Testing Library)', () => {
  const onReadingSavedMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders reading form inputs and submit button', () => {
    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    expect(screen.getByLabelText(/Date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Time Slot/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Glucose Value/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Reading/i })).toBeInTheDocument();
  });

  it('validates Rule 1: shows "Please enter a glucose value." when value is empty', async () => {
    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Reading/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(readingApi.createReading).not.toHaveBeenCalled();
  });

  it('validates Rule 2: shows "Value must be between 40 and 600 mg/dl." when value is under 40', async () => {
    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    await userEvent.type(screen.getByLabelText(/Glucose Value/i), '35');
    fireEvent.click(screen.getByRole('button', { name: /Add Reading/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(readingApi.createReading).not.toHaveBeenCalled();
  });

  it('validates Rule 2: shows "Value must be between 40 and 600 mg/dl." when value exceeds 600', async () => {
    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    await userEvent.type(screen.getByLabelText(/Glucose Value/i), '650');
    fireEvent.click(screen.getByRole('button', { name: /Add Reading/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(readingApi.createReading).not.toHaveBeenCalled();
  });

  it('validates Rule 2: shows "Value must be between 40 and 600 mg/dl." when value is decimal', async () => {
    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    await userEvent.type(screen.getByLabelText(/Glucose Value/i), '120.5');
    fireEvent.click(screen.getByRole('button', { name: /Add Reading/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(readingApi.createReading).not.toHaveBeenCalled();
  });

  it('validates Rule 5: shows "Date cannot be in the future." when date is tomorrow or beyond', async () => {
    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    await userEvent.type(screen.getByLabelText(/Glucose Value/i), '115');

    const dateInput = screen.getByLabelText(/Date/i);
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);
    const futureStr = futureDate.toISOString().split('T')[0];

    fireEvent.change(dateInput, { target: { value: futureStr } });
    fireEvent.click(screen.getByRole('button', { name: /Add Reading/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(readingApi.createReading).not.toHaveBeenCalled();
  });

  it('submits valid reading and calls onReadingSaved', async () => {
    readingApi.createReading.mockResolvedValueOnce({
      message: 'Reading recorded successfully!',
      reading: { id: 10, reading_date: getTodayString(), time_slot: 'Morning (fasting)', glucose_value: 110 },
    });

    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    await userEvent.type(screen.getByLabelText(/Glucose Value/i), '110');
    fireEvent.click(screen.getByRole('button', { name: /Add Reading/i }));

    await waitFor(() => {
      expect(readingApi.createReading).toHaveBeenCalledWith({
        date: getTodayString(),
        slot: 'Morning (fasting)',
        value: 110,
      });
      expect(onReadingSavedMock).toHaveBeenCalled();
    });
  });

  it('displays server validation errors properly (e.g. Rule 3 / Rule 4)', async () => {
    readingApi.createReading.mockRejectedValueOnce(
      new Error('You already have an After lunch reading for this date.')
    );

    render(<ReadingForm onReadingSaved={onReadingSavedMock} />);

    await userEvent.type(screen.getByLabelText(/Glucose Value/i), '140');
    fireEvent.click(screen.getByRole('button', { name: /Add Reading/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have an After lunch reading for this date.'
    );
  });
});
