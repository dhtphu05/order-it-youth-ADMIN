import { useQuery } from "@tanstack/react-query";
import {
  getAdminProductsControllerListQueryKey,
  useAdminProductsControllerCreate,
  useAdminProductsControllerUpdate,
  useAdminProductsControllerRemove,
} from "../api/generated/endpoints/orderITYouthAdminAPI";
import type {
  AdminProductsControllerListParams,
  ProductVariantDto,
} from "../api/generated/models";
import { customInstance } from "../api/custom-instance";

export interface AdminProduct {
  id: string;
  name: string;
  image_url?: string | null;
  image_urls?: string[] | null;
  description: string | null;
  is_donation_item: boolean;
  updated_at?: string;
  variants: ProductVariantDto[];
}
type ProductList = {
  data: AdminProduct[];
  total: number;
  page: number;
  limit: number;
};

export function useAdminProductsList(
  params?: AdminProductsControllerListParams,
) {
  const query = useQuery({
    queryKey: getAdminProductsControllerListQueryKey(params),
    queryFn: ({ signal }) =>
      customInstance<ProductList>({
        url: "/api/admin/products",
        params,
        signal,
      }),
    placeholderData: (previousData) => previousData,
  });
  return {
    ...query,
    products: query.data?.data ?? [],
    pagination: query.data ?? null,
  };
}
export function useAdminProductDetail(id?: string) {
  const query = useQuery({
    queryKey: ["admin-product", id],
    enabled: Boolean(id),
    queryFn: ({ signal }) =>
      customInstance<AdminProduct>({
        url: `/api/admin/products/${encodeURIComponent(id ?? "")}`,
        signal,
      }),
  });
  return { ...query, product: query.data ?? null };
}
export function useAdminProductCreate() {
  const mutation = useAdminProductsControllerCreate();
  return { ...mutation, createProduct: mutation.mutateAsync };
}
export function useAdminProductUpdate() {
  const mutation = useAdminProductsControllerUpdate();
  return { ...mutation, updateProduct: mutation.mutateAsync };
}
export function useAdminProductDelete() {
  const mutation = useAdminProductsControllerRemove();
  return { ...mutation, deleteProduct: mutation.mutateAsync };
}
export default useAdminProductsList;
