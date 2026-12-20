import { useState } from 'react';
import {
  AlertOctagon,
  CircleDot,
  Construction,
  Droplets,
  Layers,
  MapPin,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  HAZARD_PHOTOS,
  type HazardCategory,
  type PhotoKey,
} from '../lib/schema';

interface HazardImageProps {
  photoKey: PhotoKey;
  category: HazardCategory;
  alt: string;
  className?: string;
}

const FALLBACK_ICON_MAP: Record<HazardCategory, typeof MapPin> = {
  pothole: AlertOctagon,
  cracking: Layers,
  flooding: Droplets,
  debris: Construction,
  manhole: CircleDot,
  other: MapPin,
};

export function HazardImage({
  photoKey,
  category,
  alt,
  className = 'w-full h-full object-cover',
}: HazardImageProps) {
  const [failed, setFailed] = useState(false);
  const src = photoKey !== 'none' ? HAZARD_PHOTOS[photoKey] : null;
  const FallbackIcon = FALLBACK_ICON_MAP[category];

  if (!src || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 via-slate-200/70 to-slate-100 text-slate-500 p-4 text-center"
        role="img"
        aria-label={alt}
      >
        <FallbackIcon className="w-7 h-7 text-slate-500" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600">
          {CATEGORY_LABELS[category]}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
