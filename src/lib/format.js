export function slugifyHeading(value) {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

export function extractText(children) {
  if (children == null || typeof children === 'boolean') return '';
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(extractText).join('');
  if (typeof children === 'object' && 'props' in children) return extractText(children.props.children);
  return '';
}

export function getTableOfContents(markdown) {
  const matches = [...String(markdown ?? '').matchAll(/^(#{2,4})\s+(.+?)\s*#*\s*$/gm)];
  const seen = new Map();
  return matches.map((match) => {
    const title = match[2].replace(/[`*_~]/g, '').trim();
    const base = slugifyHeading(title);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return {
      level: match[1].length,
      title,
      id: count === 0 ? base : `${base}-${count}`,
    };
  });
}

export function formatDate(value) {
  if (!value) return 'Just now';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  }).format(date);
}

export function createExcerpt(content, length = 145) {
  const text = String(content ?? '')
    .replace(/```[\s\S]*?```/g, ' code example ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' diagram ')
    .replace(/[#>*_`|\[\]()~!-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}