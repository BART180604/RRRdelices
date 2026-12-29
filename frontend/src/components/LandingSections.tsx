'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingBag, Clock, MapPin, Phone, Copy, Check, MessageCircle, Truck, Store, ChevronDown } from 'lucide-react';
import { useToastStore } from '@/store/toast';
import { useShowcaseStore } from '@/store/showcase';
import { DiscoveryReveal } from '@/components/ProInteractions';

const RRR_EXPERIENCES = [
  {
    number: '01',
    title: 'Réunir',
    image: '/images/hero-feast.jpg',
    alt: 'Assiette conviviale de poulet braisé et frites maison',
    description: 'Un lieu chaleureux pensé pour partager des moments simples entre proches, collègues ou amis.',
  },
  {
    number: '02',
    title: 'Régaler',
    image: '/images/dish-mango.jpg',
    alt: 'Préparation fraîche et gourmande de la maison Triple R Délices',
    description: 'Des plats généreux, grillades et accompagnements préparés avec soin et personnalisables à la commande.',
  },
  {
    number: '03',
    title: 'Ravir',
    image: '/images/dish-bissap.jpg',
    alt: 'Boisson bissap glacée servie fraîche avec menthe',
    description: 'Une expérience fluide du choix du plat jusqu’à votre table, sur place, à emporter ou en livraison.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Puis-je commander sans créer de compte ?',
    a: 'Oui. La commande invitée est autorisée. Créer un compte client vous permet ensuite de bénéficier des avantages fidélité et de retrouver votre historique.',
  },
  {
    q: 'Comment personnaliser mon plat ?',
    a: 'Sur chaque plat, choisissez votre accompagnement (frites maison, alloco, attiéké ou riz parfumé), votre niveau d’épices, votre sauce et vos suppléments avant l’ajout au panier.',
  },
  {
    q: 'Quelles sont les zones et les frais de livraison ?',
    a: 'Nous livrons dans les zones couvertes autour du restaurant [zones et frais exacts en francs CFA à confirmer]. Vous pouvez aussi retirer votre commande sur place sans frais.',
  },
  {
    q: 'Quels moyens de paiement acceptez-vous ?',
    a: '[Moyens de paiement à confirmer : espèces à la livraison/retrait, Mobile Money ou autres options validées par le restaurant.]',
  },
  {
    q: 'Proposez-vous des plats adaptés aux allergies ou régimes particuliers ?',
    a: 'Indiquez vos contraintes lors de la commande ou contactez-nous directement par téléphone avant de valider afin que notre équipe confirme ce qui est possible.',
  },
];

const ORDER_MODES = [
  {
    icon: Store,
    title: 'Sur place',
    text: 'Profitez de notre salle conviviale [adresse à confirmer].',
  },
  {
    icon: ShoppingBag,
    title: 'À emporter',
    text: 'Commandez en ligne et récupérez votre repas au comptoir.',
  },
  {
    icon: Truck,
    title: 'Livraison',
    text: 'Livrée dans nos zones couvertes [zones et frais à confirmer].',
  },
];

