import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Clients } from './components/Clients';
import { Payments } from './components/Payments';
import { Profile } from './components/Profile';
import { UserManagement } from './components/UserManagement'; // Importar nuevo componente
import { Auth } from './components/Auth';
import { Client, Payment, User, AppState, ActivityLog, Case } from './types';
import { auth, db } from './firebase';
// FIX: Use named imports from firebase/auth
import { onAuthStateChanged, signOut, updateProfile } from 'firebase/auth';
import { 
  collection, query, where, onSnapshot, 
  addDoc, updateDoc, deleteDoc, doc, 
  writeBatch, getDocs, getDoc, setDoc, deleteField 
} from 'firebase/firestore';

// Lista blanca de correos autorizados para gestión de permisos
const SUPER_ADMINS = ['matirossetto@msn.com', 'micheldivoym@gmail.com'];

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'dashboard' | 'clients' | 'payments' | 'profile' | 'users'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const [state, setState] = useState<AppState>({
    clients: [],
    cases: [],
    payments: [],
    currentUser: null,
    allUsers: [], // Inicializar lista de usuarios
    activityLogs: []
  });

  // Check case-insensitive
  const isSuperAdmin = user?.email 
    ? SUPER_ADMINS.some(adminEmail => adminEmail.toLowerCase() === user.email?.toLowerCase())
    : false;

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
        // CAMBIO: Rol por defecto 'secretaria' para limitar acceso a nuevos usuarios
        let userData: User = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuario',
          role: 'secretaria', 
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
              role: data.role || userData.role, // Si ya tiene rol en BD, se respeta
              avatar: data.avatar || userData.avatar
            };
            // AUTO-REPARACIÓN: Si el usuario existe pero no tiene email en Firestore, lo guardamos ahora.
            // Esto asegura que aparezca en la lista de usuarios del Admin.
            if (!data.email && firebaseUser.email) {
                await setDoc(userDocRef, { email: firebaseUser.email }, { merge: true });
            }
          } else {
             // Si el usuario no existe en Firestore (ej: primer login), crearlo
             await setDoc(userDocRef, cleanData(userData));
          }
        } catch (e) {
          console.error("Error cargando perfil extendido:", e);
        }

        setUser(userData);
        setState(prev => ({ ...prev, currentUser: userData }));

        // RESTRICCIÓN DE VISTA SEGÚN ROL
        // Si es secretaria, no puede ver el dashboard. Redirigir a clientes.
        if (userData.role === 'secretaria') {
            setView('clients');
        } else {
            // Si es admin/abogado, mantiene la vista actual o va al dashboard por defecto
            setView(current => current === 'users' ? 'dashboard' : current); 
        }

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
      setState({ clients: [], cases: [], payments: [], currentUser: null, allUsers: [], activityLogs: [] });
      return;
    }

    // Consultas GLOBALES (Todos ven todo)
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

    // SUSCRIPCIÓN ESPECIAL: USUARIOS (Solo para Super Admins)
    let unsubUsers = () => {};
    // Verificar isSuperAdmin calculado anteriormente
    if (isSuperAdmin) {
       const qUsers = query(collection(db, "users"));
       unsubUsers = onSnapshot(qUsers, 
        (snapshot) => {
          let usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
          
          // FILTRO ROBUSTO: Mostrar solo usuarios con email válido
          // Esto elimina duplicados antiguos o usuarios mal formados
          usersData = usersData.filter(u => u.email && u.email.includes('@'));

          // Ordenar: primero el usuario actual
          usersData.sort((a, b) => {
             if (a.id === user.id) return -1;
             if (b.id === user.id) return 1;
             return a.name.localeCompare(b.name);
          });
          setState(prev => ({ ...prev, allUsers: usersData }));
        },
        (error) => {
          console.error("Error fetching users collection:", error);
          // Si falla por permisos, evitamos crashear la app
          if (error.code === 'permission-denied') {
             console.warn("Acceso denegado a la lista de usuarios. Verifica los permisos de super admin.");
          }
        }
       );
    }

    return () => {
      unsubClients();
      unsubCases();
      unsubPayments();
      unsubLogs();
      unsubUsers();
    };
  }, [user?.id, user?.email, isSuperAdmin]); // Re-ejecutar si cambia el usuario o el estado de admin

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
        // No actualizamos el rol desde el perfil personal para evitar escalada de privilegios
        // role: updatedUser.role, 
        avatar: updatedUser.avatar || null,
        email: updatedUser.email
      }), { merge: true });

      // 3. Actualizar estado local inmediatamente
      setUser(prev => prev ? ({ ...prev, name: updatedUser.name, avatar: updatedUser.avatar }) : null);
      
      logActivity('UPDATE', 'PROFILE', 'Actualizó su perfil');
    } catch (e) {
      console.error(e);
      alert("Error al guardar el perfil. Intenta nuevamente.");
    }
  };

  // --- LOGICA DE ACTUALIZACIÓN DE ROLES (Super Admin) ---
  const handleUpdateRole = async (targetUserId: string, newRole: User['role']) => {
    if (!isSuperAdmin) {
      alert("No tienes permisos para realizar esta acción.");
      return;
    }
    try {
      const userRef = doc(db, "users", targetUserId);
      await updateDoc(userRef, { role: newRole });
      
      // Encontrar nombre para el log
      const targetUser = state.allUsers.find(u => u.id === targetUserId);
      logActivity('UPDATE', 'USER_ROLE', `Cambió rol de ${targetUser?.name || targetUserId} a ${newRole}`);
      alert("Permisos actualizados correctamente.");
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  // --- LOGICA DE ELIMINACIÓN DE USUARIOS (Super Admin) ---
  const handleDeleteUser = async (targetUserId: string) => {
    if (!isSuperAdmin) {
      alert("No tienes permisos para eliminar usuarios.");
      return;
    }
    try {
      const userRef = doc(db, "users", targetUserId);
      await deleteDoc(userRef);
      
      // Encontrar nombre para el log
      const targetUser = state.allUsers.find(u => u.id === targetUserId);
      logActivity('DELETE', 'USER_ROLE', `Eliminó usuario de la lista: ${targetUser?.name || targetUserId}`);
    } catch (e) {
      console.error(e);
      alert("Error al eliminar usuario.");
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
      // Si se borró la cotización, quitarla también de la base
      await updateDoc(payRef, {
        ...cleanData(data),
        ...(data.exchangeRate === undefined ? { exchangeRate: deleteField() } : {})
      });
      logActivity('UPDATE', 'PAYMENT', `Modificó cobro: ${p.concept}`);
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
        isSuperAdmin={isSuperAdmin}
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

        <div className="p-4 md:p-8 max-w-7xl mx-auto">
          <header className="hidden lg:flex mb-8 flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                {view === 'dashboard' ? 'Panel Principal' : 
                 view === 'clients' ? 'Clientes' : 
                 view === 'payments' ? 'Honorarios' : 
                 view === 'users' ? 'Equipo y Permisos' : 'Perfil'}
              </h1>
              <p className="text-slate-500">Estudio Jurídico | {user.name}</p>
            </div>
          </header>

          {/* Mobile Title for context */}
          <div className="lg:hidden mb-6">
             <h2 className="text-xl font-bold text-slate-800">
                {view === 'dashboard' ? 'Panel Principal' : 
                 view === 'clients' ? 'Clientes' : 
                 view === 'payments' ? 'Honorarios' : 
                 view === 'users' ? 'Equipo y Permisos' : 'Perfil'}
             </h2>
          </div>

          {view === 'dashboard' && <Dashboard state={state} />}
          {view === 'clients' && (
            <Clients 
              clients={state.clients} cases={state.cases} payments={state.payments}
              onAddClient={addClient} onUpdateClient={updateClient} onDeleteClient={deleteClient}
              onAddCase={addCase} onUpdateCase={updateCase} onDeleteCase={deleteCase}
              onAddPayment={addPayment} onUpdatePayment={updatePayment} onDeletePayment={deletePayment}
            />
          )}
          {view === 'payments' && (
            <Payments 
              payments={state.payments} clients={state.clients} cases={state.cases}
              onAddPayment={addPayment} onUpdatePayment={updatePayment} onDeletePayment={deletePayment}
            />
          )}
          {view === 'users' && isSuperAdmin && (
            <UserManagement 
              currentUser={state.currentUser}
              allUsers={state.allUsers}
              onUpdateRole={handleUpdateRole}
              onDeleteUser={handleDeleteUser}
            />
          )}
          {view === 'profile' && <Profile user={state.currentUser} onUpdate={updateUser} activityLogs={state.activityLogs} />}
        </div>
      </main>
    </div>
  );
};

export default App;