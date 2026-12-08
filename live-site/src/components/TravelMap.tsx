import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { COUNTRY_COORDS, getCountryCoords, getCountryFlag, getCountryCode } from "@/lib/countryCoords";

// Fix default marker icons in leaflet + bundlers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// City / location coords for trip route maps
const LOCATION_COORDS: Record<string, [number, number]> = {
  "Cusco": [-13.53, -71.97],
  "Sacred Valley": [-13.33, -72.15],
  "Ollantaytambo": [-13.26, -72.26],
  "Chinchero": [-13.39, -72.05],
  "Maras": [-13.36, -72.16],
  "Tashkent": [41.30, 69.28],
  "Samarkand": [39.65, 66.96],
  "Bukhara": [39.77, 64.42],
  "Khiva": [41.38, 60.36],
  "San Sebastián": [43.32, -1.98],
  "Bilbao": [43.26, -2.93],
  "Rioja": [42.29, -2.50],
  "Pamplona": [42.81, -1.64],
  "Burgos": [42.34, -3.70],
  "Nairobi": [-1.29, 36.82],
  "Lake Nakuru": [-0.37, 36.09],
  "Serengeti": [-2.33, 34.83],
  "Ngorongoro": [-3.24, 35.49],
  "Arusha": [-3.39, 36.68],
  "Ho Chi Minh City": [10.82, 106.63],
  "Can Tho": [10.04, 105.77],
  "Chau Doc": [10.70, 105.12],
  "Phnom Penh": [11.56, 104.92],
  "Siem Reap": [13.36, 103.86],
};

function getLocationCoords(location: string): [number, number] | null {
  return LOCATION_COORDS[location] || COUNTRY_COORDS[location] || null;
}

interface TripRouteMapProps {
  locations: string[];
  height?: string;
}

export const TripRouteMap = ({ locations, height = "280px" }: TripRouteMapProps) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const points = locations
    .map((loc) => ({ name: loc, coords: getLocationCoords(loc) }))
    .filter((p) => p.coords !== null) as { name: string; coords: [number, number] }[];

  useEffect(() => {
    if (!mapRef.current || points.length === 0) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapRef.current, { scrollWheelZoom: false });
    const bounds = L.latLngBounds(points.map((p) => p.coords));
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 10 });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    points.forEach((p) => {
      L.marker(p.coords).addTo(map).bindPopup(`<span style="font-size:12px;font-weight:500">${p.name}</span>`);
    });

    if (points.length > 1) {
      L.polyline(
        points.map((p) => p.coords),
        { color: "hsl(38, 92%, 50%)", weight: 3, dashArray: "8, 6" }
      ).addTo(map);
    }

    mapInstanceRef.current = map;
    return () => { map.remove(); mapInstanceRef.current = null; };
  }, [locations.join(",")]);

  if (points.length === 0) {
    return (
      <div className="bg-muted rounded-md flex items-center justify-center text-xs text-muted-foreground" style={{ height }}>
        No geographic data available
      </div>
    );
  }

  return <div ref={mapRef} style={{ height }} className="rounded-md overflow-hidden border border-border" />;
};

interface MemberTravelMapProps {
  countries: string[];
  height?: string;
}

export const MemberTravelMap = ({ countries, height = "300px" }: MemberTravelMapProps) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const points = countries
    .map((c) => ({ name: c, coords: getCountryCoords(c), flag: getCountryFlag(c) }))
    .filter((p) => p.coords !== null) as { name: string; coords: [number, number]; flag: string }[];

  useEffect(() => {
    if (!mapRef.current || points.length === 0) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapRef.current, { scrollWheelZoom: false });
    const bounds = L.latLngBounds(points.map((p) => p.coords));
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 8 });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    points.forEach((p) => {
      const countryCode = getCountryCode(p.name);
      const flagIcon = countryCode
        ? L.icon({
            iconUrl: `https://flagcdn.com/w40/${countryCode.toLowerCase()}.png`,
            iconRetinaUrl: `https://flagcdn.com/w80/${countryCode.toLowerCase()}.png`,
            iconSize: [30, 20],
            iconAnchor: [15, 10],
            popupAnchor: [0, -10],
            tooltipAnchor: [15, 0],
            className: "flag-marker-img",
          })
        : L.divIcon({
            html: `<span style="font-size:24px;line-height:1;filter:drop-shadow(1px 1px 2px rgba(0,0,0,0.4))">${p.flag}</span>`,
            className: "flag-marker",
            iconSize: [28, 28],
            iconAnchor: [14, 14],
            popupAnchor: [0, -14],
            tooltipAnchor: [14, 0],
          });

      const marker = L.marker(p.coords, { icon: flagIcon })
        .addTo(map)
        .bindPopup(`<span style="font-size:12px;font-weight:500">${p.flag} ${p.name}</span>`)
        .bindTooltip(`${p.flag} ${p.name}`, {
          direction: "top",
          offset: [0, -14],
          className: "country-tooltip",
        });

      marker.on("click", () => {
        map.setView(p.coords, 6, { animate: true });
      });
    });

    mapInstanceRef.current = map;
    return () => { map.remove(); mapInstanceRef.current = null; };
  }, [countries.join(",")]);

  if (points.length === 0) {
    return (
      <div className="bg-muted rounded-md flex items-center justify-center text-xs text-muted-foreground" style={{ height }}>
        No geographic data available
      </div>
    );
  }

  const handleResetZoom = () => {
    if (mapInstanceRef.current && points.length > 0) {
      const bounds = L.latLngBounds(points.map((p) => p.coords));
      mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30], maxZoom: 8, animate: true });
    }
  };

  return (
    <div className="relative rounded-md overflow-hidden border border-border" style={{ height }}>
      <div ref={mapRef} style={{ height: "100%" }} />
      <div className="absolute top-2 right-2 z-[1000] flex flex-col gap-1.5 items-end">
        <div className="bg-background/90 backdrop-blur-sm border border-border rounded-lg px-3 py-1.5 shadow-md flex items-center gap-1.5">
          <span className="text-lg">🌍</span>
          <span className="text-sm font-bold text-foreground">{points.length}</span>
          <span className="text-xs text-muted-foreground">countries</span>
        </div>
        <button
          onClick={handleResetZoom}
          className="bg-background/90 backdrop-blur-sm border border-border rounded-lg px-3 py-1 shadow-md text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          Show all
        </button>
      </div>
    </div>
  );
};
