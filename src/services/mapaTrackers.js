// src/services/mapaTrackers.js
// Genera una imagen PNG con un mapa de OpenStreetMap y un pin numerado por tracker.
// Solo usa sharp (sin la librería staticmaps) y el fetch nativo de Node.

import sharp from 'sharp';

const TILE = 256;
const ANCHO = 640;
const ALTO = 400;
const MARGEN = 50;   // espacio libre entre los pines y el borde de la imagen
const ZOOM_MAX = 15;
const PIN_W = 32;
const PIN_H = 42;

// OSM pide identificar la aplicación; poné un mail de contacto real
const USER_AGENT = 'sist-pesada-reporte/1.0 (tu-mail@dominio.com)';

// Coordenadas geográficas → píxeles del mapa del mundo a un zoom dado (Web Mercator)
const mundoX = (lng, z) => ((lng + 180) / 360) * 2 ** z * TILE;
const mundoY = (lat, z) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z * TILE;
};

// Pin con forma de gota y el número adentro (la punta queda abajo, en el centro)
const crearPin = (n) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_W}" height="${PIN_H}" viewBox="0 0 32 42">
    <path d="M16 0C7.2 0 0 7.2 0 16c0 11 16 26 16 26s16-15 16-26C32 7.2 24.8 0 16 0z" fill="#c0392b" stroke="#fff" stroke-width="2"/>
    <text x="16" y="21" font-size="14" font-weight="bold" text-anchor="middle" fill="#fff" font-family="Arial, sans-serif">${n}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
};

// El zoom más alto en el que entran todos los pines
const elegirZoom = (puntos) => {
  for (let z = ZOOM_MAX; z > 1; z--) {
    const xs = puntos.map((p) => mundoX(p.lng, z));
    const ys = puntos.map((p) => mundoY(p.lat, z));
    const ancho = Math.max(...xs) - Math.min(...xs);
    const alto = Math.max(...ys) - Math.min(...ys) + PIN_H;
    if (ancho <= ANCHO - 2 * MARGEN && alto <= ALTO - 2 * MARGEN) return z;
  }
  return 1;
};

const descargarTile = async (z, x, y) => {
  const n = 2 ** z;
  const xi = ((x % n) + n) % n;
  const res = await fetch(`https://tile.openstreetmap.org/${z}/${xi}/${y}.png`, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`OpenStreetMap respondió ${res.status} para la tesela ${z}/${xi}/${y}`);
  return Buffer.from(await res.arrayBuffer());
};

// puntosEntrada: [{ lat, lng }] → Buffer PNG, o null si no hay puntos
export const generarMapa = async (puntosEntrada) => {
  const puntos = puntosEntrada
    .map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (puntos.length === 0) return null;

  const z = elegirZoom(puntos);
  const px = puntos.map((p) => ({ x: mundoX(p.lng, z), y: mundoY(p.lat, z) }));

  // Centro del mapa: el medio del conjunto de pines (contando la altura del pin)
  const minX = Math.min(...px.map((p) => p.x));
  const maxX = Math.max(...px.map((p) => p.x));
  const minY = Math.min(...px.map((p) => p.y)) - PIN_H;
  const maxY = Math.max(...px.map((p) => p.y));
  const izq = (minX + maxX) / 2 - ANCHO / 2; // borde izquierdo de la imagen, en píxeles del mundo
  const arr = Math.max(0, (minY + maxY) / 2 - ALTO / 2);

  // Teselas que cubren la imagen
  const maxTile = 2 ** z - 1;
  const tx0 = Math.floor(izq / TILE);
  const tx1 = Math.floor((izq + ANCHO) / TILE);
  const ty0 = Math.max(0, Math.floor(arr / TILE));
  const ty1 = Math.min(maxTile, Math.floor((arr + ALTO) / TILE));

  const pedidos = [];
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) pedidos.push({ tx, ty });
  }

  const tiles = await Promise.all(
    pedidos.map(async ({ tx, ty }) => ({
      input: await descargarTile(z, tx, ty),
      left: (tx - tx0) * TILE,
      top: (ty - ty0) * TILE,
    }))
  );

  // 1) Lienzo con todas las teselas  2) recorte al tamaño final  3) pines encima
  const lienzo = await sharp({
    create: {
      width: (tx1 - tx0 + 1) * TILE,
      height: (ty1 - ty0 + 1) * TILE,
      channels: 3,
      background: '#e5e3df',
    },
  })
    .composite(tiles)
    .png()
    .toBuffer();

  const base = await sharp(lienzo)
    .extract({
      left: Math.floor(izq - tx0 * TILE),
      top: Math.floor(arr - ty0 * TILE),
      width: ANCHO,
      height: ALTO,
    })
    .png()
    .toBuffer();

  const marcadores = await Promise.all(
    px.map(async (p, i) => ({
      input: await crearPin(i + 1),
      left: Math.max(0, Math.min(ANCHO - PIN_W, Math.round(p.x - izq - PIN_W / 2))),
      top: Math.max(0, Math.min(ALTO - PIN_H, Math.round(p.y - arr - PIN_H))),
    }))
  );

  return sharp(base).composite(marcadores).png().toBuffer();
};