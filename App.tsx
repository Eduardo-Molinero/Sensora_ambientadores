import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Linking,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { changeOwnPassword, restoreUserRole, signInForRole, signOutUser } from './src/lib/auth';
import ClientAccountsSettings from './src/components/ClientAccountsSettings';
import PasswordInput from './src/components/PasswordInput';
import { loadCommercialAccounts, type CommercialAccount } from './src/lib/clientAccounts';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';
import {
  loadFragranceOrders,
  loadFragranceOrder,
  loadFragranceStock,
  markFragranceOrdersRead,
  deleteFragranceOrder,
  orderFragrances,
  addFragranceStock,
  type FragranceOrder,
  type FragranceStock,
} from './src/lib/fragrances';
import {
  createInstallation,
  loadInstallationClients,
  loadInstallations,
  type InstallationClient,
  type InstallationRecord,
} from './src/lib/installations';
import {
  createClientRequest,
  createAmbientadorRequest,
  deleteClientRequest,
  loadClientRequests,
  markClientRequestRead,
  updateClientRequestStatus,
  type ClientRequestRecord,
  type ClientRequestStatus,
} from './src/lib/clientRequests';

const roleOptions = [
  { key: 'administrador', label: 'Administrador', subtitle: 'Acceso completo a la empresa', icon: '👑' },
  { key: 'comercial', label: 'Comercial', subtitle: 'Tus clientes e instalaciones', icon: '📊' },
  { key: 'cliente', label: 'Cliente', subtitle: 'Tus instalaciones y solicitudes', icon: '🧴' },
] as const;

const adminMetrics = [
  { icon: '👥', value: '4', label: 'Clientes' },
  { icon: '📍', value: '5', label: 'Instalaciones' },
  { icon: '🧴', value: '1', label: 'Reposiciones vencidas' },
  { icon: '📨', value: '2', label: 'Solicitudes pendientes' },
];

const recentRequests = [
  { title: 'Adelantar reposición', subtitle: 'Hotel Alhambra Palace', status: 'PENDIENTE' },
  { title: 'Producto adicional', subtitle: 'Clínica Dental Genil', status: 'PENDIENTE' },
];

const pendingRequests = [
  {
    id: 'hotel-alhambra',
    client: 'HOTEL ALHAMBRA PALACE',
    status: 'PENDIENTE',
    title: 'Adelantar reposición',
    detail: 'Spa y wellness • 13 nov 2026',
    note: '"Evento de empresa el viernes."',
    actions: ['Rechazar', 'Aprobar'],
  },
  {
    id: 'clinica-genil',
    client: 'CLÍNICA DENTAL GENIL',
    status: 'PENDIENTE',
    title: '1 × Ambientador Automático Mini',
    detail: 'Sala de espera • 11 nov 2026',
    note: '"Nuevo aseo en planta alta."',
    actions: ['Rechazar', 'Aprobar'],
  },
  {
    id: 'gimnasio-nedava',
    client: 'GIMNASIO NEDAVA FIT',
    status: 'APROBADA',
    title: '4 × Recarga Spray Neutralizante',
    detail: 'Vestuarios • 05 nov 2026',
    note: '',
    actions: ['Marcar como completada'],
  },
];

const commercialClients = [
  { name: 'Hotel Alhambra Palace', area: 'Hotelería', installs: 5, nextVisit: '12 nov' },
  { name: 'Clínica Dental Genil', area: 'Salud', installs: 3, nextVisit: '15 nov' },
  { name: 'Gimnasio Nedava Fit', area: 'Fitness', installs: 4, nextVisit: '21 nov' },
  { name: 'Café La Plazuela', area: 'Hostelería', installs: 2, nextVisit: '23 nov' },
];

const clientInstallations = [
  { name: 'Recepción principal', type: 'Ambientador automático', scent: 'Naranja y vainilla', status: 'Activo' },
  { name: 'Sala de espera', type: 'Ambientador mini', scent: 'Eucalipto fresco', status: 'Revisión', },
  { name: 'Zona wellness', type: 'Ambientador de pared', scent: 'Aloe y jazmín', status: 'Activo' },
];

const clientRequests = [
  { id: 'client-request-1', title: 'Cambio de ambientador', subtitle: 'Recepción principal', date: 'Solicitado • 12 nov 2026', status: 'PENDIENTE' },
  { id: 'client-request-2', title: 'Ajuste de intensidad', subtitle: 'Sala de espera', date: 'Solicitado • 07 nov 2026', status: 'APROBADA' },
];

const commercialInstallationsByClient: Record<string, { name: string; scent: string; status: string }[]> = {
  'Hotel Alhambra Palace': [
    { name: 'Spa y wellness', scent: 'Aroma relajante', status: 'Activo' },
    { name: 'Recepción', scent: 'Naranja y vainilla', status: 'Revisión' },
  ],
  'Clínica Dental Genil': [
    { name: 'Sala de espera', scent: 'Eucalipto fresco', status: 'Activo' },
    { name: 'Consultorio 3', scent: 'Lino y cítrico', status: 'Activo' },
  ],
  'Gimnasio Nedava Fit': [
    { name: 'Zona cardio', scent: 'Energizante', status: 'Activo' },
    { name: 'Vestuarios', scent: 'Neutralizante', status: 'Pendiente' },
  ],
  'Café La Plazuela': [
    { name: 'Barra', scent: 'Café tostado', status: 'Activo' },
    { name: 'Terraza', scent: 'Jazmín', status: 'Revisión' },
  ],
};

const fragranceSamples = [
  { name: 'Coco', family: 'Tropical', icon: '🥥', note: 'Cremoso, cálido y suavemente dulce.', color: '#b98a53' },
  { name: 'Vainilla', family: 'Dulce', icon: '🌼', note: 'Aroma envolvente con fondo delicado.', color: '#d8b66d' },
  { name: 'Menta', family: 'Herbal', icon: '🌿', note: 'Fresco, verde y revitalizante.', color: '#6f9c79' },
  { name: 'Canela', family: 'Especiado', icon: '🪵', note: 'Cálido, especiado y confortable.', color: '#b66b4e' },
  { name: 'Melón', family: 'Frutal', icon: '🍈', note: 'Jugoso, ligero y de carácter veraniego.', color: '#8cab61' },
  { name: 'Chupa Chups', family: 'Caramelo', icon: '🍭', note: 'Dulce, alegre y afrutado.', color: '#d76c78' },
];

type Screen = 'landing' | 'administrador' | 'adminSolicitudes' | 'adminReposiciones' | 'configuracion' | 'catalogo' | 'comercial' | 'cliente' | 'pedidoAroma';
type UserRole = 'administrador' | 'comercial' | 'cliente';
const AUTH_ENABLED = true;

const roleLoginAccounts: Record<UserRole, { username: string; email: string }> = {
  administrador: { username: 'administrador', email: 'admin.pruebas@sensora.test' },
  comercial: { username: 'comercial', email: 'comercial.pruebas@sensora.test' },
  cliente: { username: 'cliente', email: 'cliente.pruebas@sensora.com' },
};

const getFragranceOrderIdFromLocation = (): string | null => {
  if (typeof window === 'undefined') return null;
  return /^#pedidoAroma\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(window.location.hash)?.[1] ?? null;
};

const getScreenFromLocation = (): Screen => {
  if (typeof window === 'undefined') return 'landing';

  if (getFragranceOrderIdFromLocation()) return 'pedidoAroma';
  const rawHash = window.location.hash.replace('#', '').trim();
  if (rawHash === 'administrador' || rawHash === 'adminSolicitudes' || rawHash === 'adminReposiciones' || rawHash === 'configuracion' || rawHash === 'catalogo' || rawHash === 'comercial' || rawHash === 'cliente') {
    return rawHash;
  }

  return 'landing';
};

const getRoleFromScreen = (screen: Screen): UserRole => {
  if (screen === 'comercial' || screen === 'pedidoAroma') return 'comercial';
  if (screen === 'cliente') return 'cliente';
  return 'administrador';
};

const getScreenForRole = (role: UserRole): Screen => {
  if (role === 'comercial') return 'comercial';
  if (role === 'cliente') return 'cliente';
  return 'administrador';
};

