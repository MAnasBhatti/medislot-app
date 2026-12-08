import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarX2, Sun, Sunset, Moon } from 'lucide-react';
import { api, clinicDate } from '../lib/api';
import { Spinner } from './ui';

const ICON = { Morning: Sun, Afternoon: Sunset, Evening: Moon };

/** Date strip + live slots. Taken slots stay visible (struck through) so patients see real demand. */
export default function SlotPicker({ doctorId, availability = [], value, onChange, days = 21 }) {
  const workingDays = useMemo(() => new Set(availability.map((a) => Number(a.day_of_week))), [availability]);
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => {
    const iso = clinicDate(i);
    const d = new Date(`${iso}T12:00:00`);
    return { iso, dow: d.getDay(), wk: d.toLocaleDateString('en-GB', { weekday: 'short' }), day: d.getDate(), mon: d.toLocaleDateString('en-GB', { month: 'short' }) };
  }), [days]);
  const firstOpen = dates.find((d) => !availability.length || workingDays.has(d.dow))?.iso || dates[0].iso;
  const [date, setDate] = useState(firstOpen);
  const [slots, setSlots] = useState(null);
  const [error, setError] = useState(null);
  const strip = useRef(null);
  const autoAdvance = useRef(true); // on first load, jump to the first day that has open slots

  useEffect(() => { setDate(firstOpen); }, [firstOpen]);
  useEffect(() => {
    let live = true;
    setSlots(null); setError(null);
    api(`/doctors/${doctorId}/slots?date=${date}`, { auth: false })
      .then((d) => {
        if (!live) return;
        const idx = dates.findIndex((x) => x.iso === date);
        if (autoAdvance.current && !d.slots.some((s) => s.available) && idx < dates.length - 1) {
          const next = dates.slice(idx + 1).find((x) => !availability.length || workingDays.has(x.dow));
          if (next) { setDate(next.iso); return; }
        }
        autoAdvance.current = false;
        setSlots(d.slots);
      })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [doctorId, date]);

  useEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [date]);

  const groups = useMemo(() => {
    const g = {};
    (slots || []).forEach((s) => { (g[s.period] ||= []).push(s); });
    return g;
  }, [slots]);
  const freeCount = (slots || []).filter((s) => s.available).length;
  const scroll = (dir) => strip.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });

  return (
    <div>
      <div className="relative">
        <div ref={strip} className="no-scrollbar -mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1">
          {dates.map((d) => {
            const closed = availability.length > 0 && !workingDays.has(d.dow);
            const on = d.iso === date;
            return (
              <button key={d.iso} disabled={closed} onClick={() => { autoAdvance.current = false; setDate(d.iso); onChange?.(null); }}
                className={`flex min-w-[76px] snap-start flex-col items-center rounded-[20px] px-3 py-3.5 transition-all ${on ? 'bg-pine text-canvas shadow-soft' : closed ? 'cursor-not-allowed bg-canvas/60 text-muted/40' : 'bg-canvas text-ink hover:bg-mint'}`}
                aria-pressed={on} aria-label={`${d.wk} ${d.day} ${d.mon}${closed ? ' (closed)' : ''}`}>
                <span className={`eyebrow ${on ? 'text-mint' : ''}`}>{d.wk}</span>
                <span className="mt-1 font-display text-[28px] leading-none">{d.day}</span>
                <span className={`mt-1 text-[11px] ${on ? 'text-canvas/70' : 'text-muted'}`}>{closed ? 'Closed' : d.mon}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 hidden justify-end gap-2 sm:flex">
          <button onClick={() => scroll(-1)} className="grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-canvas" aria-label="Earlier dates"><ChevronLeft size={16} /></button>
          <button onClick={() => scroll(1)} className="grid h-9 w-9 place-items-center rounded-full border border-line hover:bg-canvas" aria-label="Later dates"><ChevronRight size={16} /></button>
        </div>
      </div>

      <div className="mt-6 min-h-[180px]">
        {error && <p className="text-sm text-accent">{error}</p>}
        {!slots && !error && <div className="grid h-40 place-items-center"><Spinner /></div>}
        {slots && slots.length === 0 && (
          <div className="flex h-40 flex-col items-center justify-center rounded-3xl bg-canvas text-center">
            <CalendarX2 className="text-muted" />
            <p className="mt-3 text-sm font-semibold">No slots on this day</p>
            <p className="text-sm text-muted">The doctor is off, or the day is fully past. Try another date.</p>
          </div>
        )}
        {slots && slots.length > 0 && (
          <div className="space-y-6">
            <p className="text-[13px] text-muted"><span className="font-semibold text-ok">{freeCount} open</span> · {slots.length - freeCount} taken · times in Pakistan time (PKT)</p>
            {Object.entries(groups).map(([period, list]) => {
              const Icon = ICON[period];
              return (
                <div key={period}>
                  <div className="mb-3 flex items-center gap-2 text-[15px] font-semibold"><Icon size={16} className="text-accent" />{period}</div>
                  <div className="flex flex-wrap gap-2.5">
                    {list.map((s) => {
                      const sel = value?.start === s.start;
                      return (
                        <button key={s.start} disabled={!s.available} onClick={() => onChange?.(s)}
                          className={`min-w-[84px] rounded-[14px] border px-4 py-3 text-sm font-semibold tabular-nums transition-all ${sel ? 'border-accent bg-accent text-white shadow-soft' : s.available ? 'border-line bg-surface hover:-translate-y-0.5 hover:border-pine hover:shadow-soft' : 'cursor-not-allowed border-line/60 bg-canvas/50 text-muted/50 line-through'}`}
                          aria-pressed={sel} aria-label={`${s.label}${s.available ? '' : ' (taken)'}`}>
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
