/**
 * Normaliza un nombre público de estatus para comparación homogénea
 * (sin distinción de mayúsculas, acentos ni espacios múltiples).
 * @param {string | null | undefined} value
 * @returns {string}
 */
export const normalizeStatusKey = (value) => {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
};

const parseHistoryTimestamp = (entry) => {
  const raw = entry?.timestamp ?? entry?.fecha;
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace('•', '').trim();
  const parsed = Date.parse(cleaned);
  return Number.isNaN(parsed) ? null : parsed;
};

/**
 * Filtra opcionalmente "Incidencia" y consolida estatus consecutivos repetidos
 * (independientemente de su nombre público), conservando siempre la entrada con fecha más reciente.
 *
 * @param {Array} historial
 * @param {{ newestFirst?: boolean, excludeIncidencia?: boolean }} [options]
 * @returns {Array}
 */
export const consolidateStatusHistory = (
  historial,
  { newestFirst = false, excludeIncidencia = true } = {}
) => {
  if (!Array.isArray(historial) || historial.length === 0) return [];

  const filtered = excludeIncidencia
    ? historial.filter((entry) => normalizeStatusKey(entry?.estatus ?? entry?.status) !== 'incidencia')
    : historial;

  const result = [];
  let lastKey = null;

  for (const entry of filtered) {
    const key = normalizeStatusKey(entry?.estatus ?? entry?.status);

    if (key && key === lastKey && result.length > 0) {
      const current = result[result.length - 1];
      const currentTs = parseHistoryTimestamp(current);
      const entryTs = parseHistoryTimestamp(entry);

      if (currentTs !== null && entryTs !== null) {
        if (entryTs >= currentTs) {
          result[result.length - 1] = entry;
        }
      } else if (!newestFirst) {
        result[result.length - 1] = entry;
      }
    } else {
      result.push(entry);
      lastKey = key;
    }
  }

  return result;
};
