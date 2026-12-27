import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export function LegalLayout({
  title,
  updatedAt,
  children,
}: {
  title: string;
  updatedAt: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-neutral-900 hover:text-[#C2185B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Retour à l’accueil</span>
          </Link>
          <span className="text-xs font-bold tracking-wider text-neutral-600 uppercase">
            Triple R Délices
          </span>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="font-serif text-3xl font-bold text-neutral-950 sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-xs text-neutral-600">
          Dernière mise à jour : {updatedAt}
        </p>

        <div className="mt-8 space-y-6 rounded-3xl border border-neutral-200 bg-white p-6 text-sm leading-relaxed text-neutral-800 sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
