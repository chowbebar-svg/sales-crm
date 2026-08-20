import React from 'react';

/** Lightweight shimmer skeleton blocks for loading states */
export function ShimmerBlock({ height = 16, width = '100%', radius = 8, style = {} }) {
  return (
    <div
      className="shimmer"
      style={{
        height,
        width,
        borderRadius: radius,
        ...style
      }}
    />
  );
}

export function ShimmerMetrics({ count = 7 }) {
  return (
    <div className="analytics-grid" aria-busy="true" aria-label="Loading metrics">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="metric-card shimmer-card">
          <ShimmerBlock height={12} width="55%" />
          <ShimmerBlock height={28} width="40%" style={{ marginTop: 10 }} />
          <ShimmerBlock height={10} width="70%" style={{ marginTop: 8 }} />
        </div>
      ))}
    </div>
  );
}

export function ShimmerTable({ rows = 6, cols = 5 }) {
  return (
    <div className="group-card" style={{ padding: 16 }} aria-busy="true" aria-label="Loading">
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        {Array.from({ length: cols }).map((_, i) => (
          <ShimmerBlock key={`h-${i}`} height={12} width={`${100 / cols}%`} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
          {Array.from({ length: cols }).map((_, c) => (
            <ShimmerBlock key={`${r}-${c}`} height={14} width={`${100 / cols}%`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ShimmerPage() {
  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
        background: 'var(--bg-app)',
        padding: 24
      }}
      aria-busy="true"
      aria-label="Loading ApexFlow"
    >
      <div style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <ShimmerBlock height={28} width="50%" style={{ margin: '0 auto' }} />
        <ShimmerBlock height={14} width="70%" style={{ margin: '0 auto' }} />
        <div style={{ marginTop: 12, padding: 24, background: 'var(--bg-card)', borderRadius: 12, border: '1px solid var(--border-light)' }}>
          <ShimmerBlock height={40} style={{ marginBottom: 12 }} />
          <ShimmerBlock height={40} style={{ marginBottom: 12 }} />
          <ShimmerBlock height={44} />
        </div>
      </div>
    </div>
  );
}

export function ShimmerCompose() {
  return (
    <div style={{ maxWidth: 860 }} aria-busy="true">
      <ShimmerBlock height={28} width="30%" style={{ marginBottom: 10 }} />
      <ShimmerBlock height={14} width="55%" style={{ marginBottom: 20 }} />
      <div className="group-card" style={{ marginBottom: 16 }}>
        <div className="comm-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="btn-comm" style={{ pointerEvents: 'none', minHeight: 64 }}>
              <ShimmerBlock height={16} width={16} radius={4} />
              <ShimmerBlock height={10} width="50%" />
            </div>
          ))}
        </div>
      </div>
      <div className="group-card" style={{ padding: 16 }}>
        <ShimmerBlock height={220} radius={10} />
        <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
          <ShimmerBlock height={42} style={{ flex: 1 }} />
          <ShimmerBlock height={42} style={{ flex: 1.5 }} />
          <ShimmerBlock height={42} style={{ flex: 1.5 }} />
        </div>
      </div>
    </div>
  );
}
