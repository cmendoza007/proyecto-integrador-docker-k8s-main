import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

interface User {
  id?: number;
  nombre: string;
  email: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  title = 'Spring Boot API - Proyecto Integrador v1.2';
  users: User[] = [];
  loading = false;
  error: string | null = null;
  success: string | null = null;

  newUser: User = {
    nombre: '',
    email: ''
  };

  // API URL - Kong Gateway en :8000, redirige a Spring Boot :8080
  private apiUrl = 'http://localhost:8000/api/users';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.error = null;

    this.http.get<User[]>(this.apiUrl).subscribe({
      next: (data) => {
        this.users = data;
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Error al cargar usuarios: ' + err.message;
        this.loading = false;
      }
    });
  }

  createUser(): void {
    if (!this.newUser.nombre || !this.newUser.email) {
      this.error = 'Por favor completa todos los campos';
      return;
    }

    this.loading = true;
    this.error = null;
    this.success = null;

    this.http.post<User>(this.apiUrl, this.newUser).subscribe({
      next: (user) => {
        this.success = 'Usuario creado correctamente';
        this.users.push(user);
        this.newUser = { nombre: '', email: '' };
        this.loading = false;

        // Clear success message after 3 seconds
        setTimeout(() => this.success = null, 3000);
      },
      error: (err) => {
        this.error = 'Error al crear usuario: ' + (err.error?.error || err.message);
        this.loading = false;
      }
    });
  }

  deleteUser(id: number): void {
    if (!confirm('¿Estás seguro de eliminar este usuario?')) {
      return;
    }

    this.loading = true;
    this.error = null;
    this.success = null;

    this.http.delete(`${this.apiUrl}/${id}`).subscribe({
      next: () => {
        this.success = 'Usuario eliminado correctamente';
        this.users = this.users.filter(u => u.id !== id);
        this.loading = false;

        // Clear success message after 3 seconds
        setTimeout(() => this.success = null, 3000);
      },
      error: (err) => {
        this.error = 'Error al eliminar usuario: ' + err.message;
        this.loading = false;
      }
    });
  }

  clearMessages(): void {
    this.error = null;
    this.success = null;
  }
}
