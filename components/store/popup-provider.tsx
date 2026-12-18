"use client";

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { StoreProduct } from "@/lib/store";

// The popup code is only downloaded the first time a card is opened.
const ProductPopup = dynamic(() => import("./product-popup"), { ssr: false });
const Ctx = createContext<(product: StoreProduct) => void>(() => {});
export const useOpenProduct = () => useContext(Ctx);

export function PopupProvider({ children }: { children: React.ReactNode }) {
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const pushed = useRef(false);

  const open = useCallback((p: StoreProduct) => {
    // One history entry per popup, so the browser back button closes it.
    if (!pushed.current) { // Keep the router's own state on the entry, or Next treats a return to it as foreign and reloads.
      history.pushState({ ...history.state, popup: true }, ""); pushed.current = true; }
    setProduct(p);
  }, []);

  const close = useCallback(() => {
    setProduct(null);
    if (pushed.current) { pushed.current = false; if (history.state?.popup) history.back(); }
  }, []);

  useEffect(() => {
    const onPop = () => { if (pushed.current) { pushed.current = false; setProduct(null); } };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return (
    <Ctx.Provider value={open}>
      {children}
      {product && <ProductPopup key={product.id} product={product} onClose={close} />}
    </Ctx.Provider>
  );
}
