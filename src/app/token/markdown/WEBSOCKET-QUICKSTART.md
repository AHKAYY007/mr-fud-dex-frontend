# 🚀 WebSocket Quick Start

## Get Started in 2 Minutes!

### 1. Start the Server

```bash
npm run start:dev
```

The WebSocket server will start on `ws://localhost:3000/events`

---

### 2. Test with Browser

Open `websocket-test.html` in your browser:

```bash
open websocket-test.html
# or
# Double-click the file in Finder/Explorer
```

You should see:

- 🟢 Connected status
- Real-time token creations
- Real-time transactions
- Event logs

---

### 3. Create a Test Token

Use curl or Postman:

```bash
curl -X POST http://localhost:3000/tokens/create \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Token",
    "ticker": "TEST",
    "contractAddress": "0xTEST123",
    "creatorWallet": "0xCREATOR",
    "description": "Test token",
    "image": "https://example.com/image.png",
    "category": "MEME",
    "chain": "BSC",
    "isAntiGeet": false,
    "curveAddress": "0xCURVE",
    "totalSupply": 1000000,
    "initialPrice": 1.0
  }'
```

**You should see the new token appear in the WebSocket tester!** 🎉

---

### 4. Create a Test Transaction

```bash
curl -X POST http://localhost:3000/transactions/buy \
  -H "Content-Type: application/json" \
  -d '{
    "txHash": "0xBUY123",
    "wallet": "0xBUYER",
    "tokenAddress": "0xTEST123",
    "amountInChainCurrency": 0.1,
    "amountInToken": 100,
    "price": 0.001,
    "value": 0.1,
    "chain": "BSC"
  }'
```

**You should see the transaction appear in real-time!** 🎉

---

## 🎯 Quick Integration

### HTML/JavaScript (5 lines)

````html
<script src="https://cdn.socket.io/4.5.4/socket.io.min.js"></script>
<script>
  const socket = io('http://localhost:3000/events');

  socket.on('token:created', (token) => {
    console.log('New token:', token);
  });

  socket.on('transaction:new', (tx) => {
    console.log('New transaction:', tx);
  });

  socket.on('chart:update', (data) => {
    console.log('Price update:', data.ticker, '$' + data.price);
    // Update your chart in real-time!
  });
</script>
```### React (Minimal Example) ```jsx import { useEffect } from 'react'; import
{ io } from 'socket.io-client'; function App() { useEffect(() => { const socket
= io('http://localhost:3000/events'); socket.on('token:created', token => {
console.log('New token:', token); }); socket.on('transaction:new', tx => {
console.log('New transaction:', tx); }); socket.on('chart:update', data => {
console.log('Price update:', data.ticker, '$' + data.price); // Update your
chart in real-time! }); return () => socket.close(); }, []); return
<div>Check console for real-time events!</div>
; }
````

---

## 📡 Available Events

| Event              | When It Fires     |
| ------------------ | ----------------- |
| `token:created`    | New token created |
| `transaction:new`  | Any transaction   |
| `transaction:buy`  | Buy transaction   |
| `transaction:sell` | Sell transaction  |

---

## 🔌 Subscribe to Specific Events

### Token-Specific

```javascript
const socket = io('http://localhost:3000/events');

// Subscribe to a specific token
socket.emit('subscribe:token', { tokenAddress: '0xTEST123' });

// Get only transactions for that token
socket.on('transaction:token', (tx) => {
  console.log('Transaction for my token:', tx);
});
```

### Wallet-Specific

```javascript
// Subscribe to a specific wallet
socket.emit('subscribe:wallet', { wallet: '0xYOUR_WALLET' });

// Get only transactions for that wallet
socket.on('transaction:wallet', (tx) => {
  console.log('My wallet transaction:', tx);
});
```

---

## 🧪 Testing Checklist

- [ ] Server starts successfully
- [ ] Open `websocket-test.html` shows "Connected"
- [ ] Create a token → appears in WebSocket tester
- [ ] Create a transaction → appears in WebSocket tester
- [ ] Subscribe to token address → receive token-specific events
- [ ] Subscribe to wallet → receive wallet-specific events

---

## 🐛 Troubleshooting

### "Disconnected" Status

1. **Check server is running:**

   ```bash
   curl http://localhost:3000
   ```

2. **Check WebSocket URL in browser console:**
   - Should connect to `ws://localhost:3000/events`
   - Check for CORS errors

3. **Restart the server:**
   ```bash
   npm run start:dev
   ```

### No Events Appearing

1. **Verify token/transaction creation:**

   ```bash
   # Check if token was created
   curl http://localhost:3000/tokens
   ```

2. **Check server logs:**
   - Look for "Broadcasting token created" messages
   - Look for "Broadcasting buy/sell transaction" messages

3. **Check browser console:**
   - Should show incoming events

---

## 📚 Full Documentation

For complete details, see: [WEBSOCKET-GUIDE.md](./WEBSOCKET-GUIDE.md)

---

## 🎉 You're Ready!

Your WebSocket implementation is live and ready to use! Start building real-time features:

- 📊 Live trading dashboards
- 🔔 Real-time notifications
- 📈 Live price feeds
- 💬 Activity feeds
- 🏆 Real-time leaderboards

Happy coding! 🚀
