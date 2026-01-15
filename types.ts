
export type Currency = 'ARS' | 'USD';

export interface Case {
  id: string;
  userId: string;
  clientId: string;
  title: string; // Carátula del expediente
  description?: string; // Detalles adicionales
  totalFees?: number; // Honorarios pactados para ESTA causa
  currency: Currency;
  status: 'ACTIVO' | 'CERRADO' | 'ARCHIVADO';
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
  // Campos obsoletos mantenidos opcionalmente para migración, pero ya no se usan en la UI principal
  caseInfo?: string; 
  totalFees?: number;
}

export interface Payment {
  id: string;
  userId?: string;
  clientId: string;
  caseId: string; // Nuevo: El pago pertenece a una causa específica
  amount: number;
  currency: Currency;
  exchangeRate?: number;
  date: string;
  concept: string;
  status: 'PAGADO' | 'PENDIENTE';
}

export interface ActivityLog {
  id: string;
  userId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN';
  entity: 'CLIENT' | 'PAYMENT' | 'PROFILE' | 'CASE';
  description: string;
  timestamp: string;
}

export interface User {
  id: string;
  name: string;
  role: 'admin' | 'abogado' | 'secretaria';
  avatar?: string;
  // Added optional email property to match usage in App.tsx
  email?: string;
}

export interface AppState {
  clients: Client[];
  cases: Case[]; // Nueva colección en el estado
  payments: Payment[];
  currentUser: User | null;
  activityLogs: ActivityLog[];
}