import { Activity, Database, Eye, Mail, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../services/api';

interface AdminAnalytics {
  activity: { day: string; signups: number; marks: number; views: number }[];
  views: {
    totalViews: number;
    viewsToday: number;
    viewsLast7Days: number;
  };
  health: {
    dbOk: boolean;
    dbLatencyMs: number;
    brevoConfigured: boolean;
    senderEmail: boolean;
    otpsLast24h: number;
    failedAdminLogins24h: number;
    activeLocked: number;
  };
}

export default function AdminInsightsPanel() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [range, setRange] = useState<14 | 30>(14);

  useEffect(() => {
    api
      .get<AdminAnalytics>('/admin/analytics')
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) return null;

  const series = data.activity.slice(-range).map((d) => ({
    ...d,
    label: d.day.slice(5),
  }));
  const { health, views } = data;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <section className="card">
        <div className="section-head" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Eye size={19} style={{ color: 'var(--saffron)' }} />
            <h2 style={{ margin: 0 }}>Website views</h2>
          </div>
          <div className="actions">
            <button type="button" className={`button chip ${range === 14 ? 'primary' : ''}`} onClick={() => setRange(14)}>
              14 days
            </button>
            <button type="button" className={`button chip ${range === 30 ? 'primary' : ''}`} onClick={() => setRange(30)}>
              30 days
            </button>
          </div>
        </div>
        <dl className="figures" style={{ marginTop: '0.6rem', marginBottom: '0.9rem' }}>
          <div>
            <dt className="muted">Lifetime views</dt>
            <dd className="figure large">{views.totalViews.toLocaleString('en-IN')}</dd>
          </div>
          <div>
            <dt className="muted">Today (IST)</dt>
            <dd className="figure">{views.viewsToday.toLocaleString('en-IN')}</dd>
          </div>
          <div>
            <dt className="muted">Last 7 days</dt>
            <dd className="figure">{views.viewsLast7Days.toLocaleString('en-IN')}</dd>
          </div>
        </dl>
        <div style={{ width: '100%', height: 240 }}>
          <ResponsiveContainer>
            <AreaChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  background: 'var(--white)',
                  border: '1px solid var(--line)',
                  borderRadius: 10,
                  color: 'var(--navy)',
                }}
              />
              <Area
                type="monotone"
                dataKey="views"
                name="Views"
                stroke="#E58B32"
                strokeWidth={2.5}
                fill="#FBE8D8"
                fillOpacity={0.7}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card">
        <div className="section-head" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0 }}>Activity trends (last {range} days)</h2>
        </div>
        <div style={{ width: '100%', height: 260, marginTop: '0.75rem' }}>
          <ResponsiveContainer>
            <BarChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  background: 'var(--white)',
                  border: '1px solid var(--line)',
                  borderRadius: 10,
                  color: 'var(--navy)',
                }}
              />
              <Legend />
              <Bar dataKey="signups" name="New signups" fill="#142B49" radius={[4, 4, 0, 0]} />
              <Bar dataKey="marks" name="Marks recorded" fill="#E58B32" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginBottom: '0.85rem' }}>System health</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Database size={18} style={{ color: health.dbOk ? '#3b7a44' : '#b8501c' }} />
            <div>
              <strong>{health.dbOk ? 'Neon DB Online' : 'DB Issue'}</strong>
              <small className="muted" style={{ display: 'block' }}>{health.dbLatencyMs} ms ping</small>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Mail size={18} style={{ color: health.brevoConfigured ? '#3b7a44' : '#b86516' }} />
            <div>
              <strong>{health.brevoConfigured ? 'Brevo Ready' : 'Brevo Not Set'}</strong>
              <small className="muted" style={{ display: 'block' }}>{health.senderEmail ? 'Sender verified' : 'No SENDER_EMAIL'}</small>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Activity size={18} style={{ color: 'var(--saffron)' }} />
            <div>
              <strong>{health.otpsLast24h} OTPs (24h)</strong>
              <small className="muted" style={{ display: 'block' }}>Signup & reset codes</small>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <ShieldAlert size={18} style={{ color: health.failedAdminLogins24h > 0 ? '#b8501c' : 'var(--muted)' }} />
            <div>
              <strong>{health.failedAdminLogins24h} failed logins (24h)</strong>
              <small className="muted" style={{ display: 'block' }}>{health.activeLocked} student account(s) locked</small>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
