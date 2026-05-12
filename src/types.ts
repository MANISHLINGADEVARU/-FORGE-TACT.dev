export type Role = 'user' | 'assistant';

export interface Message {
  id?: string;
  role: Role;
  content: string;
  timestamp: Date;
  ownerId: string;
  metadata?: any;
}

export type ArtifactType = 'code' | 'chart' | 'markdown' | 'ui';

export interface Artifact {
  id?: string;
  title: string;
  type: ArtifactType;
  content: string;
  version: number;
  projectId: string;
  ownerId: string;
  createdAt: Date;
}

export interface Project {
  id?: string;
  name: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PromptTemplate {
  id?: string;
  name: string;
  systemInstruction: string;
  ownerId: string;
  createdAt: Date;
}
