export interface User {
  id: string;
  name: string;
  avatarColor: string;
  isOnline: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: Date;
}

export interface SendMessagePayload {
  senderId: string;
  recipientId: string;
  text: string;
}

export interface AuthSession {
  isAuthenticated: true;
  user: User & { email: string };
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  user: User & { email: string };
}