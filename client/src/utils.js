export const CATEGORIES = [
  { value: 'sport', label: 'Sport' },
  { value: 'culture', label: 'Culture' },
  { value: 'sciences', label: 'Sciences' },
  { value: 'autre', label: 'Autre' },
];

export const categoryLabel = (v) => CATEGORIES.find((c) => c.value === v)?.label ?? v;

export const formatDate = (d) =>
  new Date(d).toLocaleString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  });

export const imageUrl = (path) => (path ? (import.meta.env.VITE_API_URL || '') + path : null);
