import axios from "axios";

export const getBNBPrice = async (): Promise<number> => {
  const sources = [
    async () => {
      const res = await axios.get(
        "https://api.binance.com/api/v3/ticker/price?symbol=BNBUSDT",
      );
      const price = parseFloat(res.data?.price);
      if (isNaN(price)) throw new Error("Invalid Binance price");
      return price;
    },
    async () => {
      const res = await axios.get(
        "https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd",
      );
      const price = res.data?.binancecoin?.usd;
      if (isNaN(price)) throw new Error("Invalid CoinGecko price");
      return price;
    },
    async () => {
      const res = await axios.get(
        "https://api.coincap.io/v2/assets/binance-coin",
      );
      const price = parseFloat(res.data?.data?.priceUsd);
      if (isNaN(price)) throw new Error("Invalid CoinCap price");
      return price;
    },
  ];

  const results = await Promise.allSettled(sources.map((fn) => fn()));

  for (const result of results) {
    if (result.status === "fulfilled") return result.value;
  }

  console.error("All BNB price APIs failed");
  return 1000;
};
