// Cálculos geográficos puros (sin DOM), reutilizables en tests y en el firmware.
(function (root) {
  const R = 6371000; // radio de la Tierra en metros
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;

  // Distancia en metros entre dos puntos (fórmula de haversine).
  function distance(lat1, lon1, lat2, lon2) {
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  // Rumbo inicial en grados (0 = norte, 90 = este) desde el punto 1 al punto 2.
  function bearing(lat1, lon1, lat2, lon2) {
    const p1 = rad(lat1), p2 = rad(lat2), dl = rad(lon2 - lon1);
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (deg(Math.atan2(y, x)) + 360) % 360;
  }

  // Punto a cierta distancia y rumbo (se usa en el modo demo).
  function destination(lat, lon, brg, dist) {
    const d = dist / R, b = rad(brg), p1 = rad(lat), l1 = rad(lon);
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return { lat: deg(p2), lon: ((deg(l2) + 540) % 360) - 180 };
  }

  // Diferencia angular con signo en (-180, 180].
  function angleDiff(a, b) {
    let d = ((a - b) % 360 + 540) % 360 - 180;
    return d === -180 ? 180 : d;
  }

  function formatDistance(m) {
    if (m < 10) return `${Math.round(m)} m`;
    if (m < 1000) return `${Math.round(m / 5) * 5} m`;
    return `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`;
  }

  root.Geo = { distance, bearing, destination, angleDiff, formatDistance };
  if (typeof module !== 'undefined') module.exports = root.Geo;
})(typeof window !== 'undefined' ? window : globalThis);
