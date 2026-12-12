import { Component, inject } from '@angular/core';
import { ChatService } from '../../services/chat';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class SidebarComponent {
  chatService = inject(ChatService);
}