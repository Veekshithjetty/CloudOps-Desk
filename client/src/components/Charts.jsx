import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ENV_COLORS, SEVERITY_COLORS, STATUS_COLORS } from '../utils/constants';

const axis = { fontSize: 12, fill: '#64748b' };

function Donut({ data, colors, label }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  return (
    <div>
      <div role="img" aria-label={`${label}: ${data.map((d) => `${d.name} ${d.count}`).join(', ')}`} className="h-56">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie
              isAnimationActive={false}
              data={total ? data : [{ name: 'No data', count: 1 }]}
              dataKey="count"
              nameKey="name"
              innerRadius={55}
              outerRadius={85}
              paddingAngle={total ? 2 : 0}
              stroke="none"
            >
              {(total ? data : [{ name: 'No data' }]).map((d) => (
                <Cell key={d.name} fill={total ? colors[d.name] : '#e2e8f0'} />
              ))}
            </Pie>
            {total > 0 && <Tooltip />}
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[d.name] }} aria-hidden="true" />
              {d.name}
            </span>
            <span className="font-medium text-slate-900">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const SeverityChart = ({ data }) => <Donut data={data} colors={SEVERITY_COLORS} label="Severity distribution" />;
export const StatusChart = ({ data }) => <Donut data={data} colors={STATUS_COLORS} label="Status distribution" />;

export function EnvironmentChart({ data }) {
  return (
    <div
      role="img"
      aria-label={`Incidents by environment: ${data.map((d) => `${d.name} ${d.count}`).join(', ')}`}
      className="h-56"
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
          <CartesianGrid horizontal={false} stroke="#e2e8f0" />
          <XAxis type="number" allowDecimals={false} tick={axis} />
          <YAxis type="category" dataKey="name" tick={axis} width={90} />
          <Tooltip cursor={{ fill: '#f1f5f9' }} />
          <Bar isAnimationActive={false} dataKey="count" name="Incidents" radius={[0, 4, 4, 0]} barSize={22}>
            {data.map((d) => (
              <Cell key={d.name} fill={ENV_COLORS[d.name]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({ data }) {
  const rows = data.map((d) => ({ ...d, label: d.date.slice(5) }));
  return (
    <div role="img" aria-label="Incidents created and resolved per day over the last 14 days" className="h-64">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={rows} margin={{ left: -16, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={axis} tickLine={false} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
          <Tooltip />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Line
            isAnimationActive={false}
            type="linear"
            dataKey="created"
            name="Created"
            stroke="#2563eb"
            strokeWidth={2}
            dot={false}
          />
          <Line
            isAnimationActive={false}
            type="linear"
            dataKey="resolved"
            name="Resolved"
            stroke="#059669"
            strokeWidth={2}
            dot={false}
            strokeDasharray="5 3"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
