import React, { useState } from 'react';
import { ArrowUpRight, BadgeCheck, MapPin, Star } from 'lucide-react';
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
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-guild-700 bg-guild-900 p-5 transition-all duration-200 hover:-translate-y-1 hover:border-emerald-400/45 hover:bg-guild-850 hover:shadow-xl hover:shadow-black/20">
      <div>
        <div className="flex items-start gap-3.5">
          {provider.avatarUrl && !imageFailed ? (
            <img src={provider.avatarUrl} alt="" loading="lazy" onError={() => setImageFailed(true)} className="h-14 w-14 shrink-0 rounded-2xl border border-guild-700 object-cover" />
          ) : (
            <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-sm font-bold text-emerald-300">{initials}</div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate text-sm font-bold text-white">{provider.fullName}</h3>
              {provider.isSeed === true && <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">Sample listing</span>}
              {provider.isVerified === true && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300" title="Identity verification completed">
                  <BadgeCheck className="h-3 w-3" /> Verified Pro
                </span>
              )}
            </div>
            <p className="mt-1 line-clamp-2 text-xs font-medium leading-5 text-guild-100/80">{provider.headline}</p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-guild-400"><MapPin className="h-3 w-3 shrink-0" />{provider.location}</p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-guild-700/80 pt-3">
          {provider.isSeed === true ? (
            <span className="text-[11px] text-amber-300">Sample profile · metrics are previews</span>
          ) : (
            <div className="flex items-center gap-3 text-xs">
              {provider.ratingCount && provider.ratingCount > 0 ? (
                <span className="inline-flex items-center gap-1 font-bold text-white"><Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />{provider.rating.toFixed(1)} <span className="font-normal text-guild-500">({provider.ratingCount})</span></span>
              ) : (
                <span className="text-guild-500">No reviews yet</span>
              )}
              <span className="text-guild-400">{provider.completedBookings.toLocaleString()} jobs completed</span>
            </div>
          )}
          <span className="shrink-0 rounded-full border border-guild-700 px-2 py-1 text-[10px] font-medium text-guild-400">{formatServiceModeLabel(provider.serviceMode)}</span>
        </div>
        <p className="mt-3 line-clamp-2 text-xs leading-5 text-guild-400">{provider.bio}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {provider.skills.slice(0, 3).map((skill) => <span key={skill} className="rounded-lg border border-guild-700 bg-guild-950/70 px-2 py-1 text-[10px] text-guild-100/75">{skill}</span>)}
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3 border-t border-guild-700 pt-4">
        <div>
          <p className="font-mono text-lg font-bold tabular-nums text-white">${provider.hourlyRate}<span className="font-sans text-xs font-medium text-guild-400"> / hr</span></p>
          <p className="text-[10px] text-guild-500">Starting rate</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <button type="button" onClick={() => onSelect(provider)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-guild-950 transition-colors hover:bg-emerald-300">
            View profile <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          {publicPageUrl && <a href={publicPageUrl} className="text-[11px] font-medium text-emerald-300 hover:text-emerald-200">Public page ↗</a>}
        </div>
      </div>
    </article>
  );
}
