"use client";

import React, { useEffect, useState } from "react";
import { LiveMarketPricesPayload } from "@/lib/ledger/marketTypes";
import { playSound } from "@/lib/sound";
import { Coins, Search, Star, ArrowUpRight } from "lucide-react";

interface MarketTickerTapeProps {
  onOpenOracle: () => void;
  marketData?: LiveMarketPricesPayload | null;
  pinnedIds?: string[];
}

const PINNED_STORAGE_KEY = "hoard_ledger_pinned_bulletin_items";

export const MarketTickerTape: React.FC<MarketTickerTapeProps> = ({
  onOpenOracle,
  marketData: initialData,
  pinnedIds: externalPinnedIds,
}) => {
  const [data, setData] = useState<LiveMarketPricesPayload | null>(initialData || null);
  const [localPinnedIds, setLocalPinnedIds] = useState<string[]>([
    "GOLD_24K",
    "SILVER_999",
    "bitcoin",
    "ethereum",
  ]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PINNED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLocalPinnedIds(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const pinnedIds = externalPinnedIds || localPinnedIds;

  useEffect(() => {
    if (initialData) {
      setData(initialData);
      return;
    }

    const fetchMarketData = async () => {
      try {
        const res = await fetch("/api/financial/market-prices");
        if (res.ok) {
          const json: LiveMarketPricesPayload = await res.json();
          setData(json);
        }
      } catch {
        // ignore network failures on ticker
      }
    };

    void fetchMarketData();
  }, [initialData]);

  if (!data) return null;

  const gold24k = data.metals.find((m) => m.id === "GOLD_24K");
  const silver = data.metals.find((m) => m.id === "SILVER_999");
  const platinum = data.metals.find((m) => m.id === "PLATINUM");
  const btc = data.crypto.find((c) => c.symbol === "BTC");
  const eth = data.crypto.find((c) => c.symbol === "ETH");
  const sol = data.crypto.find((c) => c.symbol === "SOL");
  const bnb = data.crypto.find((c) => c.symbol === "BNB");
  const xrp = data.crypto.find((c) => c.symbol === "XRP");
  const axisGold = data.investedFunds.find((f) => f.schemeCode === 120473);
  const quantSmallCap = data.investedFunds.find((f) => f.schemeCode === 120828);
  const rivn = data.stocks.find((s) => s.symbol === "RIVN");
  const voo = data.stocks.find((s) => s.symbol === "VOO");

  const allTickerItems = [
    gold24k && {
      id: "GOLD_24K",
      label: "24K Gold",
      val: `₹${gold24k.pricePerGramInr.toLocaleString()}/g · $${gold24k.pricePerOzUsd.toLocaleString()}/oz`,
      change: gold24k.change24hPct ?? 0,
    },
    silver && {
      id: "SILVER_999",
      label: "Silver 999",
      val: `₹${silver.pricePerGramInr.toFixed(1)}/g · $${silver.pricePerOzUsd.toFixed(2)}/oz`,
      change: silver.change24hPct ?? 0,
    },
    platinum && {
      id: "PLATINUM",
      label: "Platinum",
      val: `₹${platinum.pricePerGramInr.toLocaleString()}/g · $${platinum.pricePerOzUsd.toLocaleString()}/oz`,
      change: platinum.change24hPct ?? 0,
    },
    btc && {
      id: "bitcoin",
      label: "BTC",
      val: `$${btc.priceUsd.toLocaleString()} · ₹${(btc.priceInr / 100000).toFixed(1)}L`,
      change: btc.change24hUsd ?? 0,
    },
    eth && {
      id: "ethereum",
      label: "ETH",
      val: `$${eth.priceUsd.toLocaleString()} · ₹${Math.round(eth.priceInr).toLocaleString()}`,
      change: eth.change24hUsd ?? 0,
    },
    sol && {
      id: "solana",
      label: "SOL",
      val: `$${sol.priceUsd.toFixed(2)} · ₹${Math.round(sol.priceInr).toLocaleString()}`,
      change: sol.change24hUsd ?? 0,
    },
    bnb && {
      id: "binancecoin",
      label: "BNB",
      val: `$${bnb.priceUsd.toFixed(1)} · ₹${Math.round(bnb.priceInr).toLocaleString()}`,
      change: bnb.change24hUsd ?? 0,
    },
    xrp && {
      id: "ripple",
      label: "XRP",
      val: `$${xrp.priceUsd.toFixed(2)} · ₹${xrp.priceInr.toFixed(1)}`,
      change: xrp.change24hUsd ?? 0,
    },
    axisGold && {
      id: "mf-120473",
      label: "Axis Gold NAV",
      val: `₹${axisGold.navInr.toFixed(2)} ($${axisGold.navUsd.toFixed(2)})`,
      change: axisGold.change24hPct ?? 0,
    },
    quantSmallCap && {
      id: "mf-120828",
      label: "Quant Small Cap",
      val: `₹${quantSmallCap.navInr.toFixed(2)}`,
      change: quantSmallCap.change24hPct ?? 0,
    },
    voo && {
      id: "stock-VOO",
      label: "VOO",
      val: `$${voo.priceUsd.toFixed(2)}`,
      change: voo.change24hPct ?? 0,
    },
    rivn && {
      id: "stock-RIVN",
      label: "RIVN",
      val: `$${rivn.priceUsd.toFixed(2)}`,
      change: rivn.change24hPct ?? 0,
    },
  ].filter((item): item is { id: string; label: string; val: string; change: number } => Boolean(item));

  const sortedTickerItems = [...allTickerItems].sort((a, b) => {
    const aPinned = pinnedIds.includes(a.id);
    const bPinned = pinnedIds.includes(b.id);
    if (aPinned && !bPinned) return -1;
    if (!aPinned && bPinned) return 1;
    return 0;
  });

  return (
    <div className="lg-ticker-bar">
      <button
        type="button"
        className="lg-ticker-trigger"
        onClick={() => {
          playSound.click();
          onOpenOracle();
        }}
        title="Open Market Quotes & Search (Metals, Crypto, Funds, Equities)"
      >
        <span className="lg-live-dot" aria-hidden="true" />
        <Coins size={13} aria-hidden="true" />
        <span className="ticker-oracle-label-full">Market Wire</span>
        <span className="ticker-oracle-label-short">Wire</span>
      </button>

      <div className="lg-ticker-scroll" aria-label="Market quotes strip">
        {sortedTickerItems.map((item) => {
          const isPinned = pinnedIds.includes(item.id);
          const isPositive = item.change >= 0;

          return (
            <button
              key={item.id}
              type="button"
              className={`lg-ticker-item ${isPinned ? "is-pinned" : ""}`}
              onClick={() => {
                playSound.click();
                onOpenOracle();
              }}
              title="Inspect quote in Market Watch"
            >
              {isPinned && <Star size={10} fill="currentColor" className="lg-ticker-star" aria-hidden="true" />}
              <span className="lg-ticker-name">{item.label}</span>
              <span className="lg-ticker-val tabular-nums">{item.val}</span>
              <span className={`lg-ticker-chg tabular-nums ${isPositive ? "is-pos" : "is-neg"}`}>
                {isPositive ? "+" : ""}
                {item.change.toFixed(2)}%
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="lg-ticker-search-btn"
        onClick={() => {
          playSound.click();
          onOpenOracle();
        }}
      >
        <Search size={12} aria-hidden="true" />
        <span className="ticker-pin-label">Search &amp; pin</span>
        <ArrowUpRight size={12} aria-hidden="true" />
      </button>
    </div>
  );
};
