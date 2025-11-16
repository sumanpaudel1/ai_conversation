
export enum ConnectionState {
  IDLE,
  CONNECTING,
  CONNECTED,
  DISCONNECTED,
  ERROR,
}

export interface Source {
  uri: string;
  title: string;
}

export interface TranscriptEntry {
  author: 'user' | 'model';
  text: string;
  sources?: Source[];
}
