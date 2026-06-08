/**
 * Enriquece solo álbumes Spotify cuya descripción en BD es el placeholder ("Álbum con N canciones").
 * Si la obra ya tiene otra descripción guardada, no se llama a la IA.
 *
 * La IA identifica el disco por metadatos (título, artista, año, géneros), no por IDs internos ni Spotify.
 * Se intenta primero Gemini con Google Search (grounding); si falla, se cae a generación sin web (modelos lite).
 */
const { getAiAgent } = require("../core/dreamLodgeAiAgent");

/** Herramienta de recuperación vía Google Search (SDK @google/generative-ai). */
const GOOGLE_SEARCH_GROUNDING_TOOLS = [
  {
    googleSearchRetrieval: {
      dynamicRetrievalConfig: {
        mode: "MODE_DYNAMIC",
        dynamicThreshold: 0.25,
      },
    },
  },
];

/** Modelos que suelen admitir googleSearchRetrieval (no usar *-lite aquí). */
const ALBUM_BLURB_WITH_WEB_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

/** Fallback barato si la búsqueda web no está disponible en la clave o el modelo. */
const ALBUM_BLURB_FALLBACK_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.5-flash",
];

function isMusicaCategory(cat) {
  const s = String(cat || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return s === "musica";
}

/** Placeholder que pone adaptSpotifyAlbum al crear la obra desde Spotify. */
function isGenericSpotifyAlbumDescription(desc) {
  if (desc == null) return true;
  const t = String(desc).trim();
  if (t.length < 8) return true;
  const n = t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return /^album con \d+ canciones\.?$/.test(n);
}

/**
 * Si la obra ya tiene una descripción distinta del placeholder, no debe generarse nada.
 * @param {unknown} desc
 */
function hasStoredDescriptionToKeep(desc) {
  return !isGenericSpotifyAlbumDescription(desc);
}

function parseTrackHint(artwork) {
  const fromMeta = String(artwork?.metadata?.duration || "").match(/(\d+)/);
  if (fromMeta) return Number(fromMeta[1]);
  const desc = String(artwork?.description || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const fromDesc = desc.match(/album con (\d+)/);
  return fromDesc ? Number(fromDesc[1]) : null;
}

function genresLine(artwork) {
  const g = artwork?.metadata?.genres;
  if (!Array.isArray(g) || !g.length) return "";
  return g
    .slice(0, 8)
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(", ");
}

function normalizeBlurb(text) {
  return String(text || "")
    .trim()
    .replace(/^["«»]|["«»]$/g, "");
}

function buildAlbumEnrichPrompt(artwork) {
  const title = String(artwork.title || "").trim();
  const creator = String(artwork.creator || "").trim();
  const year = String(artwork.year || "").trim();
  const genres = genresLine(artwork);
  const tracks = parseTrackHint(artwork);

  return `Eres un editor musical. Identifica UN único álbum con estos datos de catálogo (no uses IDs internos ni de Spotify; solo título, intérprete(s), año y pistas/géneros al contrastar con fuentes web):

- Título del álbum: "${title}"
- Intérprete(s): "${creator || "desconocido"}"
- Año de referencia (si consta): "${year || "desconocido"}"
${genres ? `- Géneros o etiquetas conocidas: ${genres}` : ""}
${tracks != null ? `- Número aproximado de pistas (metadato): ${tracks}` : ""}

Instrucciones:
1) Usa búsqueda en internet solo si hace falta para confirmar que hablas del mismo disco (mismo título e intérprete principal). Si no puedes confirmarlo, dilo en una frase sin inventar datos.
2) Escribe UNA sola descripción breve en español (máximo 55 palabras, texto corrido). Debe sonar distinta a la de cualquier otro álbum: empieza con un dato concreto de ESTE lanzamiento (sonido, contexto de grabación, colaboraciones, tono, recepción puntual, época del artista en relación con este disco, etc.).
3) PROHIBIDO usar plantillas o frases hechas genéricas, entre ellas: "consolidó su carrera", "consolidó su éxito", "consolidó la carrera", "carrera musical", "un trabajo que demuestra", "sin lugar a dudas", "obra maestra" vacío sin matiz. No repitas la misma estructura de frase que usarías para otro disco del mismo artista.
4) No listes canciones ni pongas URLs ni fuentes.
5) No menciones Wikipedia, ChatGPT ni que eres un modelo de IA.`;
}

function blurbHasCareerCliche(text) {
  const s = String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/cons+olid\w*\s+(el\s+)?(exito|éxito|su\s+carrera|carrera)/.test(s)) return true;
  if (/\bcarrera\s+musical\b/.test(s)) return true;
  if (/sin\s+lugar\s+a\s+dudas/.test(s) && s.length < 120) return true;
  return false;
}

function buildAlbumEnrichAntiClicheSuffix(artwork) {
  const title = String(artwork.title || "").trim();
  return `\n\nIMPORTANTE: tu texto anterior sonaba a plantilla. Reescribe desde cero (otras palabras, otra primera frase) en máximo 50 palabras. Menciona algo específico del álbum "${title}" (música, contexto o recepción concreta). NO uses: consolidar/consolidó, "carrera", "éxito" genérico, ni frases de relleno.`;
}

async function tryGeminiAlbumBlurb(artwork) {
  const agent = getAiAgent();
  if (!agent.configured()) {
    console.warn("[albumDescriptionEnricher] Gemini no configurado (GEMINI_API_KEY)");
    return "";
  }

  let prompt = buildAlbumEnrichPrompt(artwork);
  const generationConfigWeb = { temperature: 0.42, maxOutputTokens: 260 };
  const generationConfigPlain = { temperature: 0.52, maxOutputTokens: 220 };

  let text = "";
  try {
    text = await agent.generateWithGemini(prompt, {
      purpose: "descripción álbum (grounding web)",
      timeoutMs: 42000,
      modelCandidates: ALBUM_BLURB_WITH_WEB_MODELS,
      tools: GOOGLE_SEARCH_GROUNDING_TOOLS,
      generationConfig: generationConfigWeb,
    });
  } catch (e) {
    console.warn("[albumDescriptionEnricher] fase con búsqueda web:", e?.message || e);
  }

  let out = normalizeBlurb(text);
  if (out.length >= 24 && blurbHasCareerCliche(out)) {
    try {
      text = await agent.generateWithGemini(prompt + buildAlbumEnrichAntiClicheSuffix(artwork), {
        purpose: "descripción álbum (reintento anti-plantilla)",
        timeoutMs: 28000,
        modelCandidates: ALBUM_BLURB_WITH_WEB_MODELS,
        tools: GOOGLE_SEARCH_GROUNDING_TOOLS,
        generationConfig: { ...generationConfigWeb, temperature: 0.55 },
      });
      out = normalizeBlurb(text);
    } catch (e) {
      console.warn("[albumDescriptionEnricher] reintento web:", e?.message || e);
    }
  }

  if (out.length >= 24 && !blurbHasCareerCliche(out)) return out;

  try {
    text = await agent.generateWithGemini(prompt, {
      purpose: "descripción álbum (sin web)",
      timeoutMs: 22000,
      modelCandidates: ALBUM_BLURB_FALLBACK_MODELS,
      generationConfig: generationConfigPlain,
    });
    out = normalizeBlurb(text);
  } catch (e) {
    console.warn("[albumDescriptionEnricher] fase sin web:", e?.message || e);
    return "";
  }

  if (out.length >= 24 && blurbHasCareerCliche(out)) {
    try {
      text = await agent.generateWithGemini(prompt + buildAlbumEnrichAntiClicheSuffix(artwork), {
        purpose: "descripción álbum (reintento sin web)",
        timeoutMs: 22000,
        modelCandidates: ALBUM_BLURB_FALLBACK_MODELS,
        generationConfig: { ...generationConfigPlain, temperature: 0.58 },
      });
      out = normalizeBlurb(text);
    } catch (e) {
      console.warn("[albumDescriptionEnricher] reintento sin web:", e?.message || e);
    }
  }

  return out.length >= 24 ? out : "";
}

/** Evita repetir Gemini en la misma instancia si el POST llega varias veces antes de persistir en Mongo. */
const albumDescGenCache = new Map();
const ALBUM_DESC_CACHE_MS = 90 * 24 * 60 * 60 * 1000;

function albumDescCacheKey(artworkPlain) {
  return String(artworkPlain?.id || "").trim();
}

function getCachedGeneratedAlbumDescription(artworkPlain) {
  const k = albumDescCacheKey(artworkPlain);
  if (!k) return null;
  const row = albumDescGenCache.get(k);
  if (!row) return null;
  if (Date.now() > row.exp) {
    albumDescGenCache.delete(k);
    return null;
  }
  return row.text;
}

function setCachedGeneratedAlbumDescription(artworkPlain, text) {
  const k = albumDescCacheKey(artworkPlain);
  if (!k || !text) return;
  albumDescGenCache.set(k, { text: String(text), exp: Date.now() + ALBUM_DESC_CACHE_MS });
}

/**
 * @param {object} artworkPlain - documento obra (plain object o mongoose toObject)
 * @returns {Promise<{ description: string } | null>}
 */
async function enrichSpotifyAlbumDescriptionIfNeeded(artworkPlain) {
  if (!artworkPlain || typeof artworkPlain !== "object") return null;
  if (String(artworkPlain.source || "").trim() !== "Spotify") return null;
  if (!isMusicaCategory(artworkPlain.category)) return null;
  if (hasStoredDescriptionToKeep(artworkPlain.description)) return null;

  const cached = getCachedGeneratedAlbumDescription(artworkPlain);
  if (cached) return { description: cached };

  const gem = await tryGeminiAlbumBlurb(artworkPlain);
  if (gem) {
    setCachedGeneratedAlbumDescription(artworkPlain, gem);
    return { description: gem };
  }

  return null;
}

module.exports = {
  enrichSpotifyAlbumDescriptionIfNeeded,
  isGenericSpotifyAlbumDescription,
  hasStoredDescriptionToKeep,
  isMusicaCategory,
  /** Para devolver caché en memoria al servir descripción ya persistida sin pasar de nuevo por Gemini. */
  primeAlbumDescriptionMemoryCache: setCachedGeneratedAlbumDescription,
};
