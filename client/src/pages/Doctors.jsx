import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Stethoscope } from 'lucide-react';
import { PublicLayout } from '../components/layout';
import { useApi, Empty, ErrorNote } from '../components/ui';
import DoctorCard from '../components/DoctorCard';

export default function Doctors() {
  const [params, setParams] = useSearchParams();
  const spec = params.get('specialization') || '';
  const [q, setQ] = useState(params.get('search') || '');
  const [sort, setSort] = useState('soonest');
  const { data, loading, error, reload } = useApi('/doctors');
  const specs = useApi('/doctors/specializations');

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const list = useMemo(() => {
    let l = data?.doctors || [];
    if (spec) l = l.filter((d) => d.specialization === spec);
    if (q.trim()) { const s = q.toLowerCase(); l = l.filter((d) => d.name.toLowerCase().includes(s) || d.specialization.toLowerCase().includes(s)); }
    const by = {
      soonest: (a, b) => (a.nextAvailable || '9') .localeCompare(b.nextAvailable || '9'),
      rating: (a, b) => b.rating - a.rating,
      fee: (a, b) => a.fee - b.fee,
    }[sort];
    return [...l].sort(by);
  }, [data, spec, q, sort]);

  const setSpec = (s) => { const p = new URLSearchParams(params); s ? p.set('specialization', s) : p.delete('specialization'); setParams(p, { replace: true }); };

  return (
    <PublicLayout>
      <section className="container-x pb-24 pt-8">
        <div className="max-w-2xl">
          <div className="eyebrow text-accent">Find a doctor</div>
          <h1 className="display-l mt-4 text-[clamp(2.6rem,5.5vw,4rem)]">Verified specialists, <em className="italic text-accent">open today.</em></h1>
          <p className="mt-4 text-[17px] text-muted">Every card shows the real next free slot — straight from each doctor’s live schedule.</p>
        </div>

        <div className="sticky top-[84px] z-30 -mx-2 mt-10 rounded-[28px] bg-canvas/90 px-2 py-3 backdrop-blur-xl">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="relative flex-1">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input !rounded-full !pl-11" placeholder="Search by name or specialty" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search doctors" />
            </label>
            <select className="input !w-auto !rounded-full" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
              <option value="soonest">Soonest available</option>
              <option value="rating">Highest rated</option>
              <option value="fee">Lowest fee</option>
            </select>
          </div>
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
            {[{ name: '', count: data?.doctors?.length }, ...(specs.data?.specializations || [])].map((s) => (
              <button key={s.name || 'all'} onClick={() => setSpec(s.name)}
                className={`shrink-0 rounded-full border px-4 py-2 text-[13.5px] font-semibold transition ${spec === s.name ? 'border-pine bg-pine text-canvas' : 'border-line bg-surface hover:border-pine'}`}>
                {s.name || 'All specialties'} <span className="ml-1 opacity-60">{s.count ?? ''}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8">
          <ErrorNote error={error} onRetry={reload} />
          <div className="mt-2 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {loading && [...Array(8)].map((_, i) => <div key={i} className="h-[440px] animate-pulse rounded-[28px] bg-surface" />)}
            {list.map((d) => <DoctorCard key={d.id} d={d} />)}
          </div>
          {!loading && !error && list.length === 0 && (
            <Empty icon={Stethoscope} title="No doctors match" body="Try a different name or clear the specialty filter." action={<button className="btn-secondary" onClick={() => { setQ(''); setSpec(''); }}>Clear filters</button>} />
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
