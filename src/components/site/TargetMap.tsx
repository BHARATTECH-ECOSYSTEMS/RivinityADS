'use client'

import 'leaflet/dist/leaflet.css'
import { Circle, CircleMarker, MapContainer, TileLayer } from 'react-leaflet'

// Mumbai, 8 km: the radius in the console's "Local shop" template.
const MUMBAI: [number, number] = [19.076, 72.8777]

/** The real map the console uses, showing a city and its targeting radius. */
export default function TargetMap() {
  return (
    <MapContainer
      center={MUMBAI}
      zoom={11}
      zoomControl={false}
      scrollWheelZoom={false}
      dragging={false}
      doubleClickZoom={false}
      touchZoom={false}
      keyboard={false}
      className="rl-tmap__map"
    >
      <TileLayer attribution="Tiles &copy; Esri" url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}" />
      <Circle center={MUMBAI} radius={8000} pathOptions={{ color: '#0d4a3d', weight: 2, fillColor: '#dcf23c', fillOpacity: 0.28 }} />
      <CircleMarker center={MUMBAI} radius={7} pathOptions={{ color: '#0e0f0d', weight: 3, fillColor: '#dcf23c', fillOpacity: 1 }} />
    </MapContainer>
  )
}
