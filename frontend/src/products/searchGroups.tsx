import type { SearchGroup } from "../components/Search";
import { price } from "../lib/money";

type ProductResult = { id: number; name: string; unit_price_cents: number };

const products: SearchGroup<ProductResult> = {
  kind: "products",
  heading: "Products",
  address: (id) => `/products/${id}`,
  detail: (result) => <span className="num">{price(result.unit_price_cents)}</span>,
};

export const productsSearchGroups: SearchGroup[] = [products];
