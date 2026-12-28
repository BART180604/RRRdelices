'use client';

import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

interface WhatsAppOrderButtonProps {
  message: string;
  label?: string;
  className?: string;
}

export function WhatsAppOrderButton({
  message,
  label = 'Écrire sur WhatsApp',
  className = '',
}: WhatsAppOrderButtonProps) {
  const href = buildWhatsAppUrl(message);

  if (!href) {
    return null;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200 backdrop-blur-md transition hover:bg-emerald-500/30 ${className}`}
    >
      <MessageCircle className="h-3.5 w-3.5" />
      <span>{label}</span>
    </a>
  );
}
