"use client";

import { useEffect, useRef, useState } from "react";

type SignalMsg = { type: string; sdp?: any; candidate?: any };

export default function Page() {
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [status, setStatus] = useState("Connecting...");

  useEffect(() => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }], // works in LAN
    });
    pcRef.current = pc;

    // Local video
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (localRef.current) localRef.current.srcObject = stream;
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      });

    // Remote video
    pc.ontrack = (event) => {
      if (remoteRef.current) remoteRef.current.srcObject = event.streams[0];
    };

    // ICE candidates -> send to peer
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        wsRef.current?.send(JSON.stringify({ type: "ice", candidate: event.candidate }));
      }
    };

    // WebSocket to signaling server
    // const ws = new WebSocket("ws://192.168.1.100:8080"); 
    // const ws = new WebSocket("ws://192.168.1.100:8080");
const ws = new WebSocket(process.env.NEXT_PUBLIC_WS_URL!);

    // ⬆️ change 192.168.1.100 to your PC’s **local IP**
    wsRef.current = ws;

    ws.onmessage = async (event) => {
      const msg: SignalMsg = JSON.parse(event.data);

      if (msg.type === "waiting") {
        setStatus("Waiting for stranger...");
      } else if (msg.type === "match") {
        setStatus("Matched with stranger. Setting up...");

        // Offerer side
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        ws.send(JSON.stringify({ type: "sdp", sdp: offer }));
      } else if (msg.type === "sdp") {
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));

        if (msg.sdp.type === "offer") {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ws.send(JSON.stringify({ type: "sdp", sdp: answer }));
        }
      } else if (msg.type === "ice" && msg.candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } catch (err) {
          console.error("ICE error", err);
        }
      } else if (msg.type === "end") {
        setStatus("Stranger disconnected.");
      }
    };

    return () => {
      ws.close();
      pc.close();
    };
  }, []);

  return (
    <div className="bg-black min-h-screen text-white flex flex-col items-center p-6">
      <h1 className="text-xl font-bold mb-4">Local Stranger Chat</h1>
      <p className="text-gray-400 mb-4">{status}</p>

      <div className="flex gap-6">
        <div>
          <span>You</span>
          <video ref={localRef} autoPlay muted playsInline className="w-80 h-60 bg-gray-800 rounded" />
        </div>
        <div>
          <span>Stranger</span>
          <video ref={remoteRef} autoPlay playsInline className="w-80 h-60 bg-gray-800 rounded" />
        </div>
      </div>
    </div>
  );
}
