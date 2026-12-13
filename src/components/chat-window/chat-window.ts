import { Component, ElementRef, ViewChild, effect, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ChatService } from '../../services/chat';

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './chat-window.html',
  styleUrl: './chat-window.css'
})
export class ChatWindowComponent {
  chatService = inject(ChatService);

  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;

  private isNearBottom = true;
  private previousMessageCount = 0;
  private lastProcessedMessageId: string | null = null;
  private isInitialLoad = true;

  constructor() {
    effect(() => {
      const messages = this.chatService.messages();
      if (messages.length === 0) {
        return;
      }

      const currentCount = messages.length;
      const lastMessage = messages[currentCount - 1];
      const countIncreased = currentCount > this.previousMessageCount;
      const lastMessageChanged =
        lastMessage.id !== this.lastProcessedMessageId;

      if (!countIncreased && !lastMessageChanged) {
        this.previousMessageCount = currentCount;
        return;
      }

      const currentUserId = this.chatService.currentUser()?.id ?? null;
      const isOwnMessage =
        currentUserId !== null && lastMessage.senderId === currentUserId;
      const shouldScroll =
        this.isInitialLoad || this.isNearBottom || isOwnMessage;

      this.previousMessageCount = currentCount;
      this.lastProcessedMessageId = lastMessage.id;

      if (shouldScroll) {
        const behavior: ScrollBehavior = this.isInitialLoad ? 'auto' : 'smooth';
        this.isInitialLoad = false;

        queueMicrotask(() => this.scrollToBottom(behavior));
      }
    });
  }

  isMine(senderId: string): boolean {
    return senderId === this.chatService.currentUser()?.id;
  }

  onMessagesScroll(): void {
    const el = this.messagesContainer?.nativeElement;
    if (!el) {
      return;
    }

    const thresholdPx = 120;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;

    this.isNearBottom = distanceFromBottom <= thresholdPx;
  }

  private scrollToBottom(behavior: ScrollBehavior = 'smooth'): void {
    const el = this.messagesContainer?.nativeElement;
    if (!el) {
      return;
    }

    if (typeof el.scrollTo === 'function') {
      el.scrollTo({
        top: el.scrollHeight,
        behavior,
      });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }
}