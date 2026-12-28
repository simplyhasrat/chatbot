export interface Passage {
  id: string;
  text: string;
  location: string;
  page?: number;
  start?: number;
  end?: number;
  speaker?: string;
  section?: string;
  embedding?: number[];
  embeddingModel?: string;
}
export interface SourceDocument {
  id: string;
  name: string;
  format: string;
  size: number;
  addedAt: number;
  passages: Passage[];
  sample?: boolean;
  unreadable?: string[];
}
export interface Citation {
  documentId: string;
  name: string;
  location: string;
  text: string;
  passageId: string;
}
export interface Turn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: Citation[];
  mode?: 'generated' | 'extractive';
}
export interface Chat {
  id: string;
  title: string;
  updatedAt: number;
  turns: Turn[];
}
