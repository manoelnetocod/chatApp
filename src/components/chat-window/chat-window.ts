import {
  Component,
  ElementRef,
  Injector,
  ViewChild,
  afterNextRender,
  effect,
  inject
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ChatService } from '../../services/chat';

type MessagePart =
  | { type: 'text'; content: string }
  | { type: 'code'; language: string; content: string };

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './chat-window.html',
  styleUrl: './chat-window.css'
})
export class ChatWindowComponent {
  chatService = inject(ChatService);
  private readonly injector = inject(Injector);

  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;

  private isNearBottom = true;
  private previousMessageCount = 0;
  private lastProcessedMessageId: string | null = null;
  private lastSelectedRecipientId: string | null = null;
  private isInitialLoad = true;

  constructor() {
    effect(() => {
      const selectedRecipientId =
        this.chatService.selectedRecipient()?.id ?? null;
      if (selectedRecipientId !== this.lastSelectedRecipientId) {
        this.lastSelectedRecipientId = selectedRecipientId;
        this.previousMessageCount = 0;
        this.lastProcessedMessageId = null;
        this.isNearBottom = true;
        this.isInitialLoad = true;
      }

      const messages = this.chatService.messages();
      const isLoading = this.chatService.isLoading();
      const isMessagesLoading = this.chatService.isMessagesLoading();
      if (messages.length === 0) {
        return;
      }

      if (this.isInitialLoad && (isLoading || isMessagesLoading)) {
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

        afterNextRender(() => this.scrollToBottom(behavior), {
          injector: this.injector
        });
      }
    });
  }

  isMine(senderId: string): boolean {
    return senderId === this.chatService.currentUser()?.id;
  }

  formatMessage(text: string): MessagePart[] {
    const parts: MessagePart[] = [];
    const codeBlockPattern =
      /```([a-zA-Z0-9_+#.-]*)(?:[ \t]*\r?\n|[ \t]+)?([\s\S]*?)(?:```|$)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = codeBlockPattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', content: text.slice(lastIndex, match.index) });
      }

      parts.push({
        type: 'code',
        language: match[1],
        content: match[2].replace(/\r?\n$/, ''),
      });
      lastIndex = codeBlockPattern.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push({ type: 'text', content: text.slice(lastIndex) });
    }

    return parts.length > 0 ? parts : [{ type: 'text', content: text }];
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

    if (behavior === 'auto') {
      el.scrollTop = el.scrollHeight;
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