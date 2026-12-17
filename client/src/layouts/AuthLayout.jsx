import { Cloud, ShieldCheck, Users, Activity } from 'lucide-react';

const POINTS = [
  [Activity, 'Report and prioritise incidents in one place'],
  [Users, 'Assign engineers and track ownership'],
  [ShieldCheck, 'Full activity history and resolution analytics'],
];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-navy-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5 text-lg font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
            <Cloud className="h-5 w-5" aria-hidden="true" />
          </span>
          CloudOps Desk
        </div>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight">
            Cloud incident and service management for engineering teams.
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3 text-slate-300">
                <Icon className="h-5 w-5 text-blue-400" aria-hidden="true" /> {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-slate-500">Incident management platform · demo build</p>
      </aside>
      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 text-lg font-semibold text-slate-900 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Cloud className="h-4 w-4" aria-hidden="true" />
            </span>
            CloudOps Desk
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
          <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>
        </div>
      </main>
    </div>
  );
}
