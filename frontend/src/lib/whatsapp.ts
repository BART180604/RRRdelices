/**
 * Construit un lien WhatsApp prérempli à partir du numéro configuré.
 * Aucun numéro fictif n'est inventé : retourne `null` si non configuré.
 */
export function buildWhatsAppUrl(message: string): string | null {
  const raw = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
