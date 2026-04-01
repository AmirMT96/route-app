import { getScoreLevel, formatDuration } from '../utils/travelScore';

export default function TravelScore({ totalKm, totalMinutes, mandantCount }) {
  const level = getScoreLevel(totalKm);
  const statusLabel = { green: 'OPTIMAL', yellow: 'ERHÖHT', red: 'KRITISCH' }[level];
  const statusColor = { green: 'var(--on-tertiary-container)', yellow: 'var(--secondary)', red: 'var(--error)' }[level];

  return (
    <div className="grid grid-cols-3 gap-4">
      {[
        { label: 'Kilometer', value: totalKm, status: statusLabel, statusColor },
        { label: 'Fahrzeit', value: formatDuration(totalMinutes) || '–' },
        { label: 'Mandanten', value: mandantCount },
      ].map((m, i) => (
        <div key={i} className="rounded-xl" style={{ background: 'var(--surface-container-low)', padding: 32 }}>
          <div className="label-meta" style={{ marginBottom: 16 }}>{m.label}</div>
          <div style={{ fontSize: '3.5rem', fontWeight: 900, color: 'var(--primary)', letterSpacing: '-0.03em', lineHeight: 1 }}>{m.value}</div>
          {m.status && (
            <>
              <div style={{ height: 2, background: 'var(--surface-container)', margin: '16px 0' }} />
              <div className="label-meta" style={{ color: m.statusColor }}>{m.status}</div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
