'use client'

import { useId } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export const CHART_COLORS = {
  requests: '#F5C400',
  requestsStroke: '#E0B000',
  messages: '#0A2540',
  grid: '#EEF1F5',
  axis: '#8792A2',
}

export type ActivityBucket = { key: string; label: string; requests: number; messages: number }
export type SeriesKey = 'requests' | 'messages'

const SERIES_META: Record<SeriesKey, { label: string; stroke: string; fill: string }> = {
  requests: { label: 'Demandes', stroke: CHART_COLORS.requestsStroke, fill: CHART_COLORS.requests },
  messages: { label: 'Messages', stroke: CHART_COLORS.messages, fill: CHART_COLORS.messages },
}

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-[#E3E8EE] bg-white px-3 py-2 shadow-lg">
      <p className="mb-1 text-xs font-medium text-[#697386]">{label}</p>
      {payload.map((item: any) => (
        <div key={item.dataKey} className="flex items-center gap-2 text-sm">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.stroke }} />
          <span className="text-[#425466]">{item.name ?? SERIES_META[item.dataKey as SeriesKey]?.label}</span>
          <span className="ml-auto pl-4 font-semibold tabular-nums text-[#0A2540]">{item.value}</span>
        </div>
      ))}
    </div>
  )
}

/** Courbes lissées avec dégradé, grille discrète et infobulle au survol. */
export function ActivityAreaChart({
  buckets,
  series = ['requests', 'messages'],
  height = 300,
  compact = false,
}: {
  buckets: ActivityBucket[]
  series?: SeriesKey[]
  height?: number
  compact?: boolean
}) {
  const uid = useId().replace(/:/g, '')
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={buckets} margin={{ top: 8, right: compact ? 4 : 8, left: compact ? 4 : -18, bottom: 0 }}>
          <defs>
            {(Object.keys(SERIES_META) as SeriesKey[]).map((key) => (
              <linearGradient key={key} id={`${uid}-${key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={SERIES_META[key].fill} stopOpacity={key === 'requests' ? 0.35 : 0.18} />
                <stop offset="100%" stopColor={SERIES_META[key].fill} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeDasharray="3 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
            tickMargin={10}
            minTickGap={24}
            interval="preserveStartEnd"
          />
          {!compact && (
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
              width={44}
            />
          )}
          {compact && <YAxis hide allowDecimals={false} />}
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#C1C9D2', strokeDasharray: '4 4' }} />
          {series.map((key) => (
            <Area
              key={key}
              type="monotone"
              dataKey={key}
              name={SERIES_META[key].label}
              stroke={SERIES_META[key].stroke}
              strokeWidth={2.5}
              fill={`url(#${uid}-${key})`}
              dot={false}
              activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff', fill: SERIES_META[key].stroke }}
              animationDuration={500}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Mini courbe sans axes pour les cartes de chiffres clés. */
export function Sparkline({ values, color = CHART_COLORS.requestsStroke }: { values: number[]; color?: string }) {
  const uid = useId().replace(/:/g, '')
  const data = values.map((value, i) => ({ i, value }))
  return (
    <div className="h-10 w-full">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={[0, 'dataMax + 1']} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${uid})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export type DonutSlice = { label: string; value: number; color: string }

/** Anneau arrondi ; le total est affiché au centre. */
export function StatusDonut({ data, centerLabel }: { data: DonutSlice[]; centerLabel: string }) {
  const total = data.reduce((sum, d) => sum + d.value, 0)
  return (
    <div className="relative h-48 w-48 shrink-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart>
          <Pie
            data={total === 0 ? [{ label: 'Aucune', value: 1, color: '#EEF1F5' }] : data}
            dataKey="value"
            nameKey="label"
            innerRadius={62}
            outerRadius={88}
            paddingAngle={total === 0 ? 0 : 3}
            cornerRadius={6}
            stroke="none"
            animationDuration={500}
          >
            {(total === 0 ? [{ color: '#EEF1F5' }] : data).map((slice, i) => (
              <Cell key={i} fill={slice.color} />
            ))}
          </Pie>
          {total > 0 && (
            <Tooltip
              content={({ active, payload }: any) =>
                active && payload?.length ? (
                  <div className="rounded-lg border border-[#E3E8EE] bg-white px-3 py-1.5 text-sm shadow-lg">
                    <span className="text-[#425466]">{payload[0].name}</span>{' '}
                    <span className="font-semibold tabular-nums text-[#0A2540]">{payload[0].value}</span>
                  </div>
                ) : null
              }
            />
          )}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold tabular-nums tracking-tight text-[#0A2540]">{total}</span>
        <span className="text-xs text-[#697386]">{centerLabel}</span>
      </div>
    </div>
  )
}
