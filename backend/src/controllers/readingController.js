const { query } = require('../config/db');

const VALID_SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

// Helper to get today's date in YYYY-MM-DD (local time)
function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Strict YYYY-MM-DD calendar date validation (rejects e.g. 2026-02-31)
function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

// Parse positive integer route parameter
function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId))) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Helper for grammar: "an After lunch" vs "a Morning (fasting)"
function duplicateSlotError(slot) {
  const article = slot.toLowerCase().startsWith('a') ? 'an' : 'a';
  return `You already have ${article} ${slot} reading for this date.`;
}

// POST /api/readings
async function createReading(req, res) {
  try {
    const userId = req.user.id;
    const { date, reading_date, time_slot, slot, value, glucose_value } = req.body;

    const rawDate = String(reading_date || date || '').trim();
    const rawSlot = String(time_slot || slot || '').trim();
    const rawValue = glucose_value !== undefined ? glucose_value : value;

    // Rule 1: Value is required
    if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
      return res.status(400).json({ error: 'Please enter a glucose value.' });
    }

    // Rule 2: Value must be a whole number between 40 and 600
    const numValue = Number(rawValue);
    if (!Number.isInteger(numValue) || numValue < 40 || numValue > 600) {
      return res.status(400).json({ error: 'Value must be between 40 and 600 mg/dl.' });
    }

    // Date validation
    if (!rawDate) {
      return res.status(400).json({ error: 'Please select a date.' });
    }
    if (!isValidDateString(rawDate)) {
      return res.status(400).json({ error: 'Please provide a valid date in YYYY-MM-DD format.' });
    }

    // Rule 5: Date cannot be in the future
    const todayStr = getTodayString();
    if (rawDate > todayStr) {
      return res.status(400).json({ error: 'Date cannot be in the future.' });
    }

    // Slot validation
    if (!rawSlot || !VALID_SLOTS.includes(rawSlot)) {
      return res.status(400).json({
        error: `Please select a valid time slot: ${VALID_SLOTS.join(', ')}`,
      });
    }

    // Rule 4: Maximum 4 readings per day
    const countRes = await query(
      `SELECT COUNT(*)::int as count FROM readings 
       WHERE user_id = $1 AND reading_date = $2`,
      [userId, rawDate]
    );
    if (countRes.rows[0].count >= 4) {
      return res.status(400).json({ error: 'You can add only 4 readings per day.' });
    }

    // Rule 3: Only one reading per slot per day
    const existingSlotRes = await query(
      `SELECT id FROM readings 
       WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3`,
      [userId, rawDate, rawSlot]
    );
    if (existingSlotRes.rows.length > 0) {
      return res.status(400).json({ error: duplicateSlotError(rawSlot) });
    }

    // Insert reading
    const insertRes = await query(
      `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, TO_CHAR(reading_date, 'YYYY-MM-DD') as reading_date, time_slot, glucose_value, created_at, updated_at`,
      [userId, rawDate, rawSlot, numValue]
    );

    return res.status(201).json({
      message: 'Reading recorded successfully!',
      reading: insertRes.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const slot = String(req.body.time_slot || req.body.slot || '').trim();
      return res.status(400).json({ error: duplicateSlotError(slot) });
    }
    console.error('Create reading error:', err);
    return res.status(500).json({ error: 'Server error while creating reading.' });
  }
}

