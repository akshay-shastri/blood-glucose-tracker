const { query } = require('../config/db');
const { isValidDateString, getTodayString } = require('./readingController');

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatReadableDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

function formatReadableRange(startStr, endStr) {
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  if (sy === ey) {
    return `${sd} ${MONTH_NAMES[sm - 1]} – ${ed} ${MONTH_NAMES[em - 1]} ${ey}`;
  }
  return `${sd} ${MONTH_NAMES[sm - 1]} ${sy} – ${ed} ${MONTH_NAMES[em - 1]} ${ey}`;
}

// Helper to calculate previous month range
function getPreviousMonthRange(year, month) {
  let prevYear = year;
  let prevMonth = month - 1;
  if (prevMonth < 1) {
    prevMonth = 12;
    prevYear = year - 1;
  }
  const prevMonthStr = String(prevMonth).padStart(2, '0');
  const prevYearStr = String(prevYear);
  const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
  const lastDayStr = String(lastDay).padStart(2, '0');

  return {
    startDate: `${prevYearStr}-${prevMonthStr}-01`,
    endDate: `${prevYearStr}-${prevMonthStr}-${lastDayStr}`,
    label: `${prevYearStr}-${prevMonthStr}`,
  };
}

// GET /api/reports?date=YYYY-MM-DD
async function getReports(req, res) {
  try {
    const userId = req.user.id;
    const selectedDate = req.query.date ? String(req.query.date).trim() : getTodayString();

    if (!isValidDateString(selectedDate)) {
      return res.status(400).json({ error: 'Please provide a valid date in YYYY-MM-DD format.' });
    }

    const [yearStr, monthStr] = selectedDate.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

    // 1. Daily Range: The selected date
    const dailyRange = {
      startDate: selectedDate,
      endDate: selectedDate,
    };

    // 2. Month-to-date Range: 1st of the month to the selected date
    const mtdRange = {
      startDate: `${yearStr}-${monthStr}-01`,
      endDate: selectedDate,
    };

    // 3. Monthly Range: The whole previous month
    const monthlyRange = getPreviousMonthRange(year, month);

    async function fetchStats(start, end) {
      const statsRes = await query(
        `SELECT 
           COUNT(*)::int AS count,
           MAX(glucose_value) AS highest,
           MIN(glucose_value) AS lowest,
           ROUND(AVG(glucose_value)::numeric, 1) AS average
         FROM readings
         WHERE user_id = $1 AND reading_date >= $2 AND reading_date <= $3`,
        [userId, start, end]
      );

      const row = statsRes.rows[0];
      const count = row.count || 0;
      return {
        count,
        highest: count > 0 ? Number(row.highest) : null,
        lowest: count > 0 ? Number(row.lowest) : null,
        average: count > 0 ? Number(row.average) : null,
      };
    }

    // Daily stats + list of readings with slot
    const dailyStats = await fetchStats(dailyRange.startDate, dailyRange.endDate);
    const dailyReadingsRes = await query(
      `SELECT id, TO_CHAR(reading_date, 'YYYY-MM-DD') as reading_date, 
              time_slot, glucose_value, created_at, updated_at
       FROM readings
       WHERE user_id = $1 AND reading_date = $2
       ORDER BY 
         CASE time_slot
           WHEN 'Morning (fasting)' THEN 1
           WHEN 'After breakfast' THEN 2
           WHEN 'After lunch' THEN 3
           WHEN 'After dinner' THEN 4
           ELSE 5
         END ASC`,
      [userId, selectedDate]
    );

    // Month-to-date stats
    const mtdStats = await fetchStats(mtdRange.startDate, mtdRange.endDate);

    // Monthly stats (whole previous month)
    const monthlyStats = await fetchStats(monthlyRange.startDate, monthlyRange.endDate);

    // Month-to-date readings for line chart (bonus feature)
    const mtdReadingsRes = await query(
      `SELECT id, TO_CHAR(reading_date, 'YYYY-MM-DD') as reading_date, 
              time_slot, glucose_value
       FROM readings
       WHERE user_id = $1 AND reading_date >= $2 AND reading_date <= $3
       ORDER BY reading_date ASC, 
         CASE time_slot
           WHEN 'Morning (fasting)' THEN 1
           WHEN 'After breakfast' THEN 2
           WHEN 'After lunch' THEN 3
           WHEN 'After dinner' THEN 4
           ELSE 5
         END ASC`,
      [userId, mtdRange.startDate, mtdRange.endDate]
    );

    return res.status(200).json({
      selectedDate,
      reports: {
        daily: {
          title: 'Daily Report',
          dateRange: {
            start: dailyRange.startDate,
            end: dailyRange.endDate,
            label: formatReadableDate(selectedDate),
          },
          summary: dailyStats,
          readings: dailyReadingsRes.rows,
        },
        monthToDate: {
          title: 'Month-to-Date Report',
          dateRange: {
            start: mtdRange.startDate,
            end: mtdRange.endDate,
            label: formatReadableRange(mtdRange.startDate, mtdRange.endDate),
          },
          summary: mtdStats,
          readings: mtdReadingsRes.rows,
        },
        monthly: {
          title: 'Monthly Report (Previous Month)',
          dateRange: {
            start: monthlyRange.startDate,
            end: monthlyRange.endDate,
            label: formatReadableRange(monthlyRange.startDate, monthlyRange.endDate),
          },
          summary: monthlyStats,
        },
      },
    });
  } catch (err) {
    console.error('Get reports error:', err);
    return res.status(500).json({ error: 'Server error while generating reports.' });
  }
}

module.exports = {
  getReports,
  getPreviousMonthRange,
  formatReadableDate,
  formatReadableRange,
};
