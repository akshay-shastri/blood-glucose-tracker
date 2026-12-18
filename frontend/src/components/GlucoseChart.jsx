import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { TrendingUp } from 'lucide-react';

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="chart-tooltip">
        <p className="tooltip-date mono">{data.reading_date}</p>
        <p className="tooltip-slot">{data.time_slot}</p>
        <p className="tooltip-value mono">
          <strong>{data.glucose_value}</strong> mg/dl
        </p>
      </div>
    );
  }
  return null;
};

export default function GlucoseChart({ readings, dateLabel }) {
  if (!readings || readings.length === 0) {
    return null;
  }

  const chartData = readings.map((r) => ({
    ...r,
    displayDate: `${r.reading_date.slice(5)}`,
  }));

  return (
    <div className="surface-card chart-card">
      <div className="surface-card-header flex-between">
        <div className="card-title-row">
          <div className="title-icon-badge badge-indigo">
            <TrendingUp size={16} />
          </div>
          <div>
            <h3>Month-to-Date Trend</h3>
            <p className="card-subtitle">{dateLabel}</p>
          </div>
        </div>

        <div className="chart-legend">
          <span className="legend-dot-item">
            <i className="dot dot-primary" /> Glucose (mg/dl)
          </span>
          <span className="legend-dot-item">
            <i className="dot dot-danger" /> 140 Post-meal target
          </span>
          <span className="legend-dot-item">
            <i className="dot dot-muted" /> 70 Low threshold
          </span>
        </div>
      </div>

      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height={290}>
          <AreaChart data={chartData} margin={{ top: 16, right: 20, left: -12, bottom: 8 }}>
            <defs>
              <linearGradient id="glucoseFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e6e0d4" vertical={false} />
            <XAxis
              dataKey="displayDate"
              tick={{ fontSize: 11, fill: '#78728a', fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={{ stroke: '#e6e0d4' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[40, (dataMax) => Math.max(220, dataMax + 20)]}
              tick={{ fontSize: 11, fill: '#78728a', fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={70} stroke="#78728a" strokeDasharray="4 4" />
            <ReferenceLine y={140} stroke="#e11d48" strokeDasharray="4 4" />
            <Area
              type="monotone"
              dataKey="glucose_value"
              stroke="#4f46e5"
              strokeWidth={2.5}
              fill="url(#glucoseFill)"
              dot={{ r: 3.5, fill: '#4f46e5', stroke: '#ffffff', strokeWidth: 1.5 }}
              activeDot={{ r: 6, fill: '#181533', stroke: '#ffffff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
