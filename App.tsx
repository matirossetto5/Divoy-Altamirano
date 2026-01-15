import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Clients } from './components/Clients';
import { Payments } from './components/Payments';
import { Profile } from './components/Profile';
import { Auth } from './components/Auth';
import { Client, Payment, User, AppState, ActivityLog, Case } from './types';
import { auth, db } from './firebase';
// FIX: Use named imports from firebase/auth
import { onAuthStateChanged, signOut, updateProfile } from 'firebase/auth';
import { 
  collection, query, where, onSnapshot, 
  addDoc, updateDoc, deleteDoc, doc, 
  writeBatch, getDocs, getDoc, setDoc 
} from 'firebase/firestore';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'dashboard' | 'clients' | 'payments' | 'profile'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const [state, setState] = useState<AppState>({
    clients: [],
    cases: [],
    payments: [],
    currentUser: null,
    activityLogs: []
  });

  // Helper para limpiar undefined (Firestore no acepta undefined)
  const cleanData = (data: any) => {
    return Object.entries(data).reduce((acc, [key, value]) => {
      if (value !== undefined) {
        acc[key] = value;
      }
      return acc;
    }, {} as any);
  };

  // 1. Manejo de Sesión y Carga de Perfil Completo
  useEffect(() => {
    console.log("App mounted, checking auth...");
    // FIX: Use named function onAuthStateChanged
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("Auth state changed:", firebaseUser?.uid);
      if (firebaseUser) {
        // Datos básicos desde Auth
        let userData: User = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: 'abogado', 
          email: firebaseUser.email || '',
          avatar: firebaseUser.photoURL || undefined
        };

        // Intentar obtener datos extendidos (Rol, Avatar HD) desde Firestore
        try {
          const userDocRef = doc(db, "users", firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const data = userDoc.data();
            userData = {
              ...userData,
              name: data.name || userData.name,
              role: data.role || userData.role,
              avatar: data.avatar || userData.avatar
            };
          }
        } catch (e) {
          console.error("Error cargando perfil extendido:", e);
        }

        setUser(userData);
        setState(prev => ({ ...prev, currentUser: userData }));
      } else {
        setUser(null);
        setState(prev => ({ ...prev, currentUser: null }));
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Suscripción a Datos (Solo si hay usuario logueado)
  useEffect(() => {
    if (!user) {
      setState({ clients: [], cases: [], payments: [], currentUser: null, activityLogs: [] });
      return;
    }

    // Consultas GLOBALES (Todos ven todo)
    // Se han removido los filtros where("userId", "==", user.id) para compartir información
    const qClients = query(collection(db, "clients"));
    const qCases = query(collection(db, "cases"));
    const qPayments = query(collection(db, "payments"));
    const qLogs = query(collection(db, "audit_logs"));

    const unsubClients = onSnapshot(qClients, (snapshot) => {
      const clientsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client));
      setState(prev => ({ ...prev, clients: clientsData }));
    });

    const unsubCases = onSnapshot(qCases, (snapshot) => {
      const casesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Case));
      setState(prev => ({ ...prev, cases: casesData }));
    });

    const unsubPayments = onSnapshot(qPayments, (snapshot) => {
      const paymentsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment));
      paymentsData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setState(prev => ({ ...prev, payments: paymentsData }));
    });

    const unsubLogs = onSnapshot(qLogs, (snapshot) => {
      const logsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ActivityLog));
      logsData.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setState(prev => ({ ...prev, activityLogs: logsData }));
    });

    return () => {
      unsubClients();
      unsubCases();
      unsubPayments();
      unsubLogs();
    };
  }, [user?.id]);

  // Helpers para Firestore
  const logActivity = async (action: ActivityLog['action'], entity: ActivityLog['entity'], description: string) => {
    if (!user) return;
    try {
      await addDoc(collection(db, "audit_logs"), {
        userId: user.id,
        action,
        entity,
        description,
        timestamp: new Date().toISOString()
      });
    } catch (e) { console.error("Error logging activity", e); }
  };

  const handleLogout = async () => {
    // FIX: Use named function signOut
    await signOut(auth);
  };

  // --- LOGICA DE ACTUALIZACIÓN DE PERFIL ---
  const updateUser = async (updatedUser: User) => {
    if (!auth.currentUser) return;
    try {
      // 1. Actualizar Auth Profile (Nombre)
      // FIX: Use named function updateProfile
      await updateProfile(auth.currentUser, {
        displayName: updatedUser.name
      });

      // 2. Guardar datos persistentes en Firestore (Rol, Avatar base64, Email)
      // Usamos setDoc con merge para crear o actualizar
      const userRef = doc(db, "users", updatedUser.id);
      await setDoc(userRef, cleanData({
        name: updatedUser.name,
        role: updatedUser.role,
        avatar: updatedUser.avatar || null,
        email: updatedUser.email
      }), { merge: true });

      // 3. Actualizar estado local inmediatamente
      setUser(updatedUser);
      setState(prev => ({ ...prev, currentUser: updatedUser }));
      
      logActivity('UPDATE', 'PROFILE', 'Actualizó su perfil');
    } catch (e) {
      console.error(e);
      alert("Error al guardar el perfil. Intenta nuevamente.");
    }
  };

  // --- RESTO DE FUNCIONES (Clientes, Causas, Pagos) ---
  const addClient = async (client: Client) => {
    if (!user) return;
    const { id, ...data } = client;
    try {
      // Se mantiene el userId para saber quién lo creó, aunque todos puedan verlo
      await addDoc(collection(db, "clients"), cleanData({ ...data, userId: user.id }));
      logActivity('CREATE', 'CLIENT', `Cliente: ${client.lastName}`);
    } catch (e) { 
      console.error(e); 
      alert("Error al guardar cliente. Verifique su conexión."); 
    }
  };

  const updateClient = async (client: Client) => {
    if (!user) return;
    try {
      const clientRef = doc(db, "clients", client.id);
      const { id, ...data } = client;
      await updateDoc(clientRef, cleanData(data));
      logActivity('UPDATE', 'CLIENT', `Actualizó: ${client.lastName}`);
    } catch (e) { 
      console.error(e); 
      alert("Error al actualizar cliente."); 
    }
  };

  const deleteClient = async (clientId: string) => {
    if (!user) return;
    const clientName = state.clients.find(c => c.id === clientId)?.lastName || '';
    try {
      const batch = writeBatch(db);
      const clientRef = doc(db, "clients", clientId);
      batch.delete(clientRef);

      const qCases = query(collection(db, "cases"), where("clientId", "==", clientId));
      const casesSnap = await getDocs(qCases);
      casesSnap.forEach((doc) => batch.delete(doc.ref));

      const qPayments = query(collection(db, "payments"), where("clientId", "==", clientId));
      const paymentsSnap = await getDocs(qPayments);
      paymentsSnap.forEach((doc) => batch.delete(doc.ref));

      await batch.commit();
      logActivity('DELETE', 'CLIENT', `Eliminó cliente y datos: ${clientName}`);
    } catch (e) { 
      console.error(e); 
      alert("Error al eliminar cliente y sus datos."); 
    }
  };

  const addCase = async (newCase: Case) => {
    if (!user) return;
    const { id, ...data } = newCase;
    try {
      await addDoc(collection(db, "cases"), cleanData({ ...data, userId: user.id }));
    } catch (e) { 
      console.error(e); 
      alert("Error al guardar causa.");
    }
  };

  const updateCase = async (c: Case) => {
    if (!user) return;
    try {
      const caseRef = doc(db, "cases", c.id);
      const { id, ...data } = c;
      await updateDoc(caseRef, cleanData(data));
    } catch (e) { 
      console.error(e);
      alert("Error al actualizar causa.");
    }
  };

  const deleteCase = async (caseId: string) => {
    if (!user) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, "cases", caseId));
      const qPayments = query(collection(db, "payments"), where("caseId", "==", caseId));
      const paySnap = await getDocs(qPayments);
      paySnap.forEach(d => batch.delete(d.ref));
      await batch.commit();
    } catch (e) { 
      console.error(e); 
      alert("Error al eliminar causa.");
    }
  };

  const addPayment = async (p: Payment) => {
    if (!user) return;
    const { id, ...data } = p;
    try {
      await addDoc(collection(db, "payments"), cleanData({ ...data, userId: user.id }));
      logActivity('CREATE', 'PAYMENT', `Cobro: ${p.concept}`);
    } catch (e) { 
      console.error(e); 
      alert("Error al guardar cobro: " + (e as Error).message);
    }
  };

  const updatePayment = async (p: Payment) => {
    if (!user) return;
    try {
      const payRef = doc(db, "payments", p.id);
      const { id, ...data } = p;
      await updateDoc(payRef, cleanData(data));
    } catch (e) { 
      console.error(e);
      alert("Error al actualizar cobro.");
    }
  };

  const deletePayment = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, "payments", id));
      logActivity('DELETE', 'PAYMENT', 'Eliminó registro de cobro');
    } catch (e) { 
      console.error(e); 
      alert("Error al eliminar cobro.");
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50">Cargando sistema...</div>;

  if (!user) return <Auth onLogin={() => {}} />;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar 
        currentView={view} 
        setView={setView} 
        user={state.currentUser} 
        onLogout={handleLogout} 
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />
      
      <main className="flex-1 lg:ml-64 w-full">
        {/* Mobile Header */}
        <div className="lg:hidden bg-white border-b border-slate-200 p-4 sticky top-0 z-30 flex items-center justify-between">
           <div className="flex items-center gap-3">
             <button 
               onClick={() => setMobileMenuOpen(true)}
               className="p-2 -ml-2 text-slate-600 hover:bg-slate-50 rounded-lg"
             >
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
             </button>
             <h1 className="font-bold text-lg text-slate-800 truncate">Divoy-Altamirano</h1>
           </div>
           <div className="w-8 h-8 rounded-full bg-estudio-primary text-white flex items-center justify-center text-xs font-bold">
              {user.name.charAt(0)}
           </div>
        </div>

        <div className="p-4 md:p-8">
          <header className="hidden lg:flex mb-8 flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                {view === 'dashboard' ? 'Panel Principal' : view === 'clients' ? 'Clientes' : view === 'payments' ? 'Cobros' : 'Perfil'}
              </h1>
              <p className="text-slate-500">Estudio Jurídico | {user.name}</p>
            </div>
          </header>

          {/* Mobile Title for context */}
          <div className="lg:hidden mb-6">
             <h2 className="text-xl font-bold text-slate-800">
                {view === 'dashboard' ? 'Panel Principal' : view === 'clients' ? 'Clientes' : view === 'payments' ? 'Cobros' : 'Perfil'}
             </h2>
          </div>

          {view === 'dashboard' && <Dashboard state={state} />}
          {view === 'clients' && (
            <Clients 
              clients={state.clients} cases={state.cases} payments={state.payments}
              onAddClient={addClient} onUpdateClient={updateClient} onDeleteClient={deleteClient}
              onAddCase={addCase} onUpdateCase={updateCase} onDeleteCase={deleteCase}
            />
          )}
          {view === 'payments' && (
            <Payments 
              payments={state.payments} clients={state.clients} cases={state.cases}
              onAddPayment={addPayment} onUpdatePayment={updatePayment} onDeletePayment={deletePayment}
            />
          )}
          {view === 'profile' && <Profile user={state.currentUser} onUpdate={updateUser} activityLogs={state.activityLogs} />}
        </div>
      </main>
    </div>
  );
};

export default App;