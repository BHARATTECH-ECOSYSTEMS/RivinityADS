'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { X } from 'lucide-react'
import type { CampaignTargetLocation } from '@/types/campaign'
import { makePostalLocation, mockLocationSuggestions } from '@/features/advertiser/locationSuggestions'

function MapCamera({ locations }: { locations: CampaignTargetLocation[] }) {
  const map = useMap()
  const signature = locations.map((item) => item.id).join('|')
  useEffect(() => {
    if (!locations.length) return
    if (locations.length > 1) {
      map.fitBounds(L.latLngBounds(locations.map((item) => [item.lat, item.lng])), { padding: [32, 32], maxZoom: 10, animate: true })
      return
    }
    const location = locations[0]
    if (location.bounds) map.fitBounds(location.bounds, { padding: [24, 24], maxZoom: location.zoom, animate: true })
    else map.flyTo([location.lat, location.lng], location.zoom, { duration: 0.45 })
  // The signature tracks the selected location set. Radius changes do not need to move the map.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature])
  return null
}

// Two-finger swipe pans, pinch (Ctrl + wheel) zooms
function MapGestures() {
  const map = useMap()
  useEffect(() => {
    const el = map.getContainer()
    let last = 0
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey) {
        const now = Date.now()
        if (now - last < 120) return
        last = now
        const z = map.getZoom() + (e.deltaY < 0 ? 1 : -1)
        map.setZoomAround(map.mouseEventToContainerPoint(e), z)
      } else {
        map.panBy([e.deltaX, e.deltaY], { animate: false })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [map])
  return null
}

function MapClick({ onPlace }: { onPlace: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (event) => onPlace(event.latlng.lat, event.latlng.lng) })
  return null
}

export default function LeafletMap({ locations, onChange }: { locations: CampaignTargetLocation[]; onChange: (locations: CampaignTargetLocation[]) => void }) {
  const [query, setQuery] = useState('')
  const [activeRadiusId, setActiveRadiusId] = useState('')
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')
  const center = useMemo<[number, number]>(() => locations.length ? [locations[0].lat, locations[0].lng] : [20.5937, 78.9629], [locations])
  const pinIcon = useMemo(() => L.divIcon({
    className: 'campaign-map-pin',
    html: '<span style="display:block;width:18px;height:18px;border:4px solid white;border-radius:999px;background:#7C3AED"></span>',
    iconSize: [18, 18], iconAnchor: [9, 9],
  }), [])
  const normalizedQuery = query.trim().toLowerCase()
  const suggestions = normalizedQuery.length >= 2
    ? mockLocationSuggestions
      .filter((item) => `${item.name} ${item.label} ${item.country} ${item.postalCode ?? ''}`.toLowerCase().includes(normalizedQuery))
      .sort((left, right) => Number(right.name.toLowerCase() === normalizedQuery) - Number(left.name.toLowerCase() === normalizedQuery))
      .slice(0, 8)
    : []
  const activeRadius = locations.find((item) => item.id === activeRadiusId && item.type === 'radius') ?? [...locations].reverse().find((item) => item.type === 'radius')

  // Unique id without Date.now(): add -1, -2, ... until it is not already used.
  function uniqueId(base: string) {
    let n = 1
    while (locations.some((item) => item.id === `${base}-${n}`)) n += 1
    return `${base}-${n}`
  }

  function addLocation(location: CampaignTargetLocation) {
    const added = { ...location, id: uniqueId(location.id) }
    onChange([...locations, added])
    setQuery('')
    if (added.type === 'radius') setActiveRadiusId(added.id)
  }

  function removeLocation(id: string) {
    onChange(locations.filter((item) => item.id !== id))
    if (activeRadiusId === id) setActiveRadiusId('')
  }

  function addRadiusPoint(lat: number, lng: number) {
    const id = uniqueId('radius')
    const radius = 10
    const location: CampaignTargetLocation = { id, type: 'radius', name: 'Pinned location', label: `${radius} km around Pinned location, India`, country: 'India', lat, lng, zoom: 11, radiusKm: radius }
    onChange([...locations, location])
    setActiveRadiusId(id)
  }

  function addPostalCodes() {
    const parts = pinInput.split(/[\s,;]+/).map((value) => value.trim()).filter(Boolean)
    const invalid = parts.filter((value) => !/^\d{6}$/.test(value))
    if (!parts.length || invalid.length) {
      setPinError('Enter one or more valid six-digit Indian PIN codes.')
      return
    }
    const existing = new Set(locations.filter((item) => item.type === 'postal').map((item) => item.postalCode))
    const next = [...new Set(parts)].filter((pin) => !existing.has(pin)).map(makePostalLocation)
    onChange([...locations, ...next])
    setPinInput('')
    setPinError('')
  }

  function updateRadius(radiusKm: number) {
    if (!activeRadius) return
    const label = `${radiusKm} km around ${activeRadius.name}, ${activeRadius.country}`
    onChange(locations.map((item) => item.id === activeRadius.id ? { ...item, radiusKm, label } : item))
  }

  return <div className="min-w-0 space-y-4">
    <div className="relative min-w-0">
      <label htmlFor="location-search" className="mb-1 block text-sm font-medium text-[var(--ra-ink,_#111827)]">Add a location</label>
      <input id="location-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a city, country or PIN code" autoComplete="off" className="h-11 w-full rounded-lg border border-black/10 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet,_#7C3AED)]" />
      {query && <div className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-black/10 bg-white p-1 shadow-sm" role="listbox" aria-label="Location suggestions">
        {suggestions.map((item) => <button key={item.id} type="button" role="option" aria-selected="false" onClick={() => addLocation(item)} className="block min-h-10 w-full rounded-md px-3 py-2 text-left text-sm text-[var(--ra-ink,_#111827)] hover:bg-[var(--ra-soft,_#F3F1EC)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet,_#7C3AED)]"><span className="block font-medium">{item.label}</span><span className="mt-0.5 block text-sm capitalize text-[var(--ra-ink-secondary,_#4B5563)]">{item.type === 'postal' ? 'PIN code' : item.type}</span></button>)}
        {!suggestions.length && /^\d{6}$/.test(query.trim()) && <button type="button" onClick={() => { addLocation(makePostalLocation(query.trim())) }} className="block min-h-10 w-full rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--ra-soft,_#F3F1EC)]">Add PIN code {query.trim()}, India</button>}
        {!suggestions.length && !/^\d{6}$/.test(query.trim()) && <p className="p-3 text-sm text-[var(--ra-ink-secondary,_#4B5563)]">No matches in the sample list. Try a city, country or six-digit PIN.</p>}
      </div>}
    </div>
    <p className="text-sm text-[var(--ra-ink-secondary,_#4B5563)]">Search a place, or click anywhere on the map to pick that point.</p>

    <section aria-label="Selected locations">
      <h3 className="text-sm font-semibold text-[var(--ra-ink,_#111827)]">Locations ({locations.length})</h3>
      {locations.length ? <ul className="mt-2 flex flex-wrap gap-2">
        {locations.map((item) => <li key={item.id} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-black/10 bg-white py-1.5 pl-3 pr-1.5 text-sm text-[var(--ra-ink,_#111827)]"><span className="max-w-[min(70vw,22rem)] truncate">{item.label}</span><button type="button" aria-label={`Remove ${item.label}`} onClick={() => removeLocation(item.id)} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--ra-ink-secondary,_#4B5563)] hover:bg-[var(--ra-soft,_#F3F1EC)] hover:text-[var(--ra-ink,_#111827)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet,_#7C3AED)]"><X className="h-4 w-4" aria-hidden="true" /></button></li>)}
      </ul> : <p className="mt-2 text-sm text-[var(--ra-ink-secondary,_#4B5563)]">No locations added yet.</p>}
    </section>

    {/* "isolate" keeps the map's internal layers from drawing over the top bar */}
    <div className="relative isolate z-0 overflow-hidden rounded-lg border border-black/10">
      <MapContainer center={center} zoom={locations.length ? locations[0].zoom : 4} scrollWheelZoom={false} touchZoom={true} doubleClickZoom={false} className="h-72 w-full sm:h-80 lg:h-[28rem]">
        <TileLayer
          attribution='Tiles &copy; Esri'
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
          maxZoom={19}
        />
        <MapCamera locations={locations} />
        <MapClick onPlace={addRadiusPoint} />
        <MapGestures />
        {locations.map((item) => <Fragment key={`marker-${item.id}`}>
          <Marker position={[item.lat, item.lng]} icon={pinIcon} eventHandlers={{ click: () => item.type === 'radius' && setActiveRadiusId(item.id) }}>
            <Tooltip direction="top" offset={[0, -8]}>{item.label}</Tooltip>
          </Marker>
          {item.type === 'radius' && item.radiusKm && <Circle center={[item.lat, item.lng]} radius={item.radiusKm * 1000} pathOptions={{ color: '#7C3AED', fillColor: '#7C3AED', fillOpacity: 0.1 }} />}
        </Fragment>)}
      </MapContainer>
    </div>
    {activeRadius && <label className="block text-sm font-medium text-[var(--ra-ink,_#111827)]" htmlFor="campaign-map-radius">Radius around {activeRadius.name}, {activeRadius.country}: {activeRadius.radiusKm ?? 10} km
      <input id="campaign-map-radius" type="range" min="1" max="50" value={activeRadius.radiusKm ?? 10} onChange={(event) => updateRadius(Number(event.target.value))} className="mt-2 w-full accent-primary" />
      <span className="block text-sm font-normal text-[var(--ra-ink-secondary,_#4B5563)]">Radius can be set from 1 to 50 km.</span>
    </label>}
    <div className="space-y-2 rounded-lg border border-black/10 p-3">
      <label htmlFor="pin-codes" className="block text-sm font-medium text-[var(--ra-ink,_#111827)]">Add PIN codes</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id="pin-codes" value={pinInput} onChange={(event) => { setPinInput(event.target.value); setPinError('') }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addPostalCodes() } }} placeholder="Comma-separated, e.g. 411001, 110001" className="h-11 min-w-0 flex-1 rounded-lg border border-black/10 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ra-violet,_#7C3AED)]" />
        <button type="button" onClick={addPostalCodes} className="min-h-11 rounded-lg border border-black/10 px-4 text-sm font-medium text-[var(--ra-ink,_#111827)] hover:bg-[var(--ra-soft,_#F3F1EC)]">Add PIN codes</button>
      </div>
      {pinError && <p role="alert" className="text-sm text-red-700">{pinError}</p>}
    </div>
  </div>
}