export default function App() {
  const { width } = useWindowDimensions();
  const contentScrollRef = useRef<ScrollViewInstance>(null);
  const [screen, setScreen] = useState<Screen>(() => isSupabaseConfigured ? 'landing' : getScreenFromLocation());
  const [currentRole, setCurrentRole] = useState<UserRole>(() => isSupabaseConfigured ? 'administrador' : getRoleFromScreen(getScreenFromLocation()));
  const [activeTab, setActiveTab] = useState(() => {
    const initialScreen = getScreenFromLocation();
    return initialScreen === 'comercial' ? 'Clientes' : initialScreen === 'cliente' ? 'Instalaciones' : 'Panel';
  });
  const [loginRole, setLoginRole] = useState<UserRole>('administrador');
  const [showLogin, setShowLogin] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [adminFilter, setAdminFilter] = useState('Todas');
  const [requestStatus, setRequestStatus] = useState<Record<string, string>>({
    'hotel-alhambra': 'PENDIENTE',
    'clinica-genil': 'PENDIENTE',
    'gimnasio-nedava': 'APROBADA',
  });
  const [demoNotice, setDemoNotice] = useState('');
  const [selectedCommercialClient, setSelectedCommercialClient] = useState<string | null>(null);
  const [selectedCommercialClientId, setSelectedCommercialClientId] = useState('');
  const [clientSearchTerm, setClientSearchTerm] = useState('');
  const [clientCategoryFilter, setClientCategoryFilter] = useState('Todos');
  const [clientPage, setClientPage] = useState(0);
  const [installationClients, setInstallationClients] = useState<InstallationClient[]>([]);
  const [commercialAccounts, setCommercialAccounts] = useState<CommercialAccount[]>([]);
  const [savedInstallations, setSavedInstallations] = useState<InstallationRecord[]>([]);
  const [showInstallationForm, setShowInstallationForm] = useState(false);
  const [installationLocationName, setInstallationLocationName] = useState('');
  const [installationFloor, setInstallationFloor] = useState('');
  const [installationRoom, setInstallationRoom] = useState('');
  const [installationProduct, setInstallationProduct] = useState('Ambientador automático');
  const [installationScent, setInstallationScent] = useState(fragranceSamples[0].name);
  const [installationFormError, setInstallationFormError] = useState('');
  const [savingInstallation, setSavingInstallation] = useState(false);
  const [clientRequestDraft, setClientRequestDraft] = useState<{ installationId: string; installation: string; details: string } | null>(null);
  const [showAmbientadorRequestForm, setShowAmbientadorRequestForm] = useState(false);
  const [ambientadorRequestLocation, setAmbientadorRequestLocation] = useState('');
  const [savingAmbientadorRequest, setSavingAmbientadorRequest] = useState(false);
  const [clientRequestList, setClientRequestList] = useState<ClientRequestRecord[]>([]);
  const [demoClientRequestList, setDemoClientRequestList] = useState(clientRequests);
  const [loadingClientRequests, setLoadingClientRequests] = useState(false);
  const [savingClientRequest, setSavingClientRequest] = useState(false);
  const [clientRequestError, setClientRequestError] = useState('');
  const [assignedClientRequests, setAssignedClientRequests] = useState<ClientRequestRecord[]>([]);
  const clientRequestBusy = useRef(false);
  const [nextDemoRequestId, setNextDemoRequestId] = useState(3);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showAccountSecurity, setShowAccountSecurity] = useState(false);
  const [currentAccountPassword, setCurrentAccountPassword] = useState('');
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [confirmAccountPassword, setConfirmAccountPassword] = useState('');
  const [savingAccountPassword, setSavingAccountPassword] = useState(false);
  const [accountPasswordError, setAccountPasswordError] = useState('');
  const [accountPasswordNotice, setAccountPasswordNotice] = useState('');
  const [fragranceStock, setFragranceStock] = useState<FragranceStock[]>([]);
  const [fragranceCart, setFragranceCart] = useState<Record<string, number>>({});
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [fragranceMessage, setFragranceMessage] = useState('');
  const [savingFragrance, setSavingFragrance] = useState('');
  const stockSaveBusy = useRef(false);
  const [fragranceOrders, setFragranceOrders] = useState<FragranceOrder[]>([]);
  const [notificationError, setNotificationError] = useState('');
  const [orderActionBusy, setOrderActionBusy] = useState('');
  const [orderDeleteConfirm, setOrderDeleteConfirm] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showRoutePlanner, setShowRoutePlanner] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [selectedFragranceOrder, setSelectedFragranceOrder] = useState<FragranceOrder | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(getFragranceOrderIdFromLocation);
  const [orderDetailError, setOrderDetailError] = useState('');
  const [requestedFragrance, setRequestedFragrance] = useState<string | null>(null);
  const [placementDetails, setPlacementDetails] = useState('');
  const fragranceOrderBusy = useRef(false);
  const fragranceCartItems = fragranceSamples
    .map((sample) => ({ name: sample.name, quantity: fragranceCart[sample.name] ?? 0 }))
    .filter((item) => item.quantity > 0);
  const fragranceCartCount = fragranceCartItems.reduce((total, item) => total + item.quantity, 0);
  const unreadNotifications = fragranceOrders.filter((order) => !order.read_at).length
    + assignedClientRequests.filter((request) => !request.commercial_read_at).length;
  const routeStops = fragranceOrders.reduce<Array<{ clientId: string; name: string; city: string; orders: number; aromas: string[] }>>((stops, order) => {
    const client = order.sensora_clients;
    if (!client) return stops;
    let stop = stops.find((item) => item.clientId === order.client_id);
    if (!stop) {
      stop = { clientId: order.client_id, name: client.company_name || client.name, city: client.city, orders: 0, aromas: [] };
      stops.push(stop);
    }
    stop.orders += 1;
    order.items.forEach((item) => stop?.aromas.push(`${item.fragrance_name} × ${item.quantity}`));
    return stops;
  }, []).sort((first, second) => `${first.city} ${first.name}`.localeCompare(`${second.city} ${second.name}`, 'es'));
  const routeSegments = Array.from({ length: Math.ceil(routeStops.length / 4) }, (_, index) => routeStops.slice(index * 4, index * 4 + 4));
  const isMobile = width < 900;
  const bottomNavItems = currentRole === 'administrador'
    ? [
      { label: 'Panel', icon: '🏠' },
      { label: 'Clientes', icon: '👥' },
      { label: 'Instalaciones', icon: '📍' },
      { label: 'Reposiciones', icon: '🧴' },
      { label: 'Más', icon: '☰' },
    ]
    : currentRole === 'comercial'
      ? [{ label: 'Clientes', icon: '👥' }, { label: 'Instalaciones', icon: '📍' }, { label: 'Ruta', icon: '🚗' }, { label: 'Cuenta', icon: '👤' }, { label: 'Salir', icon: '🚪' }]
      : [{ label: 'Instalaciones', icon: '📍' }, { label: 'Solicitudes', icon: '📨' }, { label: 'Aromas', icon: '🌿' }, { label: 'Cuenta', icon: '👤' }, { label: 'Salir', icon: '🚪' }];
  const signedInClientName = currentRole === 'cliente' && isAuthenticated ? installationClients[0]?.name : '';
  const roleLabel = (signedInClientName || currentRole).toUpperCase();

  const filters = ['Todas', 'Pendiente', 'Aprobada', 'Rechazada', 'Completada'];

  const visibleRequests = pendingRequests.filter((request) => {
    const status = requestStatus[request.id] ?? request.status;
    if (adminFilter === 'Todas') return true;
    return status.toLowerCase() === adminFilter.toLowerCase();
  });

  const commercialClientCards = isSupabaseConfigured && isAuthenticated
    ? installationClients.map((client) => ({
      id: client.id,
      name: client.name,
      area: client.name.toLowerCase().includes('hotel') ? 'Hoteles' : client.company_name || client.city || 'Sin sector',
      installs: savedInstallations.filter((installation) => installation.client_id === client.id).length,
      nextVisit: null as string | null,
    }))
    : commercialClients.map((client) => ({ ...client, id: '', nextVisit: client.nextVisit as string | null }));
  const clientCategoryOptions = ['Todos', ...Array.from(new Set(commercialClientCards.map((client) => client.area))).sort((a, b) => a.localeCompare(b, 'es'))];
  const matchingCommercialClients = commercialClientCards.filter((client) =>
    (clientCategoryFilter === 'Todos' || client.area === clientCategoryFilter)
    && `${client.name} ${client.area}`.toLowerCase().includes(clientSearchTerm.trim().toLowerCase()));
  const clientPageSize = 2;
  const clientPageCount = Math.max(1, Math.ceil(matchingCommercialClients.length / clientPageSize));
  const visibleCommercialClients = matchingCommercialClients.slice(clientPage * clientPageSize, (clientPage + 1) * clientPageSize);
  const commercialAssignmentGroups = commercialAccounts.map((commercial) => ({
    ...commercial,
    clients: installationClients.filter((client) => client.commercial_user_id === commercial.user_id),
  }));
  const unassignedClients = installationClients.filter((client) => !client.commercial_user_id);

  const hasLiveDashboardData = isSupabaseConfigured && isAuthenticated;
  const dashboardDateLabel = new Date().toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).toUpperCase();
  const adminMetricsForView = hasLiveDashboardData ? [
    { icon: '👥', value: String(installationClients.length), label: 'Clientes' },
    { icon: '📍', value: String(savedInstallations.length), label: 'Instalaciones' },
    { icon: '🧴', value: String(fragranceOrders.length), label: 'Pedidos de aroma activos' },
    { icon: '📨', value: String(clientRequestList.filter((request) => request.status === 'PENDIENTE').length), label: 'Solicitudes pendientes' },
  ] : adminMetrics;
  const adminRecentActivity = hasLiveDashboardData
    ? [
      ...clientRequestList.map((request) => ({
        id: `request-${request.id}`,
        title: request.request_type,
        subtitle: request.sensora_clients?.company_name || request.sensora_clients?.name || 'Cliente',
        status: request.status,
        createdAt: request.created_at,
      })),
      ...fragranceOrders.map((order) => ({
        id: `order-${order.id}`,
        title: `Pedido: ${order.items.map((item) => item.fragrance_name).join(', ')}`,
        subtitle: order.sensora_clients?.company_name || order.sensora_clients?.name || 'Cliente',
        status: order.read_at ? 'LEÍDO' : 'NUEVO',
        createdAt: order.created_at,
      })),
    ].sort((first, second) => second.createdAt.localeCompare(first.createdAt)).slice(0, 5)
    : recentRequests.map((request, index) => ({ id: `demo-${index}`, ...request, createdAt: '' }));
  const adminRequestsForView = hasLiveDashboardData
    ? clientRequestList
      .filter((request) => adminFilter === 'Todas' || request.status.toLowerCase() === adminFilter.toLowerCase())
      .map((request) => ({
        id: request.id,
        client: (request.sensora_clients?.company_name || request.sensora_clients?.name || 'Cliente').toUpperCase(),
        status: request.status,
        title: request.request_type,
        detail: `${request.sensora_installations?.location_name || (request.request_type === 'Añadir ambientador' ? 'Nueva instalación' : 'Instalación')} • ${new Date(request.created_at).toLocaleString('es-ES')}`,
        note: request.details,
        actions: request.status === 'PENDIENTE' ? ['Rechazar', 'Aprobar'] : request.status === 'APROBADA' ? ['Marcar como completada'] : [],
      }))
    : visibleRequests;

  const handleRequestAction = (requestId: string, action: string) => {
    if (action === 'Aprobar') {
      setRequestStatus((current) => ({ ...current, [requestId]: 'APROBADA' }));
      setDemoNotice('Solicitud aprobada en la demo.');
    }

    if (action === 'Rechazar') {
      setRequestStatus((current) => ({ ...current, [requestId]: 'RECHAZADA' }));
      setDemoNotice('Solicitud rechazada en la demo.');
    }

    if (action === 'Marcar como completada') {
      setRequestStatus((current) => ({ ...current, [requestId]: 'COMPLETADA' }));
      setDemoNotice('Solicitud marcada como completada.');
    }
  };

  const moreMenuItems: Array<{ key: string; label: string; icon: string; danger?: boolean }> = [
    { key: 'panel', label: 'Panel', icon: '🏠' },
    { key: 'clientes', label: 'Clientes', icon: '👥' },
    { key: 'instalaciones', label: 'Instalaciones', icon: '📍' },
    { key: 'reponedor', label: 'Reposiciones', icon: '🧴' },
    { key: 'solicitudes', label: 'Solicitudes', icon: '📨' },
    { key: 'comerciales', label: 'Comerciales', icon: '💼' },
    { key: 'catalogo', label: 'Catálogo', icon: '📚' },
    { key: 'informes', label: 'Informes', icon: '📊' },
    { key: 'configuracion', label: 'Gestión de clientes', icon: '🪪' },
    { key: 'salir', label: 'Salir', icon: '🚪', danger: true },
  ];

  const handleMoreMenuAction = (key: string) => {
    if (currentRole !== 'administrador') return;

    setShowMoreMenu(false);
    setActiveTab('Panel');

    if (key === 'panel') {
      navigateToScreen('administrador');
      return;
    }

    if (key === 'clientes') {
      navigateToScreen('comercial');
      setActiveTab('Clientes');
      return;
    }

    if (key === 'instalaciones') {
      navigateToScreen('cliente');
      setActiveTab('Instalaciones');
      return;
    }

    if (key === 'solicitudes') {
      navigateToScreen('adminSolicitudes');
      return;
    }

    if (key === 'catalogo') {
      navigateToScreen('catalogo');
      return;
    }

    if (key === 'comerciales') {
      navigateToScreen('comercial');
      setActiveTab('Comerciales');
      return;
    }

    if (key === 'configuracion') {
      navigateToScreen('configuracion');
      return;
    }

    if (key === 'informes') {
      setDemoNotice(`Sección de demo: ${key}.`);
      navigateToScreen('administrador');
      return;
    }

    if (key === 'salir') {
      void handleLogout();
      return;
    }

    if (key === 'reponedor') {
      navigateToScreen('adminReposiciones');
      return;
    }
  };

  const navigateToScreen = (nextScreen: Screen, roleOverride?: UserRole, authenticatedOverride = false) => {
    const activeRole = roleOverride ?? currentRole;
    const canOpenProtectedScreen = !AUTH_ENABLED || !isSupabaseConfigured || isAuthenticated || authenticatedOverride;
    const canClientOpenCatalog = activeRole === 'cliente' && nextScreen === 'catalogo';
    const canCommercialOpenOrder = activeRole === 'comercial' && nextScreen === 'pedidoAroma' && !!getFragranceOrderIdFromLocation();
    const destination = nextScreen === 'landing' || canOpenProtectedScreen
      ? (activeRole === 'administrador' && nextScreen !== 'pedidoAroma') || canClientOpenCatalog || canCommercialOpenOrder || nextScreen === 'landing' ? nextScreen : getScreenForRole(activeRole)
      : 'landing';
    setScreen(destination);

    if (typeof window === 'undefined') return;

    const url = new URL(window.location.href);
    url.hash = destination === 'landing' ? '' : destination === 'pedidoAroma' ? `pedidoAroma/${getFragranceOrderIdFromLocation()}` : destination;

    if (url.hash !== window.location.hash) {
      window.history.pushState({ screen: destination }, '', url);
      return;
    }

    window.history.replaceState({ screen: destination }, '', url);
  };

  const handleBottomNavPress = (item: string) => {
    if (item === 'Salir' && currentRole !== 'administrador') {
      void handleLogout();
      return;
    }

    if ((currentRole === 'cliente' || currentRole === 'comercial') && item === 'Cuenta') {
      if (!isAuthenticated) {
        setDemoNotice('Inicia sesión con una cuenta para cambiar tu contraseña.');
        return;
      }
      setAccountPasswordError('');
      setAccountPasswordNotice('');
      setShowAccountSecurity(true);
      return;
    }

    setSelectedFragranceOrder(null);
    if (currentRole === 'comercial' && item === 'Ruta') {
      setActiveTab('Ruta');
      setRouteError('');
      setShowRoutePlanner(true);
      void loadFragranceOrders().then(setFragranceOrders).catch(() => setRouteError('No se pudieron cargar las reposiciones pendientes.'));
      return;
    }

    setActiveTab(item);

    if (currentRole !== 'administrador') {
      if (currentRole === 'cliente' && item === 'Aromas') {
        navigateToScreen('catalogo');
        return;
      }
      navigateToScreen(getScreenForRole(currentRole));
      return;
    }

    if (item === 'Más') {
      setShowMoreMenu(true);
      return;
    }

    if (item === 'Panel') {
      navigateToScreen('administrador');
      return;
    }

    if (item === 'Clientes') {
      navigateToScreen('comercial');
      return;
    }

    if (item === 'Instalaciones') {
      navigateToScreen('cliente');
      return;
    }

    if (item === 'Reposiciones') {
      navigateToScreen('adminReposiciones');
    }
  };

  const handleLogin = async () => {
    const account = roleLoginAccounts[loginRole];
    const enteredUsername = loginUsername.trim().toLowerCase();
    if (!loginUsername.trim() || !loginPassword) {
      setLoginError('Escribe tu usuario y contraseña.');
      return;
    }
    const email = enteredUsername === account.username ? account.email : enteredUsername;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setLoginError('Escribe un correo electrónico válido.');
      return;
    }

    setIsLoggingIn(true);
    setLoginError('');
    try {
      const role = await signInForRole(email, loginPassword, loginRole);
      setIsAuthenticated(true);
      setCurrentRole(role);
      setActiveTab(role === 'administrador' ? 'Panel' : role === 'comercial' ? 'Clientes' : 'Instalaciones');
      setShowLogin(false);
      setLoginPassword('');
      navigateToScreen(role === 'comercial' && getScreenFromLocation() === 'pedidoAroma' ? 'pedidoAroma' : getScreenForRole(role), role, true);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'No se pudo iniciar sesión.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDemoLogin = () => {
    setCurrentRole(loginRole);
    setActiveTab(loginRole === 'administrador' ? 'Panel' : loginRole === 'comercial' ? 'Clientes' : 'Instalaciones');
    setShowLogin(false);
    navigateToScreen(getScreenForRole(loginRole), loginRole);
  };

  const handleLogout = async () => {
    setShowMoreMenu(false);
    setShowAccountSecurity(false);
    setCurrentAccountPassword('');
    setNewAccountPassword('');
    setConfirmAccountPassword('');
    setAccountPasswordError('');
    setAccountPasswordNotice('');
    setShowNotifications(false);
    setSelectedFragranceOrder(null);
    setInstallationClients([]);
    setRequestedFragrance(null);
    setFragranceOrders([]);
    setFragranceStock([]);
    setFragranceMessage('');
    setShowLogin(false);
    setLoginPassword('');
    setIsAuthenticated(false);
    try {
      await signOutUser();
    } finally {
      setCurrentRole('administrador');
      setActiveTab('Panel');
      navigateToScreen('landing', 'administrador');
    }
  };

  const closeAccountSecurity = () => {
    if (savingAccountPassword) return;
    setShowAccountSecurity(false);
    setCurrentAccountPassword('');
    setNewAccountPassword('');
    setConfirmAccountPassword('');
    setAccountPasswordError('');
    setAccountPasswordNotice('');
  };

  const handleChangeAccountPassword = async () => {
    if (savingAccountPassword) return;
    if (newAccountPassword.length < 12 || newAccountPassword.length > 72) {
      setAccountPasswordError('La nueva contraseña debe tener entre 12 y 72 caracteres.');
      return;
    }
    if (newAccountPassword !== confirmAccountPassword) {
      setAccountPasswordError('Las contraseñas nuevas no coinciden.');
      return;
    }

    setSavingAccountPassword(true);
    setAccountPasswordError('');
    setAccountPasswordNotice('');
    try {
      await changeOwnPassword(currentAccountPassword, newAccountPassword);
      setCurrentAccountPassword('');
      setNewAccountPassword('');
      setConfirmAccountPassword('');
      setAccountPasswordNotice('Contraseña actualizada. Usa la nueva la próxima vez que inicies sesión.');
    } catch (error) {
      setAccountPasswordError(error instanceof Error ? error.message : 'No se pudo actualizar la contraseña.');
    } finally {
      setSavingAccountPassword(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleHistoryChange = () => {
      const requestedScreen = getScreenFromLocation();
      const canOpenProtectedScreen = !AUTH_ENABLED || !isSupabaseConfigured || isAuthenticated;
      const canClientOpenCatalog = currentRole === 'cliente' && requestedScreen === 'catalogo';
      const canCommercialOpenOrder = currentRole === 'comercial' && requestedScreen === 'pedidoAroma';
      const destination = requestedScreen === 'landing' || canOpenProtectedScreen
        ? (currentRole === 'administrador' && requestedScreen !== 'pedidoAroma') || canClientOpenCatalog || canCommercialOpenOrder || requestedScreen === 'landing' ? requestedScreen : getScreenForRole(currentRole)
        : 'landing';
      setDetailOrderId(getFragranceOrderIdFromLocation());
      setScreen(destination);

      if (destination !== requestedScreen) {
        const url = new URL(window.location.href);
        url.hash = destination;
        window.history.replaceState({ screen: destination }, '', url);
      }
    };

    window.addEventListener('popstate', handleHistoryChange);
    window.addEventListener('hashchange', handleHistoryChange);

    return () => {
      window.removeEventListener('popstate', handleHistoryChange);
      window.removeEventListener('hashchange', handleHistoryChange);
    };
  }, [currentRole, isAuthenticated]);

  useEffect(() => {
    if (!AUTH_ENABLED || !isSupabaseConfigured || !supabase) return;
    let isMounted = true;

    void restoreUserRole()
      .then((role) => {
        if (!isMounted || !role) return;
        setIsAuthenticated(true);
        setCurrentRole(role);
        setActiveTab(role === 'administrador' ? 'Panel' : role === 'comercial' ? 'Clientes' : 'Instalaciones');
        navigateToScreen(role === 'comercial' && getScreenFromLocation() === 'pedidoAroma' ? 'pedidoAroma' : getScreenForRole(role), role, true);
      })
      .catch(() => {
        if (isMounted) setLoginError('No se pudo restaurar la sesión. Inicia sesión de nuevo.');
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!AUTH_ENABLED || !isSupabaseConfigured || !supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && isAuthenticated) {
        setIsAuthenticated(false);
        setCurrentRole('administrador');
        setActiveTab('Panel');
        setShowLogin(false);
        navigateToScreen('landing', 'administrador');
      }
    });

    return () => subscription.unsubscribe();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!AUTH_ENABLED || !isSupabaseConfigured || !isAuthenticated) return;
    let isMounted = true;

    const accountsPromise = currentRole === 'administrador' ? loadCommercialAccounts() : Promise.resolve([]);
    void Promise.all([loadInstallationClients(), loadInstallations(), accountsPromise])
      .then(([clients, installations, accounts]) => {
        if (!isMounted) return;
        setInstallationClients(clients);
        setSavedInstallations(installations);
        setCommercialAccounts(accounts);
      })
      .catch((error) => {
        if (isMounted) setDemoNotice(error instanceof Error ? error.message : 'No se pudieron cargar las instalaciones.');
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, currentRole]);

  useEffect(() => {
    if (!isAuthenticated || (currentRole !== 'cliente' && currentRole !== 'comercial' && currentRole !== 'administrador')) {
      setClientRequestList([]);
      setAssignedClientRequests([]);
      return;
    }
    let active = true;
    setLoadingClientRequests(true);
    setClientRequestError('');
    void loadClientRequests().then((requests) => {
      if (!active) return;
      if (currentRole === 'cliente') setClientRequestList(requests);
      else if (currentRole === 'comercial') setAssignedClientRequests(requests);
      else setClientRequestList(requests);
    }).catch((error) => {
      if (active) setClientRequestError(error instanceof Error ? error.message : 'No se pudieron cargar las solicitudes.');
    }).finally(() => {
      if (active) setLoadingClientRequests(false);
    });
    return () => { active = false; };
  }, [isAuthenticated, currentRole]);

  const refreshClientRequests = async () => {
    const requests = await loadClientRequests();
    if (currentRole === 'cliente') setClientRequestList(requests);
    if (currentRole === 'comercial') setAssignedClientRequests(requests);
    if (currentRole === 'administrador') setClientRequestList(requests);
  };

  const handleClientRequestSubmit = async () => {
    if (!clientRequestDraft || clientRequestBusy.current || !clientRequestDraft.details.trim()) return;
    clientRequestBusy.current = true;
    setSavingClientRequest(true);
    setClientRequestError('');
    try {
      if (isSupabaseConfigured && isAuthenticated) {
        await createClientRequest(clientRequestDraft.installationId, clientRequestDraft.details);
        await refreshClientRequests();
      } else {
        setDemoClientRequestList((current) => [{
          id: `client-request-${nextDemoRequestId}`,
          title: 'Cambio a reponedor',
          subtitle: clientRequestDraft.installation,
          date: 'Solicitado • hoy',
          status: 'PENDIENTE',
        }, ...current]);
        setNextDemoRequestId((current) => current + 1);
      }
      setActiveTab('Solicitudes');
      setDemoNotice(`Solicitud enviada correctamente para ${clientRequestDraft.installation}.`);
      setClientRequestDraft(null);
    } catch (error) {
      setClientRequestError(error instanceof Error ? error.message : 'No se pudo enviar la solicitud.');
    } finally {
      clientRequestBusy.current = false;
      setSavingClientRequest(false);
    }
  };

  const handleClientRequestDelete = async (requestId: string, title: string) => {
    if (clientRequestBusy.current) return;
    clientRequestBusy.current = true;
    setSavingClientRequest(true);
    setClientRequestError('');
    try {
      if (isSupabaseConfigured && isAuthenticated) {
        await deleteClientRequest(requestId);
        await refreshClientRequests();
      } else {
        setDemoClientRequestList((current) => current.filter((request) => request.id !== requestId));
      }
      setDemoNotice(`Solicitud eliminada: ${title}.`);
    } catch (error) {
      setClientRequestError(error instanceof Error ? error.message : 'No se pudo eliminar la solicitud.');
    } finally {
      clientRequestBusy.current = false;
      setSavingClientRequest(false);
    }
  };

  const handleAssignedRequestStatus = async (requestId: string, status: ClientRequestStatus) => {
    try {
      await updateClientRequestStatus(requestId, status);
      await refreshClientRequests();
    } catch (error) {
      setDemoNotice(error instanceof Error ? error.message : 'No se pudo actualizar la solicitud.');
    }
  };

  useEffect(() => {
    if (screen !== 'pedidoAroma' || currentRole !== 'comercial' || !isAuthenticated || !detailOrderId) return;
    let active = true;
    setSelectedFragranceOrder(null);
    setOrderDetailError('');
    void loadFragranceOrder(detailOrderId).then((order) => {
      if (!active) return;
      if (order) setSelectedFragranceOrder(order);
      else setOrderDetailError('El pedido no existe o no está asignado a tu cuenta.');
    }).catch(() => {
      if (active) setOrderDetailError('No se pudo cargar el pedido.');
    });
    return () => { active = false; };
  }, [screen, currentRole, isAuthenticated, detailOrderId]);

  useEffect(() => {
    if (screen !== 'catalogo' || !isAuthenticated) return;
    let active = true;
    setFragranceMessage('');
    void loadFragranceStock().then((stock) => {
      if (!active) return;
      setFragranceStock(stock);
      setStockDrafts({});
    }).catch((error) => {
      if (active) setFragranceMessage(error instanceof Error ? error.message : 'No se pudo consultar el stock.');
    });
    return () => { active = false; setStockDrafts({}); };
  }, [screen, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || (currentRole !== 'comercial' && currentRole !== 'administrador')) return;
    let active = true;
    const refresh = () => {
      void Promise.all([loadFragranceOrders(), loadClientRequests()]).then(([orders, requests]) => {
        if (active) {
          setFragranceOrders(orders);
          if (currentRole === 'comercial') setAssignedClientRequests(requests);
          else setClientRequestList(requests);
          setNotificationError('');
        }
      }).catch(() => {
        if (active) setNotificationError('No se pudieron cargar las notificaciones.');
      });
    };
    refresh();
    const interval = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(interval); };
  }, [isAuthenticated, currentRole]);

  const updateFragranceCart = (name: string, change: number) => {
    const availableStock = fragranceStock.find((item) => item.name === name)?.quantity ?? 0;
    setFragranceCart((current) => {
      const quantity = (current[name] ?? 0) + change;
      if (quantity <= 0) {
        const next = { ...current };
        delete next[name];
        return next;
      }
      if (quantity > availableStock) return current;
      return { ...current, [name]: quantity };
    });
  };

  const openFragranceCart = () => {
    setRequestedFragrance('Cesta');
    setPlacementDetails('');
    setFragranceMessage('');
  };

  const closeFragranceOrder = () => {
    setRequestedFragrance(null);
    setFragranceMessage('');
  };

  const handleFragranceCartSubmit = async () => {
    if (fragranceOrderBusy.current || !placementDetails.trim() || !fragranceCartItems.length) return;
    fragranceOrderBusy.current = true;
    setSavingFragrance('Cesta');
    setFragranceMessage('');
    try {
      await orderFragrances(fragranceCartItems.map(({ name, quantity }) => ({ name, quantity })), placementDetails);
      setRequestedFragrance(null);
      setFragranceCart({});
      setFragranceMessage(`Pedido de ${fragranceCartCount} unidad${fragranceCartCount === 1 ? '' : 'es'} enviado a tu comercial en una sola notificación.`);
      try {
        setFragranceStock(await loadFragranceStock());
      } catch {
        setFragranceStock([]);
        setFragranceMessage('Pedido enviado. No se pudo actualizar el stock mostrado.');
      }
    } catch (error) {
      setFragranceMessage(error instanceof Error ? error.message : 'No se pudo realizar el pedido.');
    } finally {
      fragranceOrderBusy.current = false;
      setSavingFragrance('');
    }
  };

  const handleStockSave = async (name: string) => {
    if (stockSaveBusy.current) return;
    const draft = stockDrafts[name]?.trim() ?? '0';
    const quantity = Number(draft);
    if (!/^\d+$/.test(draft) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 2147483647) {
      setFragranceMessage('Introduce una cantidad entera mayor que cero.');
      return;
    }
    stockSaveBusy.current = true;
    setSavingFragrance(name);
    setFragranceMessage('');
    try {
      await addFragranceStock(name, quantity);
      setStockDrafts((drafts) => {
        const nextDrafts = { ...drafts };
        delete nextDrafts[name];
        return nextDrafts;
      });
      setFragranceMessage(`${quantity} unidad${quantity === 1 ? '' : 'es'} de ${name} añadida${quantity === 1 ? '' : 's'} al stock.`);
      try {
        setFragranceStock(await loadFragranceStock());
      } catch {
        setFragranceMessage(`Unidades de ${name} añadidas. No se pudo actualizar el stock mostrado.`);
      }
    } catch (error) {
      setFragranceMessage(error instanceof Error ? error.message : 'No se pudieron añadir unidades al stock.');
    } finally {
      stockSaveBusy.current = false;
      setSavingFragrance('');
    }
  };

  const openNotifications = async () => {
    setShowNotifications(true);
    try {
      const [orders, requests] = await Promise.all([loadFragranceOrders(), loadClientRequests()]);
      setFragranceOrders(orders);
      setAssignedClientRequests(requests);
      setNotificationError('');
    } catch {
      setNotificationError('No se pudieron actualizar las notificaciones.');
    }
  };

  const handleMarkClientRequestRead = async (requestId: string) => {
    if (orderActionBusy) return;
    setOrderActionBusy(`request:${requestId}`);
    try {
      await markClientRequestRead(requestId);
      await refreshClientRequests();
      setNotificationError('');
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : 'No se pudo marcar como leída.');
    } finally {
      setOrderActionBusy('');
    }
  };

  const openRouteSegment = async (
    stops: Array<{ name: string; city: string }>,
    origin?: { name: string; city: string },
  ) => {
    if (!stops.length) return;
    const place = (stop: { name: string; city: string }) => [stop.name, stop.city].filter(Boolean).join(', ');
    const destination = stops[stops.length - 1];
    const waypoints = stops.slice(0, -1).map(place).join('|');
    const params = [`api=1`, 'travelmode=driving', `destination=${encodeURIComponent(place(destination))}`];
    if (origin) params.push(`origin=${encodeURIComponent(place(origin))}`);
    if (waypoints) params.push(`waypoints=${encodeURIComponent(waypoints)}`);
    try {
      await Linking.openURL(`https://www.google.com/maps/dir/?${params.join('&')}`);
    } catch {
      setRouteError('No se pudo abrir Google Maps en este dispositivo.');
    }
  };

  const handleAmbientadorRequestSubmit = async () => {
    const location = ambientadorRequestLocation.trim();
    if (savingAmbientadorRequest || location.length < 3) return;
    setSavingAmbientadorRequest(true);
    setClientRequestError('');
    try {
      if (isSupabaseConfigured && isAuthenticated) {
        await createAmbientadorRequest(location);
        await refreshClientRequests();
      } else {
        setDemoClientRequestList((current) => [{
          id: `client-request-${nextDemoRequestId}`,
          title: 'Añadir ambientador',
          subtitle: location,
          date: 'Solicitado • hoy',
          status: 'PENDIENTE',
        }, ...current]);
        setNextDemoRequestId((current) => current + 1);
      }
      setAmbientadorRequestLocation('');
      setShowAmbientadorRequestForm(false);
      setActiveTab('Solicitudes');
      setDemoNotice('Solicitud para añadir un ambientador enviada a tu comercial.');
    } catch (error) {
      setClientRequestError(error instanceof Error ? error.message : 'No se pudo enviar la solicitud.');
    } finally {
      setSavingAmbientadorRequest(false);
    }
  };

  const handleMarkOrderRead = async (orderId: string) => {
    if (orderActionBusy) return;
    setOrderActionBusy(orderId);
    setOrderDeleteConfirm('');
    try {
      await markFragranceOrdersRead([orderId]);
      const orders = await loadFragranceOrders();
      setFragranceOrders(orders);
      setSelectedFragranceOrder((current) => current ? orders.find((order) => order.id === current.id) ?? current : current);
      setNotificationError('');
    } catch {
      setNotificationError('No se pudo marcar como leído.');
    } finally {
      setOrderActionBusy('');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (orderActionBusy) return;
    if (orderDeleteConfirm !== orderId) {
      setOrderDeleteConfirm(orderId);
      return;
    }
    setOrderActionBusy(orderId);
    try {
      await deleteFragranceOrder(orderId);
      setFragranceOrders(await loadFragranceOrders());
      setNotificationError('');
      if (selectedFragranceOrder?.id === orderId) {
        setSelectedFragranceOrder(null);
        setShowNotifications(true);
        if (screen === 'pedidoAroma') navigateToScreen('comercial');
      }
    } catch {
      setNotificationError('No se pudo eliminar la notificación.');
    } finally {
      setOrderDeleteConfirm('');
      setOrderActionBusy('');
    }
  };

  const openFragranceOrderDetail = (order: FragranceOrder) => {
    setSelectedFragranceOrder(order);
    setShowNotifications(false);
  };

  const handleSaveInstallation = async () => {
    if (!selectedCommercialClientId || !installationLocationName.trim()) {
      setInstallationFormError('Selecciona un cliente e indica la zona de instalación.');
      return;
    }

    setSavingInstallation(true);
    setInstallationFormError('');
    try {
      const installation = await createInstallation({
        clientId: selectedCommercialClientId,
        locationName: installationLocationName,
        floorNumber: installationFloor,
        roomNumber: installationRoom,
        productName: installationProduct,
        scent: installationScent,
      });
      setSavedInstallations((current) => [installation, ...current]);
      setSelectedCommercialClient(installationClients.find((client) => client.id === installation.client_id)?.name ?? null);
      setShowInstallationForm(false);
      setInstallationLocationName('');
      setInstallationFloor('');
      setInstallationRoom('');
      setInstallationProduct('Ambientador automático');
      setDemoNotice('Instalación guardada correctamente.');
    } catch (error) {
      setInstallationFormError(error instanceof Error ? error.message : 'No se pudo guardar la instalación.');
    } finally {
      setSavingInstallation(false);
    }
  };

  const renderBottomNav = () => (
    <View style={styles.bottomNavPosition}>
      <View style={styles.bottomNav}>
        {bottomNavItems.map((item) => (
          <Pressable key={item.label} onPress={() => handleBottomNavPress(item.label)} style={[styles.navItem, activeTab === item.label && styles.navItemActive]}>
            <Text style={[styles.navIcon, activeTab === item.label && styles.navIconActive]}>{item.icon}</Text>
            <Text style={[styles.navLabel, activeTab === item.label && styles.navLabelActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const renderLanding = () => (
    <View style={[styles.landingPanel, isMobile ? styles.landingPanelMobile : styles.landingPanelDesktop]}>
      <View style={styles.logoCircle}><Text style={styles.logoText}>S</Text></View>
      <Text style={styles.brand}>SENSORA</Text>
      <Text style={styles.brandSub}>AMBIENTADORES • GRANADA</Text>
      <Text style={styles.tagline}>{`El arte de aromatizar espacios,\n gestionado con elegancia.`}</Text>

      <Text style={styles.sectionLabel}>{isSupabaseConfigured ? 'ACCESO POR PERFIL' : 'ACCESO DE DEMOSTRACIÓN'}</Text>

      {roleOptions.map((role) => (
        <Pressable
          key={role.key}
          onPress={() => {
            setLoginRole(role.key);
            setShowMoreMenu(false);
            setLoginUsername('');
            setLoginPassword('');
            setLoginError('');
            if (AUTH_ENABLED) {
              setShowLogin(true);
              return;
            }
            setCurrentRole(role.key);
            setActiveTab(role.key === 'comercial' ? 'Clientes' : role.key === 'cliente' ? 'Instalaciones' : 'Panel');
            navigateToScreen(getScreenForRole(role.key), role.key);
          }}
          style={styles.roleCard}
        >
          <View style={styles.roleIcon}><Text style={styles.roleIconText}>{role.icon}</Text></View>
          <View style={styles.roleCopy}>
            <Text style={styles.roleTitle}>{role.label}</Text>
            <Text style={styles.roleSubtitle}>{role.subtitle}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );

  const renderLogin = () => {
    const role = roleOptions.find((option) => option.key === loginRole);

    return (
      <View style={[styles.landingPanel, isMobile ? styles.landingPanelMobile : styles.landingPanelDesktop]}>
        <View style={styles.logoCircle}><Text style={styles.logoText}>S</Text></View>
        <Text style={styles.brand}>SENSORA</Text>
        <Text style={styles.brandSub}>ACCESO SEGURO</Text>

        <View style={styles.loginCard}>
          <View style={styles.loginHeader}>
            <View style={styles.roleIcon}><Text style={styles.roleIconText}>{role?.icon}</Text></View>
            <View style={styles.loginCopy}>
              <Text style={styles.loginTitle}>Acceso {role?.label.toLowerCase()}</Text>
              <Text style={styles.loginSubtitle}>{role?.subtitle}</Text>
            </View>
          </View>

          <TextInput
            style={styles.loginInput}
            value={loginUsername}
            onChangeText={setLoginUsername}
            placeholder="Correo o usuario"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoComplete="username"
            textContentType="username"
          />
          <PasswordInput
            style={styles.loginInput}
            value={loginPassword}
            onChangeText={setLoginPassword}
            placeholder="Contraseña"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
            onSubmitEditing={() => {
              if (isSupabaseConfigured) void handleLogin();
            }}
          />
          {loginError ? <Text style={styles.loginError}>{loginError}</Text> : null}
          <Pressable
            disabled={!isSupabaseConfigured || isLoggingIn}
            style={[styles.loginButton, (!isSupabaseConfigured || isLoggingIn) && styles.loginButtonDisabled]}
            onPress={() => void handleLogin()}
          >
            <Text style={styles.loginButtonText}>
              {isLoggingIn ? 'Verificando…' : isSupabaseConfigured ? 'Iniciar sesión' : 'Conexión pendiente'}
            </Text>
          </Pressable>

          {!isSupabaseConfigured ? (
            <>
              <View style={styles.loginNotice}>
                <Text style={styles.loginNoticeText}>Añade la URL y la clave pública de Supabase a `.env` para habilitar el acceso real.</Text>
              </View>
              <Pressable style={styles.loginButton} onPress={handleDemoLogin}>
                <Text style={styles.loginButtonText}>Entrar en modo demo</Text>
              </Pressable>
            </>
          ) : null}

          <Pressable style={styles.loginBackButton} onPress={() => setShowLogin(false)}>
            <Text style={styles.loginBackText}>Volver a los accesos</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderAdminDashboard = () => (
    <SafeAreaView style={styles.safeAreaContent}>
      <View style={[styles.screenWrap, styles.adminScreenWrap]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
        <View style={styles.topHeader}>
          <Text style={styles.brandSmall}>SENSORA</Text>
          <Pressable style={styles.roleBadge} onPress={() => void handleLogout()}>
            <Text style={styles.roleBadgeText}>{roleLabel}</Text>
          </Pressable>
        </View>

        <Text style={styles.dateText}>{dashboardDateLabel}</Text>
        <Text style={styles.mainTitle}>Buenos días</Text>

        {demoNotice ? <View style={styles.noticeBanner}><Text style={styles.noticeText}>{demoNotice}</Text></View> : null}

        {!hasLiveDashboardData ? (
          <View style={styles.featureCard}>
            <Text style={styles.featureLabel}>PRÓXIMA REPOSICIÓN</Text>
            <Text style={styles.featureName}>Spa y wellness</Text>
            <Text style={styles.featureDate}>09 nov 2026 • 5 días</Text>
          </View>
        ) : null}

        <View style={styles.metricsGrid}>
          {adminMetricsForView.map((item) => (
            <View key={item.label} style={styles.metricCard}>
              <Text style={styles.metricIcon}>{item.icon}</Text>
              <Text style={styles.metricValue}>{item.value}</Text>
              <Text style={styles.metricLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Solicitudes recientes</Text>

        <View style={styles.requestList}>
          {adminRecentActivity.map((request) => (
            <Pressable key={request.id} style={styles.requestCard} onPress={() => navigateToScreen('adminSolicitudes')}>
              <View style={styles.requestTextWrap}>
                <Text style={styles.requestTitle}>{request.title}</Text>
                <Text style={styles.requestSubtitle}>{request.subtitle}</Text>
              </View>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>{request.status}</Text>
              </View>
            </Pressable>
          ))}
          {hasLiveDashboardData && adminRecentActivity.length === 0 ? <Text style={styles.emptyInstallations}>Todavía no hay solicitudes ni pedidos.</Text> : null}
        </View>

          </View>
        </ScrollView>
        {renderBottomNav()}
      </View>
    </SafeAreaView>
  );

  const renderAdminReposiciones = () => (
    <SafeAreaView style={styles.safeAreaContent}>
      <View style={[styles.screenWrap, styles.adminScreenWrap]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
            <View style={styles.topHeader}>
              <Text style={styles.brandSmall}>SENSORA</Text>
              <Pressable style={styles.roleBadge} onPress={() => void handleLogout()}>
                <Text style={styles.roleBadgeText}>{roleLabel}</Text>
              </Pressable>
            </View>
            <Text style={styles.dateText}>PEDIDOS DE CLIENTES</Text>
            <Text style={styles.mainTitle}>Reposiciones</Text>
            <Text style={styles.cardDetail}>{fragranceOrders.length} pedidos activos en la base de datos.</Text>
            <View style={[styles.requestList, styles.adminRestockList]}>
              {fragranceOrders.map((order) => (
                <View key={order.id} style={styles.detailCard}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardClient}>{order.sensora_clients?.company_name || order.sensora_clients?.name || 'Cliente'}</Text>
                    <View style={styles.statusPill}><Text style={styles.statusText}>{order.read_at ? 'Leído por el comercial' : 'Nuevo pedido'}</Text></View>
                  </View>
                  <Text style={styles.cardDetail}>{new Date(order.created_at).toLocaleString('es-ES')} · {order.sensora_clients?.city || 'Ciudad sin indicar'}</Text>
                  <Text style={styles.detailSection}>Aromas solicitados</Text>
                  {order.items.map((item) => (
                    <View key={item.fragrance_name} style={styles.miniListRow}>
                      <Text style={styles.miniTitle}>{item.fragrance_name}</Text>
                      <View style={styles.smallTag}><Text style={styles.smallTagText}>× {item.quantity}</Text></View>
                    </View>
                  ))}
                  <Text style={styles.detailSection}>Ubicación indicada</Text>
                  <Text style={styles.placementDetail}>{order.placement_details || 'No indicada'}</Text>
                </View>
              ))}
              {fragranceOrders.length === 0 ? <Text style={styles.emptyInstallations}>No hay reposiciones solicitadas.</Text> : null}
            </View>
          </View>
        </ScrollView>
        {renderBottomNav()}
      </View>
    </SafeAreaView>
  );

  const renderAdminSolicitudes = () => (
    <SafeAreaView style={styles.safeAreaContent}>
      <View style={[styles.screenWrap, styles.adminScreenWrap]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
        <View style={styles.topHeader}>
          <Text style={styles.brandSmall}>SENSORA</Text>
          <Pressable style={styles.roleBadge} onPress={() => void handleLogout()}>
            <Text style={styles.roleBadgeText}>{roleLabel}</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabelSmall}>PETICIONES DE CLIENTES</Text>
        <Text style={styles.mainTitle}>Solicitudes</Text>

        <View style={styles.filterRow}>
          {filters.map((filter) => {
            const isActive = adminFilter === filter;
            return (
              <Pressable key={filter} onPress={() => setAdminFilter(filter)} style={[styles.filterPill, isActive && styles.filterPillActive]}>
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>{filter}</Text>
              </Pressable>
            );
          })}
        </View>

        {demoNotice ? <View style={styles.noticeBanner}><Text style={styles.noticeText}>{demoNotice}</Text></View> : null}
        {hasLiveDashboardData && clientRequestError ? <Text style={styles.loginError}>{clientRequestError}</Text> : null}
        {hasLiveDashboardData && loadingClientRequests ? <Text style={styles.emptyInstallations}>Cargando solicitudes…</Text> : null}

        <View style={styles.requestListDetail}>
          {adminRequestsForView.map((request) => {
            const currentStatus = hasLiveDashboardData ? request.status : requestStatus[request.id] ?? request.status;
            const isSingleAction = request.actions.length === 1;
            const handleAction = (action: string) => {
              if (!hasLiveDashboardData) {
                handleRequestAction(request.id, action);
                return;
              }
              const status: ClientRequestStatus | null = action === 'Aprobar' ? 'APROBADA' : action === 'Rechazar' ? 'RECHAZADA' : action === 'Marcar como completada' ? 'COMPLETADA' : null;
              if (status) void handleAssignedRequestStatus(request.id, status);
            };

            return (
              <View key={request.id} style={styles.detailCard}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardClient}>{request.client}</Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusText}>{currentStatus}</Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{request.title}</Text>
                <Text style={styles.cardDetail}>{request.detail}</Text>
                {request.note ? <Text style={styles.cardNote}>{request.note}</Text> : null}

                {isSingleAction ? (
                  <Pressable style={styles.fullButton} onPress={() => handleAction(request.actions[0])}>
                    <Text style={styles.fullButtonText}>{request.actions[0]}</Text>
                  </Pressable>
                ) : (
                  <View style={styles.buttonRow}>
                    <Pressable style={styles.secondaryButton} onPress={() => handleAction(request.actions[0])}>
                      <Text style={styles.secondaryButtonText}>{request.actions[0]}</Text>
                    </Pressable>
                    <Pressable style={styles.primaryButton} onPress={() => handleAction(request.actions[1])}>
                      <Text style={styles.primaryButtonText}>{request.actions[1]}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
          {hasLiveDashboardData && !loadingClientRequests && !clientRequestError && adminRequestsForView.length === 0 ? <Text style={styles.emptyInstallations}>No hay solicitudes para este filtro.</Text> : null}
        </View>

          </View>
        </ScrollView>
        {renderBottomNav()}
      </View>
    </SafeAreaView>
  );

  const renderCatalog = () => (
    <SafeAreaView style={styles.safeAreaContent}>
      <View style={[styles.screenWrap, styles.adminScreenWrap]}>
        <ScrollView ref={contentScrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
            <View style={styles.topHeader}>
              <Text style={styles.brandSmall}>SENSORA</Text>
              <Pressable style={styles.roleBadge} onPress={() => void handleLogout()}>
                <Text style={styles.roleBadgeText}>{roleLabel}</Text>
              </Pressable>
            </View>

            <Text style={styles.dateText}>COLECCIÓN OLFATIVA</Text>
            <Text style={styles.mainTitle}>Catálogo de aromas</Text>
            <Text style={styles.catalogIntro}>Muestras disponibles para ambientar cada espacio.</Text>
            {currentRole === 'administrador' && isAuthenticated ? <Text style={styles.stockLabel}>Las unidades introducidas se suman al stock actual.</Text> : null}
            {fragranceMessage ? <View style={styles.noticeBanner}><Text style={styles.noticeText}>{fragranceMessage}</Text></View> : null}

            <View style={styles.scentGrid}>
              {fragranceSamples.map((sample) => {
                const availableStock = fragranceStock.find((item) => item.name === sample.name)?.quantity ?? 0;
                const cartQuantity = fragranceCart[sample.name] ?? 0;
                return (
                  <View key={sample.name} style={styles.scentCard}>
                    <View style={[styles.scentSwatch, { backgroundColor: sample.color }]}>
                      <Text style={styles.scentIcon}>{sample.icon}</Text>
                    </View>
                    <View style={styles.scentCopy}>
                      <Text style={styles.scentFamily}>{sample.family}</Text>
                      <Text style={styles.scentName}>{sample.name}</Text>
                      <Text style={styles.scentNote}>{sample.note}</Text>
                    </View>
                    <View style={[styles.scentSampleBar, { backgroundColor: sample.color }]} />
                    {isAuthenticated ? (
                      <>
                        <Text style={styles.stockLabel}>{fragranceStock.some((item) => item.name === sample.name) ? `Stock: ${availableStock}` : 'Stock no disponible'}</Text>
                        {currentRole === 'cliente' ? (
                          <View style={styles.cartQuantityControls}>
                            <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${sample.name} de la cesta`} disabled={cartQuantity === 0 || !!savingFragrance} style={[styles.cartStepButton, (cartQuantity === 0 || !!savingFragrance) && styles.loginButtonDisabled]} onPress={() => updateFragranceCart(sample.name, -1)}>
                              <Text style={styles.cartStepText}>−</Text>
                            </Pressable>
                            <Text style={styles.cartQuantityText}>{cartQuantity} en cesta</Text>
                            <Pressable accessibilityRole="button" accessibilityLabel={`Añadir ${sample.name} a la cesta`} disabled={cartQuantity >= availableStock || !!savingFragrance} style={[styles.cartStepButton, (cartQuantity >= availableStock || !!savingFragrance) && styles.loginButtonDisabled]} onPress={() => updateFragranceCart(sample.name, 1)}>
                              <Text style={styles.cartStepText}>+</Text>
                            </Pressable>
                          </View>
                        ) : currentRole === 'administrador' ? (
                          <View style={styles.stockControls}>
                            <TextInput accessibilityLabel={`Stock de ${sample.name}`} style={styles.stockInput} keyboardType="number-pad" value={stockDrafts[sample.name] ?? '0'} onChangeText={(value) => setStockDrafts((drafts) => ({ ...drafts, [sample.name]: value }))} />
                            <Pressable accessibilityRole="button" accessibilityLabel={`Guardar stock de ${sample.name}`} disabled={!!savingFragrance || stockDrafts[sample.name] === undefined} style={[styles.stockSave, (!!savingFragrance || stockDrafts[sample.name] === undefined) && styles.loginButtonDisabled]} onPress={() => void handleStockSave(sample.name)}>
                              <Text style={styles.fragranceButtonText}>Añadir</Text>
                            </Pressable>
                          </View>
                        ) : null}
                      </>
                    ) : null}
                  </View>
                );
              })}
            </View>
            {currentRole === 'cliente' ? (
              <View style={styles.fragranceCartSummary}>
                <Text style={styles.fragranceCartSummaryText}>{fragranceCartCount ? `${fragranceCartCount} unidad${fragranceCartCount === 1 ? '' : 'es'} en la cesta` : 'Selecciona los aromas para tu pedido'}</Text>
                <Pressable accessibilityRole="button" disabled={!fragranceCartCount || !!savingFragrance} style={[styles.fragranceButton, (!fragranceCartCount || !!savingFragrance) && styles.loginButtonDisabled]} onPress={openFragranceCart}>
                  <Text style={styles.fragranceButtonText}>Ver cesta</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </ScrollView>
        {renderBottomNav()}
      </View>
    </SafeAreaView>
  );

  const renderCommercial = () => (
    <SafeAreaView style={styles.safeAreaContent}>
      <View style={styles.screenWrap}>
        <ScrollView ref={contentScrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
            <View style={styles.topHeader}>
              <Text style={styles.brandSmall}>SENSORA</Text>
              <View style={styles.headerActions}>
                <Pressable style={styles.roleBadge} onPress={() => void handleLogout()}>
                  <Text style={styles.roleBadgeText}>{roleLabel}</Text>
                </Pressable>
                {currentRole === 'comercial' ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Notificaciones${unreadNotifications ? `, ${unreadNotifications} sin leer` : ''}`} style={styles.notificationButton} onPress={() => showNotifications ? setShowNotifications(false) : void openNotifications()}>
                    <Text style={styles.notificationBell}>🔔</Text>
                    {unreadNotifications > 0 ? <View style={styles.notificationBadge}><Text style={styles.notificationBadgeText}>{unreadNotifications > 99 ? '99+' : unreadNotifications}</Text></View> : null}
                  </Pressable>
                ) : null}
              </View>
            </View>

            <Text style={styles.dateText}>CLIENTES E INSTALACIONES</Text>
            <Text style={styles.mainTitle}>Panel comercial</Text>

            {demoNotice ? <View style={styles.noticeBanner}><Text style={styles.noticeText}>{demoNotice}</Text></View> : null}

            <View style={styles.metricsGrid}>
              <View style={styles.metricCard}>
                <Text style={styles.metricIcon}>👥</Text>
                <Text style={styles.metricValue}>{hasLiveDashboardData ? installationClients.length : 24}</Text>
                <Text style={styles.metricLabel}>Clientes</Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricIcon}>📍</Text>
                <Text style={styles.metricValue}>{hasLiveDashboardData ? savedInstallations.length : 38}</Text>
                <Text style={styles.metricLabel}>Instalaciones</Text>
              </View>
            </View>

            {activeTab === 'Clientes' ? (
              <>
                <View style={styles.clientListHeader}>
                  <Text style={[styles.sectionTitle, styles.clientListTitle]}>{hasLiveDashboardData ? 'Clientes asignados' : 'Clientes activos'}</Text>
                  <TextInput
                    accessibilityLabel="Buscar clientes"
                    style={styles.clientSearchInput}
                    value={clientSearchTerm}
                    onChangeText={(value) => { setClientSearchTerm(value); setClientPage(0); }}
                    placeholder="Buscar cliente"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                  />
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.clientCategoryFilters}>
                  {clientCategoryOptions.map((category) => (
                    <Pressable
                      key={category}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: clientCategoryFilter === category }}
                      style={[styles.clientCategoryFilter, clientCategoryFilter === category && styles.clientCategoryFilterActive]}
                      onPress={() => { setClientCategoryFilter(category); setClientPage(0); }}
                    >
                      <Text style={[styles.clientCategoryFilterText, clientCategoryFilter === category && styles.clientCategoryFilterTextActive]}>{category}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <View style={styles.requestList}>
                  {visibleCommercialClients.map((client) => (
                    <View key={client.name} style={styles.detailCard}>
                      <View style={styles.cardHeader}>
                          <Text style={styles.cardClient}>{client.area}</Text>
                          {client.nextVisit ? <View style={styles.statusPill}><Text style={styles.statusText}>{client.nextVisit}</Text></View> : null}
                      </View>
                      <Text style={styles.cardTitle}>{client.name}</Text>
                        <Text style={styles.cardDetail}>{client.installs} instalaciones</Text>
                      <Pressable style={styles.fullButton} onPress={() => {
                        setSelectedCommercialClient(client.name);
                        setSelectedCommercialClientId(client.id);
                        setActiveTab('Instalaciones');
                        setDemoNotice(`Mostrando instalaciones de ${client.name}.`);
                      }}>
                        <Text style={styles.fullButtonText}>Ver instalaciones</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
                {matchingCommercialClients.length === 0 ? <Text style={styles.emptyInstallations}>No hay clientes que coincidan con la búsqueda.</Text> : null}
                {matchingCommercialClients.length > clientPageSize ? (
                  <View style={styles.clientPagination}>
                    <Pressable accessibilityRole="button" disabled={clientPage === 0} style={[styles.pageButton, clientPage === 0 && styles.loginButtonDisabled]} onPress={() => setClientPage((page) => Math.max(0, page - 1))}>
                      <Text style={styles.pageButtonText}>Anterior</Text>
                    </Pressable>
                    <Text style={styles.clientPageLabel}>{clientPage * clientPageSize + 1}–{Math.min((clientPage + 1) * clientPageSize, matchingCommercialClients.length)} de {matchingCommercialClients.length}</Text>
                    <Pressable accessibilityRole="button" disabled={clientPage >= clientPageCount - 1} style={[styles.pageButton, clientPage >= clientPageCount - 1 && styles.loginButtonDisabled]} onPress={() => setClientPage((page) => Math.min(clientPageCount - 1, page + 1))}>
                      <Text style={styles.pageButtonText}>Siguiente</Text>
                    </Pressable>
                  </View>
                ) : null}
                {isSupabaseConfigured && commercialClientCards.length === 0 ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.cardDetail}>No hay clientes asignados a esta cuenta comercial.</Text>
                  </View>
                ) : null}
              </>
            ) : null}

            {currentRole === 'administrador' && activeTab === 'Comerciales' ? (
              <>
                <Text style={styles.sectionTitle}>Comerciales ({commercialAssignmentGroups.length})</Text>
                {commercialAssignmentGroups.length === 0 ? <Text style={styles.emptyInstallations}>No hay perfiles comerciales configurados.</Text> : null}
                <View style={styles.requestList}>
                  {commercialAssignmentGroups.map((commercial) => (
                    <View key={commercial.user_id} style={styles.detailCard}>
                      <View style={styles.cardHeader}>
                        <Text style={styles.cardClient}>COMERCIAL</Text>
                        <View style={styles.statusPill}><Text style={styles.statusText}>{commercial.clients.length} clientes</Text></View>
                      </View>
                      <Text style={styles.cardTitle}>{commercial.full_name || 'Comercial'}</Text>
                      {commercial.clients.length ? commercial.clients.map((client) => (
                        <View key={client.id} style={styles.miniListRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.miniTitle}>{client.name}</Text>
                            <Text style={styles.miniDetail}>{client.company_name || client.city || 'Sin sector indicado'}</Text>
                          </View>
                          <View style={styles.smallTag}><Text style={styles.smallTagText}>{savedInstallations.filter((item) => item.client_id === client.id).length} instalaciones</Text></View>
                        </View>
                      )) : <Text style={styles.emptyInstallations}>Sin clientes asignados.</Text>}
                    </View>
                  ))}
                  {unassignedClients.length ? (
                    <View style={styles.detailCard}>
                      <View style={styles.cardHeader}>
                        <Text style={styles.cardClient}>SIN COMERCIAL ASIGNADO</Text>
                        <View style={styles.statusPill}><Text style={styles.statusText}>{unassignedClients.length} clientes</Text></View>
                      </View>
                      {unassignedClients.map((client) => (
                        <View key={client.id} style={styles.miniListRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.miniTitle}>{client.name}</Text>
                            <Text style={styles.miniDetail}>{client.company_name || client.city || 'Sin sector indicado'}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              </>
            ) : null}

            {activeTab === 'Instalaciones' ? (
              <View style={styles.requestList}>
                {commercialClientCards
                  .filter((client) => !selectedCommercialClient || client.name === selectedCommercialClient)
                  .map((client) => {
                    const installations = isSupabaseConfigured && isAuthenticated
                      ? savedInstallations.filter((installation) => installation.client_id === client.id)
                      : (commercialInstallationsByClient[client.name] ?? []);

                    return (
                      <View key={client.name} style={styles.detailCard}>
                        <View style={styles.cardHeader}>
                          <Text style={styles.cardClient}>{client.name}</Text>
                          {selectedCommercialClient ? (
                            <Pressable onPress={() => {
                              setSelectedCommercialClient(null);
                              setSelectedCommercialClientId('');
                              setShowInstallationForm(false);
                            }}>
                              <Text style={styles.closeLink}>Ver todas</Text>
                            </Pressable>
                          ) : null}
                        </View>

                        {installations.map((installation) => (
                          <View key={'location_name' in installation ? installation.id : installation.name} style={styles.miniListRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.miniTitle}>{'location_name' in installation ? installation.location_name : installation.name}</Text>
                              <Text style={styles.miniDetail}>
                                {'location_name' in installation
                                  ? [`Planta ${installation.floor_number}`, `Habitación ${installation.room_number}`, installation.product_name, installation.scent].filter((value) => value && value !== 'Planta ' && value !== 'Habitación ').join(' • ')
                                  : installation.scent}
                              </Text>
                            </View>
                            <View style={styles.smallTag}>
                              <Text style={styles.smallTagText}>{installation.status}</Text>
                            </View>
                          </View>
                        ))}

                        {installations.length === 0 ? <Text style={styles.emptyInstallations}>Sin instalaciones registradas.</Text> : null}

                        {client.id ? (
                          <Pressable style={[styles.fullButton, styles.addInstallationButton]} onPress={() => {
                            setSelectedCommercialClient(client.name);
                            setSelectedCommercialClientId(client.id);
                            setShowInstallationForm(true);
                            setInstallationFormError('');
                          }}>
                            <Text style={styles.fullButtonText}>+ Añadir ambientador</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })}

                {showInstallationForm && selectedCommercialClientId ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.cardClient}>NUEVA INSTALACIÓN · {selectedCommercialClient}</Text>
                    <TextInput
                      style={styles.formInput}
                      value={installationLocationName}
                      onChangeText={setInstallationLocationName}
                      placeholder="Zona (p. ej. Baño)"
                      placeholderTextColor={colors.muted}
                    />
                    <View style={styles.installationNumberRow}>
                      <TextInput
                        style={[styles.formInput, styles.installationNumberInput]}
                        value={installationFloor}
                        onChangeText={setInstallationFloor}
                        placeholder="Planta"
                        placeholderTextColor={colors.muted}
                        keyboardType="numeric"
                      />
                      <TextInput
                        style={[styles.formInput, styles.installationNumberInput]}
                        value={installationRoom}
                        onChangeText={setInstallationRoom}
                        placeholder="Habitación"
                        placeholderTextColor={colors.muted}
                        keyboardType="numeric"
                      />
                    </View>
                    <TextInput
                      style={styles.formInput}
                      value={installationProduct}
                      onChangeText={setInstallationProduct}
                      placeholder="Equipo (p. ej. Ambientador automático)"
                      placeholderTextColor={colors.muted}
                    />
                    <Text style={styles.formLabel}>Aroma</Text>
                    <View style={styles.scentChoiceRow}>
                      {fragranceSamples.map((sample) => (
                        <Pressable
                          key={sample.name}
                          style={[styles.scentChoice, installationScent === sample.name && styles.scentChoiceActive]}
                          onPress={() => setInstallationScent(sample.name)}
                        >
                          <View style={[styles.scentChoiceSwatch, { backgroundColor: sample.color }]} />
                          <Text style={[styles.scentChoiceText, installationScent === sample.name && styles.scentChoiceTextActive]}>{sample.name}</Text>
                        </Pressable>
                      ))}
                    </View>
                    {installationFormError ? <Text style={styles.loginError}>{installationFormError}</Text> : null}
                    <View style={styles.buttonRow}>
                      <Pressable style={styles.secondaryButton} onPress={() => setShowInstallationForm(false)}>
                        <Text style={styles.secondaryButtonText}>Cancelar</Text>
                      </Pressable>
                      <Pressable disabled={savingInstallation} style={[styles.primaryButton, savingInstallation && styles.loginButtonDisabled]} onPress={() => void handleSaveInstallation()}>
                        <Text style={styles.primaryButtonText}>{savingInstallation ? 'Guardando…' : 'Guardar instalación'}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {currentRole === 'comercial' ? (
              <View style={styles.commercialRequests}>
                <Text style={styles.sectionTitle}>Solicitudes de clientes</Text>
                {loadingClientRequests ? <Text style={styles.emptyInstallations}>Cargando solicitudes…</Text> : null}
                {clientRequestError ? <Text style={styles.loginError}>{clientRequestError}</Text> : null}
                {!loadingClientRequests && !clientRequestError && assignedClientRequests.length === 0 ? <Text style={styles.emptyInstallations}>No hay solicitudes de tus clientes.</Text> : null}
                {assignedClientRequests.map((request) => (
                  <View key={request.id} style={styles.detailCard}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardClient}>{request.sensora_clients?.company_name || request.sensora_clients?.name || 'Cliente'}</Text>
                      <View style={styles.statusPill}><Text style={styles.statusText}>{request.status}</Text></View>
                    </View>
                    <Text style={styles.cardTitle}>{request.request_type}</Text>
                    <Text style={styles.cardDetail}>{request.sensora_installations?.location_name || (request.request_type === 'Añadir ambientador' ? 'Nueva instalación' : 'Instalación eliminada')} · {new Date(request.created_at).toLocaleString('es-ES')}</Text>
                    <Text style={styles.cardNote}>{request.details}</Text>
                    {request.status === 'PENDIENTE' ? (
                      <View style={styles.buttonRow}>
                        <Pressable style={styles.secondaryButton} onPress={() => void handleAssignedRequestStatus(request.id, 'RECHAZADA')}>
                          <Text style={styles.secondaryButtonText}>Rechazar</Text>
                        </Pressable>
                        <Pressable style={styles.primaryButton} onPress={() => void handleAssignedRequestStatus(request.id, 'APROBADA')}>
                          <Text style={styles.primaryButtonText}>Aprobar</Text>
                        </Pressable>
                      </View>
                    ) : request.status === 'APROBADA' ? (
                      <Pressable style={styles.fullButton} onPress={() => void handleAssignedRequestStatus(request.id, 'COMPLETADA')}>
                        <Text style={styles.fullButtonText}>Marcar como completada</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>

        {renderBottomNav()}
        {currentRole === 'comercial' && showRoutePlanner ? (
          <View style={styles.moreOverlay}>
            <View style={styles.routePlannerCard}>
              <View style={styles.notificationHeader}>
                <Text style={styles.notificationTitle}>Ruta de reposición</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Cerrar ruta" onPress={() => { setShowRoutePlanner(false); setActiveTab('Clientes'); }} style={styles.notificationClose}>
                  <Text style={styles.notificationCloseText}>×</Text>
                </Pressable>
              </View>
              <Text style={styles.routePlannerHelp}>Una parada por cliente con pedidos aún pendientes. Google Maps inicia desde tu ubicación y calcula la ruta en coche.</Text>
              <Text style={styles.routePlannerCaveat}>Las fichas solo guardan nombre y ciudad; una dirección completa dará una ubicación más precisa. Las paradas se ordenan por ciudad y nombre.</Text>
              {routeError ? <Text style={styles.loginError}>{routeError}</Text> : null}
              <ScrollView style={styles.routeStopsList} contentContainerStyle={styles.routeStopsContent}>
                {!routeError && routeStops.length === 0 ? <Text style={styles.notificationEmpty}>No hay reposiciones pendientes.</Text> : null}
                {routeStops.map((stop, index) => (
                  <View key={stop.clientId} style={styles.routeStopRow}>
                    <Text style={styles.routeStopNumber}>{index + 1}</Text>
                    <View style={styles.routeStopDetails}>
                      <Text style={styles.routeStopName}>{stop.name}</Text>
                      <Text style={styles.notificationDate}>{stop.city || 'Ciudad sin indicar'} · {stop.orders} pedido{stop.orders === 1 ? '' : 's'}</Text>
                      <Text style={styles.notificationClient}>{stop.aromas.join(' · ')}</Text>
                    </View>
                  </View>
                ))}
                {routeSegments.map((segment, index) => {
                  const previousSegment = routeSegments[index - 1];
                  const segmentOrigin = previousSegment?.[previousSegment.length - 1];
                  return (
                    <Pressable key={`route-segment-${index}`} accessibilityRole="button" style={styles.routeOpenButton} onPress={() => void openRouteSegment(segment, segmentOrigin)}>
                      <Text style={styles.routeOpenButtonText}>{index === 0 ? 'Abrir ruta' : `Abrir tramo ${index + 1}`} · {segment.length} parada{segment.length === 1 ? '' : 's'}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        ) : null}
        {currentRole === 'comercial' && showNotifications ? (
          <View style={[styles.notificationPanel, { right: Math.max(20, (width - 1100) / 2 + 24) }]}>
            <View style={styles.notificationHeader}>
              <Text style={styles.notificationTitle}>Notificaciones</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar notificaciones" onPress={() => setShowNotifications(false)} style={styles.notificationClose}>
                <Text style={styles.notificationCloseText}>×</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.notificationList}>
              {notificationError ? <Text style={styles.notificationEmpty}>{notificationError}</Text> : null}
              {!notificationError && fragranceOrders.length === 0 && assignedClientRequests.length === 0 ? <Text style={styles.notificationEmpty}>No hay notificaciones.</Text> : null}
              {fragranceOrders.map((order) => (
                <View key={order.id} style={[styles.notificationRow, order.read_at && styles.notificationRowRead]}>
                  <Pressable accessibilityRole={Platform.OS === 'web' ? 'link' : 'button'} accessibilityLabel={`Ver pedido de ${order.items.map((item) => item.fragrance_name).join(', ')} de ${order.sensora_clients?.name || 'cliente'}`} {...(Platform.OS === 'web' ? { href: `#pedidoAroma/${order.id}`, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } } : {})} onPress={Platform.OS === 'web' ? undefined : () => openFragranceOrderDetail(order)}>
                    <Text style={styles.notificationOrder}>{order.read_at ? '' : '● '}Pedido de {order.items.length === 1 ? order.items[0].fragrance_name : `${order.items.length} aromas`}</Text>
                    <Text style={styles.notificationClient}>{order.items.map((item) => `${item.fragrance_name} × ${item.quantity}`).join(' · ')}</Text>
                    <Text style={styles.notificationClient}>{order.sensora_clients?.name || 'Cliente'}</Text>
                    <Text style={styles.notificationDate}>{new Date(order.created_at).toLocaleString('es-ES')}</Text>
                  </Pressable>
                  {order.read_at ? (
                    <Pressable accessibilityRole="button" disabled={!!orderActionBusy} style={styles.notificationDelete} onPress={() => void handleDeleteOrder(order.id)}>
                      <Text style={styles.notificationDeleteText}>{orderDeleteConfirm === order.id ? 'Confirmar eliminación' : 'Eliminar'}</Text>
                    </Pressable>
                  ) : (
                    <Pressable accessibilityRole="button" disabled={!!orderActionBusy} style={styles.notificationRead} onPress={() => void handleMarkOrderRead(order.id)}>
                      <Text style={styles.notificationReadText}>Marcar como leído</Text>
                    </Pressable>
                  )}
                </View>
              ))}
              {assignedClientRequests.map((request) => (
                <View key={`client-request-${request.id}`} style={[styles.notificationRow, request.commercial_read_at && styles.notificationRowRead]}>
                  <Text style={styles.notificationOrder}>{request.commercial_read_at ? '' : '● '}Solicitud: {request.request_type}</Text>
                  <Text style={styles.notificationClient}>{request.sensora_clients?.company_name || request.sensora_clients?.name || 'Cliente'}</Text>
                  <Text style={styles.notificationDate}>{new Date(request.created_at).toLocaleString('es-ES')}</Text>
                  <Text style={styles.notificationClient}>{request.details}</Text>
                  {!request.commercial_read_at ? (
                    <Pressable accessibilityRole="button" disabled={!!orderActionBusy} style={styles.notificationRead} onPress={() => void handleMarkClientRequestRead(request.id)}>
                      <Text style={styles.notificationReadText}>{orderActionBusy === `request:${request.id}` ? 'Guardando…' : 'Marcar como leída'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );

  const renderClient = () => {
    const clientInstallationsForView = isSupabaseConfigured && isAuthenticated
      ? savedInstallations.map((installation) => ({
        id: installation.id,
        clientName: installationClients.find((client) => client.id === installation.client_id)?.name ?? 'Cliente',
        name: [installation.location_name, installation.room_number ? `Hab. ${installation.room_number}` : ''].filter(Boolean).join(' • '),
        type: installation.product_name,
        scent: [installation.floor_number ? `Planta ${installation.floor_number}` : '', installation.scent].filter(Boolean).join(' • '),
        status: installation.status,
      }))
      : clientInstallations.map((installation, index) => ({ id: `demo-${index}`, ...installation, clientName: '', scent: installation.scent }));
    const requestsForView = isSupabaseConfigured && isAuthenticated
      ? clientRequestList.map((request) => ({
        id: request.id,
        title: request.request_type,
        subtitle: request.sensora_installations?.location_name ?? (request.request_type === 'Añadir ambientador' ? 'Nueva instalación' : 'Instalación eliminada'),
        date: `Solicitado • ${new Date(request.created_at).toLocaleString('es-ES')}`,
        status: request.status,
        details: request.details,
        canDelete: request.status === 'PENDIENTE',
      }))
      : demoClientRequestList.map((request) => ({ ...request, details: '', canDelete: true }));

    return (
    <SafeAreaView style={styles.safeAreaContent}>
      <View style={styles.screenWrap}>
        <ScrollView ref={contentScrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
            <View style={styles.topHeader}>
              <Text style={styles.brandSmall}>SENSORA</Text>
              <Pressable style={styles.roleBadge} onPress={() => void handleLogout()}>
                <Text style={styles.roleBadgeText}>{roleLabel}</Text>
              </Pressable>
            </View>

            <Text style={styles.dateText}>{currentRole === 'administrador' ? 'INSTALACIONES DE CLIENTES' : 'INSTALACIONES Y SOLICITUDES'}</Text>
            <Text style={styles.mainTitle}>{currentRole === 'administrador' ? 'Instalaciones' : 'Tus instalaciones'}</Text>

            {demoNotice ? <View style={styles.noticeBanner}><Text style={styles.noticeText}>{demoNotice}</Text></View> : null}
            {clientRequestError ? <Text accessibilityRole="alert" style={styles.loginError}>{clientRequestError}</Text> : null}

            {activeTab === 'Instalaciones' ? (
              <View style={styles.requestList}>
                {clientInstallationsForView.map((installation) => (
                  <View key={installation.id} style={styles.detailCard}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.cardClient}>{currentRole === 'administrador' ? installation.clientName : installation.type}</Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusText}>{installation.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.cardTitle}>{installation.name}</Text>
                    <Text style={styles.cardDetail}>{installation.scent}</Text>
                    {currentRole === 'cliente' ? (
                      <Pressable style={styles.fullButton} onPress={() => {
                        setClientRequestDraft({
                          installationId: installation.id,
                          installation: installation.name,
                          details: `Cambio de reponedor solicitado para ${installation.name}. Se propone aroma ${installation.scent.toLowerCase()} y revisión en 48 horas.`,
                        });
                        setActiveTab('Instalaciones');
                        setDemoNotice('');
                        setClientRequestError('');
                      }}>
                        <Text style={styles.fullButtonText}>Solicitar cambio a reponedor</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
                {isSupabaseConfigured && isAuthenticated && savedInstallations.length === 0 ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.cardDetail}>{currentRole === 'administrador' ? 'Todavía no hay instalaciones registradas.' : 'Todavía no hay instalaciones asignadas a tu cuenta.'}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {clientRequestDraft && currentRole === 'cliente' && activeTab === 'Instalaciones' ? (
              <View style={styles.infoCard}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardClient}>NUEVA SOLICITUD</Text>
                  <Pressable disabled={savingClientRequest} onPress={() => setClientRequestDraft(null)}>
                    <Text style={styles.closeLink}>Cerrar</Text>
                  </Pressable>
                </View>
                <Text style={styles.cardTitle}>{clientRequestDraft.installation}</Text>
                <TextInput
                  accessibilityLabel="Descripción de la solicitud"
                  style={[styles.formInput, styles.requestDetailsInput]}
                  value={clientRequestDraft.details}
                  onChangeText={(details) => setClientRequestDraft((current) => current ? { ...current, details } : null)}
                  placeholder="Describe lo que necesitas"
                  placeholderTextColor={colors.muted}
                  multiline
                  maxLength={1000}
                />
                <Pressable disabled={savingClientRequest || !clientRequestDraft.details.trim()} style={[styles.primaryButton, (savingClientRequest || !clientRequestDraft.details.trim()) && styles.loginButtonDisabled]} onPress={() => void handleClientRequestSubmit()}>
                  <Text style={styles.primaryButtonText}>{savingClientRequest ? 'Enviando…' : 'Enviar solicitud'}</Text>
                </Pressable>
              </View>
            ) : null}

            {activeTab === 'Solicitudes' ? (
              <>
                <Text style={styles.sectionTitle}>Solicitudes</Text>

                <Pressable style={styles.fullButton} onPress={() => {
                  setShowAmbientadorRequestForm((visible) => !visible);
                  setClientRequestError('');
                  setDemoNotice('');
                }}>
                  <Text style={styles.fullButtonText}>{showAmbientadorRequestForm ? 'Cerrar solicitud' : '+ Solicitar añadir un ambientador'}</Text>
                </Pressable>

                {showAmbientadorRequestForm ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.cardClient}>NUEVO AMBIENTADOR</Text>
                    <Text style={styles.cardDetail}>Indica en qué zona necesitas que se instale.</Text>
                    <TextInput
                      accessibilityLabel="Zona donde añadir un ambientador"
                      style={styles.formInput}
                      value={ambientadorRequestLocation}
                      onChangeText={setAmbientadorRequestLocation}
                      placeholder="Ej.: recepción, comedor o sala de espera"
                      placeholderTextColor={colors.muted}
                      maxLength={1000}
                    />
                    <Pressable disabled={savingAmbientadorRequest || ambientadorRequestLocation.trim().length < 3} style={[styles.primaryButton, (savingAmbientadorRequest || ambientadorRequestLocation.trim().length < 3) && styles.loginButtonDisabled]} onPress={() => void handleAmbientadorRequestSubmit()}>
                      <Text style={styles.primaryButtonText}>{savingAmbientadorRequest ? 'Enviando…' : 'Enviar al comercial'}</Text>
                    </Pressable>
                  </View>
                ) : null}

                <View style={styles.requestList}>
                  {loadingClientRequests && isSupabaseConfigured && isAuthenticated ? <Text style={styles.emptyInstallations}>Cargando solicitudes…</Text> : null}
                  {!loadingClientRequests && requestsForView.length === 0 ? <Text style={styles.emptyInstallations}>Todavía no tienes solicitudes.</Text> : null}
                  {requestsForView.map((request) => (
                    <View key={request.id} style={styles.detailCard}>
                      <View style={styles.cardHeader}>
                        <Text style={styles.cardClient}>{request.date}</Text>
                        <View style={styles.statusPill}>
                          <Text style={styles.statusText}>{request.status}</Text>
                        </View>
                      </View>
                      <Text style={styles.cardTitle}>{request.title}</Text>
                      <Text style={styles.cardDetail}>{request.subtitle}</Text>
                      {request.details ? <Text style={styles.cardNote}>{request.details}</Text> : null}
                      {request.canDelete ? (
                        <Pressable disabled={savingClientRequest} style={styles.deleteButton} onPress={() => void handleClientRequestDelete(request.id, request.title)}>
                          <Text style={styles.deleteButtonText}>{savingClientRequest ? 'Procesando…' : 'Eliminar'}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        </ScrollView>

        {renderBottomNav()}
      </View>
    </SafeAreaView>
  );
  };

  const renderFragranceOrderDetail = (order: FragranceOrder) => {
    const client = order.sensora_clients;
    const installation = order.sensora_installations;
    const clientFields = [
      ['Cliente', client?.name],
      ['Empresa o sector', client?.company_name],
      ['Persona de contacto', client?.contact_name],
      ['Correo', client?.email],
      ['Teléfono', client?.phone],
      ['Ciudad', client?.city],
      ['Estado', client?.status],
    ];
    const installationFields = [
      ['Zona', installation?.location_name],
      ['Planta', installation?.floor_number],
      ['Habitación', installation?.room_number],
      ['Producto', installation?.product_name],
      ['Aroma actual', installation?.scent],
      ['Estado', installation?.status],
    ];

    return (
      <SafeAreaView style={styles.safeAreaContent}>
        <View style={styles.screenWrap}>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
              <View style={styles.topHeader}>
                <Text style={styles.brandSmall}>SENSORA</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Volver a notificaciones" style={styles.detailBack} onPress={() => { setSelectedFragranceOrder(null); setShowNotifications(true); if (screen === 'pedidoAroma') navigateToScreen('comercial'); }}>
                  <Text style={styles.detailBackText}>←</Text>
                </Pressable>
              </View>
              <Text style={styles.dateText}>PEDIDO DE AROMA</Text>
              <Text style={styles.mainTitle}>{order.items.length === 1 ? order.items[0].fragrance_name : `Pedido de ${order.items.length} aromas`}</Text>
              <Text style={styles.detailDate}>{new Date(order.created_at).toLocaleString('es-ES')}</Text>
              <Text style={styles.detailSection}>Aromas solicitados</Text>
              {order.items.map((item) => (
                <View key={item.fragrance_name} style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{item.fragrance_name}</Text>
                  <Text style={styles.detailValue}>× {item.quantity}</Text>
                </View>
              ))}
              <Text style={styles.detailSection}>Cliente</Text>
              {clientFields.map(([label, value]) => (
                <View key={label} style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{label}</Text>
                  <Text style={styles.detailValue}>{value || 'No indicado'}</Text>
                </View>
              ))}
              {installation ? (
                <>
                  <Text style={styles.detailSection}>Instalación</Text>
                  {installationFields.map(([label, value]) => (
                    <View key={label} style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{label}</Text>
                      <Text style={styles.detailValue}>{value || 'No indicado'}</Text>
                    </View>
                  ))}
                </>
              ) : null}
              <Text style={styles.detailSection}>Ubicación indicada por el cliente</Text>
              <Text style={styles.placementDetail}>{order.placement_details || 'No indicada en este pedido.'}</Text>
              <View style={styles.buttonRow}>
                <Pressable accessibilityRole="button" disabled={!!orderActionBusy || !!order.read_at} style={[styles.primaryButton, (!!orderActionBusy || !!order.read_at) && styles.loginButtonDisabled]} onPress={() => void handleMarkOrderRead(order.id)}>
                  <Text style={styles.primaryButtonText}>{order.read_at ? 'Leído' : 'Marcar como leído'}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={!!orderActionBusy} style={styles.notificationDelete} onPress={() => void handleDeleteOrder(order.id)}>
                  <Text style={styles.notificationDeleteText}>{orderDeleteConfirm === order.id ? 'Confirmar eliminación' : 'Eliminar (reposición completada)'}</Text>
                </Pressable>
              </View>
              {notificationError ? <Text style={styles.loginError}>{notificationError}</Text> : null}
            </View>
          </ScrollView>
          {renderBottomNav()}
        </View>
      </SafeAreaView>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      {screen === 'landing' && (showLogin ? renderLogin() : renderLanding())}
      {screen === 'administrador' && renderAdminDashboard()}
      {screen === 'adminSolicitudes' && renderAdminSolicitudes()}
      {screen === 'adminReposiciones' && currentRole === 'administrador' && renderAdminReposiciones()}
      {screen === 'configuracion' && currentRole === 'administrador' && isAuthenticated && <ClientAccountsSettings onBack={() => navigateToScreen('administrador')} />}
      {screen === 'catalogo' && (currentRole === 'administrador' || currentRole === 'cliente') && renderCatalog()}
      {screen === 'comercial' && (selectedFragranceOrder ? renderFragranceOrderDetail(selectedFragranceOrder) : renderCommercial())}
      {screen === 'pedidoAroma' && currentRole === 'comercial' && (selectedFragranceOrder ? renderFragranceOrderDetail(selectedFragranceOrder) : (
        <SafeAreaView style={styles.safeAreaContent}>
          <View style={[styles.layoutPanel, isMobile ? styles.layoutPanelMobile : styles.layoutPanelDesktop]}>
            <View style={styles.topHeader}>
              <Text style={styles.brandSmall}>SENSORA</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Volver a Comercial" style={styles.detailBack} onPress={() => navigateToScreen('comercial')}>
                <Text style={styles.detailBackText}>←</Text>
              </Pressable>
            </View>
            <Text style={styles.mainTitle}>Pedido de aroma</Text>
            <Text style={styles.emptyInstallations}>{orderDetailError || 'Cargando pedido…'}</Text>
          </View>
        </SafeAreaView>
      ))}
      {screen === 'cliente' && renderClient()}

      {screen === 'catalogo' && currentRole === 'cliente' && requestedFragrance === 'Cesta' ? (
        <View style={styles.moreOverlay}>
          <View style={styles.orderDialog}>
            <View style={styles.notificationHeader}>
              <View style={styles.orderDialogHeading}>
                <Text style={styles.dateText}>PEDIDO DE AROMAS</Text>
                <Text style={styles.notificationTitle}>{fragranceCartCount} unidad{fragranceCartCount === 1 ? '' : 'es'}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar pedido de aroma" disabled={!!savingFragrance} onPress={closeFragranceOrder} style={styles.notificationClose}>
                <Text style={styles.notificationCloseText}>×</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.orderInstallationList} contentContainerStyle={styles.orderInstallationContent} keyboardShouldPersistTaps="handled">
              {fragranceCartItems.map((item) => (
                <View key={item.name} style={styles.cartOrderRow}>
                  <Text style={styles.cartOrderName}>{item.name}</Text>
                  <View style={styles.cartQuantityControls}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${item.name} de la cesta`} disabled={!!savingFragrance} style={styles.cartStepButton} onPress={() => updateFragranceCart(item.name, -1)}>
                      <Text style={styles.cartStepText}>−</Text>
                    </Pressable>
                    <Text style={styles.cartQuantityText}>× {item.quantity}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Añadir ${item.name} a la cesta`} disabled={!!savingFragrance || item.quantity >= (fragranceStock.find((stock) => stock.name === item.name)?.quantity ?? 0)} style={styles.cartStepButton} onPress={() => updateFragranceCart(item.name, 1)}>
                      <Text style={styles.cartStepText}>+</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
              <Text style={styles.placementLabel}>¿Dónde colocamos estos aromas?</Text>
              <TextInput
                accessibilityLabel="Ubicación del ambientador"
                style={styles.placementInput}
                value={placementDetails}
                onChangeText={setPlacementDetails}
                placeholder="Ej.: junto a la puerta de recepción"
                placeholderTextColor={colors.muted}
                multiline
                maxLength={500}
                editable={!savingFragrance}
              />
            </ScrollView>
            {fragranceMessage ? <Text style={styles.orderError}>{fragranceMessage}</Text> : null}
            <View style={styles.orderDialogActions}>
              <Pressable accessibilityRole="button" disabled={!!savingFragrance} style={styles.orderCancel} onPress={closeFragranceOrder}>
                <Text style={styles.orderCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={!fragranceCartItems.length || !placementDetails.trim() || !!savingFragrance} style={[styles.orderConfirm, (!fragranceCartItems.length || !placementDetails.trim() || !!savingFragrance) && styles.loginButtonDisabled]} onPress={() => void handleFragranceCartSubmit()}>
                <Text style={styles.fragranceButtonText}>{savingFragrance ? 'Enviando…' : 'Enviar pedido completo'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {currentRole === 'administrador' && showMoreMenu ? (
        <View style={styles.moreOverlay}>
          <View style={styles.moreMenuCard}>
            <View style={styles.moreHeader}>
              <Text style={styles.moreTitle}>Menú</Text>
              <Pressable onPress={() => setShowMoreMenu(false)}>
                <Text style={styles.closeMore}>×</Text>
              </Pressable>
            </View>

            <View style={styles.moreGrid}>
              {moreMenuItems.map((item) => (
                <Pressable
                  key={item.key}
                  style={[styles.moreItem, item.danger && styles.moreItemDanger]}
                  onPress={() => handleMoreMenuAction(item.key)}
                >
                  <Text style={[styles.moreIcon, item.danger && styles.moreIconDanger]}>{item.icon}</Text>
                  <Text style={[styles.moreItemText, item.danger && styles.moreItemTextDanger]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : null}
      {(currentRole === 'cliente' || currentRole === 'comercial') && isAuthenticated && showAccountSecurity ? (
        <View style={styles.moreOverlay}>
          <View style={styles.accountSecurityCard}>
            <View style={styles.notificationHeader}>
              <Text style={styles.accountSecurityTitle}>Cambiar contraseña</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar cambio de contraseña" disabled={savingAccountPassword} onPress={closeAccountSecurity} style={styles.notificationClose}>
                <Text style={styles.notificationCloseText}>×</Text>
              </Pressable>
            </View>
            <Text style={styles.accountSecurityHelp}>Confirma tu contraseña actual y elige una nueva de 12 a 72 caracteres.</Text>
            <PasswordInput accessibilityLabel="Contraseña actual" style={styles.formInput} value={currentAccountPassword} onChangeText={setCurrentAccountPassword} placeholder="Contraseña actual" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} autoComplete="current-password" maxLength={72} editable={!savingAccountPassword} />
            <PasswordInput accessibilityLabel="Nueva contraseña" style={styles.formInput} value={newAccountPassword} onChangeText={setNewAccountPassword} placeholder="Nueva contraseña" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" maxLength={72} editable={!savingAccountPassword} />
            <PasswordInput accessibilityLabel="Confirmar nueva contraseña" style={styles.formInput} value={confirmAccountPassword} onChangeText={setConfirmAccountPassword} placeholder="Confirmar nueva contraseña" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" maxLength={72} editable={!savingAccountPassword} onSubmitEditing={() => void handleChangeAccountPassword()} />
            {accountPasswordError ? <Text accessibilityRole="alert" style={styles.loginError}>{accountPasswordError}</Text> : null}
            {accountPasswordNotice ? <Text style={styles.accountPasswordNotice}>{accountPasswordNotice}</Text> : null}
            <View style={styles.buttonRow}>
              <Pressable disabled={savingAccountPassword} style={styles.secondaryButton} onPress={closeAccountSecurity}><Text style={styles.secondaryButtonText}>Cerrar</Text></Pressable>
              <Pressable disabled={savingAccountPassword || !currentAccountPassword || !newAccountPassword || !confirmAccountPassword} style={[styles.primaryButton, (savingAccountPassword || !currentAccountPassword || !newAccountPassword || !confirmAccountPassword) && styles.loginButtonDisabled]} onPress={() => void handleChangeAccountPassword()}>
                <Text style={styles.primaryButtonText}>{savingAccountPassword ? 'Guardando…' : 'Actualizar'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const colors = {
  cream: '#e9e1d4',
  dark: '#0b0d0b',
  gold: '#d8b66d',
  goldSoft: '#efd8a3',
  white: '#f6f0e9',
  muted: '#706d67',
  line: '#d6c7a5',
  card: '#f3efe8',
  cardSoft: '#efe8de',
  red: '#d75d5d',
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.cream },
  safeAreaContent: { flex: 1, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  screenWrap: { flex: 1, width: '100%', position: 'relative' },
  adminScreenWrap: { maxWidth: 1100, alignSelf: 'center' },
  scrollContent: { flexGrow: 1, paddingBottom: 110 },
  landingPanel: {
    flex: 1,
    backgroundColor: colors.dark,
    ...Platform.select({ web: { backgroundImage: 'linear-gradient(180deg, #173b2b 0%, #0c1a12 52%, #080b09 100%)' } }),
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 26,
    paddingBottom: 28,
  },
  landingPanelMobile: { width: '100%', justifyContent: 'center' },
  landingPanelDesktop: { width: '100%', maxWidth: '100%', minHeight: '100%', justifyContent: 'center', paddingLeft: 20, paddingRight: 20 },
  logoCircle: { width: 72, height: 72, borderRadius: 36, borderWidth: 1.5, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginTop: 12, backgroundColor: 'rgba(216, 182, 109, 0.08)' },
  logoText: { color: colors.gold, fontSize: 32, fontWeight: '500', fontFamily: 'Georgia' },
  brand: { marginTop: 18, color: colors.gold, fontSize: 52, letterSpacing: 1.8, fontWeight: '500', fontFamily: 'Georgia', textAlign: 'center' },
  brandSub: { marginTop: 6, color: colors.gold, fontSize: 10, letterSpacing: 2.8, textTransform: 'uppercase', fontWeight: '600', textAlign: 'center' },
  tagline: { marginTop: 22, color: colors.white, textAlign: 'center', fontSize: 19, lineHeight: 28, fontStyle: 'italic', fontFamily: 'Georgia', paddingHorizontal: 28 },
  sectionLabel: { marginTop: 74, marginBottom: 12, color: colors.gold, fontSize: 11, letterSpacing: 2, fontWeight: '700', textAlign: 'center' },
  sectionLabelSmall: { color: colors.muted, fontSize: 10, letterSpacing: 2, marginTop: 2, marginBottom: 4, textTransform: 'uppercase' },
  roleCard: { width: '84%', maxWidth: 540, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.02)', borderWidth: 1, borderColor: colors.gold, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  roleIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  roleIconText: { color: colors.dark, fontSize: 18, fontWeight: '700' },
  roleCopy: { flex: 1 },
  roleTitle: { color: colors.white, fontSize: 18, fontWeight: '700' },
  roleSubtitle: { marginTop: 2, color: colors.muted, fontSize: 12 },
  layoutPanel: { width: '100%', maxWidth: 1100, flex: 1, backgroundColor: colors.cream, paddingHorizontal: 24, paddingTop: 26, paddingBottom: 110, alignSelf: 'center' },
  layoutPanelMobile: { maxWidth: 430 },
  layoutPanelDesktop: { maxWidth: 1100 },
  topHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  brandSmall: { color: colors.dark, fontSize: 20, letterSpacing: 2, fontWeight: '700', fontFamily: 'Georgia' },
  roleBadge: { maxWidth: '65%', backgroundColor: 'rgba(0,0,0,0.03)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.line },
  roleBadgeText: { color: colors.dark, fontSize: 10, letterSpacing: 1.5, fontWeight: '700' },
  dateText: { color: colors.muted, fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 2, marginBottom: 4 },
  mainTitle: { color: colors.dark, fontSize: 40, lineHeight: 46, fontWeight: '700', fontFamily: 'Georgia', marginBottom: 18 },
  featureCard: { backgroundColor: colors.dark, borderRadius: 26, paddingHorizontal: 22, paddingVertical: 20, marginBottom: 18, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 4, borderWidth: 1, borderColor: 'rgba(216,182,109,0.2)' },
  featureLabel: { color: colors.gold, fontSize: 11, letterSpacing: 1.8, textTransform: 'uppercase', fontWeight: '700', marginBottom: 8 },
  featureName: { color: colors.white, fontSize: 30, fontWeight: '700', fontFamily: 'Georgia', marginBottom: 6 },
  featureDate: { color: colors.white, fontSize: 16, opacity: 0.9 },
  noticeBanner: { backgroundColor: colors.dark, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 14, borderWidth: 1, borderColor: colors.gold },
  noticeText: { color: colors.white, fontSize: 12, fontWeight: '600' },
  infoCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, marginTop: 16, marginBottom: 10, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  closeLink: { color: colors.red, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  miniListRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, marginTop: 10 },
  miniTitle: { color: colors.dark, fontSize: 15, fontWeight: '700' },
  miniDetail: { color: colors.muted, fontSize: 12, marginTop: 2 },
  smallTag: { backgroundColor: colors.cardSoft, borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 8, paddingVertical: 6 },
  smallTagText: { color: colors.dark, fontSize: 10, fontWeight: '700' },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  metricCard: { flexBasis: '47%', flexGrow: 1, minWidth: 0, backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 18, paddingVertical: 16, minHeight: 120, justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  metricIcon: { color: colors.gold, fontSize: 24, marginBottom: 8, textAlign: 'center' },
  metricValue: { color: colors.dark, fontSize: 28, fontWeight: '700', lineHeight: 32, fontFamily: 'Georgia' },
  metricLabel: { marginTop: 4, color: colors.dark, fontSize: 14 },
  sectionTitle: { color: colors.dark, fontSize: 20, fontWeight: '700', marginBottom: 14, fontFamily: 'Georgia' },
  adminRestockList: { marginTop: 16 },
  clientListHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  clientListTitle: { flex: 1, minWidth: 140, marginBottom: 0 },
  clientSearchInput: { minHeight: 42, width: 210, maxWidth: '48%', backgroundColor: colors.white, color: colors.dark, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 10, fontSize: 13 },
  clientCategoryFilters: { height: 42, flexGrow: 0, flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 0 },
  clientCategoryFilter: { height: 34, minHeight: 34, alignSelf: 'center', flexShrink: 0, justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 0, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  clientCategoryFilterActive: { backgroundColor: colors.dark, borderColor: colors.dark },
  clientCategoryFilterText: { color: colors.dark, fontSize: 11, fontWeight: '600' },
  clientCategoryFilterTextActive: { color: colors.gold },
  clientPagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 },
  pageButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  pageButtonText: { color: colors.dark, fontSize: 12, fontWeight: '700' },
  clientPageLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  requestList: { gap: 12 },
  requestCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16 },
  requestTextWrap: { flex: 1, paddingRight: 12 },
  requestTitle: { color: colors.dark, fontSize: 18, marginBottom: 4, fontWeight: '500' },
  requestSubtitle: { color: colors.muted, fontSize: 13 },
  statusPill: { backgroundColor: colors.cardSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.line },
  statusText: { color: colors.dark, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  filterPill: { borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.02)', borderWidth: 1, borderColor: colors.line, paddingHorizontal: 18, paddingVertical: 9 },
  filterPillActive: { backgroundColor: colors.dark, borderColor: colors.dark },
  filterText: { color: colors.dark, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: colors.white },
  requestListDetail: { gap: 12 },
  detailCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2, borderLeftWidth: 3, borderLeftColor: colors.gold },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardClient: { color: colors.muted, fontSize: 10, letterSpacing: 1.8, lineHeight: 15, textTransform: 'uppercase', flex: 1, paddingRight: 12 },
  cardTitle: { color: colors.dark, fontSize: 20, fontWeight: '700', marginBottom: 4 },
  cardDetail: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  cardNote: { color: colors.dark, fontSize: 14, fontStyle: 'italic', marginBottom: 18 },
  commercialRequests: { marginTop: 24, gap: 12 },
  buttonRow: { flexDirection: 'row', gap: 12 },
  secondaryButton: { flex: 1, backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.red, borderRadius: 999, paddingVertical: 12, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  secondaryButtonText: { color: colors.red, fontSize: 14, fontWeight: '700' },
  primaryButton: { flex: 1, backgroundColor: colors.gold, borderRadius: 999, paddingVertical: 12, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  primaryButtonText: { color: colors.dark, fontSize: 14, fontWeight: '700' },
  fullButton: { backgroundColor: colors.cardSoft, borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingVertical: 12, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  fullButtonText: { color: colors.dark, fontWeight: '700', fontSize: 14 },
  requestDetailsInput: { minHeight: 92, textAlignVertical: 'top', marginBottom: 12 },
  loginCard: { width: '100%', maxWidth: 460, marginTop: 28, padding: 22, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(216,182,109,0.55)', backgroundColor: 'rgba(255,255,255,0.035)' },
  loginHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  loginCopy: { flex: 1 },
  loginTitle: { color: colors.white, fontSize: 21, fontWeight: '700' },
  loginSubtitle: { color: colors.muted, fontSize: 12, marginTop: 4 },
  loginInput: { minHeight: 50, color: colors.white, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(216,182,109,0.4)', borderRadius: 10, paddingHorizontal: 14, marginBottom: 12, fontSize: 15 },
  loginError: { color: '#ff9b8f', fontSize: 13, marginBottom: 12 },
  loginNotice: { backgroundColor: 'rgba(216,182,109,0.1)', borderWidth: 1, borderColor: colors.gold, borderRadius: 10, padding: 12, marginBottom: 14 },
  loginNoticeText: { color: colors.white, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  loginButton: { minHeight: 48, borderRadius: 10, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  loginButtonDisabled: { opacity: 0.6 },
  loginButtonText: { color: colors.dark, fontSize: 14, fontWeight: '700' },
  loginBackButton: { alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  loginBackText: { color: colors.gold, fontSize: 13, fontWeight: '600' },
  catalogIntro: { color: colors.muted, fontSize: 14, marginTop: -10, marginBottom: 18 },
  scentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingBottom: 12 },
  scentCard: { width: '48%', minHeight: 190, flexGrow: 1, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, overflow: 'hidden' },
  scentSwatch: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  scentIcon: { fontSize: 24 },
  scentCopy: { flex: 1 },
  scentFamily: { color: colors.muted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  scentName: { color: colors.dark, fontSize: 18, fontWeight: '700', marginTop: 3, marginBottom: 5 },
  scentNote: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  scentSampleBar: { height: 4, borderRadius: 2, marginTop: 12, opacity: 0.8 },
  stockLabel: { color: colors.muted, fontSize: 12, marginTop: 10, marginBottom: 8 },
  fragranceButton: { backgroundColor: colors.gold, borderRadius: 8, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  fragranceButtonText: { color: colors.dark, fontSize: 12, fontWeight: '700' },
  cartQuantityControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 6 },
  cartStepButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.white },
  cartStepText: { color: colors.dark, fontSize: 18, fontWeight: '700' },
  cartQuantityText: { minWidth: 62, color: colors.dark, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  fragranceCartSummary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 8, padding: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  fragranceCartSummaryText: { flex: 1, color: colors.dark, fontSize: 13, fontWeight: '600' },
  cartOrderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line },
  cartOrderName: { flex: 1, color: colors.dark, fontSize: 14, fontWeight: '700' },
  stockControls: { flexDirection: 'row', gap: 6 },
  stockInput: { flex: 1, minWidth: 0, minHeight: 40, backgroundColor: colors.white, color: colors.dark, borderColor: colors.line, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8 },
  stockSave: { backgroundColor: colors.gold, borderRadius: 8, minHeight: 40, justifyContent: 'center', paddingHorizontal: 9 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notificationButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dark, borderWidth: 1, borderColor: colors.gold },
  notificationBell: { fontSize: 19 },
  notificationBadge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  notificationBadgeText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  notificationPanel: { position: 'absolute', top: 78, right: 20, width: '90%', maxWidth: 360, height: '60%', maxHeight: 500, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.gold, borderRadius: 8, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  routePlannerCard: { width: '100%', maxWidth: 540, maxHeight: '82%', backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.gold, borderRadius: 8, overflow: 'hidden' },
  routePlannerHelp: { color: colors.dark, fontSize: 13, lineHeight: 19, paddingHorizontal: 16, paddingTop: 12 },
  routePlannerCaveat: { color: colors.muted, fontSize: 11, lineHeight: 16, paddingHorizontal: 16, paddingVertical: 8 },
  routeStopsList: { flexGrow: 0, flexShrink: 1 },
  routeStopsContent: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  routeStopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  routeStopNumber: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.dark, color: colors.gold, textAlign: 'center', textAlignVertical: 'center', fontSize: 12, fontWeight: '700', overflow: 'hidden', paddingTop: 5 },
  routeStopDetails: { flex: 1 },
  routeStopName: { color: colors.dark, fontSize: 14, fontWeight: '700' },
  routeOpenButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gold, borderRadius: 8, paddingHorizontal: 12, marginTop: 4 },
  routeOpenButtonText: { color: colors.dark, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  notificationHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8, paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.line },
  notificationTitle: { color: colors.dark, fontFamily: 'Georgia', fontWeight: '700', fontSize: 20 },
  notificationClose: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  notificationCloseText: { color: colors.dark, fontSize: 26 },
  notificationList: { paddingHorizontal: 16, paddingBottom: 16 },
  notificationEmpty: { color: colors.muted, fontSize: 13, paddingVertical: 16 },
  notificationRow: { paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.line },
  notificationRowRead: { opacity: 0.55 },
  notificationRead: { marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.dark },
  notificationReadText: { color: colors.gold, fontSize: 11, fontWeight: '700' },
  notificationDelete: { marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.red, backgroundColor: 'rgba(215, 93, 93, 0.08)' },
  notificationDeleteText: { color: colors.red, fontSize: 11, fontWeight: '700' },
  notificationOrder: { color: colors.dark, fontSize: 14, fontWeight: '700' },
  notificationClient: { color: colors.dark, fontSize: 13, marginTop: 4 },
  notificationDate: { color: colors.muted, fontSize: 11, marginTop: 4 },
  detailBack: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  detailBackText: { color: colors.dark, fontSize: 24 },
  detailDate: { color: colors.muted, fontSize: 13, marginTop: -8, marginBottom: 8 },
  detailSection: { color: colors.dark, fontFamily: 'Georgia', fontSize: 20, fontWeight: '700', marginTop: 22, marginBottom: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 11, gap: 12 },
  detailLabel: { color: colors.muted, fontSize: 13, width: 125 },
  detailValue: { color: colors.dark, fontSize: 14, flex: 1 },
  placementDetail: { color: colors.dark, fontSize: 14, lineHeight: 21 },
  orderDialog: { width: '100%', maxWidth: 480, maxHeight: '80%', backgroundColor: colors.card, borderRadius: 8, borderWidth: 1, borderColor: colors.gold, overflow: 'hidden' },
  orderDialogHeading: { flex: 1 },
  orderInstallationList: { flexGrow: 0, flexShrink: 1 },
  orderInstallationContent: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  placementLabel: { color: colors.dark, fontWeight: '700', fontSize: 14, marginTop: 10 },
  placementInput: { minHeight: 90, backgroundColor: colors.white, color: colors.dark, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 12, fontSize: 14, textAlignVertical: 'top' },
  orderError: { color: colors.red, fontSize: 13, paddingHorizontal: 16, paddingBottom: 8 },
  orderDialogActions: { flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderColor: colors.line },
  orderCancel: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  orderCancelText: { color: colors.dark, fontSize: 13, fontWeight: '700' },
  orderConfirm: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gold, borderRadius: 8 },
  emptyInstallations: { color: colors.muted, fontSize: 13, paddingVertical: 10 },
  addInstallationButton: { marginTop: 14 },
  formInput: { minHeight: 46, color: colors.dark, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, marginTop: 10, fontSize: 14 },
  accountSecurityCard: { width: '100%', maxWidth: 460, backgroundColor: colors.cream, borderRadius: 14, padding: 20, borderWidth: 1, borderColor: colors.line },
  accountSecurityTitle: { flex: 1, color: colors.dark, fontSize: 20, fontWeight: '700', fontFamily: 'Georgia' },
  accountSecurityHelp: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: 8 },
  accountPasswordNotice: { color: '#35674a', fontSize: 13, marginTop: 12, lineHeight: 18 },
  installationNumberRow: { flexDirection: 'row', gap: 10 },
  installationNumberInput: { flex: 1 },
  formLabel: { color: colors.dark, fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 8 },
  scentChoiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  scentChoice: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  scentChoiceActive: { backgroundColor: colors.dark, borderColor: colors.dark },
  scentChoiceSwatch: { width: 10, height: 10, borderRadius: 5 },
  scentChoiceText: { color: colors.dark, fontSize: 11, fontWeight: '600' },
  scentChoiceTextActive: { color: colors.white },
  deleteButton: { marginTop: 12, alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(215, 93, 93, 0.08)', borderWidth: 1, borderColor: colors.red },
  deleteButtonText: { color: colors.red, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  bottomNavPosition: { position: 'absolute', left: 0, right: 0, bottom: 18, alignItems: 'center', paddingHorizontal: 20 },
  bottomNav: { width: '100%', maxWidth: 1050, minHeight: 66, backgroundColor: colors.dark, borderRadius: 22, paddingVertical: 8, paddingHorizontal: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.dark, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  navItem: { flex: 1, minWidth: 0, maxWidth: 180, height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 5, paddingHorizontal: 2 },
  navItemActive: { backgroundColor: 'rgba(255,255,255,0.06)' },
  navIcon: { color: colors.gold, fontSize: 18, marginBottom: 4 },
  navIconActive: { color: colors.white },
  navLabel: { maxWidth: '100%', color: colors.gold, fontSize: 9, fontWeight: '600', textAlign: 'center' },
  navLabelActive: { color: colors.white },
  moreOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(12, 11, 11, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  moreMenuCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: colors.cream,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  moreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  moreTitle: { color: colors.dark, fontSize: 26, fontWeight: '700', fontFamily: 'Georgia' },
  closeMore: { color: colors.dark, fontSize: 28, fontWeight: '400' },
  moreGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  moreItem: {
    width: '30%',
    minHeight: 90,
    backgroundColor: colors.cardSoft,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  moreItemDanger: { borderColor: colors.red },
  moreIcon: { color: colors.dark, fontSize: 28, marginBottom: 6 },
  moreIconDanger: { color: colors.red },
  moreItemText: { color: colors.dark, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  moreItemTextDanger: { color: colors.red },
});
