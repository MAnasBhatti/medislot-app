import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Loader2 } from 'lucide-react';
import { api, media, initials } from '../lib/api';

export function Logo({ light = false, className = '' }) {
  return (
    <Link to="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label="MediSlot home">
      <span className={`grid h-9 w-9 place-items-center rounded-[11px] transition-transform group-hover:rotate-90 ${light ? 'bg-canvas' : 'bg-pine'}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke={light ? '#0E3B34' : '#F6F2EB'} strokeWidth="2.6" strokeLinecap="round" /></svg>
      </span>
      <span className={`font-display text-[26px] leading-none tracking-tight ${light ? 'text-canvas' : 'text-ink'}`}>MediSlot</span>
    </Link>
  );
}

/** Image with graceful fallback (gradient + monogram) if the photo hasn't loaded. */
export function Photo({ src, alt, name, className = '', rounded = '', style, monoSize }) {
  const [failed, setFailed] = useState(!src);
  useEffect(() => setFailed(!src), [src]);
  if (failed) {
    return (
      <div style={style} className={`grid place-items-center bg-gradient-to-br from-mint via-[#cfe2d9] to-[#b9d3c7] ${rounded} ${className}`} aria-label={alt}>
        <span className="font-display text-pine/80" style={{ fontSize: monoSize || (style?.width ? Math.max(12, style.width * 0.38) : 'clamp(1.75rem,4vw,3.5rem)') }}>{initials(name || alt)}</span>
      </div>
    );
  }
  return <img style={style} src={media(src)} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${rounded} ${className}`} />;
}

export function Avatar({ src, name, size = 40, className = '' }) {
  return <Photo src={src} name={name} alt={name} rounded="rounded-full" className={`shrink-0 ${className}`} style={{ width: size, height: size }} />;
}

const STATUS = {
  BOOKED: ['Booked', 'bg-mint text-pine'],
  COMPLETED: ['Completed', 'bg-canvas text-pine border border-line'],
  CANCELLED: ['Cancelled', 'bg-accent-soft text-accent'],
  NO_SHOW: ['No-show', 'bg-[#F1E6C8] text-[#7A5A12]'],
};
export function StatusBadge({ status }) {
  const [label, cls] = STATUS[status] || [status, 'bg-canvas'];
  return <span className={`chip ${cls}`}>{label}</span>;
}

export function Spinner({ className = '' }) {
  return <Loader2 className={`animate-spin text-pine ${className}`} size={22} />;
}

export function Empty({ icon: Icon, title, body, action }) {
  return (
    <div className="flex flex-col items-center rounded-[28px] border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
      {Icon && <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-mint text-pine"><Icon size={24} /></div>}
      <h3 className="font-display text-2xl">{title}</h3>
      {body && <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className={`max-h-[92vh] w-full animate-rise overflow-y-auto rounded-t-[32px] bg-surface p-6 shadow-lift sm:rounded-[32px] sm:p-8 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 className="font-display text-[28px] leading-tight">{title}</h2>
          <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line hover:bg-canvas" aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Tiny data hook: const { data, loading, error, reload } = useApi('/path') */
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, loading: !!path, error: null });
  const load = useCallback(async () => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try { setState({ data: await api(path), loading: false, error: null }); }
    catch (e) { setState({ data: null, loading: false, error: e }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export function ErrorNote({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-accent/20 bg-accent-soft/60 px-5 py-4 text-sm text-accent">
      <span>{error.message}</span>
      {onRetry && <button className="font-semibold underline" onClick={onRetry}>Retry</button>}
    </div>
  );
}
