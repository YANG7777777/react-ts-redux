import { useEffect } from "react";
import { useSelector } from 'react-redux';
import type { RootState } from '@/store';

const HEARTBEAT_INTERVAL = 30_000; // 心跳发送间隔：30 秒
const HEARTBEAT_TIMEOUT = 10_000; // 等待 pong 的超时时间：10 秒
const MAX_RECONNECT_ATTEMPTS = 5; // 异常断开后的最大重连次数
const RECONNECT_BASE_DELAY = 1_000; // 首次重连延迟，后续按指数递增

const WebSocketManager = () => {
  const token = useSelector((state: RootState) => state.auth.token)

  useEffect(() => {
    if(!token) return

    const wsUrl = `${import.meta.env.VITE_WS_URL}/ws?token=${encodeURIComponent(token)}`;

    // 保存当前连接和所有定时器，方便卸载时统一清理
    let ws: WebSocket | null = null;
    let heartbeatTimer: number | undefined;
    let pongTimeoutTimer: number | undefined;
    let reconnectTimer: number | undefined;
    let heartbeatRequestId: string | null = null;
    let reconnectAttempts = 0;
    let disposed = false;

    const clearPongTimeout = () => {
      if (pongTimeoutTimer !== undefined) {
        window.clearTimeout(pongTimeoutTimer);
        pongTimeoutTimer = undefined;
      }
    };

    const clearHeartbeat = () => {
      if (heartbeatTimer !== undefined) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = undefined;
      }
      clearPongTimeout();
      heartbeatRequestId = null;
    };

    const sendHeartbeat = () => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      // request_id 用于确认收到的 pong 与本次 ping 属于同一轮心跳
      heartbeatRequestId = `heartbeat-${Date.now()}`;
      ws.send(JSON.stringify({
        event: 'ping',
        request_id: heartbeatRequestId,
      }));

      clearPongTimeout();
      // 超过等待时间仍未收到 pong，主动关闭连接并触发重连
      pongTimeoutTimer = window.setTimeout(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.close(4000, '心跳超时');
        }
      }, HEARTBEAT_TIMEOUT);
    };

    const clearReconnectTimer = () => {
      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
      }
    };

    const scheduleReconnect = () => {
      if (disposed || reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) return;

      // 指数退避：1s、2s、4s、8s、16s
      const delay = RECONNECT_BASE_DELAY * 2 ** reconnectAttempts;
      reconnectAttempts += 1;
      clearReconnectTimer();
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, delay);
    };

    const connect = () => {
      if (disposed) return;

      const socket = new WebSocket(wsUrl);
      ws = socket;

      socket.onopen = () => {
        // 组件已卸载或 token 已变化（如 StrictMode 的双挂载），放弃这次旧连接
        if (disposed) {
          socket.close();
          return;
        }
        // 连接建立后立即发送一次心跳，并启动定时心跳
        sendHeartbeat();
        heartbeatTimer = window.setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);
      };

      socket.onmessage = (event) => {
        let message: { event?: string; request_id?: string };
        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }

        if (
          message.event === 'pong' &&
          message.request_id === heartbeatRequestId
        ) {
          heartbeatRequestId = null;
          clearPongTimeout();
          reconnectAttempts = 0;
        }
        // 可以 dispatch 到 Redux notification slice
      };

      socket.onclose = () => {
        // 连接关闭时先清理心跳，再安排下一次重连
        clearHeartbeat();
        if (!disposed) {
          scheduleReconnect();
        }
      };
    };

    connect();

    return () => {
      // 组件卸载或 token 变化时停止重连并关闭旧连接
      disposed = true;
      clearHeartbeat();
      clearReconnectTimer();
      if (ws?.readyState === WebSocket.CONNECTING) {
        // 连接还在握手时直接 close() 会触发浏览器报错
        // "WebSocket is closed before the connection is established"，
        // 等握手完成后再由 onopen 中的 disposed 分支关闭。
        return;
      }
      ws?.close();
    };
  }, [token])

  return null
}

export default WebSocketManager;
