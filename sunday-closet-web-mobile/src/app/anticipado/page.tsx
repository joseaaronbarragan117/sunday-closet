// src/app/anticipado/page.tsx
import { fetchEarlyAccessData } from "@/lib/data/getProducts";
import { InstagramCatalogFeed } from "@/components/home/InstagramCatalogFeed";

export const dynamic = "force-dynamic";

export default async function EarlyAccessPage() {
  const { isWindowActive, config, products } = await fetchEarlyAccessData();

  return (
    <InstagramCatalogFeed
      mode="early-access"
      initialProducts={products}
      earlyAccessConfig={config}
      initialWindowActive={isWindowActive}
    />
  );
}
