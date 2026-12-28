import { fetchApi } from '@/lib/api';

export interface ProductReviewItem {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  isVerifiedCustomer: boolean;
  createdAt: string;
}

export interface ProductReviewsResponse {
  productId: string;
  productSlug: string;
  averageRating: number | null;
  totalCount: number;
  reviews: ProductReviewItem[];
}

export interface CreateProductReviewPayload {
  rating: number;
  comment: string;
  authorName?: string;
}

export function fetchProductReviews(productIdOrSlug: string) {
  return fetchApi<ProductReviewsResponse>(
    `/products/${encodeURIComponent(productIdOrSlug)}/reviews`,
    { method: 'GET' },
  );
}

export function createProductReview(
  productIdOrSlug: string,
  payload: CreateProductReviewPayload,
) {
  return fetchApi<ProductReviewItem>(
    `/products/${encodeURIComponent(productIdOrSlug)}/reviews`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}
