export const SECTION_META = Object.freeze([
  { id: "work", label: "Selected work", shortLabel: "Work", navHref: "#work" },
  { id: "experience", label: "Experience", shortLabel: "Experience", navHref: "#experience" },
  { id: "stack", label: "Stack", shortLabel: "Stack", navHref: "#stack" },
  { id: "research", label: "Research", shortLabel: "Research", navHref: "#research" },
  { id: "certs", label: "Certificates", shortLabel: "Certificates", navHref: "#certs" },
  { id: "play", label: "Tableball", shortLabel: "Tableball", navHref: "#play" },
]);

export const DEFAULT_SECTION_ORDER = Object.freeze(SECTION_META.map((s) => s.id));
const VALID_SECTION_IDS = new Set(DEFAULT_SECTION_ORDER);

export function normalizeSectionOrder(order) {
  const seen = new Set();
  const out = [];
  if (Array.isArray(order)) {
    for (const raw of order) {
      const id = typeof raw === "string" ? raw.trim() : "";
      if (VALID_SECTION_IDS.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  for (const fallbackId of DEFAULT_SECTION_ORDER) {
    if (!seen.has(fallbackId)) {
      seen.add(fallbackId);
      out.push(fallbackId);
    }
  }
  return out;
}

export function moveItem(items, fromIndex, toIndex) {
  if (!Array.isArray(items)) return [];
  const copy = [...items];
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    fromIndex >= copy.length ||
    toIndex < 0 ||
    toIndex >= copy.length ||
    fromIndex === toIndex
  ) {
    return copy;
  }
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function moveItemStep(items, index, direction) {
  if (!Array.isArray(items)) return [];
  if (direction === "up") return moveItem(items, index, index - 1);
  if (direction === "down") return moveItem(items, index, index + 1);
  if (direction === "top") return moveItem(items, index, 0);
  if (direction === "bottom") return moveItem(items, index, items.length - 1);
  return [...items];
}

export function moveSection(order, sectionId, direction) {
  const normalized = normalizeSectionOrder(order);
  const index = normalized.indexOf(sectionId);
  if (index === -1) return normalized;
  return moveItemStep(normalized, index, direction);
}

export function sectionMetaById(sectionId) {
  return SECTION_META.find((s) => s.id === sectionId) || null;
}

export function sectionDisplayLabel(sectionId, copy) {
  const meta = sectionMetaById(sectionId);
  const fallback = meta ? meta.label : sectionId;
  const custom = copy && typeof copy[sectionId] === "string" ? copy[sectionId].trim() : "";
  return custom || fallback;
}
