import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatService } from '../../services/chat';

@Component({
  selector: 'app-message-input',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './message-input.html',
  styleUrl: './message-input.css'
})
export class MessageInputComponent {
  chatService = inject(ChatService);
  draft = signal('');

  submit(): void {
    const content = this.draft();
    if (
      !content.trim() ||
      this.chatService.isSending() ||
      this.chatService.isWaitingForAssistantResponse()
    ) return;

    this.chatService.sendMessage(content);
    this.draft.set('');
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.submit();
    }
  }
}