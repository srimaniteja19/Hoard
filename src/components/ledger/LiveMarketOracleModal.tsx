"use client";

import React, { useEffect, useState } from "react";
import {
  LiveCryptoQuote,
  LiveFundQuote,
  LiveMarketPricesPayload,
  LiveMetalsQuote,
  LiveStockQuote,
} from "@/lib/ledger/marketTypes";
import { FinancialInvestmentRow } from "@/lib/ledger/types";
import { playSound } from "@/lib/sound";
import {
  BarChart3,
  Coins,
  Gem,
  Landmark,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { useModalDialog } from "./useModalDialog";

interface LiveMarketOracleModalProps {
  isOpen: boolean;
  onClose: () => void;
  investments?: FinancialInvestmentRow[];
  inrRate?: number;
  onAddAsAsset?: (name: string, price: number, currency: string, category: string) => void;
  onAddAsInvestment?: (
    name: string,
    amount: number,
    currency: string,
    assetType: string
  ) => void;
  onPinnedChange?: (pinnedIds: string[]) => void;
}

type OracleTab = "ALL" | "PINNED" | "METALS" | "CRYPTO" | "FUNDS_STOCKS";
type CurrencyDisplayMode = "DUAL" | "INR" | "USD";

const PINNED_STORAGE_KEY = "hoard_ledger_pinned_bulletin_items";

export const LiveMarketOracleModal: React.FC<LiveMarketOracleModalProps> = ({
  isOpen,
  onClose,
  investments = [],
  inrRate = 86.85,
  onAddAsAsset,
  onAddAsInvestment,
  onPinnedChange,
}) => {
  const { titleId } = useModalDialog(isOpen, onClose);
  const [data, setData] = useState<LiveMarketPricesPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<OracleTab>("ALL");
  const [displayMode, setDisplayMode] = useState<CurrencyDisplayMode>("DUAL");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteSearchResults, setRemoteSearchResults] = useState<{
    funds: LiveFundQuote[];
    stocks: LiveStockQuote[];
    crypto: LiveCryptoQuote[];
  }>({ funds: [], stocks: [], crypto: [] });
  const [lastRefreshedTime, setLastRefreshedTime] = useState<string | null>(null);
  const [pinnedIds, setPinnedIds] = useState<string[]>([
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
        if (Array.isArray(parsed)) {
          setPinnedIds(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const togglePin = (id: string) => {
    playSound.click();
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
      try {
        localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (onPinnedChange) {
        onPinnedChange(next);
      }
      return next;
    });
  };

  const fetchLivePrices = async () => {
    try {
      setLoading(true);
      playSound.click();
      const res = await fetch("/api/financial/market-prices");
      if (res.ok) {
        const json: LiveMarketPricesPayload = await res.json();
        setData(json);
        setLastRefreshedTime(new Date().toLocaleTimeString());
        playSound.fileIt();
      }
    } catch (err) {
      console.error("Failed to fetch live market prices:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!searchQuery || searchQuery.trim().length < 2) {
      setRemoteSearchResults({ funds: [], stocks: [], crypto: [] });
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearchingRemote(true);
        const res = await fetch(
          `/api/financial/market-search?q=${encodeURIComponent(searchQuery.trim())}`
        );
        if (res.ok) {
          const results = await res.json();
          setRemoteSearchResults({
            funds: results.funds || [],
            stocks: results.stocks || [],
            crypto: results.crypto || [],
          });
        }
      } catch {
        // ignore
      } finally {
        setSearchingRemote(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (isOpen && !data) {
      void fetchLivePrices();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentRate = data?.fxRate || inrRate;
  const metals = data?.metals || [];
  const allCrypto = [...(data?.crypto || []), ...(remoteSearchResults.crypto || [])];
  const allFunds = [...(data?.investedFunds || []), ...(remoteSearchResults.funds || [])];
  const allStocks = [...(data?.stocks || []), ...(remoteSearchResults.stocks || [])];

  const uniqueCrypto = Array.from(new Map(allCrypto.map((c) => [c.id, c])).values());
  const uniqueFunds = Array.from(new Map(allFunds.map((f) => [f.schemeCode, f])).values());
  const uniqueStocks = Array.from(new Map(allStocks.map((s) => [s.symbol, s])).values());

  const query = searchQuery.trim().toLowerCase();

  const filteredMetals = metals.filter(
    (m) =>
      m.name.toLowerCase().includes(query) ||
      m.purity.toLowerCase().includes(query) ||
      m.id.toLowerCase().includes(query)
  );

  const filteredCrypto = uniqueCrypto.filter(
    (c) =>
      c.name.toLowerCase().includes(query) ||
      c.symbol.toLowerCase().includes(query) ||
      c.id.toLowerCase().includes(query)
  );

  const filteredFunds = uniqueFunds.filter(
    (f) =>
      f.schemeName.toLowerCase().includes(query) ||
      f.fundHouse.toLowerCase().includes(query) ||
      String(f.schemeCode).includes(query)
  );

  const filteredStocks = uniqueStocks.filter(
    (s) =>
      s.name.toLowerCase().includes(query) || s.symbol.toLowerCase().includes(query)
  );

  const goldInvestment = investments.find(
    (i) =>
      i.assetType === "GOLD_PRECIOUS_METALS" || i.name.toLowerCase().includes("gold")
  );
  const gold24k = metals.find((m) => m.id === "GOLD_24K");
  const userGoldValuationInr = goldInvestment?.currentValuation || 0;
  const userEstimatedGoldGrams =
    gold24k?.pricePerGramInr && gold24k.pricePerGramInr > 0
      ? Math.round((userGoldValuationInr / gold24k.pricePerGramInr) * 100) / 100
      : 0;

  const formatChange = (pct: number | undefined | null) => {
    const val = Number(pct) || 0;
    const isPos = val >= 0;
    return (
      <span
        className="lg-quote-chg tabular-nums"
        style={{ color: isPos ? "var(--mint)" : "var(--pink)" }}
      >
        {isPos ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
        {isPos ? "+" : ""}
        {val.toFixed(2)}%
      </span>
    );
  };

  const renderMetalCard = (m: LiveMetalsQuote) => {
    const isPinned = pinnedIds.includes(m.id);
    return (
      <article key={m.id} className="lg-quote-card">
        <div className="lg-quote-top">
          <div className="lg-quote-id">
            <span className="lg-icon-badge" style={{ color: "var(--yel)" }}>
              <Gem size={14} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <strong>{m.name}</strong>
              <span className="lg-inline-meta">{m.purity}</span>
            </div>
          </div>
          <div className="lg-panel-actions">
            {formatChange(m.change24hPct)}
            <button
              type="button"
              className={`btn-ledger-icon ${isPinned ? "active" : ""}`}
              onClick={() => togglePin(m.id)}
              title={isPinned ? "Unpin from ticker" : "Pin to ticker"}
              aria-label={isPinned ? `Unpin ${m.name}` : `Pin ${m.name}`}
            >
              {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
            </button>
          </div>
        </div>

        <div className="lg-quote-prices tabular-nums">
          {(displayMode === "DUAL" || displayMode === "INR") && (
            <div>
              <span className="lg-quote-lbl">Per 10g (INR)</span>
              <strong>₹{Math.round(m.pricePer10gInr ?? 0).toLocaleString()}</strong>
              <small>₹{Math.round(m.pricePerGramInr ?? 0).toLocaleString()} / g</small>
            </div>
          )}
          {(displayMode === "DUAL" || displayMode === "USD") && (
            <div>
              <span className="lg-quote-lbl">Spot / Troy Oz (USD)</span>
              <strong>${(m.pricePerOzUsd ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
              <small>${(m.pricePerGramUsd ?? 0).toFixed(2)} / g</small>
            </div>
          )}
        </div>

        {(onAddAsAsset || onAddAsInvestment) && (
          <div className="lg-quote-actions">
            {onAddAsAsset && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={() =>
                  onAddAsAsset(
                    m.name,
                    Math.round((m.pricePer10gInr ?? 0) * 100) / 100,
                    "INR",
                    "OTHER"
                  )
                }
              >
                <Plus size={11} /> Add as Asset
              </button>
            )}
            {onAddAsInvestment && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={() =>
                  onAddAsInvestment(
                    `${m.name} SIP`,
                    Math.round(m.pricePerGramInr ?? 0),
                    "INR",
                    "GOLD_PRECIOUS_METALS"
                  )
                }
              >
                <Plus size={11} /> Start SIP
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  const renderCryptoCard = (c: LiveCryptoQuote) => {
    const isPinned = pinnedIds.includes(c.id);
    return (
      <article key={c.id} className="lg-quote-card">
        <div className="lg-quote-top">
          <div className="lg-quote-id">
            <span className="lg-icon-badge" style={{ color: "var(--violet)" }}>
              <Coins size={14} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <strong>{c.name}</strong>
              <span className="lg-inline-meta">
                {c.symbol.toUpperCase()}
                {c.rank ? ` · Rank #${c.rank}` : ""}
              </span>
            </div>
          </div>
          <div className="lg-panel-actions">
            {formatChange(c.change24hUsd)}
            <button
              type="button"
              className={`btn-ledger-icon ${isPinned ? "active" : ""}`}
              onClick={() => togglePin(c.id)}
              title={isPinned ? "Unpin from ticker" : "Pin to ticker"}
              aria-label={isPinned ? `Unpin ${c.name}` : `Pin ${c.name}`}
            >
              {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
            </button>
          </div>
        </div>

        <div className="lg-quote-prices tabular-nums">
          {(displayMode === "DUAL" || displayMode === "USD") && (
            <div>
              <span className="lg-quote-lbl">USD Spot</span>
              <strong>
                $
                {(c.priceUsd ?? 0).toLocaleString(undefined, {
                  maximumFractionDigits: (c.priceUsd ?? 0) < 1 ? 4 : 2,
                })}
              </strong>
            </div>
          )}
          {(displayMode === "DUAL" || displayMode === "INR") && (
            <div>
              <span className="lg-quote-lbl">INR Spot</span>
              <strong>
                ₹
                {(c.priceInr ?? 0).toLocaleString(undefined, {
                  maximumFractionDigits: (c.priceInr ?? 0) < 10 ? 2 : 0,
                })}
              </strong>
            </div>
          )}
        </div>

        {(onAddAsAsset || onAddAsInvestment) && (
          <div className="lg-quote-actions">
            {onAddAsAsset && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={() => onAddAsAsset(c.name, c.priceUsd ?? 0, "USD", "CRYPTO")}
              >
                <Plus size={11} /> Add Asset
              </button>
            )}
            {onAddAsInvestment && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={() => onAddAsInvestment(`${c.name} DCA`, 100, "USD", "CRYPTO")}
              >
                <Plus size={11} /> Start DCA
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  const renderStockCard = (s: LiveStockQuote) => {
    const isPinned = pinnedIds.includes(s.symbol);
    return (
      <article key={s.symbol} className="lg-quote-card">
        <div className="lg-quote-top">
          <div className="lg-quote-id">
            <span className="lg-icon-badge" style={{ color: "var(--cyan)" }}>
              <BarChart3 size={14} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <strong>{s.symbol}</strong>
              <span className="lg-inline-meta">{s.name}</span>
            </div>
          </div>
          <div className="lg-panel-actions">
            {formatChange(s.change24hPct)}
            <button
              type="button"
              className={`btn-ledger-icon ${isPinned ? "active" : ""}`}
              onClick={() => togglePin(s.symbol)}
              title={isPinned ? "Unpin from ticker" : "Pin to ticker"}
              aria-label={isPinned ? `Unpin ${s.symbol}` : `Pin ${s.symbol}`}
            >
              {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
            </button>
          </div>
        </div>

        <div className="lg-quote-prices tabular-nums">
          {(displayMode === "DUAL" || displayMode === "USD") && (
            <div>
              <span className="lg-quote-lbl">USD Price</span>
              <strong>${(s.priceUsd ?? 0).toFixed(2)}</strong>
            </div>
          )}
          {(displayMode === "DUAL" || displayMode === "INR") && (
            <div>
              <span className="lg-quote-lbl">INR Equiv</span>
              <strong>₹{Math.round(s.priceInr ?? 0).toLocaleString()}</strong>
            </div>
          )}
        </div>

        {(onAddAsAsset || onAddAsInvestment) && (
          <div className="lg-quote-actions">
            {onAddAsAsset && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={() =>
                  onAddAsAsset(s.name || s.symbol, s.priceUsd ?? 0, "USD", "INVESTMENT")
                }
              >
                <Plus size={11} /> Add Asset
              </button>
            )}
            {onAddAsInvestment && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={() =>
                  onAddAsInvestment(
                    `${s.symbol} SIP`,
                    Math.max(50, Math.round(s.priceUsd ?? 0)),
                    "USD",
                    "STOCKS_ETF"
                  )
                }
              >
                <Plus size={11} /> Start SIP
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  const renderFundCard = (f: LiveFundQuote) => {
    const idKey = String(f.schemeCode);
    const isPinned = pinnedIds.includes(idKey);
    return (
      <article key={f.schemeCode} className="lg-quote-card">
        <div className="lg-quote-top">
          <div className="lg-quote-id">
            <span className="lg-icon-badge" style={{ color: "var(--mint)" }}>
              <Landmark size={14} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <strong>{f.shortName || f.schemeName}</strong>
              <span className="lg-inline-meta">
                {f.fundHouse} · NAV {f.navDate}
              </span>
            </div>
          </div>
          <div className="lg-panel-actions">
            {formatChange(f.change24hPct)}
            <button
              type="button"
              className={`btn-ledger-icon ${isPinned ? "active" : ""}`}
              onClick={() => togglePin(idKey)}
              title={isPinned ? "Unpin from ticker" : "Pin to ticker"}
              aria-label={isPinned ? `Unpin ${f.shortName || f.schemeName}` : `Pin ${f.shortName || f.schemeName}`}
            >
              {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
            </button>
          </div>
        </div>

        <div className="lg-quote-prices tabular-nums">
          {(displayMode === "DUAL" || displayMode === "INR") && (
            <div>
              <span className="lg-quote-lbl">NAV (INR)</span>
              <strong>₹{(f.navInr ?? 0).toFixed(2)}</strong>
            </div>
          )}
          {(displayMode === "DUAL" || displayMode === "USD") && (
            <div>
              <span className="lg-quote-lbl">NAV (USD)</span>
              <strong>${(f.navUsd ?? 0).toFixed(2)}</strong>
            </div>
          )}
        </div>

        {(onAddAsAsset || onAddAsInvestment) && (
          <div className="lg-quote-actions">
            {onAddAsInvestment && (
              <button
                type="button"
                className="btn-ledger btn-ledger-secondary btn-ledger-xs"
                onClick={() =>
                  onAddAsInvestment(
                    f.shortName || f.schemeName,
                    2000,
                    "INR",
                    f.type === "GOLD_FOF" ? "GOLD_PRECIOUS_METALS" : "MUTUAL_FUND"
                  )
                }
              >
                <Plus size={11} /> Start SIP
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  const pinnedMetals = filteredMetals.filter((m) => pinnedIds.includes(m.id));
  const pinnedCrypto = filteredCrypto.filter((c) => pinnedIds.includes(c.id));
  const pinnedStocks = filteredStocks.filter((s) => pinnedIds.includes(s.symbol));
  const pinnedFunds = filteredFunds.filter((f) => pinnedIds.includes(String(f.schemeCode)));

  const showMetals = activeTab === "ALL" || activeTab === "METALS";
  const showCrypto = activeTab === "ALL" || activeTab === "CRYPTO";
  const showFundsStocks = activeTab === "ALL" || activeTab === "FUNDS_STOCKS";

  return (
    <div className="ledger-modal-overlay" onClick={onClose}>
      <div
        className="ledger-modal-box ledger-modal-box-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ledger-modal-header">
          <div className="ledger-modal-title-group">
            <TrendingUp size={17} strokeWidth={2} style={{ color: "var(--cyan)" }} aria-hidden="true" />
            <h2 id={titleId} className="ledger-modal-title">
              Market Watch &amp; Quotes
            </h2>
          </div>

          <div className="lg-panel-actions">
            <span className="lg-pill tabular-nums">
              1 USD = ₹{currentRate.toFixed(2)} INR
            </span>
            <button
              type="button"
              className="btn-ledger btn-ledger-secondary btn-ledger-xs"
              onClick={fetchLivePrices}
              disabled={loading}
            >
              <RefreshCw
                size={12}
                strokeWidth={2}
                className={loading ? "lg-spin" : undefined}
                aria-hidden="true"
              />
              {loading ? "Refreshing…" : "Refresh"}
            </button>
            <button
              type="button"
              className="ledger-modal-close-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ledger-modal-body lg-stack-lg">
          {/* Controls Strip */}
          <div className="lg-oracle-controls">
            <div className="lg-search-box">
              <Search size={14} strokeWidth={2} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search tickers, crypto coins, or Indian mutual funds"
                placeholder="Search NVDA, BTC, Gold, Nifty 50, Parag Parikh…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchingRemote && <RefreshCw size={13} className="lg-spin" aria-hidden="true" />}
            </div>

            <div className="lg-panel-actions">
              <div className="lg-segmented" role="group" aria-label="Currency display mode">
                {(["DUAL", "INR", "USD"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`lg-seg-btn ${displayMode === mode ? "active" : ""}`}
                    onClick={() => setDisplayMode(mode)}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="lg-segmented" role="tablist">
            {(
              [
                { id: "ALL", label: "All Markets" },
                { id: "PINNED", label: `Pinned (${pinnedIds.length})` },
                { id: "METALS", label: `Metals (${filteredMetals.length})` },
                { id: "CRYPTO", label: `Crypto (${filteredCrypto.length})` },
                {
                  id: "FUNDS_STOCKS",
                  label: `Funds & Stocks (${filteredFunds.length + filteredStocks.length})`,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                className={`lg-seg-btn ${activeTab === t.id ? "active" : ""}`}
                onClick={() => {
                  playSound.click();
                  setActiveTab(t.id);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {goldInvestment && gold24k && (
            <div className="lg-inline-banner">
              <Gem size={14} strokeWidth={2} style={{ color: "var(--yel)" }} aria-hidden="true" />
              <span className="tabular-nums">
                Estimated bullion coverage from <strong>{goldInvestment.name}</strong>: ₹
                {userGoldValuationInr.toLocaleString()} ≈{" "}
                <strong>{userEstimatedGoldGrams}g</strong> of 24K Gold at live spot
              </span>
            </div>
          )}

          {loading && !data ? (
            <div className="lg-empty-state">
              <RefreshCw size={22} strokeWidth={2} className="lg-spin" aria-hidden="true" />
              <p className="lg-empty-title">Loading market quotes…</p>
            </div>
          ) : activeTab === "PINNED" ? (
            <div className="lg-quote-grid">
              {pinnedMetals.map(renderMetalCard)}
              {pinnedCrypto.map(renderCryptoCard)}
              {pinnedStocks.map(renderStockCard)}
              {pinnedFunds.map(renderFundCard)}
              {pinnedMetals.length +
                pinnedCrypto.length +
                pinnedStocks.length +
                pinnedFunds.length ===
                0 && (
                <div className="lg-empty-inline">
                  Pin items using the pin icon on any quote card to customize the top ticker tape.
                </div>
              )}
            </div>
          ) : (
            <div className="lg-stack-lg">
              {showMetals && filteredMetals.length > 0 && (
                <section className="lg-stack">
                  <h3 className="lg-section-subhead">Precious Metals &amp; Bullion</h3>
                  <div className="lg-quote-grid">{filteredMetals.map(renderMetalCard)}</div>
                </section>
              )}

              {showCrypto && filteredCrypto.length > 0 && (
                <section className="lg-stack">
                  <h3 className="lg-section-subhead">Digital Assets</h3>
                  <div className="lg-quote-grid">{filteredCrypto.map(renderCryptoCard)}</div>
                </section>
              )}

              {showFundsStocks && filteredStocks.length > 0 && (
                <section className="lg-stack">
                  <h3 className="lg-section-subhead">Equities &amp; ETFs</h3>
                  <div className="lg-quote-grid">{filteredStocks.map(renderStockCard)}</div>
                </section>
              )}

              {showFundsStocks && filteredFunds.length > 0 && (
                <section className="lg-stack">
                  <h3 className="lg-section-subhead">Mutual Funds</h3>
                  <div className="lg-quote-grid">{filteredFunds.map(renderFundCard)}</div>
                </section>
              )}

              {filteredMetals.length +
                filteredCrypto.length +
                filteredStocks.length +
                filteredFunds.length ===
                0 && (
                <div className="lg-empty-inline">
                  No quotes match &ldquo;{searchQuery}&rdquo;. Try another symbol or mutual fund name.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="ledger-modal-footer">
          <div className="lg-inline-meta tabular-nums">
            Source: {data?.source || "Gateway"}
            {lastRefreshedTime ? ` · Updated ${lastRefreshedTime}` : ""}
          </div>
          <button type="button" className="btn-ledger btn-ledger-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
