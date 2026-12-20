import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Building2, ChevronDown, Loader2, MapPin, RotateCcw, X } from 'lucide-react';
import {
  extractLatLng,
  extractViewportLiteral,
  notifyIfQuotaExceeded,
  type AutocompleteSuggestionLike,
  type ViewportBoundsLiteral,
} from '../lib/gmpHelpers';
import { INDIA_CITY_PRESETS, isWithinIndiaBounds } from '../lib/schema';

export interface SelectedLocation {
  label: string;
  lat: number;
  lng: number;
  zoom: number;
  bounds?: ViewportBoundsLiteral | null;
}

interface IndiaLocationPickerProps {
  selectedCity: SelectedLocation | null;
  selectedTown: SelectedLocation | null;
  onSelectCity: (loc: SelectedLocation | null) => void;
  onSelectTown: (loc: SelectedLocation | null) => void;
  onResetAllIndia: () => void;
  onNotice?: (message: string | null) => void;
}

interface PlacesLibContract {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (
      request: Record<string, unknown>
    ) => Promise<{ suggestions: AutocompleteSuggestionLike[] }>;
  };
}

function useIndiaAutocomplete(
  query: string,
  options: {
    includedPrimaryTypes?: string[];
    biasCenter?: { lat: number; lng: number } | null;
    biasRadiusMeters?: number;
    enabled: boolean;
  }
) {
  const placesLib = useMapsLibrary('places') as unknown as PlacesLibContract | null;
  const sessionTokenRef = useRef<unknown>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const typesKey = options.includedPrimaryTypes?.join(',') ?? '';
  const biasKey = options.biasCenter
    ? `${options.biasCenter.lat.toFixed(3)},${options.biasCenter.lng.toFixed(3)}:${options.biasRadiusMeters ?? 35000}`
    : '';

  const [suggestions, setSuggestions] = useState<AutocompleteSuggestionLike[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = query.trim();

  useEffect(() => {
    if (!placesLib || !options.enabled) {
      return;
    }

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${typesKey}::${biasKey}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }

      const request: Record<string, unknown> = {
        input: trimmed,
        includedRegionCodes: ['in'],
        language: 'en',
        region: 'in',
        sessionToken: sessionTokenRef.current,
      };

      if (typesKey) {
        request.includedPrimaryTypes = typesKey.split(',');
      }

      if (options.biasCenter) {
        request.locationBias = {
          center: { lat: options.biasCenter.lat, lng: options.biasCenter.lng },
          radius: options.biasRadiusMeters ?? 35000,
        };
      }

      setIsLoading(true);
      setError(null);

      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(Array.isArray(res.suggestions) ? res.suggestions : []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          // Latch lastFetchedKeyRef so failed/429 requests never auto-retry
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          const hitQuota = notifyIfQuotaExceeded(err);
          setError(
            hitQuota
              ? 'Search quota reached. Try quick city presets.'
              : 'Unable to load location suggestions.'
          );
          console.error('India autocomplete error:', err);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [
    placesLib,
    options.enabled,
    trimmed,
    typesKey,
    biasKey,
    retryCount,
    options.biasCenter,
    options.biasRadiusMeters,
  ]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setError(null);
    setSuggestions([]);
    setIsLoading(false);
  }, []);

  return { suggestions, isLoading, error, retry, resetSession };
}

const CITY_PRIMARY_TYPES = ['(cities)'];

export function IndiaLocationPicker({
  selectedCity,
  selectedTown,
  onSelectCity,
  onSelectTown,
  onResetAllIndia,
  onNotice,
}: IndiaLocationPickerProps) {
  const [cityInput, setCityInput] = useState(selectedCity?.label ?? '');
  const [cityOpen, setCityOpen] = useState(false);
  const [cityBusy, setCityBusy] = useState(false);

  const [townInput, setTownInput] = useState(selectedTown?.label ?? '');
  const [townOpen, setTownOpen] = useState(false);
  const [townBusy, setTownBusy] = useState(false);

  const cityWrapRef = useRef<HTMLDivElement>(null);
  const townWrapRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef(onNotice);

  useEffect(() => {
    noticeRef.current = onNotice;
  });

  useEffect(() => {
    setCityInput(selectedCity?.label ?? '');
  }, [selectedCity?.label]);

  useEffect(() => {
    setTownInput(selectedTown?.label ?? '');
  }, [selectedTown?.label]);

  // Close dropdowns on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (cityWrapRef.current && !cityWrapRef.current.contains(target)) {
        setCityOpen(false);
      }
      if (townWrapRef.current && !townWrapRef.current.contains(target)) {
        setTownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const cityQueryActive = cityOpen && cityInput.trim() !== (selectedCity?.label ?? '').trim();
  const cityAC = useIndiaAutocomplete(cityInput, {
    includedPrimaryTypes: CITY_PRIMARY_TYPES,
    enabled: cityQueryActive,
  });

  const townQueryActive = townOpen && townInput.trim() !== (selectedTown?.label ?? '').trim();
  const townAC = useIndiaAutocomplete(townInput, {
    biasCenter: selectedCity ? { lat: selectedCity.lat, lng: selectedCity.lng } : null,
    biasRadiusMeters: 40000,
    enabled: townQueryActive,
  });

  const handleChooseCityPreset = useCallback(
    (presetId: string) => {
      setCityOpen(false);
      cityAC.resetSession();
      townAC.resetSession();
      if (presetId === 'all') {
        setCityInput('');
        setTownInput('');
        onResetAllIndia();
        noticeRef.current?.(null);
        return;
      }
      const preset = INDIA_CITY_PRESETS.find((c) => c.id === presetId);
      if (!preset) return;
      const loc: SelectedLocation = {
        label: preset.label,
        lat: preset.lat,
        lng: preset.lng,
        zoom: preset.zoom,
        bounds: null,
      };
      setCityInput(preset.label);
      setTownInput('');
      onSelectCity(loc);
      noticeRef.current?.(null);
    },
    [cityAC, townAC, onResetAllIndia, onSelectCity]
  );

  const handlePickCitySuggestion = useCallback(
    async (suggestion: AutocompleteSuggestionLike) => {
      const pred = suggestion.placePrediction;
      if (!pred) return;
      setCityBusy(true);
      setCityOpen(false);
      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });
        const pos = extractLatLng(place.location);
        if (!pos || !isWithinIndiaBounds(pos.lat, pos.lng)) {
          noticeRef.current?.('Please select a city located within India.');
          return;
        }
        const label =
          place.displayName || pred.mainText?.text || pred.text.text || 'Selected City';
        const bounds = extractViewportLiteral(place.viewport);
        setCityInput(label);
        setTownInput('');
        onSelectCity({
          label,
          lat: pos.lat,
          lng: pos.lng,
          zoom: 12,
          bounds,
        });
        cityAC.resetSession();
        townAC.resetSession();
        noticeRef.current?.(null);
      } catch (err) {
        const hitQuota = notifyIfQuotaExceeded(err);
        noticeRef.current?.(
          hitQuota
            ? 'Google Maps quota reached while fetching city details.'
            : 'Could not load that city location. Please try another.'
        );
        console.error('City fetchFields failed:', err);
      } finally {
        setCityBusy(false);
      }
    },
    [cityAC, townAC, onSelectCity]
  );

  const handlePickTownSuggestion = useCallback(
    async (suggestion: AutocompleteSuggestionLike) => {
      const pred = suggestion.placePrediction;
      if (!pred) return;
      setTownBusy(true);
      setTownOpen(false);
      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });
        const pos = extractLatLng(place.location);
        if (!pos || !isWithinIndiaBounds(pos.lat, pos.lng)) {
          noticeRef.current?.('Please select a town or area located within India.');
          return;
        }
        const label =
          place.displayName || pred.mainText?.text || pred.text.text || 'Selected Town';
        const bounds = extractViewportLiteral(place.viewport);
        setTownInput(label);
        onSelectTown({
          label,
          lat: pos.lat,
          lng: pos.lng,
          zoom: 15,
          bounds,
        });
        townAC.resetSession();
        noticeRef.current?.(null);
      } catch (err) {
        const hitQuota = notifyIfQuotaExceeded(err);
        noticeRef.current?.(
          hitQuota
            ? 'Google Maps quota reached while fetching town details.'
            : 'Could not load that town location. Please try another.'
        );
        console.error('Town fetchFields failed:', err);
      } finally {
        setTownBusy(false);
      }
    },
    [townAC, onSelectTown]
  );

  const handleClearCity = () => {
    setCityInput('');
    setTownInput('');
    cityAC.resetSession();
    townAC.resetSession();
    onResetAllIndia();
  };

  const handleClearTown = () => {
    setTownInput('');
    townAC.resetSession();
    onSelectTown(null);
  };

  const showCityPresets = cityOpen && (cityInput.trim().length < 2 || !cityQueryActive);
  const presetCities = INDIA_CITY_PRESETS.filter((p) => p.id !== 'all');

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full">
      {/* City Selector */}
      <div ref={cityWrapRef} data-tour="city-picker" className="relative flex-1 min-w-[200px]">
        <label htmlFor="city-search-input" className="sr-only">
          Select Indian city
        </label>
        <div className="relative flex items-center">
          <Building2
            className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="city-search-input"
            type="text"
            autoComplete="off"
            value={cityInput}
            onFocus={() => setCityOpen(true)}
            onChange={(e) => {
              setCityInput(e.target.value);
              setCityOpen(true);
            }}
            placeholder="Search any city or town in India"
            className="w-full min-h-[40px] pl-9 pr-14 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:border-slate-500"
          />
          <div className="absolute right-2 flex items-center gap-1">
            {cityBusy || cityAC.isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" aria-hidden="true" />
            ) : cityInput ? (
              <button
                type="button"
                onClick={handleClearCity}
                aria-label="Clear city"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true" />
            )}
          </div>
        </div>

        {cityOpen &&
          (showCityPresets ||
            cityAC.error ||
            cityAC.suggestions.length > 0 ||
            (cityQueryActive && !cityAC.isLoading)) && (
          <div className="absolute z-40 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-72 overflow-y-auto scroll-clean">
            {showCityPresets && (
              <div className="p-2.5">
                <p className="px-1.5 pb-1.5 text-xs text-slate-600">
                  Type <span className="font-medium text-slate-900">any</span> Indian city,
                  district, or town to search — or quick jump:
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {presetCities.map((city) => (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => handleChooseCityPreset(city.id)}
                      className={`text-left px-2.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        selectedCity?.label === city.label
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {city.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!showCityPresets && cityAC.error && (
              <div className="p-3 text-xs text-amber-900 bg-amber-50 flex items-center justify-between gap-2">
                <span>{cityAC.error}</span>
                <button
                  type="button"
                  onClick={cityAC.retry}
                  className="font-semibold underline hover:text-amber-950 cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {!showCityPresets && !cityAC.error && cityAC.suggestions.length > 0 && (
              <ul className="py-1" role="listbox" aria-label="City suggestions">
                {cityAC.suggestions.map((s) => {
                  const pred = s.placePrediction;
                  if (!pred) return null;
                  return (
                    <li key={pred.placeId ?? pred.text.text}>
                      <button
                        type="button"
                        onClick={() => void handlePickCitySuggestion(s)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <p className="text-sm font-medium text-slate-900 leading-snug">
                          {pred.mainText?.text ?? pred.text.text}
                        </p>
                        {pred.secondaryText?.text && (
                          <p className="text-xs text-slate-500 truncate">
                            {pred.secondaryText.text}
                          </p>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {!showCityPresets &&
              cityQueryActive &&
              !cityAC.error &&
              !cityAC.isLoading &&
              cityAC.suggestions.length === 0 && (
                <div className="p-3 text-xs text-slate-500">
                  No matching city found in India. Try the Town / Village / Area box next to
                  this for smaller places or PIN codes.
                </div>
              )}
          </div>
        )}
      </div>

      {/* Town / Locality Selector */}
      <div ref={townWrapRef} className="relative flex-1 min-w-[200px]">
        <label htmlFor="town-search-input" className="sr-only">
          Select Indian town or area
        </label>
        <div className="relative flex items-center">
          <MapPin
            className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="town-search-input"
            type="text"
            autoComplete="off"
            value={townInput}
            onFocus={() => setTownOpen(true)}
            onChange={(e) => {
              setTownInput(e.target.value);
              setTownOpen(true);
            }}
            placeholder={
              selectedCity
                ? `Town, village, or area in ${selectedCity.label}`
                : 'Any town, village, PIN code, or road'
            }
            className="w-full min-h-[40px] pl-9 pr-9 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:border-slate-500"
          />
          <div className="absolute right-2 flex items-center gap-1">
            {townBusy || townAC.isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" aria-hidden="true" />
            ) : townInput ? (
              <button
                type="button"
                onClick={handleClearTown}
                aria-label="Clear town"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        {townOpen &&
          townQueryActive &&
          townInput.trim().length >= 2 &&
          (townAC.error || townAC.suggestions.length > 0 || !townAC.isLoading) && (
          <div className="absolute z-40 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-72 overflow-y-auto scroll-clean">
            {townAC.error && (
              <div className="p-3 text-xs text-amber-900 bg-amber-50 flex items-center justify-between gap-2">
                <span>{townAC.error}</span>
                <button
                  type="button"
                  onClick={townAC.retry}
                  className="font-semibold underline hover:text-amber-950 cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {!townAC.error && townAC.suggestions.length > 0 && (
              <ul className="py-1" role="listbox" aria-label="Town and area suggestions">
                {townAC.suggestions.map((s) => {
                  const pred = s.placePrediction;
                  if (!pred) return null;
                  return (
                    <li key={pred.placeId ?? pred.text.text}>
                      <button
                        type="button"
                        onClick={() => void handlePickTownSuggestion(s)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <p className="text-sm font-medium text-slate-900 leading-snug">
                          {pred.mainText?.text ?? pred.text.text}
                        </p>
                        {pred.secondaryText?.text && (
                          <p className="text-xs text-slate-500 truncate">
                            {pred.secondaryText.text}
                          </p>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {!townAC.error && !townAC.isLoading && townAC.suggestions.length === 0 && (
              <div className="p-3 text-xs text-slate-500">
                No matching town or area found in India. Try another spelling.
              </div>
            )}
          </div>
        )}
      </div>

      {/* All India Reset */}
      {(selectedCity || selectedTown) && (
        <button
          type="button"
          onClick={handleClearCity}
          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          All India
        </button>
      )}
    </div>
  );
}
