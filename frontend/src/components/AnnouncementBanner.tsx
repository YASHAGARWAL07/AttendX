import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../services/api';

interface Announcement {
  id: number;
  title: string;
  message: string;
  tone: 'info' | 'warning' | 'success';
}

const DISMISSED_KEY = 'attendx_dismissed_announcements';

function readDismissed(): number[] {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export default function AnnouncementBanner() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<number[]>(() => readDismissed());

  useEffect(() => {
    api
      .get<{ announcements: Announcement[] }>('/info/announcements')
      .then((res) => setItems(res.announcements))
      .catch(() => {
        // non-critical banner
      });
  }, []);

  function dismiss(id: number) {
    const next = [...new Set([...dismissed, id])];
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  const visible = items.filter((item) => !dismissed.includes(item.id));
  if (!visible.length) return null;

  return (
    <div style={{ display: 'grid', gap: '0.6rem', marginBottom: '1rem' }}>
      {visible.map((item) => {
        const Icon = item.tone === 'warning' ? AlertTriangle : item.tone === 'success' ? CheckCircle2 : Info;
        const bg =
          item.tone === 'warning'
            ? 'var(--peach)'
            : item.tone === 'success'
              ? 'var(--green)'
              : '#eef3f9';
        const fg =
          item.tone === 'warning'
            ? 'var(--peach-ink)'
            : item.tone === 'success'
              ? 'var(--green-ink)'
              : 'var(--navy)';
        return (
          <section
            key={item.id}
            role="status"
            className="card"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem',
              padding: '0.85rem 1.05rem',
              background: bg,
              color: fg,
              borderColor: 'transparent',
            }}
          >
            <Icon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <strong style={{ display: 'block', marginBottom: '0.1rem' }}>{item.title}</strong>
              <span style={{ fontSize: '0.92rem' }}>{item.message}</span>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => dismiss(item.id)}
              aria-label={`Dismiss ${item.title}`}
              style={{ color: fg }}
            >
              <X size={16} />
            </button>
          </section>
        );
      })}
    </div>
  );
}
