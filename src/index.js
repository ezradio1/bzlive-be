import { Ableton } from "ableton-js";
import WebSocket, { WebSocketServer } from "ws";

// Buat WebSocket server
const wss = new WebSocketServer({ port: 8080, host: "0.0.0.0" });

function broadcast(data) {
  const message = JSON.stringify(data, (_, value) =>
    typeof value === "bigint" ? value.toString() : value
  );

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// Inisialisasi Ableton
const ableton = new Ableton();

// Handle kontrol dari frontend
wss.on("connection", (ws) => {
  ws.on("message", async (message) => {
    try {
      const msg = JSON.parse(message);
      if (msg.type === "control") {
        if (msg.action === "play") await ableton.song.play();
        else if (msg.action === "pause") await ableton.song.stop();
      }
    } catch (err) {
      console.error("Error handling control:", err);
    }
  });
});

async function main() {
  try {
    console.log("Trying to connect to Ableton...");
    await ableton.start();
    console.log("Connected to Ableton Live ✅");

    const cues = await ableton.song.get("cue_points");

    const markers = await Promise.all(
      cues.map(async (cue) => {
        const name = await cue.get("name");
        return {
          name,
          time: await cue.get("time"),
          isSongTitle: name.startsWith("SONG:"),
        };
      })
    );

    console.log("Markers:", markers);

    setInterval(async () => {
      const tempo = await ableton.song.get("tempo");
      const currentTime = await ableton.song.get("current_song_time");
      const isPlaying = await ableton.song.get("is_playing");

      broadcast({ type: "update", markers, tempo, currentTime, isPlaying });
    }, 100); // update tiap 100ms
  } catch (err) {
    console.error("Gagal connect:", err);
  }
}

main();
