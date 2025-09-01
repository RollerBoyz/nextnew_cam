// server.js
const WebSocket = require("ws");
const wss = new WebSocket.Server({ port: 8080 });

let waiting = null;

wss.on("connection", (ws) => {
  console.log("New client connected");

  if (waiting) {
    // Pair with waiting user
    ws.partner = waiting;
    waiting.partner = ws;

    ws.send(JSON.stringify({ type: "match" }));
    waiting.send(JSON.stringify({ type: "match" }));

    waiting = null;
  } else {
    waiting = ws;
    ws.send(JSON.stringify({ type: "waiting" }));
  }

  ws.on("message", (msg) => {
    if (ws.partner && ws.partner.readyState === WebSocket.OPEN) {
      ws.partner.send(msg.toString());
    }
  });

  ws.on("close", () => {
    if (ws.partner) {
      ws.partner.send(JSON.stringify({ type: "end" }));
      ws.partner.partner = null;
    }
    if (waiting === ws) waiting = null;
    console.log("Client disconnected");
  });
});

console.log("✅ Signaling server running on ws://0.0.0.0:8080");
