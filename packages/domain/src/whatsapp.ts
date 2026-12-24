/** docs/SPEC.md §4: open WhatsApp with the member's number and an optional pre-filled message. */
export function whatsAppUrl(mobile: string, text?: string): string {
  const base = `https://wa.me/91${mobile}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
