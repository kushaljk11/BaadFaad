/**
 * @fileoverview Real-Time Session Socket Hooks & Helpers
 * @description Manages Socket.IO room lifecycle, subscriptions, and connection state.
 *
 * Guaranteed Behaviors:
 * - Exposes connectionStatus: 'connected' | 'reconnecting' | 'disconnected'
 * - Joins the room with an acknowledgement and retries if access is not yet
 *   granted (e.g. the page mounted a moment before the join API finished)
 * - Auto-rejoins the room after a reconnect and triggers onReconnect so the
 *   page can reconcile with authoritative server state
 * - Symmetrical listener cleanup (socket.off) preventing leaks and duplicate updates
 *
 * @module hooks/useSessionSocket
 */

import { useEffect, useRef, useState } from "react";
import socket, { ensureSocketConnected } from "../config/socket";

const SPLIT_EVENTS = ["split:updated", "contribution:updated", "settlement:updated", "session:completed"];
const JOIN_RETRY_DELAYS = [1000, 2500, 5000];

/**
 * Join a room and keep trying a few times if the server refuses (membership
 * may still be committing). Returns a cancel function.
 */
function joinRoom(roomId) {
  let cancelled = false;
  let timer = null;
  const attempt = (n) => {
    if (cancelled) return;
    socket.timeout(5000).emit("join-session-room", roomId, (err, res) => {
      if (cancelled || (!err && res?.ok)) return;
      if (n < JOIN_RETRY_DELAYS.length) timer = setTimeout(() => attempt(n + 1), JOIN_RETRY_DELAYS[n]);
      else console.debug("socket: could not join room", roomId, err?.message || res?.error);
    });
  };
  attempt(0);
  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}

/**
 * Hook to subscribe to real-time session updates via Socket.IO.
 *
 * @param {string|null} sessionId - the session (or group) room to join
 * @param {(data: object) => void} [onParticipantJoined] - called when a new participant joins
 * @param {(data: { path: string }) => void} [onHostNavigate] - called when the host redirects everyone
 * @param {(data: object) => void} [onItemsUpdate] - called when the host updates bill items
 * @param {() => void} [onReconnect] - called after a reconnect to refetch authoritative server state
 * @returns {{ connectionStatus: 'connected' | 'reconnecting' | 'disconnected' }}
 */
export default function useSessionSocket(
  sessionId,
  onParticipantJoined,
  onHostNavigate,
  onItemsUpdate,
  onReconnect
) {
  const [connectionStatus, setConnectionStatus] = useState(
    socket.connected ? "connected" : "disconnected"
  );

  const handlersRef = useRef({ onParticipantJoined, onHostNavigate, onItemsUpdate, onReconnect });
  useEffect(() => {
    handlersRef.current = { onParticipantJoined, onHostNavigate, onItemsUpdate, onReconnect };
  }, [onParticipantJoined, onHostNavigate, onItemsUpdate, onReconnect]);

  useEffect(() => {
    if (!sessionId) return;

    ensureSocketConnected();
    let cancelJoin = joinRoom(sessionId);
    let hasConnectedBefore = socket.connected;

    const joinHandler = (data) => handlersRef.current.onParticipantJoined?.(data);
    const navHandler = (data) => handlersRef.current.onHostNavigate?.(data);
    const itemsHandler = (data) => handlersRef.current.onItemsUpdate?.(data);
    socket.on("participant-joined", joinHandler);
    socket.on("host-navigate", navHandler);
    socket.on("items-update", itemsHandler);

    const onConnect = () => {
      setConnectionStatus("connected");
      // Rooms are lost on disconnect: rejoin, then reconcile missed updates.
      cancelJoin();
      cancelJoin = joinRoom(sessionId);
      if (hasConnectedBefore) handlersRef.current.onReconnect?.();
      hasConnectedBefore = true;
    };
    const onReconnectAttempt = () => setConnectionStatus("reconnecting");
    const onDisconnect = () => setConnectionStatus("disconnected");
    socket.on("connect", onConnect);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.on("disconnect", onDisconnect);

    return () => {
      cancelJoin();
      socket.off("participant-joined", joinHandler);
      socket.off("host-navigate", navHandler);
      socket.off("items-update", itemsHandler);
      socket.off("connect", onConnect);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.off("disconnect", onDisconnect);
      socket.emit("leave-session-room", sessionId);
    };
  }, [sessionId]);

  return { connectionStatus };
}

/**
 * Subscribe to split lifecycle events (split/contribution/settlement updates,
 * completion) for one split, joining `roomId` (session or group). Bursts of
 * events are coalesced into a single `onChange` call.
 *
 * @param {string|null} roomId - session or group id to join
 * @param {string|null} splitId - only events for this split trigger onChange
 * @param {(event: string, data: object) => void} onChange
 */
export function useSplitEvents(roomId, splitId, onChange) {
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!roomId) return;
    ensureSocketConnected();
    let cancelJoin = joinRoom(roomId);
    let timer = null;
    let lastEvent = null;
    const handlers = SPLIT_EVENTS.map((event) => {
      const handler = (data) => {
        if (splitId && data?.splitId && String(data.splitId) !== String(splitId)) return;
        lastEvent = { event, data };
        clearTimeout(timer);
        timer = setTimeout(() => onChangeRef.current?.(lastEvent.event, lastEvent.data), 150);
      };
      socket.on(event, handler);
      return [event, handler];
    });
    const onConnect = () => {
      cancelJoin();
      cancelJoin = joinRoom(roomId);
    };
    socket.on("connect", onConnect);
    return () => {
      cancelJoin();
      clearTimeout(timer);
      handlers.forEach(([event, handler]) => socket.off(event, handler));
      socket.off("connect", onConnect);
    };
  }, [roomId, splitId]);
}

/**
 * Emit a host-navigate event to move all participants to a new page.
 */
export function emitHostNavigate(sessionId, path) {
  ensureSocketConnected();
  socket.emit("host-navigate", { sessionId, path });
}

/**
 * Broadcast the full current bill (scanned receipt + manual items) so
 * participants see live changes.
 *
 * @param {string} sessionId
 * @param {{restaurant?: string, items: Array, total?: number}|null} scannedData
 * @param {Array} manualItems
 */
export function emitItemsUpdate(sessionId, scannedData, manualItems) {
  ensureSocketConnected();
  socket.emit("items-update", {
    sessionId,
    ...(scannedData ? { scannedData } : {}),
    manualItems: Array.isArray(manualItems) ? manualItems : [],
  });
}