// GET /api/readings (Supports bonus pagination: ?page=1&limit=20)
async function getReadings(req, res) {
  try {
    const userId = req.user.id;
    const { page, limit, startDate, endDate, slot } = req.query;

    const whereClauses = ['user_id = $1'];
    const params = [userId];

    if (startDate) {
      if (!isValidDateString(startDate)) {
        return res.status(400).json({ error: 'Invalid startDate format. Use YYYY-MM-DD.' });
      }
      params.push(startDate);
      whereClauses.push(`reading_date >= $${params.length}`);
    }

    if (endDate) {
      if (!isValidDateString(endDate)) {
        return res.status(400).json({ error: 'Invalid endDate format. Use YYYY-MM-DD.' });
      }
      params.push(endDate);
      whereClauses.push(`reading_date <= $${params.length}`);
    }

    if (slot && VALID_SLOTS.includes(slot)) {
      params.push(slot);
      whereClauses.push(`time_slot = $${params.length}`);
    }

    const whereStr = whereClauses.join(' AND ');

    // Total count for pagination
    const totalCountRes = await query(
      `SELECT COUNT(*)::int as total FROM readings WHERE ${whereStr}`,
      params
    );
    const total = totalCountRes.rows[0].total;

    // Apply pagination (default limit 20, capped at 100)
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const pageNum = parsedPage > 0 ? parsedPage : 1;
    const limitNum = parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;
    const offset = (pageNum - 1) * limitNum;

    params.push(limitNum);
    const limitParamIndex = params.length;
    params.push(offset);
    const offsetParamIndex = params.length;

    const readingsRes = await query(
      `SELECT id, user_id, TO_CHAR(reading_date, 'YYYY-MM-DD') as reading_date, 
              time_slot, glucose_value, created_at, updated_at
       FROM readings
       WHERE ${whereStr}
       ORDER BY reading_date DESC, 
         CASE time_slot
           WHEN 'Morning (fasting)' THEN 1
           WHEN 'After breakfast' THEN 2
           WHEN 'After lunch' THEN 3
           WHEN 'After dinner' THEN 4
           ELSE 5
         END ASC
       LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}`,
      params
    );

    return res.status(200).json({
      readings: readingsRes.rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    console.error('Get readings error:', err);
    return res.status(500).json({ error: 'Server error while fetching readings.' });
  }
}

// GET /api/readings/:id
async function getReadingById(req, res) {
  try {
    const userId = req.user.id;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid reading ID.' });
    }

    const result = await query(
      `SELECT id, user_id, TO_CHAR(reading_date, 'YYYY-MM-DD') as reading_date, 
              time_slot, glucose_value, created_at, updated_at
       FROM readings
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    return res.status(200).json({ reading: result.rows[0] });
  } catch (err) {
    console.error('Get reading by id error:', err);
    return res.status(500).json({ error: 'Server error fetching reading.' });
  }
}

// PUT /api/readings/:id
async function updateReading(req, res) {
  try {
    const userId = req.user.id;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid reading ID.' });
    }

    const { date, reading_date, time_slot, slot, value, glucose_value } = req.body;

    // Check reading existence and ownership
    const existing = await query(
      `SELECT id, TO_CHAR(reading_date, 'YYYY-MM-DD') as reading_date, time_slot, glucose_value
       FROM readings WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    const current = existing.rows[0];
    const targetDate = String(reading_date || date || current.reading_date).trim();
    const targetSlot = String(time_slot || slot || current.time_slot).trim();
    const rawValue = glucose_value !== undefined ? glucose_value : value;

    // Rule 1: Value is required
    if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
      return res.status(400).json({ error: 'Please enter a glucose value.' });
    }

    // Rule 2: Value must be a whole number between 40 and 600
    const numValue = Number(rawValue);
    if (!Number.isInteger(numValue) || numValue < 40 || numValue > 600) {
      return res.status(400).json({ error: 'Value must be between 40 and 600 mg/dl.' });
    }

    // Date format validation
    if (!isValidDateString(targetDate)) {
      return res.status(400).json({ error: 'Please provide a valid date in YYYY-MM-DD format.' });
    }

    // Rule 5: Date cannot be in the future
    const todayStr = getTodayString();
    if (targetDate > todayStr) {
      return res.status(400).json({ error: 'Date cannot be in the future.' });
    }

    // Slot validation
    if (!VALID_SLOTS.includes(targetSlot)) {
      return res.status(400).json({
        error: `Please select a valid time slot: ${VALID_SLOTS.join(', ')}`,
      });
    }

    // Rule 4: If date changed, check max 4 readings on new date first
    if (targetDate !== current.reading_date) {
      const countRes = await query(
        `SELECT COUNT(*)::int as count FROM readings 
         WHERE user_id = $1 AND reading_date = $2 AND id != $3`,
        [userId, targetDate, id]
      );
      if (countRes.rows[0].count >= 4) {
        return res.status(400).json({ error: 'You can add only 4 readings per day.' });
      }
    }

    // Rule 3: Only one reading per slot per day (check collision with other readings)
    const slotCollision = await query(
      `SELECT id FROM readings 
       WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3 AND id != $4`,
      [userId, targetDate, targetSlot, id]
    );
    if (slotCollision.rows.length > 0) {
      return res.status(400).json({ error: duplicateSlotError(targetSlot) });
    }

    // Update
    const updateRes = await query(
      `UPDATE readings
       SET reading_date = $1, time_slot = $2, glucose_value = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND user_id = $5
       RETURNING id, user_id, TO_CHAR(reading_date, 'YYYY-MM-DD') as reading_date, 
                 time_slot, glucose_value, created_at, updated_at`,
      [targetDate, targetSlot, numValue, id, userId]
    );

    return res.status(200).json({
      message: 'Reading updated successfully!',
      reading: updateRes.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      const slot = String(req.body.time_slot || req.body.slot || '').trim();
      return res.status(400).json({ error: duplicateSlotError(slot) });
    }
    console.error('Update reading error:', err);
    return res.status(500).json({ error: 'Server error while updating reading.' });
  }
}

// DELETE /api/readings/:id
async function deleteReading(req, res) {
  try {
    const userId = req.user.id;
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid reading ID.' });
    }

    const result = await query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    return res.status(200).json({ message: 'Reading deleted successfully!' });
  } catch (err) {
    console.error('Delete reading error:', err);
    return res.status(500).json({ error: 'Server error while deleting reading.' });
  }
}

module.exports = {
  createReading,
  getReadings,
  getReadingById,
  updateReading,
  deleteReading,
  VALID_SLOTS,
  getTodayString,
  isValidDateString,
};
