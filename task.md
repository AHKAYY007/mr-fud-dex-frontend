# Swap / Limit Order Fix Pass — Task Tracker

Source: user feedback in `prompt.txt` (this pass) and screenshots supplied in chat.

## Scope understood

1. **History price colouring (limit + swap history)**
   - Prices/rates in history must be green when the user bought and red when the user sold.
   - This must be true when the Limit tab is active and its history is shown (Image 1), not just on the Swap tab.
   - Do not leave the rate line white/blue when a buy/sell direction is known.

2. **Remove “Your Limit orders” call-out**
   - The big title + chevron above the limit-order history list (Image 2) serves no purpose.
   - Keep a simple “History” heading (and the existing History toggle / close affordance).

3. **Seamless BNB → WBNB handling for limit orders**
   - KyberSwap limit orders are denominated in WBNB, but the user must not be shown the technical step.
   - When the user creates a limit order with BNB and swipes once, the app must, in order:
     1. silently wrap the required BNB (only the shortfall if some WBNB already exists),
     2. wait for the wrap to confirm,
     3. approve WBNB to the limit-order contract if needed,
     4. wait for approval,
     5. sign + submit the limit order.
   - No intermediate second/third swipe, no “step 1 / step 2” button labels.
   - Remove the “Limit orders use WBNB… available to wrap” info banner (Image 3).
   - Remove the extra “(x.xxxx WBNB)” / “(x.xxxx BNB)” balance note from the SELL label in the limit tab.

4. **Remove technical button write-ups**
   - Delete labels like “Wrap BNB”, “Unwrap WBNB”, “1. Wrap X BNB to WBNB”, “2. Approve … for Limit Order”.
   - Keep proper product labels: “Swap”, “Approve & Swap”, “Create Limit Order”, with sensible pending labels.

5. **Wallet connection problems**
   - On Helium the wallet does not connect at all anymore; the connect modal only shows 2 wallets (Coinbase + WalletConnect — Image 4), even though injected wallets should be listed.
   - On Chrome the Trust Wallet extension can report “connected” while the site UI still thinks no wallet is connected.
   - Fix onboard ↔ wagmi synchronisation so an already-authorised injected wallet is recognised on load.
   - Add a generic injected/browser-wallet fallback so a provider that does not advertise a known identity (or announces late) can still be used.
   - Keep the wallet list useful in browsers with limited extension support.
   - `injectedModule` only lists extensions it detects by default, so set `displayUnavailable` for a curated set (MetaMask, Trust, Binance, OKX, Brave, Rabby, TokenPocket, Bitget, SafePal, OneKey, Rainbow) so the modal no longer collapses to Coinbase + WalletConnect.

6. **“Insufficient Liquidity” for WBNB/OCICAT (limit + swap)**
   - Image 5 shows the frontend claiming no route for WBNB/OCICAT.
   - Root cause found: route builders insert WBNB as the intermediate hop even when one side is already WBNB, producing paths like `WBNB → WBNB → OCICAT`. `getAmountsOut` reverts, React Query reports “Insufficient liquidity”, and the CTA becomes disabled.
   - Fix every route builder (`useSwapQuote`, gas estimation, Pancake fallback execution) to dedupe the WBNB hop.
   - This also unblocks limit orders because the tab currently depends on the swap quote.

7. **OCICAT icon not rendering**
   - `public/cat_bg.jpg` is actually a PNG file with a `.jpg` extension, so the server serves the wrong MIME type and the image can fail to decode (especially in `next/image`).
   - Add a correctly named PNG asset and update icon references (swap page, swap history, limit history, token selector). Also check other “transaction history” icon renderers.

8. **Keep progress visible**
   - Maintain this file and the todo list. Tick items as they are completed so the user can see progress.
   - Run `bun run type-check` and `bun run lint:eslint` (or `bun run lint`) before finishing.

## Wallet modal first-open regression (verified live)

- First-click "Available Wallets (0)" root cause (verified by runtime inspection): onboard's native `connect.autoConnectLastWallet: true` mounts a hidden connect modal at page load to silently reconnect the last wallet. Because `displayUnavailable` adds install-only modules, the reconnect "finds" the persisted wallet (e.g. MetaMask), calls its `getInterface`, which throws for unavailable wallets, and leaves that hidden component stuck with an empty wallet list. The first manual open just reveals the stuck component -> (0); closing destroys it -> second open loads fresh -> (13).
- Fix (deployed): restore native `connect.autoConnectLastWallet: true`, but boot web3-onboard with a SHORT module list (plain `injectedModule()` + Coinbase + WalletConnect - only genuinely detectable wallets), so a failed silent reconnect takes onboard's clean "wallet not found" exit instead of getting stuck on an unavailable wallet. The full curated list (install-only `displayUnavailable` entries) is swapped in via `state.actions.setWalletModules` 250ms after load (`ensureOnboardWalletModules`). A watchdog fires 6s after load: if `onboard.js:last_connected_wallet` exists and wallets are still empty, it dispatches a click on the hidden modal's `.background` element inside the `onboard-v2` shadow root, which triggers onboard's internal `close()` (unmounts the component). `markUserConnectAttempt` (called in `modal.open`) prevents the watchdog from closing a modal the user opened themselves.
- Verified live on `https://mr-fud-five.vercel.app/swap` in both scenarios: fresh context AND a seeded context (`onboard.js:last_connected_wallet = ['MetaMask']`) show "Available Wallets (13)" on the FIRST click, with silent reconnect restored and no console errors.

## Implementation checklist

- [x] Fix WBNB route dedupe in `web3/hooks/useSwapQuote.ts`
- [x] Fix WBNB route dedupe in gas estimation + market-swap fallback in `app/swap/page.tsx`
- [x] Implement one-swipe limit order pipeline (wrap → approve → sign/submit)
- [x] Remove limit-tab WBNB banner, WBNB balance note, and step labels
- [x] Remove “Your Limit orders” call-out from `app/swap/LimitOrdersTable.tsx`
- [x] Ensure buy = green / sell = red in limit and swap history
- [x] Fix onboard ↔ wagmi auto-sync + injected wallet fallback (`context/`)
- [x] Fix OCICAT icon asset/MIME references
- [x] Type-check (`bun run type-check` passes)
- [ ] Lint (`bun run lint:eslint` blocked by pre-existing ESLint config: `@typescript-eslint` plugin not found)
