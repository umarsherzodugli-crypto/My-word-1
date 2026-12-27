import type {
  ClientToServerMessage,
  KnifeSkinId,
  MapId,
  MpMode,
  OutfitId,
  RemotePlayerSnapshot,
  ServerCrateSnapshot,
  ServerToClientMessage,
  ServerTraderSnapshot,
  ServerZombieSnapshot,
  SkinId,
  WeaponId,
} from '../shared/mpProtocol';

export interface MultiplayerCallbacks {
  onStatusChange: (status: 'connecting' | 'connected' | 'reconnecting') => void;
  onWelcome: (msg: Extract<ServerToClientMessage, { type: 'welcome' }>) => void;
  onWorldState: (
    players: RemotePlayerSnapshot[],
    zombies: ServerZombieSnapshot[],
    trader: ServerTraderSnapshot,
    crates: ServerCrateSnapshot[],
  ) => void;
  onFxShot: (msg: Extract<ServerToClientMessage, { type: 'fx_shot' }>) => void;
  onFxGrenade: (msg: Extract<ServerToClientMessage, { type: 'fx_grenade' }>) => void;
  onPlayerDamaged: (msg: Extract<ServerToClientMessage, { type: 'player_damaged' }>) => void;
  onEconomySync: (msg: Extract<ServerToClientMessage, { type: 'economy_sync' }>) => void;
  onZombieKilled: (msg: Extract<ServerToClientMessage, { type: 'zombie_killed' }>) => void;
  onPlayerKilled?: (msg: Extract<ServerToClientMessage, { type: 'player_killed' }>) => void;
  onRoomFull?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private disposed = false;
  private reconnectTimer = 0;
  private roomId: string;
  private playerName: string;
  private mapId: MapId;
  private mpMode: MpMode;
  private callbacks: MultiplayerCallbacks;
  private pendingQueue: ClientToServerMessage[] = [];
  public playerId: string | null = null;
  public connected = false;

  constructor(
    roomId: string,
    playerName: string,
    mapId: MapId,
    mpMode: MpMode,
    callbacks: MultiplayerCallbacks,
  ) {
    this.roomId = roomId;
    this.playerName = playerName;
    this.mapId = mapId;
    this.mpMode = mpMode;
    this.callbacks = callbacks;
    this.connect();
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  private connect() {
    if (this.disposed) return;
    this.callbacks.onStatusChange(this.playerId ? 'reconnecting' : 'connecting');

    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      if (this.disposed) {
        ws.close();
        return;
      }
      this.connected = true;
      ws.send(
        JSON.stringify({
          type: 'join',
          roomId: this.roomId,
          name: this.playerName,
          mapId: this.mapId,
          mpMode: this.mpMode,
        } satisfies ClientToServerMessage),
      );

      while (this.pendingQueue.length > 0) {
        const queued = this.pendingQueue.shift()!;
        ws.send(JSON.stringify(queued));
      }
    };

    ws.onmessage = (ev) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'welcome':
          this.playerId = msg.playerId;
          this.callbacks.onStatusChange('connected');
          this.callbacks.onWelcome(msg);
          break;
        case 'room_full':
          this.callbacks.onRoomFull?.(msg.message);
          break;
        case 'world_state':
          this.callbacks.onWorldState(msg.players, msg.zombies, msg.trader, msg.crates);
          break;
        case 'fx_shot':
          this.callbacks.onFxShot(msg);
          break;
        case 'fx_grenade':
          this.callbacks.onFxGrenade(msg);
          break;
        case 'player_damaged':
          this.callbacks.onPlayerDamaged(msg);
          break;
        case 'economy_sync':
          this.callbacks.onEconomySync(msg);
          break;
        case 'zombie_killed':
          this.callbacks.onZombieKilled(msg);
          break;
        case 'player_killed':
          this.callbacks.onPlayerKilled?.(msg);
          break;
      }
    };

    ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      if (!this.disposed) {
        this.callbacks.onStatusChange('reconnecting');
        this.reconnectTimer = window.setTimeout(() => this.connect(), 1600);
      }
    };

    ws.onerror = () => {
      // onclose will handle reconnect
    };
  }

  public send(msg: ClientToServerMessage, queueIfOffline = false) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (queueIfOffline && this.pendingQueue.length < 32) {
      this.pendingQueue.push(msg);
    }
  }

  public sendPlayerState(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    weaponId: WeaponId,
    skinId: SkinId,
    outfitId: OutfitId,
    knifeSkinId: KnifeSkinId,
  ) {
    this.send({ type: 'state', x, y, z, yaw, pitch, weaponId, skinId, outfitId, knifeSkinId });
  }

  public switchRoom(
    nextRoomId: string,
    nextName: string,
    nextMapId?: MapId,
    nextMpMode?: MpMode,
  ) {
    this.roomId = nextRoomId;
    this.playerName = nextName;
    if (nextMapId) this.mapId = nextMapId;
    if (nextMpMode) this.mpMode = nextMpMode;
    this.playerId = null;
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
    this.connect();
  }

  public dispose() {
    this.disposed = true;
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }
}
