export function normalizeArabicText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/ـ+/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ى\u0649\u06D2]/g, 'ي')
    .replace(/[\u0643\u06A9]/g, 'ك')
    .replace(/\s+/g, ' ');
}
