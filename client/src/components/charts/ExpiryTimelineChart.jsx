import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts'

export default function ExpiryTimelineChart({ data }) {
  if (!data) return null

  const chartData = data.labels.map((label, i) => ({
    week:     label,
    Critical: data.datasets.critical[i],
    Warning:  data.datasets.warning[i],
    Watch:    data.datasets.watch[i],
  }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
        <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#718096' }} />
        <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
        <Tooltip
          contentStyle={{ background: '#1A2B3C', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12, color: '#fff' }}
          labelStyle={{ color: '#94a3b8' }}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="Critical" stackId="a" fill="rgba(192,57,43,0.85)"  />
        <Bar dataKey="Warning"  stackId="a" fill="rgba(230,126,34,0.85)" />
        <Bar dataKey="Watch"    stackId="a" fill="rgba(0,77,153,0.8)"    />
      </BarChart>
    </ResponsiveContainer>
  )
}
