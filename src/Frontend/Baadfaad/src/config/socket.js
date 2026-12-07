/**
 * @fileoverview Socket.IO Client Instance
 * @description Creates a singleton Socket.IO client connected to the backend.
 *              Uses manual connection (autoConnect: false) so sockets only
 *              activate when a session page mounts, and reconnects with
 *              exponential backoff + jitter.
 *
 * @module config/socket
 */
import { io } from "socket.io-client";
import { BASE_URL } from "../config/config";

// Single shared socket instance
const socket = io(BASE_URL, {
  autoConnect: false, // connect manually when needed
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000, // initial delay (ms)
  reconnectionDelayMax: 30000, // max delay (ms)
  randomizationFactor: 0.5, // add jitter
  transports: ["websocket", "polling"],
  // Re-evaluated on every (re)connection attempt, so the socket always
  // authenticates with the latest JWT (e.g. after switching accounts).
  auth: (cb) => cb({ token: localStorage.getItem("token") }),
});

// Reconnection lifecycle events are emitted by the Manager (socket.io), not the socket.
socket.io.on("reconnect_attempt", (attempt) => {
  console.debug(`socket: reconnect_attempt #${attempt}`);
});
socket.io.on("reconnect_error", (err) => {
  console.debug("socket: reconnect_error", err?.message || err);
});
socket.io.on("reconnect_failed", () => {
  console.debug("socket: reconnect_failed");
});
socket.on("connect_error", (err) => {
  console.debug("socket: connect_error", err?.message || err);
});

/** Connect if not already connected or connecting; safe to call repeatedly. */
export function ensureSocketConnected() {
  if (!socket.connected && !socket.active) socket.connect();
}

/** Drop the connection (e.g. on logout) so the next user gets a fresh identity. */
export function resetSocket() {
  if (socket.connected || socket.active) socket.disconnect();
}

export default socket;
