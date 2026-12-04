import React, { useState } from 'react';
import { ArrowUpRight, BadgeCheck, Clock3, MapPin, Star } from 'lucide-react';
import type { ProviderProfile } from '../utils/marketplace';
import { formatServiceModeLabel } from '../utils/marketplace';

interface ServiceCardProps {
  provider: ProviderProfile;
  onSelect: (provider: ProviderProfile) => void;
}

function providerSlug(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'service';
}

export function ServiceCard({ provider, onSelect }: ServiceCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const initials = provider.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const publicPageUrl = provider.isSeed === true ? null : '/services/' + providerSlug(provider.headline) + '--' + encodeURIComponent(provider.id);

  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-lg hover:shadow-zinc-900/5">
      <div>
        <div className="flex items-start gap-3">
          {provider.avatarUrl && !imageFailed ? (
            <img src={provider.avatarUrl} alt="" loading="lazy" onError={() => setImageFailed(true)} className="h-14 w-14 shrink-0 rounded-xl border border-zinc-200 object-cover" />
          ) : (
            <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-sm font-semibold text-zinc-600">{initials}</div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate text-sm font-semibold text-zinc-950">{provider.fullName}</h3>
              {provider.isSeed === true && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Sample listing</span>}
              {provider.isVerified === true && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800" title="Identity verification completed">
                  <BadgeCheck className="h-3 w-3" /> Verified Pro
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-500">{provider.category}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500"><MapPin className="h-3 w-3" />{provider.location}</p>
          </div>
        </div>

        <h4 className="mt-4 line-clamp-2 text-sm font-semibold leading-5 text-zinc-900">{provider.headline}</h4>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-600">{provider.bio}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {provider.skills.slice(0, 3).map((skill) => <span key={skill} className="rounded-md bg-zinc-100 px-2 py-1 text-[10px] text-zinc-600">{skill}</span>)}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-zinc-100 pt-3 text-xs text-zinc-600">
          {provider.isSeed === true ? (
            <span className="text-amber-800">Preview metrics · not customer reviews</span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 font-medium text-zinc-800"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />{provider.rating.toFixed(1)}</span>
              <span>{provider.completedBookings} jobs completed</span>
            </>
          )}
          <span>{formatServiceModeLabel(provider.serviceMode)}</span>
          {typeof provider.averageResponseHours === 'number' && provider.averageResponseHours >= 0 && (
            <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />Replies in ~{provider.averageResponseHours < 1 ? 'under 1 hour' : `${Math.round(provider.averageResponseHours)} hours`}</span>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4">
        <div>
          <p className="font-mono text-lg font-semibold tabular-nums text-zinc-950">${provider.hourlyRate}<span className="font-sans text-xs font-normal text-zinc-500"> / hour</span></p>
          <p className="text-[10px] text-zinc-500">Starting hourly rate</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <button type="button" onClick={() => onSelect(provider)} className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700">
            View profile <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          {publicPageUrl && <a href={publicPageUrl} className="text-[11px] font-medium text-blue-700 hover:text-blue-900">Public page ↗</a>}
        </div>
      </div>
    </article>
  );
}
