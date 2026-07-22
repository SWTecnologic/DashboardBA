import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import HeatmapLayer from "react-leaflet-heatmap-layer-v3";

type OrderPoint = {
  id: string;
  lat: number;
  lng: number;
  type: "retirada" | "entrega";
  created_at?: string;
};

type ApiResponse = {
  points: OrderPoint[];
};

export const OrdersHeatmap: React.FC = () => {
  const [points, setPoints] = useState<OrderPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const center = useMemo<[number, number]>(() => {
    if (points.length) return [points[0].lat, points[0].lng];
    // Ajusta pra sua cidade (fallback)
    return [-23.528, -47.136];
  }, [points]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);
        setError(null);

        // ✅ seu backend/proxy deve expor isso
        const res = await fetch("/api/orders/heatmap?days=7");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = (await res.json()) as ApiResponse;
        if (!mounted) return;

        setPoints(Array.isArray(data.points) ? data.points : []);
      } catch (e: any) {
        if (!mounted) return;
        setError(e?.message ?? "Erro ao carregar mapa");
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const heatmapPoints = useMemo(() => {
    // Heatmap: [lat, lng, weight]
    return points.map((p) => {
      const weight = p.type === "entrega" ? 1 : 0.8;
      return [p.lat, p.lng, weight] as [number, number, number];
    });
  }, [points]);

  // Para não pesar, amostra no máximo 200 pins
  const pins = useMemo(() => {
    if (points.length <= 200) return points;
    const step = Math.ceil(points.length / 200);
    return points.filter((_, i) => i % step === 0);
  }, [points]);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-800">Mapa de pedidos</h3>
          <p className="text-sm text-slate-500">
            Quanto mais pedidos na região, mais intensa fica a marcação.
          </p>
        </div>

        <div className="text-sm text-slate-500">
          {loading ? "Carregando..." : `${points.length} pontos`}
        </div>
      </div>

      {error ? (
        <div className="p-5 text-red-600">
          Erro ao carregar: <span className="font-medium">{error}</span>
        </div>
      ) : (
        <div className="p-5">
          <div className="w-full h-[420px] rounded-xl overflow-hidden">
            <MapContainer
              center={center}
              zoom={13}
              style={{ width: "100%", height: "100%" }}
              scrollWheelZoom
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <HeatmapLayer
                points={heatmapPoints}
                longitudeExtractor={(m: any) => m[1]}
                latitudeExtractor={(m: any) => m[0]}
                intensityExtractor={(m: any) => m[2]}
                // ajuste fino:
                radius={30}
                blur={22}
                max={3}
              />

              {/* pins opcionais só pra dar noção */}
              {pins.map((p) => (
                <CircleMarker
                  key={p.id}
                  center={[p.lat, p.lng]}
                  radius={4}
                  pathOptions={{ weight: 1, opacity: 0.8, fillOpacity: 0.6 }}
                >
                  <Tooltip>
                    <div className="text-xs">
                      <div className="font-semibold">{p.type.toUpperCase()}</div>
                      {p.created_at ? (
                        <div>{new Date(p.created_at).toLocaleString()}</div>
                      ) : null}
                    </div>
                  </Tooltip>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
        </div>
      )}
    </div>
  );
};