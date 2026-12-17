import { useUserStore } from '../stores/userStore';

const API_BASE = process.env.NODE_ENV === 'development' ? '/api' : import.meta.env.VITE_API_URL;

/**
 * Subscribe to the progress stream of one /ai/chat request (SSE over fetch,
 * so the Bearer token can be sent; EventSource cannot set headers).
 *
 * onEvent receives the parsed JSON events: state / progress / done / error.
 * Returns { close, finished }: finished resolves when the server ends the
 * stream (after done / error) or the connection drops; it never rejects.
 */
export function openProgressStream(clientMessageId, onEvent) {
  const controller = new AbortController();
  const userStore = useUserStore();
  const finished = (async () => {
    try {
      const response = await fetch(`${API_BASE}/ai/chat/progress/${encodeURIComponent(clientMessageId)}`, {
        headers: {
          Accept: 'text/event-stream',
          ...(userStore.token ? { Authorization: `Bearer ${userStore.token}` } : {}),
        },
        credentials: 'include',
        signal: controller.signal,
      });
      if (!response.ok || !response.body) return { ok: false, reason: `HTTP ${response.status}` };
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let boundary;
        while ((boundary = buffer.indexOf('\n\n')) >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const data = frame.split('\n').filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
          if (!data) continue; // ": ping" heartbeat
          try {
            onEvent(JSON.parse(data));
          } catch (error) {
            console.warn('[AI Chat] Bad progress frame:', error);
          }
        }
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: error?.name === 'AbortError' ? 'closed' : String(error?.message || error) };
    }
  })();
  return { close: () => controller.abort(), finished };
}
