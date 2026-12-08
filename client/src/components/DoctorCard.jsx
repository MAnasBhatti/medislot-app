import { Link } from 'react-router-dom';
import { Star, ArrowUpRight } from 'lucide-react';
import { Photo } from './ui';
import { money, relativeDay, fmtTime } from '../lib/api';

export default function DoctorCard({ d }) {
  return (
    <Link to={`/doctors/${d.id}`} className="group flex flex-col rounded-[28px] bg-surface p-3 pb-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[4/4.2] overflow-hidden rounded-[20px]">
        <Photo src={d.photo} name={d.name} alt={`Portrait of ${d.name}`} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.04]" />
        <span className={`chip absolute left-3 top-3 bg-white/95 text-ink backdrop-blur ${d.nextAvailable ? '' : 'opacity-90'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${d.nextAvailable ? 'bg-ok' : 'bg-muted'}`} />
          {d.nextAvailable ? `${relativeDay(d.nextAvailable)} · ${fmtTime(d.nextAvailable)}` : 'Fully booked'}
        </span>
        <span className="absolute bottom-3 right-3 grid h-11 w-11 translate-y-2 place-items-center rounded-full bg-accent text-white opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight size={18} />
        </span>
      </div>
      <div className="px-2 pt-4">
        <div className="eyebrow text-accent">{d.specialization}</div>
        <h3 className="mt-1.5 font-display text-[24px] leading-tight tracking-tight">{d.name}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 text-[13.5px] text-muted">
          <span>{d.experience_years} yrs</span><span>·</span>
          <span className="inline-flex items-center gap-1"><Star size={13} className="fill-accent text-accent" />{Number(d.rating).toFixed(1)}</span><span>·</span>
          <span>{money(d.fee)}</span>
        </div>
      </div>
    </Link>
  );
}