export function StoryAndPillars() {
  const theme = useShowcaseStore((s) => s.activeTheme);

  return (
    <>
      <section id="rrr" className="relative overflow-hidden py-24 text-white md:py-32">
        {/* Discreet light variations initiated by the active menu theme */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-1/4 h-80 w-80 rounded-full opacity-25 blur-3xl transition-colors duration-1000"
          style={{ backgroundColor: theme.glow }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 bottom-1/4 h-96 w-96 rounded-full opacity-20 blur-3xl transition-colors duration-1000"
          style={{ backgroundColor: theme.accent }}
        />
        {/* Very subtle editorial grain/dot texture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.85) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="relative z-10 mx-auto max-w-6xl px-5 md:px-10">
          <DiscoveryReveal className="mx-auto max-w-3xl text-center">
            <h2 className="font-serif text-5xl font-semibold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl">
              Réunir.{' '}
              <span className="italic font-normal transition-colors duration-700" style={{ color: theme.accent }}>
                Régaler.
              </span>{' '}
              Ravir.
            </h2>
          </DiscoveryReveal>

          <div className="mt-16 grid grid-cols-1 gap-12 md:mt-20 md:grid-cols-3 md:gap-10">
            {RRR_EXPERIENCES.map(({ number, title, image, alt, description }, idx) => (
              <DiscoveryReveal
                as="article"
                key={title}
                delay={idx * 0.1}
                className={`group relative flex flex-col ${idx === 1 ? 'md:mt-10' : ''}`}
              >
                {/* Large editorial index number */}
                <span
                  aria-hidden="true"
                  className="mb-3 block font-serif text-6xl font-light italic leading-none tracking-tight opacity-60 transition-all duration-500 group-hover:translate-x-1 group-hover:opacity-100"
                  style={{ color: theme.accent }}
                >
                  {number}
                </span>

                {/* Integrated culinary photograph without card chrome */}
                <DiscoveryReveal
                  as="div"
                  variant="image"
                  className="relative aspect-[4/5] w-full overflow-hidden rounded-[2rem] shadow-2xl shadow-black/35"
                >
                  <Image
                    src={image}
                    alt={alt}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                  />
                  {/* Soft vignette so composition melts into the section */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent transition-opacity duration-500 group-hover:opacity-90"
                  />

                  {/* Title & revealable description inlaid directly over bottom of photo */}
                  <DiscoveryReveal className="absolute inset-x-0 bottom-0 p-6 transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
                    <h3 className="font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h3>
                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/90 transition-all duration-500 md:translate-y-3 md:opacity-75 md:group-hover:translate-y-0 md:group-hover:opacity-100">
                      {description}
                    </p>
                  </DiscoveryReveal>
                </DiscoveryReveal>
              </DiscoveryReveal>
            ))}
          </div>
        </div>
      </section>

      <section id="notre-histoire" className="relative py-20 text-white md:py-24">
        <div className="mx-auto max-w-3xl px-5 text-center md:px-10">
          <DiscoveryReveal>
            <h2 className="font-serif text-3xl font-semibold text-white sm:text-5xl">Notre histoire</h2>
          </DiscoveryReveal>
          <DiscoveryReveal delay={0.12}>
            <p
              className="mx-auto mt-5 max-w-xl font-serif text-xl italic leading-relaxed transition-colors duration-700"
              style={{ color: theme.accent }}
            >
              « [Section réservée — vous pourrez y présenter l’histoire de Triple R Délices, votre cuisine et votre équipe dès que ces
              éléments seront prêts.] »
            </p>
          </DiscoveryReveal>
        </div>
      </section>
    </>
  );
}

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const theme = useShowcaseStore((s) => s.activeTheme);

  return (
    <section id="faq" className="relative py-24 text-white md:py-28">
      <div className="mx-auto max-w-3xl px-5 md:px-10">
        <DiscoveryReveal className="text-center">
          <h2 className="font-serif text-4xl font-semibold text-white sm:text-5xl">Questions fréquentes</h2>
          <p className="mt-4 text-[16px] text-white/80">L’essentiel avant de passer votre commande.</p>
        </DiscoveryReveal>

        <div className="mt-12 space-y-3">
          {FAQ_ITEMS.map((entry, idx) => {
            const isOpen = openIndex === idx;
            return (
              <DiscoveryReveal
                as="div"
                key={entry.q}
                delay={idx * 0.07}
                className="overflow-hidden rounded-3xl bg-white/[0.06] backdrop-blur-xl transition hover:bg-white/[0.1]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-[15px] font-semibold text-white transition"
                >
                  <span>{entry.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                    style={{ color: theme.accent }}
                  />
                </button>
                <div className={`px-6 pb-5 text-sm leading-relaxed text-white/80 ${isOpen ? 'block' : 'hidden'}`}>{entry.a}</div>
              </DiscoveryReveal>
            );
          })}
        </div>

        <DiscoveryReveal delay={0.1}>
          <p className="mt-8 text-center font-serif text-base italic text-white/80">
            Une autre question ?{' '}
            <a
              href="#contact"
              className="font-sans text-sm font-semibold not-italic hover:underline transition-colors duration-700"
              style={{ color: theme.accent }}
            >
              Appelez-nous ou écrivez-nous sur WhatsApp
            </a>
            .
          </p>
        </DiscoveryReveal>
      </div>
    </section>
  );
}

