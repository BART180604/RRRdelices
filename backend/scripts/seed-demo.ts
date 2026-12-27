import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { parseEnv } from "../src/config/env.js";

/**
 * Script de seed de démonstration — DONNÉES FICTIVES, À REMPLACER PAR LE VRAI CATALOGUE.
 *
 * Toutes les lignes insérées portent le suffixe " [DÉMO]" dans leur libellé
 * pour être clairement identifiables et remplaçables par le propriétaire.
 *
 * Ce script est idempotent : il supprime d'abord les anciennes données de démo
 * (reconnues par le suffixe [DÉMO] ou le slug -demo), puis recrée tout.
 *
 * Usage :
 *   cd backend && npx tsx scripts/seed-demo.ts
 *
 * Attention : ce script ne crée pas de commande, de paiement ni de session invité.
 * Il peuple uniquement `category`, `product`, `product_option_group`,
 * `product_option` et `delivery_zone`.
 */

const env = parseEnv(process.env);
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  // --- Nettoyage des anciennes données de démo (ordre inverse des FK) ---
  await prisma.productOption.deleteMany({
    where: { name: { contains: "[DÉMO]" } },
  });
  await prisma.productOptionGroup.deleteMany({
    where: { name: { contains: "[DÉMO]" } },
  });
  await prisma.product.deleteMany({
    where: { name: { contains: "[DÉMO]" } },
  });
  await prisma.category.deleteMany({
    where: { name: { contains: "[DÉMO]" } },
  });
  await prisma.deliveryZone.deleteMany({
    where: { label: { contains: "[DÉMO]" } },
  });

  // --- Catégories ---
  const categoryGrillades = await prisma.category.create({
    data: {
      name: "Grillades [DÉMO]",
      slug: "grillades-demo",
      position: 0,
      isActive: true,
    },
  });

  const categoryBoissons = await prisma.category.create({
    data: {
      name: "Boissons [DÉMO]",
      slug: "boissons-demo",
      position: 1,
      isActive: true,
    },
  });

  const categoryPlats = await prisma.category.create({
    data: {
      name: "Plats cuisinés [DÉMO]",
      slug: "plats-cuisines-demo",
      position: 2,
      isActive: true,
    },
  });

  const categoryBurgers = await prisma.category.create({
    data: {
      name: "Burgers & Menus [DÉMO]",
      slug: "burgers-menus-demo",
      position: 3,
      isActive: true,
    },
  });

  const categoryAccompagnements = await prisma.category.create({
    data: {
      name: "Accompagnements [DÉMO]",
      slug: "accompagnements-demo",
      position: 4,
      isActive: true,
    },
  });

  // --- Produits ---
  const poulet = await prisma.product.create({
    data: {
      name: "Poulet Braisé & Frites Maison [DÉMO]",
      slug: "poulet-braise-demo",
      categoryId: categoryGrillades.id,
      basePriceXof: 4500n,
      isActive: true,
      isAvailable: true,
      position: 0,
      description:
        "Cuisse de poulet marinée aux épices maison, grillée à la flamme et servie avec l'accompagnement de votre choix.",
      imageUrl: "/images/hero-feast.jpg",
    },
  });

  const brochettes = await prisma.product.create({
    data: {
      name: "Brochettes de Bœuf & Attiéké [DÉMO]",
      slug: "brochettes-boeuf-demo",
      categoryId: categoryGrillades.id,
      basePriceXof: 4000n,
      isActive: true,
      isAvailable: true,
      position: 1,
      description:
        "Brochettes de bœuf marinées saisies au feu de bois, servies avec attiéké moelleux, tomates et oignons frais.",
      imageUrl: "/images/hero-feast.jpg",
    },
  });

  const poisson = await prisma.product.create({
    data: {
      name: "Poisson Braisé & Alloco [DÉMO]",
      slug: "poisson-braise-demo",
      categoryId: categoryGrillades.id,
      basePriceXof: 5500n,
      isActive: true,
      isAvailable: true,
      position: 2,
      description:
        "Poisson entier assaisonné aux herbes locales et braisé doucement, accompagné de bananes plantain dorées.",
      imageUrl: "/images/hero-feast.jpg",
    },
  });

  const rizPoulet = await prisma.product.create({
    data: {
      name: "Riz Parfumé & Poulet Sauce [DÉMO]",
      slug: "riz-parfume-poulet-demo",
      categoryId: categoryPlats.id,
      basePriceXof: 3500n,
      isActive: true,
      isAvailable: true,
      position: 0,
      description:
        "Assiette complète de riz parfumé accompagné de poulet mijoté dans une sauce tomate épicée et légumes croquants.",
      imageUrl: "/images/hero-feast.jpg",
    },
  });

  const burger = await prisma.product.create({
    data: {
      name: "Burger Gourmet & Frites [DÉMO]",
      slug: "burger-gourmet-demo",
      categoryId: categoryBurgers.id,
      basePriceXof: 4000n,
      isActive: true,
      isAvailable: false, // indisponible pour tester le refus
      position: 0,
      description:
        "Pain brioché toasté, steak grillé juteux, fromage fondant, légumes frais et sauce signature, servi avec frites.",
      imageUrl: "/images/hero-feast.jpg",
    },
  });

  const bissap = await prisma.product.create({
    data: {
      name: "Bissap Royal Gingembre [DÉMO]",
      slug: "bissap-royal-demo",
      categoryId: categoryBoissons.id,
      basePriceXof: 1500n,
      isActive: true,
      isAvailable: true,
      position: 0,
      description:
        "Boisson maison à l'hibiscus, gingembre frais et menthe, idéale pour accompagner votre repas.",
      imageUrl: "/images/dish-bissap.jpg",
    },
  });

  // --- Groupe d'options : Accompagnement (sur le poulet) ---
  const groupAccompagnement = await prisma.productOptionGroup.create({
    data: {
      productId: poulet.id,
      name: "Accompagnement [DÉMO]",
      minSelect: 0,
      maxSelect: 1,
      position: 0,
    },
  });

  await prisma.productOption.createMany({
    data: [
      {
        groupId: groupAccompagnement.id,
        name: "Frites maison [DÉMO]",
        priceDeltaXof: 0n,
        position: 0,
      },
      {
        groupId: groupAccompagnement.id,
        name: "Alloco [DÉMO]",
        priceDeltaXof: 300n,
        position: 1,
      },
      {
        groupId: groupAccompagnement.id,
        name: "Attiéké [DÉMO]",
        priceDeltaXof: 200n,
        position: 2,
      },
      {
        groupId: groupAccompagnement.id,
        name: "Riz parfumé [DÉMO]",
        priceDeltaXof: 0n,
        position: 3,
      },
    ],
  });

  // --- Groupe d'options : Supplément (sur le poulet) ---
  const groupSupplement = await prisma.productOptionGroup.create({
    data: {
      productId: poulet.id,
      name: "Suppléments [DÉMO]",
      minSelect: 0,
      maxSelect: 3,
      position: 1,
    },
  });

  await prisma.productOption.createMany({
    data: [
      {
        groupId: groupSupplement.id,
        name: "Œuf poêlé [DÉMO]",
        priceDeltaXof: 300n,
        position: 0,
      },
      {
        groupId: groupSupplement.id,
        name: "Fromage fondant [DÉMO]",
        priceDeltaXof: 400n,
        position: 1,
      },
      {
        groupId: groupSupplement.id,
        name: "Portion d'alloco [DÉMO]",
        priceDeltaXof: 500n,
        position: 2,
      },
      {
        groupId: groupSupplement.id,
        name: "Boisson fraîche maison [DÉMO]",
        priceDeltaXof: 1000n,
        position: 3,
      },
    ],
  });

  // --- Groupe d'options : Taille (sur le bissap) ---
  const groupTaille = await prisma.productOptionGroup.create({
    data: {
      productId: bissap.id,
      name: "Taille [DÉMO]",
      minSelect: 1,
      maxSelect: 1,
      position: 0,
    },
  });

  await prisma.productOption.createMany({
    data: [
      {
        groupId: groupTaille.id,
        name: "S (30 cl) [DÉMO]",
        priceDeltaXof: 0n,
        position: 0,
      },
      {
        groupId: groupTaille.id,
        name: "M (45 cl) [DÉMO]",
        priceDeltaXof: 500n,
        position: 1,
      },
      {
        groupId: groupTaille.id,
        name: "L (60 cl) [DÉMO]",
        priceDeltaXof: 1000n,
        position: 2,
      },
    ],
  });

  // --- Groupe d'options : Touches fraîches (sur le bissap) ---
  const groupTouches = await prisma.productOptionGroup.create({
    data: {
      productId: bissap.id,
      name: "Touches fraîches [DÉMO]",
      minSelect: 0,
      maxSelect: 3,
      position: 1,
    },
  });

  await prisma.productOption.createMany({
    data: [
      {
        groupId: groupTouches.id,
        name: "Menthe fraîche [DÉMO]",
        priceDeltaXof: 200n,
        position: 0,
      },
      {
        groupId: groupTouches.id,
        name: "Touche de gingembre [DÉMO]",
        priceDeltaXof: 200n,
        position: 1,
      },
      {
        groupId: groupTouches.id,
        name: "Citron vert pressé [DÉMO]",
        priceDeltaXof: 200n,
        position: 2,
      },
    ],
  });

  // --- Zone de livraison ---
  await prisma.deliveryZone.create({
    data: {
      code: "COTONOU-CENTRE-DEMO",
      label: "Cotonou Centre [DÉMO]",
      deliveryFeeXof: 1000n,
      isActive: true,
    },
  });

  await prisma.deliveryZone.create({
    data: {
      code: "ABOMEY-CALAVI-DEMO",
      label: "Abomey-Calavi [DÉMO]",
      deliveryFeeXof: 1500n,
      isActive: true,
    },
  });

  console.log("Seed [DÉMO] terminé avec succès :");
  console.log(
    `- 5 catégories :`,
    [
      categoryGrillades.name,
      categoryBoissons.name,
      categoryPlats.name,
      categoryBurgers.name,
      categoryAccompagnements.name,
    ].join(", "),
  );
  console.log(
    `- 6 produits : ${poulet.name} (${poulet.basePriceXof} XOF), ${brochettes.name} (${brochettes.basePriceXof} XOF), ${poisson.name} (${poisson.basePriceXof} XOF), ${rizPoulet.name} (${rizPoulet.basePriceXof} XOF), ${burger.name} (${burger.basePriceXof} XOF, indisponible), ${bissap.name} (${bissap.basePriceXof} XOF)`,
  );
  console.log(
    "- 4 groupes d'options avec options : Accompagnement, Suppléments, Taille, Touches fraîches",
  );
  console.log(
    "- 2 zones de livraison : Cotonou Centre [DÉMO] (1000 XOF), Abomey-Calavi [DÉMO] (1500 XOF)",
  );
}

main()
  .catch((e) => {
    console.error("Erreur lors du seed [DÉMO] :", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
