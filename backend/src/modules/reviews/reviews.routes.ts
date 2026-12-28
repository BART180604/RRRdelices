import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { AuthenticatedRequest } from "../../common/authorization.js";
import { AppError } from "../../common/errors.js";

const createReviewBodySchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(2).max(1000),
  authorName: z.string().trim().min(1).max(80).optional(),
});

const productParamSchema = z.object({
  productIdOrSlug: z.string().trim().min(1).max(160),
});

const reviewIdParamSchema = z.object({
  reviewId: z.string().uuid(),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ReviewsRoutesOptions {
  prisma: PrismaClient;
}

export const reviewsRoutes: FastifyPluginAsync<ReviewsRoutesOptions> = async (
  app,
  opts,
) => {
  const { prisma } = opts;

  async function findProduct(productIdOrSlug: string) {
    const isUuid = UUID_REGEX.test(productIdOrSlug);
    const product = await prisma.product.findFirst({
      where: isUuid
        ? { OR: [{ id: productIdOrSlug }, { slug: productIdOrSlug }] }
        : { slug: productIdOrSlug },
      select: { id: true, name: true, slug: true },
    });
    if (!product) {
      throw new AppError("NOT_FOUND", "Produit introuvable.", 404);
    }
    return product;
  }

  // GET /products/:productIdOrSlug/reviews
  app.get("/products/:productIdOrSlug/reviews", async (request) => {
    const parsedParams = productParamSchema.safeParse(request.params);
    if (!parsedParams.success) {
      throw new AppError("VALIDATION_ERROR", "Identifiant produit invalide.", 400);
    }

    const product = await findProduct(parsedParams.data.productIdOrSlug);

    const [reviews, stats] = await Promise.all([
      prisma.productReview.findMany({
        where: { productId: product.id, isVisible: true },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          productId: true,
          customerAccountId: true,
          authorName: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      }),
      prisma.productReview.aggregate({
        where: { productId: product.id, isVisible: true },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    return {
      productId: product.id,
      productSlug: product.slug,
      averageRating:
        stats._avg.rating !== null ? Number(stats._avg.rating.toFixed(1)) : null,
      totalCount: stats._count.id,
      reviews: reviews.map((review) => ({
        id: review.id,
        productId: review.productId,
        authorName: review.authorName,
        rating: review.rating,
        comment: review.comment,
        isVerifiedCustomer: review.customerAccountId !== null,
        createdAt: review.createdAt.toISOString(),
      })),
    };
  });

  // POST /products/:productIdOrSlug/reviews
  app.post("/products/:productIdOrSlug/reviews", async (request, reply) => {
    const parsedParams = productParamSchema.safeParse(request.params);
    if (!parsedParams.success) {
      throw new AppError("VALIDATION_ERROR", "Identifiant produit invalide.", 400);
    }

    const parsedBody = createReviewBodySchema.safeParse(request.body);
    if (!parsedBody.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Veuillez fournir une note de 1 à 5 étoiles et un commentaire valide.",
        400,
      );
    }

    const product = await findProduct(parsedParams.data.productIdOrSlug);

    // Optional authentication: link to customer account if bearer token was verified by authPlugin
    const auth = (request as AuthenticatedRequest).auth;
    let customerAccountId: string | null = null;
    let resolvedAuthorName = parsedBody.data.authorName?.trim() || "Client invité";

    if (auth && auth.kind === "customer") {
      const customer = await prisma.customerAccount.findUnique({
        where: { id: auth.subject },
        select: { id: true, fullName: true },
      });
      if (customer) {
        customerAccountId = customer.id;
        resolvedAuthorName = parsedBody.data.authorName?.trim() || customer.fullName;
      }
    }

    const created = await prisma.productReview.create({
      data: {
        productId: product.id,
        customerAccountId,
        authorName: resolvedAuthorName,
        rating: parsedBody.data.rating,
        comment: parsedBody.data.comment.trim(),
        isVisible: true,
      },
      select: {
        id: true,
        productId: true,
        customerAccountId: true,
        authorName: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    });

    reply.code(201);
    return {
      id: created.id,
      productId: created.productId,
      authorName: created.authorName,
      rating: created.rating,
      comment: created.comment,
      isVerifiedCustomer: created.customerAccountId !== null,
      createdAt: created.createdAt.toISOString(),
    };
  });

  // DELETE /reviews/:reviewId (owner customer or authenticated staff)
  app.delete("/reviews/:reviewId", async (request) => {
    const parsedParams = reviewIdParamSchema.safeParse(request.params);
    if (!parsedParams.success) {
      throw new AppError("VALIDATION_ERROR", "Identifiant d'avis invalide.", 400);
    }

    const auth = (request as AuthenticatedRequest).auth;
    if (!auth) {
      throw new AppError("AUTH_REQUIRED", "Authentification requise.", 401);
    }

    const existing = await prisma.productReview.findUnique({
      where: { id: parsedParams.data.reviewId },
      select: { id: true, customerAccountId: true },
    });
    if (!existing) {
      throw new AppError("NOT_FOUND", "Avis introuvable.", 404);
    }

    const isOwner =
      auth.kind === "customer" && existing.customerAccountId === auth.subject;
    const isStaff = auth.kind === "staff";
    if (!isOwner && !isStaff) {
      throw new AppError(
        "AUTH_REQUIRED",
        "Vous ne pouvez pas supprimer cet avis.",
        403,
      );
    }

    await prisma.productReview.update({
      where: { id: existing.id },
      data: { isVisible: false },
    });

    return { ok: true };
  });
};

export default reviewsRoutes;
