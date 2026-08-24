interface Trade {
  price: number;
  timestamp: string;
}

interface Candle {
  time: number; // UNIX timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
}

export function aggregateTradesToCandles(
  trades: Trade[],
  currentPrice: number,
): Candle[] {
  const intervalMs = 60_000;
  const buckets = new Map<number, Candle>();

  const sortedTrades = [...trades].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  // If no trades but price > 0, forge synthetic candle from 0 → currentPrice
  if (sortedTrades.length === 0) {
    if (currentPrice > 0) {
      const now = Date.now();
      const bucket = Math.floor(now / intervalMs) * intervalMs;
      return [
        {
          time: Math.floor(bucket / 1000),
          open: 0,
          close: currentPrice,
          high: currentPrice,
          low: 0,
        },
      ];
    }
    return [];
  }

  const firstTrade = sortedTrades[0];
  const firstTime = new Date(firstTrade.timestamp).getTime();
  const firstBucket = Math.floor(firstTime / intervalMs) * intervalMs;

  // Add synthetic launch candle
  buckets.set(firstBucket - intervalMs, {
    time: Math.floor((firstBucket - intervalMs) / 1000),
    open: 0,
    close: firstTrade.price,
    high: firstTrade.price,
    low: 0,
  });

  // Aggregate trades into time buckets
  for (const trade of sortedTrades) {
    const time = new Date(trade.timestamp).getTime();
    const timeBucket = Math.floor(time / intervalMs) * intervalMs;
    const unixTime = Math.floor(timeBucket / 1000);

    if (!buckets.has(timeBucket)) {
      buckets.set(timeBucket, {
        time: unixTime,
        open: trade.price,
        high: trade.price,
        low: trade.price,
        close: trade.price,
      });
    } else {
      const candle = buckets.get(timeBucket)!;
      candle.high = Math.max(candle.high, trade.price);
      candle.low = Math.min(candle.low, trade.price);
      candle.close = trade.price;
    }
  }

  // Add epsilon to all candles to ensure visible wicks
  const adjustedCandles: Candle[] = Array.from(buckets.values()).map((c) => {
    const epsilon =
      Math.abs(c.high - c.low) * 0.01 || c.open * 0.00001 || 0.00000001;
    return {
      ...c,
      high: c.high + epsilon,
      low: c.low - epsilon,
    };
  });

  // Stitch synthetic candles between gaps
  const stitchedCandles: Candle[] = [];

  for (let i = 0; i < adjustedCandles.length; i++) {
    const current = adjustedCandles[i];
    const prev = adjustedCandles[i - 1];

    if (prev && current.open !== prev.close) {
      const open = prev.close;
      const close = current.open;
      const epsilon = Math.abs(open - close) * 0.05 || open * 0.0000001;

      stitchedCandles.push({
        time: current.time - 1,
        open,
        close,
        high: Math.max(open, close) + epsilon,
        low: Math.min(open, close) - epsilon,
      });
    }

    stitchedCandles.push(current);
  }
  // Forge a final candle if currentPrice differs from last close
  const lastCandle = stitchedCandles[stitchedCandles.length - 1];
  const lastTradePrice = sortedTrades[sortedTrades.length - 1].price;

  // Decide which price to use: prefer currentPrice if valid, else fallback to lastTradePrice
  const effectivePrice =
    currentPrice && currentPrice > 0 ? currentPrice : lastTradePrice;

  if (lastCandle && lastCandle.close !== effectivePrice) {
    const open = lastCandle.close;
    const close = effectivePrice;
    const epsilon = Math.abs(open - close) * 0.05 || open * 0.0000001;

    const lastTimeMs = lastCandle.time * 1000;
    const nextBucket = lastTimeMs + intervalMs;
    const nextUnix = Math.floor(nextBucket / 1000);

    stitchedCandles.push({
      time: nextUnix,
      open,
      close,
      high: Math.max(open, close) + epsilon,
      low: Math.min(open, close) - epsilon,
    });
  }

  return stitchedCandles;
}
