"use client";

const APP_ID = process.env.NEXT_PUBLIC_DERIV_APP_ID || 1089;
const WS_URL = `wss://ws.derivws.com/websockets/v3?app_id=${APP_ID}`;
const API_TOKEN = process.env.NEXT_PUBLIC_DERIV_API_TOKEN || 'jLcvdUQ4sYUtFxE';

export type TickData = {
  quote: number;
  symbol: string;
  epoch: number;
};

export class DerivClient {
  private ws: WebSocket | null = null;
  private subscribers: ((data: TickData) => void)[] = [];
  private historySubscribers: ((data: TickData[]) => void)[] = [];
  private currentSymbol: string = '1HZ10V';
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private lastHistory: TickData[] = [];
  private lastTick: TickData | null = null;

  connect(symbol: string = '1HZ10V') {
    const isNewSymbol = this.currentSymbol !== symbol;
    this.currentSymbol = symbol;

    // If WebSocket is already open, immediately switch or re-request history and live ticks
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (isNewSymbol) {
        this.switchSymbol(symbol);
      } else {
        console.log(`[Deriv] WebSocket already open. Subscribing to ${symbol}...`);
        this.subscribe(symbol);
      }
      return;
    }

    // If connecting, wait for onopen
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      console.log(`[Deriv] WebSocket is connecting. Will subscribe to ${symbol} on open.`);
      return;
    }

    // Otherwise, create a new connection
    this.initWebSocket(symbol);
  }

  private initWebSocket(symbol: string) {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    try {
      console.log(`[Deriv] Connecting to ${WS_URL}...`);
      this.ws = new WebSocket(WS_URL);

      this.ws.onopen = () => {
        console.log(`[Deriv] Connected to Deriv WebSocket! Subscribing to ${this.currentSymbol}...`);
        this.subscribe(this.currentSymbol);
        this.startPing();
      };

      this.ws.onmessage = (msg) => {
        try {
          const data = JSON.parse(msg.data);

          if (data.error) {
            console.error('[Deriv API Error]', data.error.code, data.error.message);
            return;
          }

          if (data.tick) {
            const tick: TickData = {
              quote: data.tick.quote,
              symbol: data.tick.symbol,
              epoch: data.tick.epoch,
            };
            this.lastTick = tick;
            this.subscribers.forEach((cb) => {
              try { cb(tick); } catch (e) { console.error('[Deriv Tick Callback Error]', e); }
            });
          }

          if (data.history && data.history.prices) {
            console.log(`[Deriv] Received history: ${data.history.prices.length} ticks for ${this.currentSymbol}`);
            const historyTicks: TickData[] = data.history.prices.map((price: number, i: number) => ({
              quote: price,
              symbol: this.currentSymbol,
              epoch: data.history.times ? data.history.times[i] : Date.now() / 1000,
            }));
            this.lastHistory = historyTicks;
            this.historySubscribers.forEach((cb) => {
              try { cb(historyTicks); } catch (e) { console.error('[Deriv History Callback Error]', e); }
            });
          }
        } catch (e) {
          console.error('[Deriv Parse Error]', e);
        }
      };

      this.ws.onerror = (err) => {
        console.error('[Deriv WebSocket Error]', err);
      };

      this.ws.onclose = (event) => {
        console.warn(`[Deriv] Disconnected from Deriv (code: ${event.code}, reason: ${event.reason || 'None'}). Reconnecting in 3s...`);
        this.stopPing();
        this.ws = null;
        this.reconnectTimeout = setTimeout(() => {
          this.connect(this.currentSymbol);
        }, 3000);
      };
    } catch (err) {
      console.error('[Deriv Connection Error]', err);
    }
  }

  private startPing() {
    this.stopPing();
    this.pingInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ ping: 1 }));
      }
    }, 25000);
  }

  private stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  public subscribe(symbol: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      // 1. Fetch 100 ticks for immediate percentage calculation
      this.ws.send(JSON.stringify({
        ticks_history: symbol,
        adjust_start_time: 1,
        count: 100,
        end: "latest",
        style: "ticks",
      }));

      // 2. Subscribe to real-time live tick stream
      this.ws.send(JSON.stringify({
        ticks: symbol,
        subscribe: 1,
      }));
    } catch (e) {
      console.error('[Deriv Subscribe Error]', e);
    }
  }

  switchSymbol(symbol: string) {
    const prevSymbol = this.currentSymbol;
    this.currentSymbol = symbol;
    this.lastHistory = [];
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      // Unsubscribe previous ticks stream before starting new symbol
      try {
        this.ws.send(JSON.stringify({ forget_all: "ticks" }));
      } catch (e) {
        console.error('[Deriv Switch Error]', e);
      }
      setTimeout(() => {
        this.subscribe(symbol);
      }, 100);
    } else {
      this.connect(symbol);
    }
  }

  getLastHistory(): TickData[] {
    return this.lastHistory;
  }

  getLastTick(): TickData | null {
    return this.lastTick;
  }

  onTick(callback: (data: TickData) => void) {
    this.subscribers.push(callback);
    if (this.lastTick) {
      try { callback(this.lastTick); } catch (e) { console.error(e); }
    }
    return () => {
      this.subscribers = this.subscribers.filter((cb) => cb !== callback);
    };
  }

  onHistory(callback: (data: TickData[]) => void) {
    this.historySubscribers.push(callback);
    if (this.lastHistory.length > 0) {
      try { callback(this.lastHistory); } catch (e) { console.error(e); }
    }
    return () => {
      this.historySubscribers = this.historySubscribers.filter((cb) => cb !== callback);
    };
  }
}

export const derivClient = new DerivClient();
