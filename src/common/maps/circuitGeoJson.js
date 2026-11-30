// src/common/maps/circuitGeoJson.js
// Real geographic F1 circuit metadata + GeoJSON fetcher/cache from bacinger/f1-circuits

export const CIRCUITS_CATALOG = [
  {
    id: "au-1953",
    keywords: ["albert", "melbourne", "australia"],
    name: "Albert Park Grand Prix Circuit",
    shortName: "Albert Park",
    country: "Australia",
    city: "Melbourne",
    center: [-37.8497, 144.968],
    zoom: 15,
    lengthKm: "5.278",
    laps: 58,
    corners: 14,
    drsZones: 4,
    record: "1:19.813 (C. Leclerc, 2024)",
    downforce: "Medium",
    tires: "C3 · C4 · C5",
  },
  {
    id: "cn-2004",
    keywords: ["shanghai", "china", "chinese"],
    name: "Shanghai International Circuit",
    shortName: "Shanghai",
    country: "China",
    city: "Shanghai",
    center: [31.3389, 121.22],
    zoom: 15,
    lengthKm: "5.451",
    laps: 56,
    corners: 16,
    drsZones: 2,
    record: "1:32.238 (M. Schumacher, 2004)",
    downforce: "Medium-High",
    tires: "C2 · C3 · C4",
  },
  {
    id: "jp-1962",
    keywords: ["suzuka", "japan", "japanese"],
    name: "Suzuka International Racing Course",
    shortName: "Suzuka",
    country: "Japan",
    city: "Suzuka",
    center: [34.8431, 136.541],
    zoom: 15,
    lengthKm: "5.807",
    laps: 53,
    corners: 18,
    drsZones: 1,
    record: "1:30.983 (L. Hamilton, 2019)",
    downforce: "High",
    tires: "C1 · C2 · C3",
  },
  {
    id: "bh-2002",
    keywords: ["bahrain", "sakhir"],
    name: "Bahrain International Circuit",
    shortName: "Sakhir",
    country: "Bahrain",
    city: "Sakhir",
    center: [26.0325, 50.5106],
    zoom: 15,
    lengthKm: "5.412",
    laps: 57,
    corners: 15,
    drsZones: 3,
    record: "1:31.447 (P. de la Rosa, 2005)",
    downforce: "Medium",
    tires: "C1 · C2 · C3",
  },
  {
    id: "sa-2021",
    keywords: ["jeddah", "saudi"],
    name: "Jeddah Corniche Circuit",
    shortName: "Jeddah",
    country: "Saudi Arabia",
    city: "Jeddah",
    center: [21.6319, 39.1044],
    zoom: 15,
    lengthKm: "6.174",
    laps: 50,
    corners: 27,
    drsZones: 3,
    record: "1:30.734 (L. Hamilton, 2021)",
    downforce: "Low-Medium",
    tires: "C2 · C3 · C4",
  },
  {
    id: "us-2022",
    keywords: ["miami"],
    name: "Miami International Autodrome",
    shortName: "Miami",
    country: "United States",
    city: "Miami Gardens",
    center: [25.9581, -80.2389],
    zoom: 15,
    lengthKm: "5.412",
    laps: 57,
    corners: 19,
    drsZones: 3,
    record: "1:29.708 (M. Verstappen, 2023)",
    downforce: "Medium",
    tires: "C2 · C3 · C4",
  },
  {
    id: "it-1953",
    keywords: ["imola", "romagna", "enzo"],
    name: "Autodromo Enzo e Dino Ferrari",
    shortName: "Imola",
    country: "Italy",
    city: "Imola",
    center: [44.3439, 11.7167],
    zoom: 15,
    lengthKm: "4.909",
    laps: 63,
    corners: 19,
    drsZones: 1,
    record: "1:15.484 (L. Hamilton, 2020)",
    downforce: "Medium-High",
    tires: "C3 · C4 · C5",
  },
  {
    id: "mc-1929",
    keywords: ["monaco", "monte carlo"],
    name: "Circuit de Monaco",
    shortName: "Monaco",
    country: "Monaco",
    city: "Monte Carlo",
    center: [43.7347, 7.4206],
    zoom: 16,
    lengthKm: "3.337",
    laps: 78,
    corners: 19,
    drsZones: 1,
    record: "1:12.909 (L. Hamilton, 2021)",
    downforce: "Maximum",
    tires: "C3 · C4 · C5",
  },
  {
    id: "es-1991",
    keywords: ["catalunya", "barcelona", "spain", "spanish"],
    name: "Circuit de Barcelona-Catalunya",
    shortName: "Barcelona",
    country: "Spain",
    city: "Montmeló",
    center: [41.57, 2.2611],
    zoom: 15,
    lengthKm: "4.657",
    laps: 66,
    corners: 14,
    drsZones: 2,
    record: "1:16.330 (M. Verstappen, 2023)",
    downforce: "High",
    tires: "C1 · C2 · C3",
  },
  {
    id: "ca-1978",
    keywords: ["gilles", "villeneuve", "canada", "montreal"],
    name: "Circuit Gilles-Villeneuve",
    shortName: "Montreal",
    country: "Canada",
    city: "Montréal",
    center: [45.5, -73.5228],
    zoom: 15,
    lengthKm: "4.361",
    laps: 70,
    corners: 14,
    drsZones: 3,
    record: "1:13.078 (V. Bottas, 2019)",
    downforce: "Low",
    tires: "C3 · C4 · C5",
  },
  {
    id: "at-1969",
    keywords: ["red bull", "spielberg", "austria"],
    name: "Red Bull Ring",
    shortName: "Spielberg",
    country: "Austria",
    city: "Spielberg",
    center: [47.2197, 14.7647],
    zoom: 15,
    lengthKm: "4.318",
    laps: 71,
    corners: 10,
    drsZones: 3,
    record: "1:05.619 (C. Sainz, 2020)",
    downforce: "Medium",
    tires: "C3 · C4 · C5",
  },
  {
    id: "gb-1948",
    keywords: ["silverstone", "british", "great britain"],
    name: "Silverstone Circuit",
    shortName: "Silverstone",
    country: "United Kingdom",
    city: "Silverstone",
    center: [52.0786, -1.0169],
    zoom: 15,
    lengthKm: "5.891",
    laps: 52,
    corners: 18,
    drsZones: 2,
    record: "1:27.097 (M. Verstappen, 2020)",
    downforce: "Medium-High",
    tires: "C1 · C2 · C3",
  },
  {
    id: "be-1925",
    keywords: ["spa", "francorchamps", "belgium", "belgian"],
    name: "Circuit de Spa-Francorchamps",
    shortName: "Spa",
    country: "Belgium",
    city: "Stavelot",
    center: [50.4372, 5.9714],
    zoom: 14,
    lengthKm: "7.004",
    laps: 44,
    corners: 19,
    drsZones: 2,
    record: "1:44.701 (S. Perez, 2024)",
    downforce: "Medium-Low",
    tires: "C2 · C3 · C4",
  },
  {
    id: "hu-1986",
    keywords: ["hungaroring", "budapest", "hungary", "hungarian"],
    name: "Hungaroring",
    shortName: "Hungaroring",
    country: "Hungary",
    city: "Mogyoród",
    center: [47.5789, 19.2486],
    zoom: 15,
    lengthKm: "4.381",
    laps: 70,
    corners: 14,
    drsZones: 2,
    record: "1:16.627 (L. Hamilton, 2020)",
    downforce: "High",
    tires: "C3 · C4 · C5",
  },
  {
    id: "nl-1948",
    keywords: ["zandvoort", "dutch", "netherlands"],
    name: "Circuit Zandvoort",
    shortName: "Zandvoort",
    country: "Netherlands",
    city: "Zandvoort",
    center: [52.3888, 4.5409],
    zoom: 15,
    lengthKm: "4.259",
    laps: 72,
    corners: 14,
    drsZones: 2,
    record: "1:11.097 (L. Hamilton, 2021)",
    downforce: "High",
    tires: "C1 · C2 · C3",
  },
  {
    id: "it-1922",
    keywords: ["monza", "italian", "italy"],
    name: "Autodromo Nazionale Monza",
    shortName: "Monza",
    country: "Italy",
    city: "Monza",
    center: [45.6156, 9.2811],
    zoom: 15,
    lengthKm: "5.793",
    laps: 53,
    corners: 11,
    drsZones: 2,
    record: "1:21.046 (R. Barrichello, 2004)",
    downforce: "Very Low",
    tires: "C3 · C4 · C5",
  },
  {
    id: "az-2016",
    keywords: ["baku", "azerbaijan"],
    name: "Baku City Circuit",
    shortName: "Baku",
    country: "Azerbaijan",
    city: "Baku",
    center: [40.3725, 49.8533],
    zoom: 15,
    lengthKm: "6.003",
    laps: 51,
    corners: 20,
    drsZones: 2,
    record: "1:43.009 (C. Leclerc, 2019)",
    downforce: "Low",
    tires: "C3 · C4 · C5",
  },
  {
    id: "sg-2008",
    keywords: ["marina bay", "singapore"],
    name: "Marina Bay Street Circuit",
    shortName: "Marina Bay",
    country: "Singapore",
    city: "Singapore",
    center: [1.2914, 103.8644],
    zoom: 15,
    lengthKm: "4.940",
    laps: 62,
    corners: 19,
    drsZones: 4,
    record: "1:34.486 (D. Ricciardo, 2024)",
    downforce: "High",
    tires: "C3 · C4 · C5",
  },
  {
    id: "us-2012",
    keywords: ["americas", "austin", "cota"],
    name: "Circuit of the Americas",
    shortName: "Austin",
    country: "United States",
    city: "Austin",
    center: [30.1328, -97.6411],
    zoom: 15,
    lengthKm: "5.513",
    laps: 56,
    corners: 20,
    drsZones: 2,
    record: "1:36.169 (C. Leclerc, 2019)",
    downforce: "Medium-High",
    tires: "C2 · C3 · C4",
  },
  {
    id: "mx-1962",
    keywords: ["hermanos", "rodríguez", "rodriguez", "mexico"],
    name: "Autódromo Hermanos Rodríguez",
    shortName: "Mexico City",
    country: "Mexico",
    city: "Mexico City",
    center: [19.4042, -99.0907],
    zoom: 15,
    lengthKm: "4.304",
    laps: 71,
    corners: 17,
    drsZones: 3,
    record: "1:17.774 (V. Bottas, 2021)",
    downforce: "Maximum",
    tires: "C3 · C4 · C5",
  },
  {
    id: "br-1940",
    keywords: ["interlagos", "são paulo", "sao paulo", "brazil", "carlos pace"],
    name: "Autódromo José Carlos Pace",
    shortName: "Interlagos",
    country: "Brazil",
    city: "São Paulo",
    center: [-23.7036, -46.6997],
    zoom: 15,
    lengthKm: "4.309",
    laps: 71,
    corners: 15,
    drsZones: 2,
    record: "1:10.540 (V. Bottas, 2018)",
    downforce: "Medium-High",
    tires: "C3 · C4 · C5",
  },
  {
    id: "us-2023",
    keywords: ["las vegas", "vegas"],
    name: "Las Vegas Strip Circuit",
    shortName: "Las Vegas",
    country: "United States",
    city: "Las Vegas",
    center: [36.1147, -115.1728],
    zoom: 15,
    lengthKm: "6.201",
    laps: 50,
    corners: 17,
    drsZones: 2,
    record: "1:35.490 (O. Piastri, 2023)",
    downforce: "Low",
    tires: "C3 · C4 · C5",
  },
  {
    id: "qa-2004",
    keywords: ["lusail", "losail", "qatar"],
    name: "Lusail International Circuit",
    shortName: "Lusail",
    country: "Qatar",
    city: "Lusail",
    center: [25.49, 51.4542],
    zoom: 15,
    lengthKm: "5.419",
    laps: 57,
    corners: 16,
    drsZones: 1,
    record: "1:24.319 (M. Verstappen, 2023)",
    downforce: "High",
    tires: "C1 · C2 · C3",
  },
  {
    id: "ae-2009",
    keywords: ["yas marina", "abu dhabi", "yas"],
    name: "Yas Marina Circuit",
    shortName: "Yas Marina",
    country: "UAE",
    city: "Abu Dhabi",
    center: [24.4672, 54.6031],
    zoom: 15,
    lengthKm: "5.281",
    laps: 58,
    corners: 16,
    drsZones: 2,
    record: "1:26.103 (M. Verstappen, 2021)",
    downforce: "Medium",
    tires: "C3 · C4 · C5",
  },
];

