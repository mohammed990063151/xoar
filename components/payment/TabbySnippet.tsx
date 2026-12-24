"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { paymentService } from "@/services/paymentService";

type SnippetKind = "product" | "checkout";

interface TabbyWidgetOptions {
  selector: string;
  currency: string;
  price: string;
  lang: Locale;
  source?: "product" | "cart";
  publicKey: string;
  merchantCode: string;
}

type TabbyWidget = new (options: TabbyWidgetOptions) => unknown;
type TabbyGlobal = "TabbyPromo" | "TabbyCard";

const WIDGETS: Record<SnippetKind, { global: TabbyGlobal; src: string }> = {
  product: { global: "TabbyPromo", src: "https://checkout.tabby.ai/tabby-promo.js" },
  checkout: { global: "TabbyCard", src: "https://checkout.tabby.ai/tabby-card.js" },
};

const pendingScripts = new Map<string, Promise<void>>();
let containerCount = 0;

function widgetConstructor(name: TabbyGlobal): TabbyWidget | undefined {
  const value = (window as unknown as Record<string, unknown>)[name];
  return typeof value === "function" ? (value as TabbyWidget) : undefined;
}

function loadScript(src: string): Promise<void> {
  const known = pendingScripts.get(src);
  if (known) return known;

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      pendingScripts.delete(src);
      script.remove();
      reject(new Error(`Could not load ${src}`));
    };
    document.head.appendChild(script);
  });
  pendingScripts.set(src, promise);
  return promise;
}

interface TabbySnippetProps {
  readonly kind: SnippetKind;
  readonly locale: Locale;
  readonly amount: number;
  readonly currency: string;
  readonly publicKey?: string | null;
  readonly merchantCode?: string | null;
  readonly className?: string;
}

/** Tabby's own snippet, so the instalment amounts always come from Tabby. */
export function TabbySnippet({
  kind,
  locale,
  amount,
  currency,
  publicKey,
  merchantCode,
  className,
}: TabbySnippetProps): React.ReactElement | null {
  const hostRef = useRef<HTMLDivElement>(null);
  const enabled = Boolean(publicKey && merchantCode) && amount > 0;

  useEffect(() => {
    const host = hostRef.current;
    if (!enabled || !host || !publicKey || !merchantCode) return;
    let active = true;
    const widget = WIDGETS[kind];

    loadScript(widget.src)
      .then(() => {
        const Widget = widgetConstructor(widget.global);
        if (!active || !Widget) return;
        // A fresh container per render; its id must never equal the widget's global name.
        const container = document.createElement("div");
        containerCount += 1;
        container.id = `tabby-snippet-${containerCount}`;
        host.replaceChildren(container);
        new Widget({
          selector: `#${container.id}`,
          currency,
          price: amount.toFixed(2),
          lang: locale,
          ...(kind === "product" ? { source: "product" as const } : {}),
          publicKey,
          merchantCode,
        });
      })
      .catch(() => undefined);

    return () => {
      active = false;
      host.replaceChildren();
    };
  }, [amount, currency, enabled, kind, locale, merchantCode, publicKey]);

  return enabled ? <div ref={hostRef} className={className} /> : null;
}

/** Product-page snippet: reads the public Tabby settings itself and hides when Tabby is off. */
export function TabbyProductSnippet({
  locale,
  amount,
  className,
}: {
  readonly locale: Locale;
  readonly amount: number;
  readonly className?: string;
}): React.ReactElement | null {
  const [settings, setSettings] = useState<{ publicKey: string; merchantCode: string; currency: string } | null>(null);

  useEffect(() => {
    let active = true;
    paymentService
      .getConfig(locale)
      .then((config) => {
        const offered = config.methods.some((method) => method.id === "tabby");
        if (active && offered && config.tabbyPublicKey && config.tabbyMerchantCode) {
          setSettings({
            publicKey: config.tabbyPublicKey,
            merchantCode: config.tabbyMerchantCode,
            currency: config.currency || "SAR",
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [locale]);

  if (!settings) return null;
  return <TabbySnippet kind="product" locale={locale} amount={amount} className={className} {...settings} />;
}
