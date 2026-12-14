import { Component, inject } from '@angular/core';
import { SidebarComponent } from '../components/sidebar/sidebar';
import { ChatWindowComponent } from '../components/chat-window/chat-window';
import { MessageInputComponent } from '../components/message-input/message-input';
import { AuthComponent } from '../components/auth/auth';
import { AuthService } from '../services/auth';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [SidebarComponent, ChatWindowComponent, MessageInputComponent, AuthComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  readonly authService = inject(AuthService);
}