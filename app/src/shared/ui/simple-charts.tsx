import { useTranslation } from 'react-i18next'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

/** Categorical order checked for colour-blind separation; assigned in sequence. */
const CHART_COLORS = ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7', '#e34948', '#e87ba4', '#eb6834']
/** One series needs one hue: the axis already names each bar. */
const SERIES_COLOR = '#e8590c'

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: '1px solid var(--line)',
  background: 'var(--surface)',
  fontSize: 12,
}

export interface ChartDatum {
  label: string
  value: number
}

function NoChartData() {
  const { t } = useTranslation('common')
  return (
    <p className="py-6 text-center text-xs text-text-muted">
      {t('states.noChartData')}
    </p>
  )
}

export function SimpleBarChart({
  data,
  unit = '',
  height = 220,
}: {
  data: readonly ChartDatum[]
  unit?: string
  height?: number
}) {
  if (data.length === 0) {
    return (
      <NoChartData />
    )
  }
  const rows = data.map((d) => ({ label: d.label, value: d.value }))
  return (
    <div className="grid gap-3">
      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height={height} minWidth={200}>
          <BarChart
            data={rows}
            margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
          >
            <CartesianGrid vertical={false} opacity={0.2} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              cursor={{ opacity: 0.08 }}
              formatter={(value) => [`${String(value ?? 0)}${unit}`, 'Value']}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={44}>
              {rows.map((entry, idx) => (
                <Cell
                  key={`${entry.label}-${idx}`}
                  fill={SERIES_COLOR}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-text-muted">
        {rows.map((d, idx) => (
          <span key={`${d.label}-${idx}`} className="tabular-nums">
            {d.label}: {d.value}
            {unit}
          </span>
        ))}
      </div>
    </div>
  )
}

export function SimpleLineChart({
  data,
  height = 200,
}: {
  data: readonly ChartDatum[]
  height?: number
}) {
  if (data.length === 0) {
    return (
      <NoChartData />
    )
  }
  const rows = data.map((d) => ({ label: d.label, value: d.value }))
  return (
    <div className="grid gap-2">
      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height={height} minWidth={200}>
          <LineChart
            data={rows}
            margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
          >
            <CartesianGrid vertical={false} opacity={0.2} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Line
              type="monotone"
              dataKey="value"
              stroke={SERIES_COLOR}
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: SERIES_COLOR }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-[11px] text-text-muted">
        {rows.map((d, idx) => (
          <span key={`${d.label}-${idx}`} className="tabular-nums">
            {d.label}: {d.value}
          </span>
        ))}
      </div>
    </div>
  )
}

export function SimplePieChart({ data }: { data: readonly ChartDatum[] }) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0)
  if (total <= 0) {
    return (
      <NoChartData />
    )
  }
  const rows = data.map((d, idx) => ({
    label: d.label,
    value: Math.max(0, d.value),
    fraction: Math.max(0, d.value) / total,
    color: CHART_COLORS[idx % CHART_COLORS.length],
  }))

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="size-40 shrink-0">
        <ResponsiveContainer width="100%" height={160} minWidth={140}>
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              innerRadius={34}
              outerRadius={64}
              paddingAngle={2}
            >
              {rows.map((entry, idx) => (
                <Cell key={`${entry.label}-${idx}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP_STYLE} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="grid flex-1 gap-1.5 text-xs">
        {rows.map((s, idx) => (
          <div
            key={`${s.label}-${idx}`}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2 truncate">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="text-text-muted tabular-nums">
              {s.value} ({(s.fraction * 100).toFixed(0)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
