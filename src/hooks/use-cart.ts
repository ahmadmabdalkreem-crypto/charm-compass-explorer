import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { addToCart, getCart, removeFromCart, updateCartQty } from "@/lib/cart.functions";
import { useAuth } from "@/hooks/use-auth";
import {
  clearGuestCart,
  guestCartAdd,
  guestCartRemove,
  guestCartSetQty,
  readGuestCart,
  subscribeGuestCart,
  type GuestCartLine,
  type GuestCartProduct,
} from "@/lib/guest-cart";
import { calculateDeliveryFils } from "@/lib/order-pricing";

export type CartLine = {
  key: string;
  product_id: string;
  quantity: number;
  product: {
    slug: string;
    name_ar: string;
    name_en: string;
    price_fils: number;
    compare_at_fils: number | null;
    image_key: string;
    size_ar: string | null;
    size_en: string | null;
  };
};

export function useCart() {
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();
  const getCartFn = useServerFn(getCart);
  const addFn = useServerFn(addToCart);
  const updFn = useServerFn(updateCartQty);
  const rmFn = useServerFn(removeFromCart);

  const { data: serverCart, isLoading } = useQuery({
    queryKey: ["cart", user?.id ?? "anon"],
    queryFn: () => getCartFn(),
    enabled: !!user,
  });

  const [guestLines, setGuestLines] = useState<GuestCartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setGuestLines(readGuestCart());
    setHydrated(true);
    return subscribeGuestCart(() => setGuestLines(readGuestCart()));
  }, []);

  // When a shopper signs in, move anything they had in the guest cart into their account.
  const merging = useRef(false);
  useEffect(() => {
    if (!user || !hydrated || merging.current) return;
    const local = readGuestCart();
    if (!local.length) return;
    merging.current = true;
    (async () => {
      try {
        for (const line of local) {
          await addFn({ data: { product_id: line.product_id, quantity: line.quantity } });
        }
        clearGuestCart();
        await qc.invalidateQueries({ queryKey: ["cart"] });
      } catch {
        console.warn("Could not merge the guest cart into the account; the guest cart was kept.");
      } finally {
        merging.current = false;
      }
    })();
  }, [user, hydrated, addFn, qc]);

  const lines = useMemo<CartLine[]>(() => {
    if (user) {
      return (serverCart ?? []).map((line) => ({
        key: line.id,
        product_id: line.product_id,
        quantity: line.quantity,
        product: line.product,
      }));
    }
    return guestLines.map((line) => ({
      key: line.product_id,
      product_id: line.product_id,
      quantity: line.quantity,
      product: {
        slug: line.slug,
        name_ar: line.name_ar,
        name_en: line.name_en,
        price_fils: line.price_fils,
        compare_at_fils: line.compare_at_fils,
        image_key: line.image_key,
        size_ar: line.size_ar,
        size_en: line.size_en,
      },
    }));
  }, [user, serverCart, guestLines]);

  const add = useCallback(
    async (product: GuestCartProduct, quantity = 1) => {
      if (user) {
        await addFn({ data: { product_id: product.id, quantity } });
        await qc.invalidateQueries({ queryKey: ["cart"] });
        return;
      }
      guestCartAdd(product, quantity);
    },
    [user, addFn, qc],
  );

  const setQty = useCallback(
    async (line: CartLine, quantity: number) => {
      if (user) {
        await updFn({ data: { id: line.key, quantity } });
        await qc.invalidateQueries({ queryKey: ["cart"] });
        return;
      }
      guestCartSetQty(line.product_id, quantity);
    },
    [user, updFn, qc],
  );

  const remove = useCallback(
    async (line: CartLine) => {
      if (user) {
        await rmFn({ data: { id: line.key } });
        await qc.invalidateQueries({ queryKey: ["cart"] });
        return;
      }
      guestCartRemove(line.product_id);
    },
    [user, rmFn, qc],
  );

  const clear = useCallback(async () => {
    if (user) {
      for (const line of lines) await rmFn({ data: { id: line.key } });
      await qc.invalidateQueries({ queryKey: ["cart"] });
      return;
    }
    clearGuestCart();
  }, [user, lines, rmFn, qc]);

  const subtotal = lines.reduce((sum, line) => sum + line.product.price_fils * line.quantity, 0);
  const delivery = calculateDeliveryFils(subtotal);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const loading = authLoading || !hydrated || (!!user && isLoading);

  return {
    lines,
    count,
    subtotal,
    delivery,
    total: subtotal + delivery,
    loading,
    isGuest: !user,
    add,
    setQty,
    remove,
    clear,
  };
}
