
export type Currency = 'ARS' | 'USD';
export type Location = 'PICO' | 'BA';

export interface Case {
  id: string;
  userId: string;
  clientId: string;
  title: string; // Carátula del expediente
  description?: string; // Detalles adicionales
  totalFees?: number; // Honorarios pactados para ESTA causa
  currency: Currency;
  status: 'ACTIVO' | 'CERRADO' | 'ARCHIVADO';
  location?: Location; // Sede a la que pertenece la causa
  createdAt: string;
}

export interface Client {
  id: string;
  userId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  createdAt: string;
  // Campos obsoletos mantenidos opcionalmente para migración
  caseInfo?: string; 
  totalFees?: number;
}

export interface Payment {
  id: string;
  userId?: string;
  clientId: string;
  caseId: string;
  amount: number;
  currency: Currency;
  exchangeRate?: number;
  date: string;
  concept: string;
  location: Location; // Nuevo campo para diferenciar sedes
  status: 'PAGADO' | 'PENDIENTE';
}

export interface ActivityLog {
  id: string;
  userId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN';
  entity: 'CLIENT' | 'PAYMENT' | 'PROFILE' | 'CASE' | 'USER_ROLE';
  description: string;
  timestamp: string;
}

export interface User {
  id: string;
  name: string;
  role: 'admin' | 'abogado' | 'secretaria';
  avatar?: string;
  email?: string;
}

export interface AppState {
  clients: Client[];
  cases: Case[];
  payments: Payment[];
  currentUser: User | null;
  allUsers: User[]; // Lista de todos los usuarios para gestión de permisos
  activityLogs: ActivityLog[];
}