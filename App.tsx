
import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Clients } from './components/Clients';
import { Payments } from './components/Payments';
import { Profile } from './components/Profile';
import { Auth } from './components/Auth';
import { Client, Payment, User, AppState, ActivityLog, Case } from './types';
import { auth, db } from './firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, setDoc, getDoc } from 'firebase/firestore';
import * as firebaseAuth from 'firebase/auth';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'dashboard' | 'clients' | 'payments' | 'profile'>('dashboard');
  
  const [state, setState] = useState<AppState>({
    clients: [],
    cases: [],
    payments: [],
    currentUser: null,
    activityLogs: []
  });

  const logActivity = async (action: ActivityLog['action'], entity: ActivityLog['entity'], description: string, uid: string) => {
    try {
      const newLog: Omit<ActivityLog, 'id'> = {
        userId: uid,
        action,
        entity,
        description,
        timestamp: new Date().toISOString()
      };
      // Optimistic log add (optional, kept simple here)
      const docRef = await addDoc(collection(db, "audit_logs"), newLog);
      
      setState(prev => ({
        ...prev,
        activityLogs: [{ ...newLog, id: docRef.id } as ActivityLog, ...prev.activityLogs]
      }));
    } catch (error: any) {
      console.error("Error al registrar auditoría:", error);
    }
  };

  const loadUserData = async (uid: string) => {
    console.log("Cargando datos del estudio para usuario:", uid);
    const newState: Partial<AppState> = {};
    
    try {
      // Cargar Clientes (Solo del usuario)
      try {
        const qClients = query(collection(db, "clients"), where("userId", "==", uid));
        const querySnapshotClients = await getDocs(qClients);
        newState.clients = querySnapshotClients.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client));
      } catch (e: any) {
        console.error("Error cargando Clientes:", e.code, e.message);
        throw e; // Relanzar para capturar en el catch principal si falla este crítico
      }

      // Cargar Casos (Solo del usuario)
      try {
        const qCases = query(collection(db, "cases"), where("userId", "==", uid));
        const querySnapshotCases = await getDocs(qCases);
        newState.cases = querySnapshotCases.docs.map(doc => ({ id: doc.id, ...doc.data() } as Case));
      } catch (e: any) {
        console.error("Error cargando Casos:", e.code, e.message);
        newState.cases = [];
      }

      // Cargar Pagos (Solo del usuario)
      try {
        const qPayments = query(collection(db, "payments"), where("userId", "==", uid));
        const querySnapshotPayments = await getDocs(qPayments);
        const loadedPayments = querySnapshotPayments.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment));
        loadedPayments.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        newState.payments = loadedPayments;
      } catch (e: any) {
        console.error("Error cargando Pagos:", e.code, e.message);
        newState.payments = [];
      }

      // Cargar Logs (Solo del usuario)
      try {
        const qLogs = query(collection(db, "audit_logs"), where("userId", "==", uid));
        const querySnapshotLogs = await getDocs(qLogs);
        const loadedLogs = querySnapshotLogs.docs.map(doc => ({ id: doc.id, ...doc.data() } as ActivityLog));
        loadedLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        newState.activityLogs = loadedLogs;
      } catch (e: any) {
        console.warn("Error cargando Logs (no crítico):", e.code);
        newState.activityLogs = [];
      }

      setState(prev => ({
        ...prev,
        clients: newState.clients || [],
        cases: newState.cases || [],
        payments: newState.payments || [],
        activityLogs: newState.activityLogs || []
      }));

    } catch (error: any) {
      console.error("Error FATAL al cargar datos principales:", error);
      if (error.code === 'permission-denied') {
        alert("Error de permisos de seguridad. \n\nPosibles causas:\n1. Sesión expirada.\n2. Reglas de base de datos estrictas.\n3. Intento de acceso no autorizado.\n\nPor favor, cierre sesión e ingrese nuevamente.");
      } else {
        alert(`Error al cargar datos: ${error.message}`);
      }
    }
  };

  useEffect(() => {
    const unsubscribe = firebaseAuth.onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        let appUser: User = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email || 'Abogado',
          role: 'abogado',
          avatar: firebaseUser.photoURL || undefined
        };

        try {
          const userDocRef = doc(db, "users", firebaseUser.uid);
          const userDocSnap = await getDoc(userDocRef);
          if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            appUser = { ...appUser, ...data };
          }
        } catch (error) { 
          console.warn("Error loading user profile", error); 
        }

        setUser(appUser);
        setState(prev => ({ ...prev, currentUser: appUser }));
        loadUserData(firebaseUser.uid);
      } else {
        setUser(null);
        setState({ clients: [], cases: [], payments: [], currentUser: null, activityLogs: [] });
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => { await firebaseAuth.signOut(auth); };

  const handleClearCache = () => {
    if (window.confirm("¿Desea recargar el sistema?\n\nEsto actualizará todos los datos y solucionará posibles errores de visualización.")) {
      setLoading(true);
      window.location.reload();
    }
  };

  // --- CLIENTES ---
  const addClient = async (client: Client) => {
    if (!user) return;
    try {
      const docRef = await addDoc(collection(db, "clients"), { ...client, userId: user.id });
      const newClient = { ...client, id: docRef.id, userId: user.id };
      setState(prev => ({ ...prev, clients: [...prev.clients, newClient] }));
      logActivity('CREATE', 'CLIENT', `Creó cliente: ${client.lastName}`, user.id);
    } catch (error) { console.error(error); alert("Error al guardar cliente."); }
  };

  const updateClient = async (updatedClient: Client) => {
    if (!user) return;
    try {
      const clientRef = doc(db, "clients", updatedClient.id);
      const { id, ...dataToUpdate } = updatedClient;
      await updateDoc(clientRef, dataToUpdate);
      setState(prev => ({ ...prev, clients: prev.clients.map(c => c.id === updatedClient.id ? updatedClient : c) }));
      logActivity('UPDATE', 'CLIENT', `Modificó cliente: ${updatedClient.lastName}`, user.id);
    } catch (error) { console.error(error); alert("Error al actualizar."); }
  };

  const deleteClient = async (clientId: string) => {
    if (!user) { alert("Error: Sesión no válida"); return; }
    
    // 1. Guardar estado previo para revertir si falla
    const previousClients = state.clients;
    const clientName = state.clients.find(c => c.id === clientId)?.lastName || 'Cliente';

    // 2. Actualización Optimista (eliminar visualmente YA)
    setState(prev => ({ ...prev, clients: prev.clients.filter(c => c.id !== clientId) }));

    try {
      // 3. Operación en DB
      await deleteDoc(doc(db, "clients", clientId));
      logActivity('DELETE', 'CLIENT', `Eliminó cliente: ${clientName}`, user.id);
    } catch (error: any) { 
      console.error("Error deleting client:", error);
      // 4. Revertir cambios visuales si falla
      setState(prev => ({ ...prev, clients: previousClients }));
      alert(error.code === 'permission-denied' 
        ? "Permiso denegado: No tienes autorización para eliminar este cliente." 
        : "Ocurrió un error al eliminar el cliente. Se han restaurado los datos.");
    }
  };

  // --- CASOS (EXPEDIENTES) ---
  const addCase = async (newCase: Case) => {
    if (!user) return;
    try {
      const docRef = await addDoc(collection(db, "cases"), { ...newCase, userId: user.id });
      const createdCase = { ...newCase, id: docRef.id, userId: user.id };
      setState(prev => ({ ...prev, cases: [...prev.cases, createdCase] }));
      
      const client = state.clients.find(c => c.id === newCase.clientId);
      logActivity('CREATE', 'CASE', `Nueva causa para ${client?.lastName}: ${newCase.title}`, user.id);
    } catch (error) { console.error(error); alert("Error al crear causa."); }
  };

  const updateCase = async (updatedCase: Case) => {
    if (!user) return;
    try {
      const caseRef = doc(db, "cases", updatedCase.id);
      const { id, ...dataToUpdate } = updatedCase;
      await updateDoc(caseRef, dataToUpdate);
      setState(prev => ({ ...prev, cases: prev.cases.map(c => c.id === updatedCase.id ? updatedCase : c) }));
      logActivity('UPDATE', 'CASE', `Actualizó causa: ${updatedCase.title}`, user.id);
    } catch (error) { console.error(error); alert("Error al actualizar causa."); }
  };

  const deleteCase = async (caseId: string) => {
    if (!user) { alert("Error: Sesión no válida"); return; }

    const previousCases = state.cases;
    const caseTitle = state.cases.find(c => c.id === caseId)?.title || 'Causa';

    // Optimistic Update
    setState(prev => ({ ...prev, cases: prev.cases.filter(c => c.id !== caseId) }));

    try {
      await deleteDoc(doc(db, "cases", caseId));
      logActivity('DELETE', 'CASE', `Eliminó causa: ${caseTitle}`, user.id);
    } catch (error: any) { 
      console.error(error);
      setState(prev => ({ ...prev, cases: previousCases }));
      alert("Error al eliminar la causa. Verifique su conexión o permisos."); 
    }
  };

  // --- PAGOS ---
  const addPayment = async (payment: Payment) => {
    if (!user) return;
    try {
      const docRef = await addDoc(collection(db, "payments"), { ...payment, userId: user.id });
      const newPayment = { ...payment, id: docRef.id, userId: user.id };
      setState(prev => ({ ...prev, payments: [newPayment, ...prev.payments] }));
      logActivity('CREATE', 'PAYMENT', `Cobro registrado: $${payment.amount}`, user.id);
    } catch (error) { console.error(error); alert("Error al guardar cobro."); }
  };

  const updatePayment = async (updatedPayment: Payment) => {
    if (!user) return;
    try {
      const paymentRef = doc(db, "payments", updatedPayment.id);
      const { id, ...dataToUpdate } = updatedPayment;
      await updateDoc(paymentRef, dataToUpdate);
      setState(prev => ({ ...prev, payments: prev.payments.map(p => p.id === updatedPayment.id ? updatedPayment : p) }));
      logActivity('UPDATE', 'PAYMENT', `Modificó cobro: $${updatedPayment.amount}`, user.id);
    } catch (error) { console.error(error); alert("Error al actualizar cobro."); }
  };

  const deletePayment = async (paymentId: string) => {
    if (!user) { alert("Error: Sesión no válida"); return; }

    const previousPayments = state.payments;

    // Optimistic Update
    setState(prev => ({ ...prev, payments: prev.payments.filter(p => p.id !== paymentId) }));

    try {
      await deleteDoc(doc(db, "payments", paymentId));
      logActivity('DELETE', 'PAYMENT', `Eliminó un cobro`, user.id);
    } catch (error: any) { 
      console.error(error); 
      setState(prev => ({ ...prev, payments: previousPayments }));
      alert("Error al eliminar el cobro. Verifique permisos o conexión."); 
    }
  };

  const updateUser = async (updatedUser: User) => {
    if (!user) return;
    try {
      if (auth.currentUser) {
        const profileUpdates: any = { displayName: updatedUser.name };
        if (!updatedUser.avatar || updatedUser.avatar.length < 2000) {
          profileUpdates.photoURL = updatedUser.avatar || null;
        }
        await firebaseAuth.updateProfile(auth.currentUser, profileUpdates);
      }
      await setDoc(doc(db, "users", user.id), {
        name: updatedUser.name,
        role: updatedUser.role,
        avatar: updatedUser.avatar || null
      }, { merge: true });
      setUser(updatedUser);
      setState(prev => ({ ...prev, currentUser: updatedUser }));
      logActivity('UPDATE', 'PROFILE', 'Perfil actualizado', user.id);
    } catch (error) { console.error(error); alert("Error al actualizar perfil."); }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Cargando...</div>;
  if (!user) return <Auth onLogin={() => {}} />;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar 
        currentView={view} 
        setView={setView} 
        user={state.currentUser} 
        onLogout={handleLogout} 
        onClearCache={handleClearCache}
      />
      <main className="flex-1 lg:ml-64 p-4 md:p-8">
        <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              {view === 'dashboard' ? 'Panel Principal' : 
               view === 'clients' ? 'Gestión de Clientes' : 
               view === 'payments' ? 'Control de Cobros' : 'Mi Perfil'}
            </h1>
            <p className="text-slate-500">Estudio Divoy-Altamirano | {user.name}</p>
          </div>
          <div className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 px-4 py-2 rounded-lg border border-emerald-100 font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Nube Activa
          </div>
        </header>

        {view === 'dashboard' && <Dashboard state={state} />}
        {view === 'clients' && (
          <Clients 
            clients={state.clients} 
            cases={state.cases}
            payments={state.payments}
            onAddClient={addClient} 
            onUpdateClient={updateClient} 
            onDeleteClient={deleteClient}
            onAddCase={addCase}
            onUpdateCase={updateCase}
            onDeleteCase={deleteCase}
          />
        )}
        {view === 'payments' && (
          <Payments 
            payments={state.payments} 
            clients={state.clients} 
            cases={state.cases}
            onAddPayment={addPayment} 
            onUpdatePayment={updatePayment}
            onDeletePayment={deletePayment}
          />
        )}
        {view === 'profile' && <Profile user={state.currentUser} onUpdate={updateUser} activityLogs={state.activityLogs} />}
      </main>
    </div>
  );
};

export default App;