export const matchCircuitByEvent = (
  meetingName = "",
  circuitShortName = "",
  location = "",
  countryName = ""
) => {
  const haystack = `${meetingName} ${circuitShortName} ${location} ${countryName}`.toLowerCase();
  // Check specific circuit keywords before generic country ones (e.g. imola before italy/monza)
  for (const circuit of CIRCUITS_CATALOG) {
    if (circuit.keywords.some((kw) => haystack.includes(kw))) {
      return circuit;
    }
  }
  return CIRCUITS_CATALOG[0];
};

const memoryCache = new Map();
const STORAGE_PREFIX = "pitstop_geojson_v1_";

export const fetchCircuitGeoJson = async (circuitId) => {
  if (!circuitId) return null;
  if (memoryCache.has(circuitId)) return memoryCache.get(circuitId);

  try {
    const cached = localStorage.getItem(`${STORAGE_PREFIX}${circuitId}`);
    if (cached) {
      const parsed = JSON.parse(cached);
      memoryCache.set(circuitId, parsed);
      return parsed;
    }
  } catch {
    // ignore storage quota errors
  }

  const url = `https://raw.githubusercontent.com/bacinger/f1-circuits/master/circuits/${encodeURIComponent(circuitId)}.geojson`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch GeoJSON for circuit ${circuitId} (${res.status})`);
  }
  const geojson = await res.json();
  memoryCache.set(circuitId, geojson);

  try {
    localStorage.setItem(`${STORAGE_PREFIX}${circuitId}`, JSON.stringify(geojson));
  } catch {
    // ignore storage errors
  }

  return geojson;
};

/**
 * Extract flat array of [lat, lng] coordinates from a GeoJSON Feature/FeatureCollection
 */
export const extractLatLngLine = (geojson) => {
  if (!geojson) return [];
  const features = geojson.type === "FeatureCollection" ? geojson.features : [geojson];
  const points = [];

  for (const feature of features || []) {
    const geom = feature?.geometry;
    if (!geom) continue;
    if (geom.type === "LineString") {
      geom.coordinates.forEach(([lng, lat]) => points.push([lat, lng]));
    } else if (geom.type === "MultiLineString") {
      geom.coordinates.forEach((line) =>
        line.forEach(([lng, lat]) => points.push([lat, lng]))
      );
    } else if (geom.type === "Polygon") {
      geom.coordinates[0]?.forEach(([lng, lat]) => points.push([lat, lng]));
    }
  }
  return points;
};
