import type { Status } from '../types';

const LABELS: Record<Status, string> = {
  'no-data': 'No data',
  safe: 'Eligible',
  limit: 'Eligible · Limit',
  below: 'Below 75%',
};

export default function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${status}`}>{LABELS[status]}</span>;
}
