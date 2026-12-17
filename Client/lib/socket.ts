"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocketUrl() {
  const configured = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/api\/?$/, "");
  if (typeof window !== "undefined" && window.location.hostname !== "localhost") {
    return window.location.origin;
  }
  return "http://localhost:5000";
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io(getSocketUrl(), {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}