export function OrderSection() {
  const theme = useShowcaseStore((s) => s.activeTheme);

  return (
    <section id="commander" className="relative py-24 text-white md:py-28">
      <div className="mx-auto max-w-6xl px-5 md:px-10">
        <div className="flex flex-col items-center justify-between gap-8 text-center md:flex-row md:text-left">
          <DiscoveryReveal className="max-w-xl">
            <h2 className="font-serif text-4xl font-semibold leading-tight text-white sm:text-5xl">
              Prêt à passer{' '}
              <span className="italic font-normal transition-colors duration-700" style={{ color: theme.accent }}>
                commande
              </span>{' '}
              ?
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-white/80">
              Choisissez vos plats, personnalisez votre assiette et commandez simplement — même sans compte.
            </p>
          </DiscoveryReveal>
          <DiscoveryReveal as="div" delay={0.12} className="flex flex-wrap justify-center gap-3.5">
            <Link
              href="/menu"
              className="inline-flex items-center rounded-full px-7 py-3.5 text-xs font-extrabold tracking-[0.14em] uppercase shadow-xl shadow-black/25 transition hover:opacity-95"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              Commander un plat
            </Link>
            <a
              href="#contact"
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-6 py-3.5 text-xs font-semibold tracking-[0.12em] text-white uppercase backdrop-blur-md transition hover:bg-white/20"
            >
              <MessageCircle className="h-4 w-4" style={{ color: theme.accent }} />
              <span>WhatsApp [bientôt]</span>
            </a>
          </DiscoveryReveal>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
          {ORDER_MODES.map(({ icon: Icon, title, text }, idx) => (
            <DiscoveryReveal as="div" key={title} delay={idx * 0.1} className="rounded-3xl bg-white/[0.06] p-7 backdrop-blur-xl">
              <span
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl transition-colors duration-700"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  color: theme.accent,
                }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 font-serif text-2xl font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/80">{text}</p>
            </DiscoveryReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const PLACEHOLDER_ADDRESS = '[Quartier / Rue, Ville, Bénin — à confirmer]';

export function ContactAndLocationSection() {
  const [copied, setCopied] = useState(false);
  const pushToast = useToastStore((s) => s.push);
  const theme = useShowcaseStore((s) => s.activeTheme);

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(PLACEHOLDER_ADDRESS);
      setCopied(true);
      pushToast({
        tone: 'success',
        title: 'Adresse copiée',
        description: PLACEHOLDER_ADDRESS,
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section id="contact" className="relative py-24 text-white md:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-8 px-5 md:grid-cols-2 md:px-10">
        <DiscoveryReveal
          as="div"
          variant="left"
          className="flex h-full flex-col justify-between rounded-3xl bg-white/[0.06] p-8 backdrop-blur-xl sm:p-10"
        >
          <div>
            <h2 className="font-serif text-4xl font-semibold text-white sm:text-5xl">Contact et géolocalisation</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-white/80">
              Coordonnées indicatives à remplacer par vos informations définitives.
            </p>

            <div className="mt-8 space-y-6 text-sm">
              <div className="flex items-start gap-4">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 transition-colors duration-700"
                  style={{ color: theme.accent }}
                >
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-white/70 uppercase">Adresse</p>
                  <p className="mt-1 text-base font-medium text-white">{PLACEHOLDER_ADDRESS}</p>
                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold hover:underline transition-colors duration-700"
                    style={{ color: theme.accent }}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Adresse copiée</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier l’adresse</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 transition-colors duration-700"
                  style={{ color: theme.accent }}
                >
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-white/70 uppercase">Horaires d’ouverture</p>
                  <p className="mt-1 text-base font-medium text-white">[Jours et horaires à confirmer — Africa/Porto-Novo]</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 transition-colors duration-700"
                  style={{ color: theme.accent }}
                >
                  <Phone className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-white/70 uppercase">Téléphone et WhatsApp</p>
                  <a href="tel:+22900000000" className="mt-1 inline-block text-base font-medium text-white hover:opacity-85">
                    [+229 XX XX XX XX — à confirmer]
                  </a>
                </div>
              </div>
            </div>
          </div>
        </DiscoveryReveal>

        <DiscoveryReveal
          as="div"
          variant="image"
          className="relative min-h-[320px] overflow-hidden rounded-3xl bg-white/[0.05] backdrop-blur-xl"
        >
          <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
            <span
              className="flex h-14 w-14 items-center justify-center rounded-full shadow-xl transition-colors duration-700"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              <MapPin className="h-6 w-6" />
            </span>
            <p className="font-serif text-3xl font-semibold text-white">Triple R Délices</p>
            <p className="max-w-xs text-sm leading-relaxed text-white/75">
              Emplacement prêt pour la carte interactive dès réception des coordonnées GPS exactes.
            </p>
          </div>
        </DiscoveryReveal>
      </div>
    </section>
  );
}

export function SiteFooter() {
  const theme = useShowcaseStore((s) => s.activeTheme);

  return (
    <footer className="bg-black/25 pb-28 pt-16 text-white backdrop-blur-md md:pb-14">
      <div className="mx-auto max-w-6xl px-5 md:px-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <DiscoveryReveal className="md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold transition-colors duration-700"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentText,
                }}
              >
                3R
              </span>
              <span className="font-serif text-xl font-semibold tracking-wider text-white">Triple R Délices</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
              Réunir · Régaler · Ravir. Votre restaurant pour découvrir la carte, personnaliser vos plats et suivre vos commandes.
            </p>
          </DiscoveryReveal>

          <DiscoveryReveal delay={0.08}>
            <h3
              className="text-[11px] font-semibold tracking-[0.18em] uppercase transition-colors duration-700"
              style={{ color: theme.accent }}
            >
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li>
                <Link href="/" className="transition hover:text-white">
                  Accueil
                </Link>
              </li>
              <li>
                <Link href="/menu" className="transition hover:text-white">
                  Notre carte
                </Link>
              </li>
              <li>
                <Link href="/search" className="transition hover:text-white">
                  Recherche
                </Link>
              </li>
              <li>
                <Link href="/cart" className="transition hover:text-white">
                  Panier
                </Link>
              </li>
              <li>
                <Link href="/orders" className="transition hover:text-white">
                  Suivi de commande
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition hover:text-white">
                  Connexion
                </Link>
              </li>
              <li>
                <Link href="/staff" className="transition hover:text-white">
                  Espace équipe
                </Link>
              </li>
            </ul>
          </DiscoveryReveal>

          <DiscoveryReveal delay={0.16}>
            <h3
              className="text-[11px] font-semibold tracking-[0.18em] uppercase transition-colors duration-700"
              style={{ color: theme.accent }}
            >
              Informations légales
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/80">
              <li>
                <Link href="/mentions-legales" className="transition hover:text-white">
                  Mentions légales
                </Link>
              </li>
              <li>
                <Link href="/confidentialite" className="transition hover:text-white">
                  Confidentialité & RGPD
                </Link>
              </li>
              <li>
                <Link href="/cgv" className="transition hover:text-white">
                  CGV / CGU & Rétractation
                </Link>
              </li>
              <li>
                <Link href="/cookies" className="transition hover:text-white">
                  Politique cookies
                </Link>
              </li>
            </ul>
          </DiscoveryReveal>
        </div>

        <DiscoveryReveal className="mt-14 flex flex-col items-center justify-between gap-3 pt-4 text-xs text-white/65 sm:flex-row">
          <p>© {new Date().getFullYear()} Triple R Délices. Tous droits réservés.</p>
          <p>Devise : franc CFA · Fuseau : Africa/Porto-Novo</p>
        </DiscoveryReveal>
      </div>
    </footer>
  );
}
