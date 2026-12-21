const state = {

 

  services: [],

 

  authorizations: [],

 

  providers: [],

 

  clients: [],

 

  vehicles: [],

 

  memberships: [],

 

  towQuotes: new Map(),

 

  providerLocations: new Map()

 

};

 

let firebaseReady = false;

 

let db = null;

 

let firestoreCollection = null;

 

let firestoreOnSnapshot = null;

 

let firestoreCollectionGroup = null;

 

let firestoreDoc = null;

 

let firestoreGetDoc = null;

 

let firestoreUpdateDoc = null;

 

let firestoreServerTimestamp = null;

 

let firestoreSetDoc = null;

 

let firestoreWriteBatch = null;

 

let firestoreTimestamp = null;

 

let firestoreGetDocs = null;

 

let firestoreRunTransaction = null;

 

let unsubscribeServices = null;

 

let unsubscribeProviders = null;

 

let unsubscribeProviderLocations = null;

 

let unsubscribeClients = null;

 

let unsubscribeVehicles = [];

 

let unsubscribeMemberships = null;

 

let towQuoteUnsubscribers = new Map();

 

const vehicleSnapshotsByUser = new Map();

 

const kpiTopData = [

 

  ["Pendientes","0","◷","pending"],

 

  ["Asignados","0","▣","assigned"],

 

  ["En camino","0","▰","onway"],

 

  ["En sitio","0","⌖","onsite"],

 

  ["Finalizados hoy","0","✓","done"],

 

  ["Cancelados hoy","0","×","cancelled"]

 

];

 

const kpiBottomData = [

 

  ["Proveedores disponibles","0","♟",""],

 

  ["Proveedores ocupados","0","♟","cancelled"],

 

  ["Clientes registrados","0","♟",""],

 

  ["Membresías activas","0","▤","onway"],

 

  ["Autorizaciones pendientes","0","▣","assigned"],

 

  ["Ingresos del día","$0.00","$","onway"]

 

];

 

const statusClass = value =>

 

  "status-" +

 

  String(value || "")

 

    .toLowerCase()

 

    .normalize("NFD")

 

    .replace(/[\u0300-\u036f]/g,"")

 

    .replace(/\s+/g,"-");

 

function escaparHtml(valor){

 

  return String(valor ?? "")

 

    .replaceAll("&","&amp;")

 

    .replaceAll("<","&lt;")

 

    .replaceAll(">","&gt;")

 

    .replaceAll('"',"&quot;")

 

    .replaceAll("'","&#039;");

 

}

 

function texto(valor, alternativa = ""){

 

  const salida = String(valor ?? "").trim();

 

  return salida || alternativa;

 

}

 

function normalizarEstadoServicio(valor){

 

  const estado = String(valor || "")

 

    .trim()

 

    .toLowerCase()

 

    .normalize("NFD")

 

    .replace(/[\u0300-\u036f]/g,"")

 

    .replace(/\s+/g,"_");

 

  const equivalencias = {

 

    pendiente_cabina: "Pendiente",

 

    pendiente_cotizacion: "Pendiente cotización",

 

    esperando_autorizacion_cliente: "Esperando autorización cliente",

 

    solicitado: "Pendiente",

 

    pendiente: "Pendiente",

 

    buscando_proveedor: "Pendiente",

 

    asignado: "Asignado",

 

    aceptado: "Asignado",

 

    en_camino: "En camino",

 

    en_ruta: "En camino",

 

    arribo: "En sitio",

 

    en_sitio: "En sitio",

 

    en_proceso: "En sitio",

 

    en_traslado: "En sitio",

 

    destino: "En sitio",

 

    finalizado: "Finalizado",

 

    terminado: "Finalizado",

 

    completado: "Finalizado",

 

    cancelado: "Cancelado",

 

    cancelada: "Cancelado"

 

  };

 

  return equivalencias[estado] || (valor ? String(valor) : "Pendiente");

 

}

 

function normalizarTipoServicio(valor){

 

  const tipo = String(valor || "")

 

    .trim()

 

    .toLowerCase()

 

    .normalize("NFD")

 

    .replace(/[\u0300-\u036f]/g,"")

 

    .replace(/_/g," ");

 

  const equivalencias = {

 

    ajustador: "Ajustador",

 

    abogado: "Abogado",

 

    "auxilio vial": "Auxilio Vial",

 

    auxilio: "Auxilio Vial",

 

    grua: "Grúa"

 

  };

 

  return equivalencias[tipo] || (valor ? String(valor) : "Servicio");

 

}

 

function obtenerMilisegundos(valor){

 

  if (!valor) return 0;

 

  if (typeof valor?.toDate === "function") {

 

    return valor.toDate().getTime();

 

  }

 

  if (typeof valor?.seconds === "number") {

 

    return valor.seconds * 1000;

 

  }

 

  const fecha = new Date(valor);

 

  return Number.isNaN(fecha.getTime()) ? 0 : fecha.getTime();

 

}

 

function esHoy(valor){

 

  const ms = obtenerMilisegundos(valor);

 

  if (!ms) return false;

 

  const fecha = new Date(ms);

 

  const hoy = new Date();

 

  return (

 

    fecha.getFullYear() === hoy.getFullYear() &&

 

    fecha.getMonth() === hoy.getMonth() &&

 

    fecha.getDate() === hoy.getDate()

 

  );

 

}

 

function formatearHora(valor){

 

  const ms = obtenerMilisegundos(valor);

 

  if (!ms) return "Sin hora";

 

  return new Date(ms).toLocaleTimeString("es-MX",{

 

    hour:"2-digit",

 

    minute:"2-digit"

 

  });

 

}

 

function formatearDinero(valor){

 

  return new Intl.NumberFormat("es-MX",{

 

    style:"currency",

 

    currency:"MXN"

 

  }).format(Number(valor) || 0);

 

}

 

function convertirImporteANumero(valor){

 

  if (typeof valor === "number") {

 

    return Number.isFinite(valor) ? valor : 0;

 

  }

 

  if (valor == null) return 0;

 

  const limpio = String(valor)

 

    .replace(/[^0-9.-]/g,"")

 

    .trim();

 

  const numero = Number(limpio);

 

  return Number.isFinite(numero) ? numero : 0;

 

}

 

function obtenerNombreCliente(datos = {}){

 

  return texto(

 

    datos.cliente?.nombre ||

 

    datos.nombreCliente ||

 

    datos.nombre ||

 

    datos.clienteNombre,

 

    "Cliente"

 

  );

 

}

 

function obtenerNombreProveedor(datos = {}){

 

  return texto(

 

    datos.asignacion?.nombreProveedor ||

 

    datos.proveedor?.nombre ||

 

    datos.nombreProveedor,

 

    "Sin asignar"

 

  );

 

}

 

function calcularCostoServicioFallback(datos = {}, tipoVisible = ""){

 

  const tipo = String(

 

    datos.servicio?.nombre ||

 

    datos.servicio?.tipo ||

 

    datos.tipoServicio ||

 

    tipoVisible ||

 

    ""

 

  )

 

    .trim()

 

    .toLowerCase()

 

    .normalize("NFD")

 

    .replace(/[\u0300-\u036f]/g,"")

 

    .replace(/_/g," ");

 

  if (tipo === "grua") {

 

    return 0;

 

  }

 

  const cliente = datos.cliente || {};

 

  const tieneMembresia =

 

    cliente.tieneMembresia === true &&

 

    String(cliente.estadoMembresia || "").toLowerCase() === "activa";

 

  if (!tieneMembresia) {

 

    const sinMembresia = {

 

      ajustador: 1800,

 

      abogado: 2400,

 

      "auxilio vial": 380

 

    };

 

    return sinMembresia[tipo] || 0;

 

  }

 

  if (String(cliente.tipoCliente || "").toLowerCase() === "servicio_publico") {

 

    const servicioPublico = {

 

      ajustador: 500,

 

      abogado: 900,

 

      "auxilio vial": 190

 

    };

 

    return servicioPublico[tipo] || 0;

 

  }

 

  const particular = {

 

    ajustador: 500,

 

    abogado: 900,

 

    "auxilio vial": 190

 

  };

 

  return particular[tipo] || 0;

 

}

 

function convertirSolicitud(doc){

 

  const datos = doc.data();

 

  const fechaCreacion =

 

    datos.creadoEn ||

 

    datos.fechaCreacion ||

 

    datos.fechaSolicitud ||

 

    datos.fecha ||

 

    null;

 

  const estadoNormalizado = normalizarEstadoServicio(datos.estado);

 

  const fechaFinalizacion =

 

    datos.fechaFinalizacion ||

 

    datos.finalizadoEn ||

 

    datos.fechaTermino ||

 

    datos.fechaFinalizado ||

 

    (

 

      estadoNormalizado === "Finalizado"

 

        ? (

 

            datos.actualizadoEn ||

 

            datos.fechaActualizacion ||

 

            fechaCreacion

 

          )

 

        : null

 

    );

 

  const tipo =

 

    datos.servicio?.tipo ||

 

    datos.servicio?.nombre ||

 

    datos.tipoServicio ||

 

    datos.servicio ||

 

    "";

 

  const montoGuardado =

 

    convertirImporteANumero(

 

      datos.total ??

 

      datos.importeTotal ??

 

      datos.precioCliente ??

 

      datos.costoCliente ??

 

      datos.monto ??

 

      datos.costoServicio ??

 

      0

 

    );

 

  const monto =

 

    montoGuardado > 0

 

      ? montoGuardado

 

      : calcularCostoServicioFallback(

 

          datos,

 

          normalizarTipoServicio(tipo)

 

        );

 

  return {

 

    id: doc.id,

 

    raw: datos,

 

    folio: texto(datos.folio || datos.folioOficial, doc.id.slice(0,8).toUpperCase()),

 

    cliente: obtenerNombreCliente(datos),

 

    servicio: normalizarTipoServicio(tipo),

 

    proveedor: obtenerNombreProveedor(datos),

 

    uidProveedor: texto(

 

      datos.asignacion?.uidProveedor ||

 

      datos.uidProveedor ||

 

      datos.proveedorId,

 

      ""

 

    ),

 

    estado: estadoNormalizado,

 

    estadoRaw: datos.estado || "",

 

    hora: formatearHora(fechaCreacion),

 

    fecha: fechaCreacion,

 

    fechaCreacion,

 

    fechaFinalizacion,

 

    monto

 

  };

 

}

 

function obtenerEstadoProveedor(datos = {}){

 

  const estadoConexion = String(

 

    datos.estadoConexion ||

 

    datos.estado ||

 

    datos.status ||

 

    ""

 

  ).trim().toLowerCase();

 

  if (

 

    datos.bajaAdmin === true ||

 

    datos.suspendido === true ||

 

    datos.activo === false ||

 

    estadoConexion === "suspendido" ||

 

    estadoConexion === "baja"

 

  ) {

 

    return "Baja";

 

  }

 

  if (

 

    datos.ocupado === true ||

 

    estadoConexion === "ocupado" ||

 

    Boolean(datos.servicioActualId)

 

  ) {

 

    return "Ocupado";

 

  }

 

  if (

 

    datos.disponible === true ||

 

    estadoConexion === "disponible" ||

 

    estadoConexion === "conectado" ||

 

    estadoConexion === "en_linea"

 

  ) {

 

    return "Disponible";

 

  }

 

  if (

 

    estadoConexion === "desconectado" ||

 

    datos.disponible === false

 

  ) {

 

    return "Desconectado";

 

  }

 

  return "Disponible";

 

}

 

function convertirProveedor(doc){

 

  const datos = doc.data();

 

  return {

 

    id: doc.id,

 

    uid: texto(

 

      datos.uid ||

 

      datos.usuarioId ||

 

      datos.uidProveedor ||

 

      doc.id,

 

      doc.id

 

    ),

 

    raw: datos,

 

    name: texto(

 

      datos.nombre ||

 

      datos.nombreCompleto ||

 

      datos.razonSocial ||

 

      datos.nombreProveedor,

 

      "Proveedor"

 

    ),

 

    type: normalizarTipoServicio(

 

      datos.tipoProveedor ||

 

      datos.tipo ||

 

      datos.servicio ||

 

      ""

 

    ),

 

    rating: Number(datos.calificacion || datos.rating || datos.promedioCalificacion || 0).toFixed(1),

 

    status: obtenerEstadoProveedor(datos),

 

    services: Number(datos.serviciosRealizados || datos.totalServicios || datos.servicios || 0),

 

    telefono: texto(datos.telefono || datos.celular, "No registrado")

 

  };

 

}

 

function clienteTieneMembresia(datos = {}){

 

  const estado = String(

 

    datos.estadoMembresia ||

 

    datos.membresia?.estado ||

 

    ""

 

  ).toLowerCase();

 

  return (

 

    estado === "activa" && Boolean(datos.numeroMiembro || datos.numeroMembresia || datos.numeroSocio) && obtenerMilisegundos(datos.finVigencia || datos.vigencia || datos.fechaFin) > Date.now()

 

  );

 

}

 

function contarVehiculosCliente(datos = {}){

 

  if (Array.isArray(datos.vehiculos)) return datos.vehiculos.length;

 

  if (datos.vehiculos && typeof datos.vehiculos === "object") {

 

    return Object.keys(datos.vehiculos).length;

 

  }

 

  if (

 

    datos.vehiculoPrincipal ||

 

    datos.marca ||

 

    datos.placas ||

 

    datos.serie

 

  ) {

 

    return 1;

 

  }

 

  return 0;

 

}

 

function convertirCliente(doc){

 

  const datos = doc.data();

 

  return {

 

    id: doc.id,

 

    raw: datos,

 

    name: texto(

 

      datos.nombre ||

 

      datos.nombreCompleto ||

 

      datos.displayName,

 

      "Cliente"

 

    ),

 

    phone: texto(datos.telefono || datos.celular, "No registrado"),

 

    membership:

 

      datos.numeroMiembro ||

 

      datos.numeroMembresia ||

 

      datos.numeroSocio ||

 

      (clienteTieneMembresia(datos) ? "Membresía activa" : "Sin membresía"),

 

    hasMembership: clienteTieneMembresia(datos),

 

    vehicles: contarVehiculosCliente(datos),

 

    services: Number(datos.totalServicios || datos.serviciosRealizados || 0),

 

    status:

 

      datos.suspendido === true ||

 

      datos.activo === false

 

        ? "Suspendido"

 

        : "Activo"

 

  };

 

}

 

function obtenerIniciales(nombre){

 

  const partes = String(nombre || "")

 

    .trim()

 

    .split(/\s+/)

 

    .filter(Boolean);

 

  if (!partes.length) return "CL";

 

  return partes

 

    .slice(0,2)

 

    .map(p => p.charAt(0).toUpperCase())

 

    .join("");

 

}

 

function tiempoRelativo(valor){

 

  const ms = obtenerMilisegundos(valor);

 

  if (!ms) return "Sin fecha";

 

  const diferencia = Math.max(0,Date.now() - ms);

 

  const minutos = Math.floor(diferencia / 60000);

 

  if (minutos < 1) return "Ahora";

 

  if (minutos < 60) return `Hace ${minutos} min`;

 

  const horas = Math.floor(minutos / 60);

 

  if (horas < 24) return `Hace ${horas} ${horas === 1 ? "hora" : "horas"}`;

 

  const dias = Math.floor(horas / 24);

 

  return `Hace ${dias} ${dias === 1 ? "día" : "días"}`;

 

}

 

function reconstruirAutorizaciones(){

 

  state.authorizations = state.vehicles

 

    .filter(v =>

 

      v.estadoMembresiaVehiculo === "pendiente_autorizacion" ||

 

      v.requiereAutorizacion === true

 

    )

 

    .map(v => {

 

      const cliente = state.clients.find(c => c.id === v.uidCliente);

 

      const nombre = cliente?.name || "Cliente";

 

      const membresia =

 

        v.numeroMembresiaSolicitada ||

 

        cliente?.membership ||

 

        "Sin número";

 

      return {

 

        vehicleId: v.id,

 

        uidCliente: v.uidCliente,

 

        path: v.path,

 

        initials: obtenerIniciales(nombre),

 

        name: nombre,

 

        detail: `Vehículo: ${v.placas || "Sin placas"} | ${v.marca || ""} ${v.subMarca || ""}`.trim(),

 

        type: "Vehículo",

 

        time: tiempoRelativo(v.solicitudMembresiaEn || v.creadoEn),

 

        membership: membresia,

 

        raw: v.raw

 

      };

 

    })

 

    .sort((a,b) =>

 

      obtenerMilisegundos(b.raw?.solicitudMembresiaEn || b.raw?.creadoEn) -

 

      obtenerMilisegundos(a.raw?.solicitudMembresiaEn || a.raw?.creadoEn)

 

    );

 

}

 

function servicioMantieneProveedorOcupado(servicio){

 

  if (!servicio?.uidProveedor) return false;

 

  return [

 

    "Asignado",

 

    "En camino",

 

    "En sitio"

 

  ].includes(servicio.estado);

 

}

 

function obtenerUidsProveedoresOcupados(){

 

  return new Set(

 

    state.services

 

      .filter(servicioMantieneProveedorOcupado)

 

      .map(s => String(s.uidProveedor || "").trim())

 

      .filter(Boolean)

 

  );

 

}

 

function proveedorCoincideConUid(proveedor, uid){

 

  const objetivo = String(uid || "").trim();

 

  if (!objetivo) return false;

 

  const candidatos = [

 

    proveedor?.id,

 

    proveedor?.uid,

 

    proveedor?.raw?.uid,

 

    proveedor?.raw?.usuarioId,

 

    proveedor?.raw?.uidProveedor

 

  ]

 

    .map(v => String(v || "").trim())

 

    .filter(Boolean);

 

  return candidatos.includes(objetivo);

 

}

 

function proveedorEstaDeBaja(proveedor){

 

  return (

 

    proveedor?.status === "Baja" ||

 

    proveedor?.raw?.bajaAdmin === true ||

 

    proveedor?.raw?.suspendido === true ||

 

    proveedor?.raw?.activo === false ||

 

    String(proveedor?.raw?.estadoConexion || "").toLowerCase() === "suspendido"

 

  );

 

}

 

function proveedorTieneServicioActivo(proveedor){

 

  if (proveedorEstaDeBaja(proveedor)) return false;

 

  const uidsOcupados = obtenerUidsProveedoresOcupados();

 

  if (

 

    proveedor?.status === "Ocupado" ||

 

    proveedor?.raw?.estadoConexion === "ocupado" ||

 

    Boolean(proveedor?.raw?.servicioActualId)

 

  ) {

 

    return true;

 

  }

 

  return [...uidsOcupados].some(uid =>

 

    proveedorCoincideConUid(proveedor,uid)

 

  );

 

}

 

function estadoProveedorEnTiempoReal(proveedor){

 

  if (proveedorEstaDeBaja(proveedor)) {

 

    return "Baja";

 

  }

 

  if (proveedorTieneServicioActivo(proveedor)) {

 

    return "Ocupado";

 

  }

 

  return proveedor.status;

 

}

 

function recalcularKpis(){

 

  const contarEstado = estado =>

 

    state.services.filter(servicio => servicio.estado === estado).length;

 

  kpiTopData[0][1] = String(contarEstado("Pendiente"));

 

  kpiTopData[1][1] = String(contarEstado("Asignado"));

 

  kpiTopData[2][1] = String(contarEstado("En camino"));

 

  kpiTopData[3][1] = String(contarEstado("En sitio"));

 

  kpiTopData[4][1] = String(

 

    state.services.filter(

 

      s => s.estado === "Finalizado" && esHoy(s.fechaFinalizacion || s.fecha)

 

    ).length

 

  );

 

  kpiTopData[5][1] = String(

 

    state.services.filter(

 

      s => s.estado === "Cancelado" &&

 

      esHoy(

 

        s.raw?.fechaCancelacion ||

 

        s.raw?.canceladoEn ||

 

        s.raw?.actualizadoEn ||

 

        s.fecha

 

      )

 

    ).length

 

  );

 

  const proveedoresOcupados = state.providers.filter(

 

    proveedorTieneServicioActivo

 

  );

 

  const uidsServiciosActivos = obtenerUidsProveedoresOcupados();

 

  const ocupadosSinFicha = [...uidsServiciosActivos].filter(uid =>

 

    !state.providers.some(p => proveedorCoincideConUid(p,uid))

 

  ).length;

 

  const ocupados =

 

    proveedoresOcupados.length +

 

    ocupadosSinFicha;

 

  const disponibles = state.providers.filter(

 

    p =>

 

      !proveedorTieneServicioActivo(p) &&

 

      p.status === "Disponible"

 

  ).length;

 

  const conectados = disponibles + ocupados;

 

  const membresias = state.clients.filter(c => c.hasMembership).length;

 

  const ingresosHoy = state.services

 

    .filter(

 

      s =>

 

        s.estado === "Finalizado" &&

 

        esHoy(s.fechaFinalizacion || s.fecha)

 

    )

 

    .reduce(

 

      (total,s) => total + (Number(s.monto) || 0),

 

      0

 

    );

 

  kpiBottomData[0][1] = String(disponibles);

 

  kpiBottomData[1][1] = String(ocupados);

 

  kpiBottomData[2][1] = state.clients.length.toLocaleString("es-MX");

 

  kpiBottomData[3][1] = membresias.toLocaleString("es-MX");

 

  const proveedoresPendientesAutorizacion =

 

    obtenerProveedoresPendientesAutorizacion().length;

 

  const totalAutorizacionesPendientes =

 

    state.authorizations.length +

 

    proveedoresPendientesAutorizacion;

 

  kpiBottomData[4][1] = String(totalAutorizacionesPendientes);

 

  kpiBottomData[5][1] = formatearDinero(ingresosHoy);

 

  kpiBottomData[0].sub = `de ${conectados} conectados`;

 

  kpiBottomData[1].sub = `de ${conectados} conectados`;

 

  kpiBottomData[2].sub = "en total";

 

  kpiBottomData[3].sub = "membresías detectadas";

 

  kpiBottomData[4].sub =

 

    totalAutorizacionesPendientes > 0

 

      ? "pendientes de revisión"

 

      : "sin pendientes";

 

  kpiBottomData[5].sub = ingresosHoy > 0 ? "servicios finalizados hoy" : "sin importes registrados";

 

  const badge = document.getElementById("authBadge");

 

  if (badge) {

 

    badge.textContent = String(totalAutorizacionesPendientes);

 

  }

 

  renderKpis();

 

}

 

function renderKpis(){

  if (!document.getElementById("asClickPendingBlinkStyle")) {

    const style = document.createElement("style");

    style.id = "asClickPendingBlinkStyle";

    style.textContent = `

      @keyframes asClickPendingBlink {

        0%, 100% {

          border-color: #ff2b2b;

          box-shadow: 0 0 0 rgba(255,43,43,0);

          background-color: rgba(255,43,43,.05);

        }

        50% {

          border-color: #ff2b2b;

          box-shadow: 0 0 22px rgba(255,43,43,.95);

          background-color: rgba(255,43,43,.24);

        }

      }

      .kpi.as-click-pending-blink {

        animation: asClickPendingBlink 1s ease-in-out infinite;

      }

      .kpi.as-click-pending-blink .label,

      .kpi.as-click-pending-blink .value {

        color: #ff4b4b;

      }

    `;

    document.head.appendChild(style);

  }

  const make = ([label,value,icon,cls],index,bottom=false) => {

    const pendingBlink =

      !bottom &&

      index === 0 &&

      Number(value) > 0

        ? " as-click-pending-blink"

        : "";

    return `

    <article class="kpi ${cls}${pendingBlink}">

      <div class="label">${escaparHtml(label)}</div>

      <div class="value">${escaparHtml(value)}</div>

      <div class="sub">${

        escaparHtml(

          bottom

            ? (

                (bottom && (index >= 0) && kpiBottomData[index].sub) ||

                ""

              )

            : "Ver detalles →"

        )

      }</div>

      <div class="icon">${icon}</div>

      ${

        bottom

          ? ""

          : `<svg class="spark" viewBox="0 0 80 28"><polyline points="2,22 12,18 20,20 28,10 36,14 45,8 56,13 66,9 78,12" fill="none" stroke="currentColor" stroke-width="2"/></svg>`

      }

    </article>

  `;

  };

  const top = document.getElementById("kpiTop");

  const bottom = document.getElementById("kpiBottom");

  if (top) {

    top.innerHTML = kpiTopData.map((d,i) => make(d,i)).join("");

  }

  if (bottom) {

    bottom.innerHTML = kpiBottomData.map((d,i) => make(d,i,true)).join("");

  }

}

function cancelacionPendienteAdmin(s){

  return s?.raw?.cancelacionSolicitada === true && !["Finalizado","Cancelado"].includes(s.estado);

}

function renderAvisoCancelacionesAdmin(){

  const panel=document.getElementById("recentServicesBody")?.closest(".panel");

  if(!panel) return;

  let aviso=document.getElementById("avisoCancelacionesAdmin");

  if(!aviso){

    aviso=document.createElement("div");

    aviso.id="avisoCancelacionesAdmin";

    aviso.className="panelFooter";

    panel.querySelector(".panelHeader")?.after(aviso);

  }

  const pendientes=state.services.filter(cancelacionPendienteAdmin);

  aviso.hidden=!pendientes.length;

  aviso.style.display=pendientes.length?"flex":"none";

  aviso.innerHTML=pendientes.length

    ? `<button class="statusBadge status-cancelado" style="color:#ff7a6d" onclick="verCancelacionesAdmin()">⚠ Solicitudes de cancelación: ${pendientes.length}</button>` : "";

}

window.verCancelacionesAdmin=()=>{

  changeSection("servicios");

  const search=document.getElementById("serviceSearch");

  if(search) search.value="";

  const filtro=document.getElementById("serviceStatusFilter");

  if(filtro) filtro.value="";

  const tipo=document.getElementById("serviceTypeFilter");

  if(tipo) tipo.value="";

  renderAllServices();

};

function renderServices(){

  renderAvisoCancelacionesAdmin();

 

  const cuerpo = document.getElementById("recentServicesBody");

 

  if (!cuerpo) return;

 

  const recientes = [...state.services]

 

    .sort((a,b) => Number(cancelacionPendienteAdmin(b))-Number(cancelacionPendienteAdmin(a)) || obtenerMilisegundos(b.fecha) - obtenerMilisegundos(a.fecha))

 

    .slice(0,5);

 

  if (!recientes.length) {

 

    cuerpo.innerHTML = `

 

      <tr>

 

        <td colspan="5">No hay servicios registrados en Firebase.</td>

 

      </tr>

 

    `;

 

  } else {

 

    cuerpo.innerHTML = recientes.map(s => `

 

      <tr>

 

        <td><b>${escaparHtml(s.folio)}</b></td>

 

        <td>${escaparHtml(s.cliente)}</td>

 

        <td>${escaparHtml(s.servicio)}</td>

 

        <td><span class="statusBadge ${statusClass(s.estado)}">${escaparHtml(s.estado)}</span>${cancelacionPendienteAdmin(s) ? ` <span class="statusBadge status-cancelado">Cancelación solicitada</span>` : ""}</td>

 

        <td>${escaparHtml(s.hora)}</td>

 

      </tr>

 

    `).join("");

 

  }

 

  renderAllServices();

 

}

 

function renderAllServices(){

 

  const cuerpo = document.getElementById("allServicesBody");

 

  if (!cuerpo) return;

 

  const q = (document.getElementById("serviceSearch")?.value || "").toLowerCase();

 

  const st = document.getElementById("serviceStatusFilter")?.value || "";

 

  const ty = document.getElementById("serviceTypeFilter")?.value || "";

 

  const list = [...state.services]

 

    .sort((a,b) => Number(cancelacionPendienteAdmin(b))-Number(cancelacionPendienteAdmin(a)) || obtenerMilisegundos(b.fecha) - obtenerMilisegundos(a.fecha))

 

    .filter(s => {

 

      const txt = `${s.folio} ${s.cliente} ${s.servicio} ${s.proveedor}`.toLowerCase();

 

      return (

 

        (!q || txt.includes(q)) &&

 

        (!st || s.estado === st) &&

 

        (!ty || s.servicio === ty)

 

      );

 

    });

 

  if (!list.length) {

 

    cuerpo.innerHTML = `

 

      <tr>

 

        <td colspan="7">No hay servicios que coincidan con los filtros.</td>

 

      </tr>

 

    `;

 

    return;

 

  }

 

  cuerpo.innerHTML = list.map(s => `

 

    <tr>

 

      <td><b>${escaparHtml(s.folio)}</b></td>

 

      <td>${escaparHtml(s.cliente)}</td>

 

      <td>${escaparHtml(s.servicio)}</td>

 

      <td>${escaparHtml(s.proveedor)}</td>

 

      <td><span class="statusBadge ${statusClass(s.estado)}">${escaparHtml(s.estado)}</span>${cancelacionPendienteAdmin(s) ? ` <span class="statusBadge status-cancelado">Cancelación solicitada</span>` : ""}</td>

 

      <td>${escaparHtml(s.hora)}</td>

 

      <td><button class="tableAction" onclick="openService('${escaparHtml(s.folio)}')">Ver</button> ${servicioBorrableAdmin(s) ? `<label class="serviceDeleteChoice"><input type="checkbox" data-delete-service="${escaparHtml(s.id)}"> Seleccionar</label>` : ""}</td>

 

    </tr>

 

  `).join("");

 

}

 

function proveedorPendienteAutorizacion(proveedor){

 

  const datos = proveedor?.raw || {};

 

  const estado = String(

 

    datos.estado || ""

 

  ).trim().toLowerCase();

 

  const estadoSolicitud = String(

 

    datos.estadoSolicitud || ""

 

  ).trim().toLowerCase();

 

  return (

 

    estado === "pendiente" ||

 

    estadoSolicitud === "pendiente"

 

  );

 

}

 

function obtenerProveedoresPendientesAutorizacion(){

 

  return state.providers.filter(

 

    proveedor => proveedorPendienteAutorizacion(proveedor)

 

  );

 

}

 

function fechaSolicitudProveedor(proveedor){

 

  const datos = proveedor?.raw || {};

 

  return formatearFechaMembresia(

 

    datos.fechaSolicitud ||

 

    datos.fechaRegistro ||

 

    datos.creadoEn ||

 

    datos.createdAt ||

 

    datos.altaEn ||

 

    null

 

  );

 

}

 

function detalleProveedorPendiente(proveedor){

 

  const datos = proveedor?.raw || {};

 

  return {

 

    id: proveedor.id,

 

    name: proveedor.name || "Proveedor",

 

    type: normalizarTipoServicio(

 

      datos.tipoProveedor ||

 

      datos.tipo ||

 

      datos.tipoServicio ||

 

      proveedor?.type ||

 

      "Proveedor"

 

    ),

 

    telefono:

 

      proveedor.telefono ||

 

      datos.telefono ||

 

      datos.celular ||

 

      "No registrado",

 

    correo:

 

      datos.correo ||

 

      datos.email ||

 

      "No registrado",

 

    unidad:

 

      datos.unidad?.tipoUnidad ||

 

      datos.unidad?.tipo ||

 

      datos.tipoUnidad ||

 

      datos.vehiculo?.tipo ||

 

      "No registrada",

 

    time:

 

      fechaSolicitudProveedor(proveedor)

 

  };

 

}

 

function renderAuthorizations(){

 

  const resumen = document.getElementById("pendingAuthorizations");

 

  const tarjetas = document.getElementById("authorizationCards");

 

  const vehiculosPendientes = state.authorizations || [];

 

  const proveedoresPendientes =

 

    obtenerProveedoresPendientesAutorizacion();

 

  const totalPendientes =

 

    vehiculosPendientes.length +

 

    proveedoresPendientes.length;

 

  if (resumen) {

 

    const filas = [];

 

    proveedoresPendientes.forEach(proveedor => {

 

      const p = detalleProveedorPendiente(proveedor);

 

      filas.push(`

 

        <div class="authRow">

 

          <div class="miniAvatar">P</div>

 

          <div class="rowMain">

 

            <b>${escaparHtml(p.name)}</b>

 

            <span>Proveedor nuevo · ${escaparHtml(p.telefono)}</span>

 

          </div>

 

          <div class="rowMain">

 

            <b>${escaparHtml(p.type)}</b>

 

            <span>${escaparHtml(p.time)}</span>

 

          </div>

 

          <span class="pill">Pendiente</span>

 

        </div>

 

      `);

 

    });

 

    vehiculosPendientes.forEach(a => {

 

      filas.push(`

 

        <div class="authRow">

 

          <div class="miniAvatar">${escaparHtml(a.initials)}</div>

 

          <div class="rowMain">

 

            <b>${escaparHtml(a.name)}</b>

 

            <span>${escaparHtml(a.detail)}</span>

 

          </div>

 

          <div class="rowMain">

 

            <b>${escaparHtml(a.type)}</b>

 

            <span>${escaparHtml(a.time)}</span>

 

          </div>

 

          <span class="pill">Pendiente</span>

 

        </div>

 

      `);

 

    });

 

    resumen.innerHTML = totalPendientes

 

      ? filas.join("")

 

      : `

 

        <div class="authRow">

 

          <div class="miniAvatar">✓</div>

 

          <div class="rowMain">

 

            <b>Sin autorizaciones pendientes</b>

 

            <span>No hay proveedores ni vehículos esperando revisión.</span>

 

          </div>

 

          <div></div>

 

          <span class="statusBadge status-finalizado">0</span>

 

        </div>

 

      `;

 

  }

 

  if (tarjetas) {

 

    const cards = [];

 

    proveedoresPendientes.forEach(proveedor => {

 

      const p = detalleProveedorPendiente(proveedor);

 

      cards.push(`

 

        <article class="authCard">

 

          <div class="miniAvatar">P</div>

 

          <h3>${escaparHtml(p.name)}</h3>

 

          <p><b>Proveedor pendiente de autorización</b></p>

 

          <p>

 

            <b>Servicio:</b> ${escaparHtml(p.type)}<br>

 

            <b>Teléfono:</b> ${escaparHtml(p.telefono)}<br>

 

            <b>Correo:</b> ${escaparHtml(p.correo)}<br>

 

            <b>Unidad:</b> ${escaparHtml(p.unidad)}<br>

 

            <b>Solicitud:</b> ${escaparHtml(p.time)}

 

          </p>

 

          <div class="cardActions">

 

            <button

 

              class="approve"

 

              onclick="aprobarProveedorPendiente('${escaparHtml(p.id)}')"

 

            >

 

              Autorizar proveedor

 

            </button>

 

            <button

 

              class="reject"

 

              onclick="rechazarProveedorPendiente('${escaparHtml(p.id)}')"

 

            >

 

              Rechazar

 

            </button>

 

            <button

 

              onclick="verProveedorPendiente('${escaparHtml(p.id)}')"

 

            >

 

              Ver expediente

 

            </button>

 

          </div>

 

        </article>

 

      `);

 

    });

 

    vehiculosPendientes.forEach((a,i) => {

 

      cards.push(`

 

        <article class="authCard" data-auth="${i}">

 

          <div class="miniAvatar">${escaparHtml(a.initials)}</div>

 

          <h3>${escaparHtml(a.name)}</h3>

 

          <p>${escaparHtml(a.detail)}</p>

 

          <p>

 

            <b>Membresía:</b> ${escaparHtml(a.membership || "Sin número")}<br>

 

            <b>Tipo:</b> ${escaparHtml(a.type)}<br>

 

            <b>Solicitud:</b> ${escaparHtml(a.time)}

 

          </p>

 

          <div class="cardActions">

 

            <button class="approve" onclick="approveAuth(${i})">

 

              Aprobar

 

            </button>

 

            <button class="reject" onclick="rejectAuth(${i})">

 

              Rechazar

 

            </button>

 

            <button onclick="openAuth(${i})">

 

              Ver expediente

 

            </button>

 

          </div>

 

        </article>

 

      `);

 

    });

 

    tarjetas.innerHTML = totalPendientes

 

      ? cards.join("")

 

      : `

 

        <article class="authCard">

 

          <div class="miniAvatar">✓</div>

 

          <h3>Sin autorizaciones pendientes</h3>

 

          <p>No hay proveedores ni vehículos esperando revisión.</p>

 

        </article>

 

      `;

 

  }

 

}

 

function renderProviders(){

 

  const destacados = document.getElementById("featuredProviders");

 

  const grid = document.getElementById("providersGrid");

 

  const proveedoresTiempoReal = state.providers.map(p => ({

 

    ...p,

 

    status: estadoProveedorEnTiempoReal(p)

 

  }));

 

  const ordenados = [...proveedoresTiempoReal].sort((a,b) => {

 

    if (a.status === "Disponible" && b.status !== "Disponible") return -1;

 

    if (b.status === "Disponible" && a.status !== "Disponible") return 1;

 

    return Number(b.rating) - Number(a.rating);

 

  });

 

  if (destacados) {

 

    destacados.innerHTML = ordenados.length

 

      ? ordenados.slice(0,4).map((p,i) => `

 

          <div class="providerRow">

 

            <div class="miniAvatar">${p.type === "Grúa" ? "🚚" : p.type === "Abogado" ? "⚖" : "👤"}</div>

 

            <div class="rowMain"><b>${escaparHtml(p.name)}</b><span>${escaparHtml(p.type)}</span></div>

 

            <span class="rating">${escaparHtml(resumenEstrellasAdmin(p))}</span>

 

            <span class="statusBadge ${statusClass(p.status)}">${escaparHtml(p.status)}</span>

 

            <span class="rowMain"><span>${escaparHtml(p.services)} servicios</span></span>

 

          </div>

 

        `).join("")

 

      : `

 

          <div class="providerRow">

 

            <div class="miniAvatar">!</div>

 

            <div class="rowMain"><b>Sin proveedores</b><span>No se encontraron documentos en Firebase.</span></div>

 

            <span></span><span></span><span></span>

 

          </div>

 

        `;

 

  }

 

  if (grid) {

 

    grid.innerHTML = ordenados.length

 

      ? ordenados.map((p,i) => `

 

          <article class="providerCard">

 

            <div class="miniAvatar">${p.type === "Grúa" ? "🚚" : p.type === "Abogado" ? "⚖" : "👤"}</div>

 

            <h3>${escaparHtml(p.name)}</h3>

 

            <p>

 

              ${escaparHtml(p.type)}<br>

 

              ${escaparHtml(resumenEstrellasAdmin(p))}<br>

 

              ${escaparHtml(p.services)} servicios realizados<br>

 

              ${escaparHtml(p.telefono)}

 

            </p>

 

            <span class="statusBadge ${statusClass(p.status)}">${escaparHtml(p.status)}</span>

 

            <div class="cardActions" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">

 

              <button onclick="openProvider('${escaparHtml(p.id)}')">Ver ficha</button>

              <button onclick="verEvaluacionesAdmin(this.dataset.proveedor)" data-proveedor="${escaparHtml(p.id)}" style="min-width:0;font-size:12px;padding:8px;white-space:normal">Evaluaciones</button>

 

              ${

                p.status === "Baja"

                  ? `<button class="approve" onclick="darAltaProveedor('${escaparHtml(p.id)}')">Dar de alta</button>`

                  : `

                    <button onclick="suspenderProveedorAdmin('${escaparHtml(p.id)}')">Suspender</button>

                    ${

                      p.status === "Ocupado"

                        ? `<button class="approve" onclick="liberarOperadorAdmin('${escaparHtml(p.id)}')">Liberar operador</button>`

                        : ""

                    }

                    <button class="reject" onclick="darBajaProveedor('${escaparHtml(p.id)}')">Dar de baja</button>

                  `

              }

 

            </div>

 

          </article>

 

        `).join("")

 

      : `

 

          <article class="providerCard">

 

            <div class="miniAvatar">!</div>

 

            <h3>Sin proveedores</h3>

 

            <p>No se encontraron proveedores en la colección.</p>

 

          </article>

 

        `;

 

  }

 

}

 

function renderClients(){

 

  const cuerpo = document.getElementById("clientsBody");

 

  if (!cuerpo) return;

 

  const ordenados = [...state.clients].sort((a,b) => a.name.localeCompare(b.name,"es"));

 

  if (!ordenados.length) {

 

    cuerpo.innerHTML = `

 

      <tr>

 

        <td colspan="6">No se encontraron clientes en Firebase.</td>

 

      </tr>

 

    `;

 

    return;

 

  }

 

  cuerpo.innerHTML = ordenados.map(c => `

 

    <tr>

 

      <td><b>${escaparHtml(c.name)}</b></td>

 

      <td>${escaparHtml(c.phone)}</td>

 

      <td>${escaparHtml(c.membership)}</td>

 

      <td>${escaparHtml(c.vehicles)}</td>

 

      <td>${escaparHtml(c.services)}</td>

 

      <td><span class="statusBadge ${c.status === "Activo" ? "status-disponible" : "status-cancelado"}">${escaparHtml(c.status)}</span></td>

 

    </tr>

 

  `).join("");

 

}

 

function normalizarEstadoVehiculo(valor){

 

  const estado = String(valor || "")

 

    .trim()

 

    .toLowerCase()

 

    .normalize("NFD")

 

    .replace(/[\u0300-\u036f]/g,"")

 

    .replace(/\s+/g,"_");

 

  if (estado === "activo") return "activo";

 

  if (estado === "pendiente_autorizacion") return "pendiente_autorizacion";

 

  if (estado === "rechazado" || estado === "rechazada") return "rechazado";

 

  return "sin_membresia";

 

}

 

function textoEstadoVehiculo(estado){

 

  const textos = {

 

    activo: "Activo",

 

    pendiente_autorizacion: "Pendiente",

 

    sin_membresia: "Sin membresía",

 

    rechazado: "Rechazado"

 

  };

 

  return textos[normalizarEstadoVehiculo(estado)] || "Sin membresía";

 

}

 

function claseEstadoVehiculo(estado){

 

  const normalizado = normalizarEstadoVehiculo(estado);

 

  if (normalizado === "activo") return "status-disponible";

 

  if (normalizado === "pendiente_autorizacion") return "status-pendiente";

 

  if (normalizado === "rechazado") return "status-cancelado";

 

  return "status-finalizado";

 

}

 

function obtenerClienteVehiculo(vehiculo){

 

  return state.clients.find(c => c.id === vehiculo.uidCliente) || null;

 

}

 

function obtenerNumeroMembresiaVehiculo(vehiculo,cliente){

 

  return (

 

    vehiculo.numeroMembresiaSolicitada ||

 

    vehiculo.raw?.numeroMembresia ||

 

    vehiculo.raw?.numeroMiembro ||

 

    (

 

      vehiculo.membresiaAplicada === true ||

 

      normalizarEstadoVehiculo(vehiculo.estadoMembresiaVehiculo) === "activo"

 

        ? cliente?.membership

 

        : ""

 

    ) ||

 

    "Sin membresía"

 

  );

 

}

 

function renderVehicles(){

 

  const cuerpo = document.getElementById("vehiclesBody");

 

  if (!cuerpo) return;

 

  const busqueda = String(

 

    document.getElementById("vehicleSearch")?.value || ""

 

  ).trim().toLowerCase();

 

  const filtroEstado =

 

    document.getElementById("vehicleStatusFilter")?.value || "";

 

  const filas = state.vehicles

 

    .map(v => {

 

      const cliente = obtenerClienteVehiculo(v);

 

      const estado = normalizarEstadoVehiculo(v.estadoMembresiaVehiculo);

 

      const membresia = obtenerNumeroMembresiaVehiculo(v,cliente);

 

      const vehiculoTexto = [

 

        v.marca,

 

        v.subMarca,

 

        v.raw?.modelo || v.raw?.anio || v.raw?.año || ""

 

      ].filter(Boolean).join(" ");

 

      return {

 

        ...v,

 

        cliente,

 

        clienteNombre: cliente?.name || "Cliente",

 

        estado,

 

        membresia,

 

        vehiculoTexto: vehiculoTexto || "Vehículo"

 

      };

 

    })

 

    .filter(v => {

 

      const textoBusqueda = [

 

        v.clienteNombre,

 

        v.vehiculoTexto,

 

        v.placas,

 

        v.serie,

 

        v.membresia

 

      ].join(" ").toLowerCase();

 

      return (

 

        (!busqueda || textoBusqueda.includes(busqueda)) &&

 

        (!filtroEstado || v.estado === filtroEstado)

 

      );

 

    })

 

    .sort((a,b) =>

 

      a.clienteNombre.localeCompare(b.clienteNombre,"es")

 

    );

 

  if (!filas.length) {

 

    cuerpo.innerHTML = `

 

      <tr>

 

        <td colspan="7">No hay vehículos que coincidan con los filtros.</td>

 

      </tr>

 

    `;

 

    return;

 

  }

 

  cuerpo.innerHTML = filas.map(v => {

 

    const puedeAplicar =

 

      v.estado !== "activo" &&

 

      v.estado !== "pendiente_autorizacion" &&

 

      v.cliente?.hasMembership === true;

 

    return `

 

      <tr>

 

        <td><b>${escaparHtml(v.clienteNombre)}</b></td>

 

        <td>${escaparHtml(v.vehiculoTexto)}</td>

 

        <td>${escaparHtml(v.placas || "Sin placas")}</td>

 

        <td>${escaparHtml(v.serie || "Sin serie")}</td>

 

        <td>${escaparHtml(v.membresia)}</td>

 

        <td>

 

          <span class="statusBadge ${claseEstadoVehiculo(v.estado)}">

 

            ${escaparHtml(textoEstadoVehiculo(v.estado))}

 

          </span>

 

        </td>

 

        <td>

 

          <div class="cardActions" style="margin-top:0">

 

            <button onclick="openVehicle('${escaparHtml(v.uidCliente)}','${escaparHtml(v.id)}')">Ver ficha</button>

 

            ${

 

              v.estado === "pendiente_autorizacion"

 

                ? `<button class="approve" onclick="aprobarVehiculoDesdeLista('${escaparHtml(v.uidCliente)}','${escaparHtml(v.id)}')">Aprobar</button>`

 

                : ""

 

            }

 

            ${

 

              v.estado === "activo"

 

                ? `<button class="reject" onclick="quitarMembresiaVehiculo('${escaparHtml(v.uidCliente)}','${escaparHtml(v.id)}')">Quitar membresía</button>`

 

                : ""

 

            }

 

            ${

 

              puedeAplicar

 

                ? `<button class="approve" onclick="aplicarMembresiaVehiculo('${escaparHtml(v.uidCliente)}','${escaparHtml(v.id)}')">Aplicar membresía</button>`

 

                : ""

 

            }

 

          </div>

 

        </td>

 

      </tr>

 

    `;

 

  }).join("");

 

}

 

function buscarVehiculo(uidCliente,vehiculoId){

 

  return state.vehicles.find(

 

    v => v.uidCliente === uidCliente && v.id === vehiculoId

 

  ) || null;

 

}

 

async function sincronizarVehiculoPrincipal(uidCliente,vehiculoId,cambios){

 

  const usuarioRef = firestoreDoc(db,"usuarios",uidCliente);

 

  const usuarioSnap = await firestoreGetDoc(usuarioRef);

 

  if (!usuarioSnap.exists()) return;

 

  const usuario = usuarioSnap.data();

 

  const principalId = usuario.vehiculoPrincipal?.id || "";

 

  if (principalId !== vehiculoId) return;

 

  const actualizacion = {

 

    actualizadoEn: firestoreServerTimestamp()

 

  };

 

  if ("membresiaAplicada" in cambios) {

 

    actualizacion["vehiculoPrincipal.membresiaAplicada"] =

 

      cambios.membresiaAplicada;

 

  }

 

  if ("estadoMembresiaVehiculo" in cambios) {

 

    actualizacion["vehiculoPrincipal.estadoMembresiaVehiculo"] =

 

      cambios.estadoMembresiaVehiculo;

 

  }

 

  if ("requiereAutorizacion" in cambios) {

 

    actualizacion["vehiculoPrincipal.requiereAutorizacion"] =

 

      cambios.requiereAutorizacion;

 

  }

 

  await firestoreUpdateDoc(usuarioRef,actualizacion);

 

}

 

window.openVehicle = (uidCliente,vehiculoId) => {

 

  const vehiculo = buscarVehiculo(uidCliente,vehiculoId);

 

  if (!vehiculo) return;

 

  const cliente = obtenerClienteVehiculo(vehiculo);

 

  const estado = normalizarEstadoVehiculo(

 

    vehiculo.estadoMembresiaVehiculo

 

  );

 

  const membresia = obtenerNumeroMembresiaVehiculo(

 

    vehiculo,

 

    cliente

 

  );

 

  openModal(

 

    "Ficha del vehículo",

 

    `

 

      <p><b>Cliente:</b> ${escaparHtml(cliente?.name || "Cliente")}</p>

 

      <p><b>Teléfono:</b> ${escaparHtml(cliente?.phone || "No registrado")}</p>

 

      <p><b>Marca:</b> ${escaparHtml(vehiculo.marca || "No registrada")}</p>

 

      <p><b>Submarca:</b> ${escaparHtml(vehiculo.subMarca || "No registrada")}</p>

 

      <p><b>Modelo:</b> ${escaparHtml(vehiculo.raw?.modelo || vehiculo.raw?.anio || vehiculo.raw?.año || "No registrado")}</p>

 

      <p><b>Color:</b> ${escaparHtml(vehiculo.color || "No registrado")}</p>

 

      <p><b>Placas:</b> ${escaparHtml(vehiculo.placas || "Sin placas")}</p>

 

      <p><b>VIN / Serie:</b> ${escaparHtml(vehiculo.serie || "Sin serie")}</p>

 

      <p><b>Membresía:</b> ${escaparHtml(membresia)}</p>

 

      <p><b>Estado:</b> ${escaparHtml(textoEstadoVehiculo(estado))}</p>

 

      <div class="cardActions">

 

        ${

 

          estado === "pendiente_autorizacion"

 

            ? `<button class="approve" onclick="closeModal();aprobarVehiculoDesdeLista('${escaparHtml(uidCliente)}','${escaparHtml(vehiculoId)}')">Aprobar membresía</button>`

 

            : ""

 

        }

 

        ${

 

          estado === "activo"

 

            ? `<button class="reject" onclick="closeModal();quitarMembresiaVehiculo('${escaparHtml(uidCliente)}','${escaparHtml(vehiculoId)}')">Quitar membresía</button>`

 

            : ""

 

        }

 

        ${

 

          estado !== "activo" &&

 

          estado !== "pendiente_autorizacion" &&

 

          cliente?.hasMembership === true

 

            ? `<button class="approve" onclick="closeModal();aplicarMembresiaVehiculo('${escaparHtml(uidCliente)}','${escaparHtml(vehiculoId)}')">Aplicar membresía</button>`

 

            : ""

 

        }

 

      </div>

 

    `

 

  );

 

};

 

async function guardarCambiosVehiculoAdmin(vehiculo,cambios){

  if (vehiculo.fromUserRoot) {

    const ref = firestoreDoc(db,"usuarios",vehiculo.uidCliente);

    const snap = await firestoreGetDoc(ref);

    if (!snap.exists()) throw new Error("El cliente no existe.");

    const actualizacion = {...cambios};

    if (snap.data().vehiculoPrincipal) for (const [k,v] of Object.entries(cambios)) actualizacion["vehiculoPrincipal."+k]=v;

    await firestoreUpdateDoc(ref,actualizacion);

  } else {

    await firestoreUpdateDoc(firestoreDoc(db,"usuarios",vehiculo.uidCliente,"vehiculos",vehiculo.id),cambios);

    await sincronizarVehiculoPrincipal(vehiculo.uidCliente,vehiculo.id,cambios);

  }

}

window.aprobarVehiculoDesdeLista = async (uidCliente,vehiculoId) => {

 

  const vehiculo = buscarVehiculo(uidCliente,vehiculoId);

 

  if (!vehiculo) return;

  if (!obtenerClienteVehiculo(vehiculo)?.hasMembership) { window.alert("Activa primero la membresía desde Membresías."); return; }

 

  const confirmar = window.confirm(

 

    `¿Aprobar la membresía para el vehículo ${vehiculo.placas || vehiculoId}?`

 

  );

 

  if (!confirmar) return;

 

  const cambios = {

 

    membresiaAplicada: true,

 

    estadoMembresiaVehiculo: "activo",

 

    requiereAutorizacion: false,

 

    autorizacionEstado: "aprobada",

 

    autorizacionAprobadaEn: firestoreServerTimestamp(),

 

    actualizadoEn: firestoreServerTimestamp()

 

  };

 

  try {

 

    await guardarCambiosVehiculoAdmin(vehiculo,cambios);

 

  } catch (error) {

 

    console.error("Error aprobando vehículo:",error);

 

    openModal(

 

      "No fue posible aprobar",

 

      `<p>Firebase rechazó la actualización.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

window.quitarMembresiaVehiculo = async (uidCliente,vehiculoId) => {

 

  const vehiculo = buscarVehiculo(uidCliente,vehiculoId);

 

  if (!vehiculo) return;

 

  const confirmar = window.confirm(

 

    `¿Quitar la membresía del vehículo ${vehiculo.placas || vehiculoId}?`

 

  );

 

  if (!confirmar) return;

 

  const cambios = {

 

    membresiaAplicada: false,

 

    estadoMembresiaVehiculo: "sin_membresia",

 

    requiereAutorizacion: false,

 

    autorizacionEstado: "retirada_admin",

 

    membresiaRetiradaEn: firestoreServerTimestamp(),

 

    actualizadoEn: firestoreServerTimestamp()

 

  };

 

  try {

 

    await guardarCambiosVehiculoAdmin(vehiculo,cambios);

 

  } catch (error) {

 

    console.error("Error quitando membresía:",error);

 

    openModal(

 

      "No fue posible quitar la membresía",

 

      `<p>Firebase rechazó la actualización.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

window.aplicarMembresiaVehiculo = async (uidCliente,vehiculoId) => {

 

  const vehiculo = buscarVehiculo(uidCliente,vehiculoId);

 

  const cliente = state.clients.find(c => c.id === uidCliente);

 

  if (!vehiculo || !cliente?.hasMembership) {

 

    window.alert("El cliente no tiene una membresía activa.");

 

    return;

 

  }

 

  const confirmar = window.confirm(

 

    `¿Aplicar la membresía de ${cliente.name} a este vehículo?`

 

  );

 

  if (!confirmar) return;

 

  const cambios = {

 

    membresiaAplicada: true,

 

    estadoMembresiaVehiculo: "activo",

 

    requiereAutorizacion: false,

 

    numeroMembresiaSolicitada:

 

      cliente.membership === "Membresía activa"

 

        ? ""

 

        : cliente.membership,

 

    autorizacionEstado: "aplicada_admin",

 

    autorizacionAprobadaEn: firestoreServerTimestamp(),

 

    actualizadoEn: firestoreServerTimestamp()

 

  };

 

  try {

 

    await guardarCambiosVehiculoAdmin(vehiculo,cambios);

 

  } catch (error) {

 

    console.error("Error aplicando membresía:",error);

 

    openModal(

 

      "No fue posible aplicar la membresía",

 

      `<p>Firebase rechazó la actualización.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

function setToday(){

 

  const d = new Date();

 

  const etiqueta = document.getElementById("todayLabel");

 

  if (etiqueta) {

 

    etiqueta.textContent = d.toLocaleDateString("es-MX",{

 

      weekday:"short",

 

      day:"2-digit",

 

      month:"long",

 

      year:"numeric"

 

    });

 

  }

 

}

 

let liveMap, fullMap;

 

let liveProviderLayer = null;

 

let fullProviderLayer = null;

 

function makeDivIcon(symbol,bg){

 

  return L.divIcon({

 

    className:"",

 

    html:`<div style="width:26px;height:26px;border-radius:50%;background:${bg};color:#fff;border:2px solid white;display:grid;place-items:center;font-size:13px;box-shadow:0 3px 8px rgba(0,0,0,.35)">${symbol}</div>`,

 

    iconSize:[26,26],

 

    iconAnchor:[13,13]

 

  });

 

}

 

function datosIconoProveedorMapa(proveedor){

 

  const tipo = normalizarTipoServicio(proveedor?.raw?.tipoProveedor || proveedor?.raw?.tipo || proveedor?.type || "");

 

  if (tipo === "Grúa") return { simbolo:"🚚", color:"#f26a21", tipo };

 

  if (tipo === "Ajustador") return { simbolo:"⚖", color:"#8d42dc", tipo };

 

  if (tipo === "Abogado") return { simbolo:"⚖", color:"#1aa6a3", tipo };

 

  if (tipo === "Auxilio Vial") return { simbolo:"🚗", color:"#278b43", tipo };

 

  return { simbolo:"●", color:"#1579d0", tipo:tipo || "Proveedor" };

 

}

 

function obtenerCoordenadasProveedorMapa(ubicacion = {}){

 

  const latitud = Number(ubicacion.latitud ?? ubicacion.latitude);

 

  const longitud = Number(ubicacion.longitud ?? ubicacion.longitude);

 

  if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) return null;

 

  if (Math.abs(latitud) > 90 || Math.abs(longitud) > 180) return null;

 

  return [latitud,longitud];

 

}

 

function proveedorVisibleEnMapa(proveedor,ubicacion = {}){

 

  if (!proveedor || proveedorEstaDeBaja(proveedor)) return false;

 

  const estado = estadoProveedorEnTiempoReal(proveedor);

 

  const servicioActualId = ubicacion.servicioActualId || proveedor?.raw?.servicioActualId || "";

 

  return estado === "Disponible" || estado === "Ocupado" || Boolean(servicioActualId);

 

}

 

function popupProveedorMapa(proveedor,ubicacion = {}){

 

  const estado = estadoProveedorEnTiempoReal(proveedor);

 

  const icono = datosIconoProveedorMapa(proveedor);

 

  const actualizado = ubicacion.actualizadoEn || ubicacion.ultimaActualizacion || proveedor?.raw?.ultimaActualizacion || null;

 

  const actualizadoTexto = actualizado ? tiempoRelativo(actualizado) : "Sin actualización";

 

  const servicioActualId = ubicacion.servicioActualId || proveedor?.raw?.servicioActualId || "";

 

  return `<b>${escaparHtml(proveedor.name)}</b><br>${escaparHtml(icono.tipo)}<br>Estado: ${escaparHtml(estado)}<br>Tel: ${escaparHtml(proveedor.telefono)}<br>Ubicación: ${escaparHtml(actualizadoTexto)}${servicioActualId ? `<br>Servicio: ${escaparHtml(servicioActualId)}` : ""}`;

 

}

 

function renderProviderLocationsOnMap(map,layer){

 

  if (!map || !layer || typeof L === "undefined") return;

 

  layer.clearLayers();

 

  state.providerLocations.forEach((ubicacion,uid) => {

 

    const proveedor = obtenerProveedorPorUid(uid);

 

    const coords = obtenerCoordenadasProveedorMapa(ubicacion);

 

    if (!proveedor || !coords || !proveedorVisibleEnMapa(proveedor,ubicacion)) return;

 

    const icono = datosIconoProveedorMapa(proveedor);

 

    L.marker(coords,{icon:makeDivIcon(icono.simbolo,icono.color)}).addTo(layer).bindPopup(popupProveedorMapa(proveedor,ubicacion));

 

  });

 

}

 

function renderProviderLocations(){

 

  renderProviderLocationsOnMap(liveMap,liveProviderLayer);

 

  renderProviderLocationsOnMap(fullMap,fullProviderLayer);

 

}

 

function initMaps(){

 

  if (typeof L === "undefined" || liveMap) return;

 

  liveMap = L.map("liveMap",{zoomControl:true,attributionControl:false}).setView([19.43,-99.16],11);

 

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19}).addTo(liveMap);

 

  liveProviderLayer = L.layerGroup().addTo(liveMap);

 

  renderProviderLocations();

 

}

 

function initFullMap(){

 

  if (fullMap || typeof L === "undefined") return;

 

  fullMap = L.map("fullMap",{attributionControl:false}).setView([19.43,-99.16],11);

 

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19}).addTo(fullMap);

 

  fullProviderLayer = L.layerGroup().addTo(fullMap);

 

  renderProviderLocations();

 

}

 

function obtenerIngresosUltimos7Dias(){

 

  const dias = [];

 

  for (let i = 6; i >= 0; i--) {

 

    const fecha = new Date();

 

    fecha.setHours(0,0,0,0);

 

    fecha.setDate(fecha.getDate() - i);

 

    dias.push({

 

      fecha,

 

      valor:0

 

    });

 

  }

 

  state.services.forEach(servicio => {

 

    if (servicio.estado !== "Finalizado") return;

 

    const ms = obtenerMilisegundos(

 

      servicio.fechaFinalizacion ||

 

      servicio.fecha

 

    );

 

    if (!ms) return;

 

    const fechaServicio = new Date(ms);

 

    fechaServicio.setHours(0,0,0,0);

 

    const dia = dias.find(item =>

 

      item.fecha.getTime() === fechaServicio.getTime()

 

    );

 

    if (dia) {

 

      dia.valor += Number(servicio.monto) || 0;

 

    }

 

  });

 

  return dias;

 

}

 

function drawIncomeChart(){

 

  const c = document.getElementById("incomeChart");

 

  if (!c) return;

 

  const ctx = c.getContext("2d");

 

  const w = c.width;

 

  const h = c.height;

 

  const pad = 42;

 

  const dias = obtenerIngresosUltimos7Dias();

 

  const vals = dias.map(d => d.valor);

 

  const labels = dias.map(d =>

 

    d.fecha.toLocaleDateString("es-MX",{

 

      day:"2-digit",

 

      month:"short"

 

    })

 

  );

 

  const maxValor = Math.max(...vals,1000);

 

  const max = Math.ceil(maxValor / 1000) * 1000;

 

  ctx.clearRect(0,0,w,h);

 

  ctx.strokeStyle = "#29435c";

 

  ctx.lineWidth = 1;

 

  ctx.fillStyle = "#9db1c5";

 

  ctx.font = "12px Segoe UI";

 

  for (let i = 0; i < 5; i++) {

 

    const y = pad + i * ((h - pad * 2) / 4);

 

    const etiqueta = max - (max / 4) * i;

 

    ctx.beginPath();

 

    ctx.moveTo(pad,y);

 

    ctx.lineTo(w-pad,y);

 

    ctx.stroke();

 

    ctx.fillText(

 

      `$${Math.round(etiqueta).toLocaleString("es-MX")}`,

 

      4,

 

      y + 4

 

    );

 

  }

 

  const pts = vals.map((v,i) => [

 

    pad + i * ((w-pad*2) / Math.max(vals.length-1,1)),

 

    h-pad-(v/max)*(h-pad*2)

 

  ]);

 

  ctx.strokeStyle = "#2f8fff";

 

  ctx.lineWidth = 4;

 

  ctx.beginPath();

 

  pts.forEach((p,i) =>

 

    i

 

      ? ctx.lineTo(...p)

 

      : ctx.moveTo(...p)

 

  );

 

  ctx.stroke();

 

  pts.forEach((p,i) => {

 

    ctx.fillStyle = "#d7ecff";

 

    ctx.beginPath();

 

    ctx.arc(p[0],p[1],4,0,Math.PI*2);

 

    ctx.fill();

 

    ctx.fillStyle = "#9db1c5";

 

    ctx.fillText(

 

      labels[i],

 

      p[0]-17,

 

      h-14

 

    );

 

  });

 

  const total = vals.reduce((suma,valor) => suma + valor,0);

 

  const totalElemento = document.querySelector(".chartPanel .panelHeader strong");

 

  if (totalElemento) {

 

    totalElemento.textContent = `Total: ${formatearDinero(total)}`;

 

  }

 

}

 

/* =========================================

 

   REPORTES

 

========================================= */

 

// =========================================

 

// PAGOS Y LIQUIDACIONES

 

// =========================================

 

function pagoFechaServicio(servicio){

 

  return obtenerMilisegundos(

 

    servicio?.fechaFinalizacion ||

 

    servicio?.raw?.fechaFinalizacion ||

 

    servicio?.raw?.finalizadoEn ||

 

    servicio?.raw?.fechaTermino ||

 

    servicio?.raw?.fechaFinalizado ||

 

    servicio?.fecha ||

 

    servicio?.fechaCreacion

 

  );

 

}

 

function pagoFechaLocalInput(fecha){

 

  const d = fecha instanceof Date ? fecha : new Date(fecha);

 

  if (Number.isNaN(d.getTime())) return "";

 

  const y = d.getFullYear();

 

  const m = String(d.getMonth()+1).padStart(2,"0");

 

  const dia = String(d.getDate()).padStart(2,"0");

 

  return `${y}-${m}-${dia}`;

 

}

 

function pagoCostoProveedorFijo(tipo){

 

  const normal = normalizarTipoServicio(tipo);

 

  if (normal === "Ajustador") return 300;

 

  if (normal === "Abogado") return 700;

 

  if (normal === "Auxilio Vial") return 110;

 

  return 0;

 

}

 

function pagoDatosGuardados(servicio){

 

  const raw = servicio?.raw || {};

 

  const pago = raw.pago || {};

 

  const pagoProveedor = raw.pagoProveedor || {};

 

  const costoProveedor = convertirImporteANumero(

 

    raw.costoProveedor ??

 

    raw.costoProveedorServicio ??

 

    pagoProveedor.monto ??

 

    pago.costoProveedor ??

 

    0

 

  );

 

  const comision = convertirImporteANumero(

 

    raw.comisionAsClick ??

 

    raw.comisionASClick ??

 

    pago.comisionAsClick ??

 

    0

 

  );

 

  const totalCliente = convertirImporteANumero(

 

    raw.total ??

 

    raw.importeTotal ??

 

    raw.precioCliente ??

 

    raw.costoCliente ??

 

    pago.totalCliente ??

 

    servicio?.monto ??

 

    0

 

  );

 

  const estadoProveedor = String(

 

    pagoProveedor.estado ||

 

    pago.estadoProveedor ||

 

    raw.estadoPagoProveedor ||

 

    "pendiente"

 

  ).trim().toLowerCase();

 

  const fechaPago =

 

    pagoProveedor.fechaPago ||

 

    pago.fechaPagoProveedor ||

 

    raw.fechaPagoProveedor ||

 

    null;

 

  return { costoProveedor, comision, totalCliente, estadoProveedor, fechaPago };

 

}

 

function calcularPagoServicio(servicio){

 

  const tipo = normalizarTipoServicio(servicio?.servicio || servicio?.raw?.tipoServicio || "");

 

  const guardado = pagoDatosGuardados(servicio);

 

  let costoProveedor = guardado.costoProveedor;

 

  let comisionAsClick = guardado.comision;

 

  let totalCliente = guardado.totalCliente;

 

  let requiereCostoGrua = false;

 

  if (tipo === "Grúa") {

 

    if (costoProveedor > 0) {

 

      comisionAsClick = Number((costoProveedor * 0.10).toFixed(2));

 

      totalCliente = Number((costoProveedor + comisionAsClick).toFixed(2));

 

    } else {

 

      requiereCostoGrua = true;

 

      comisionAsClick = 0;

 

    }

 

  } else {

 

    const costoFijo = pagoCostoProveedorFijo(tipo);

 

    if (costoFijo > 0) costoProveedor = costoFijo;

 

    comisionAsClick = Math.max(0,Number((totalCliente - costoProveedor).toFixed(2)));

 

  }

 

  return {

 

    tipo,

 

    costoProveedor,

 

    comisionAsClick,

 

    totalCliente,

 

    requiereCostoGrua,

 

    estadoProveedor: guardado.estadoProveedor === "pagado" ? "pagado" : "pendiente",

 

    fechaPago: guardado.fechaPago

 

  };

 

}

 

function obtenerServiciosPago(){

 

  const desde = document.getElementById("paymentDateFrom")?.value || "";

 

  const hasta = document.getElementById("paymentDateTo")?.value || "";

 

  const tipo = document.getElementById("paymentTypeFilter")?.value || "";

 

  const estadoPago = document.getElementById("paymentStatusFilter")?.value || "";

 

  const desdeMs = desde ? new Date(`${desde}T00:00:00`).getTime() : 0;

 

  const hastaMs = hasta ? new Date(`${hasta}T23:59:59.999`).getTime() : Number.MAX_SAFE_INTEGER;

 

  return state.services

 

    .filter(s => s.estado === "Finalizado")

 

    .filter(s => {

 

      const ms = pagoFechaServicio(s);

 

      return (!ms || (ms >= desdeMs && ms <= hastaMs));

 

    })

 

    .filter(s => !tipo || normalizarTipoServicio(s.servicio) === tipo)

 

    .filter(s => {

 

      if (!estadoPago) return true;

 

      return calcularPagoServicio(s).estadoProveedor === estadoPago;

 

    })

 

    .sort((a,b) => pagoFechaServicio(b) - pagoFechaServicio(a));

 

}

 

function renderPaymentKpis(servicios){

 

  const box = document.getElementById("paymentKpis");

 

  if (!box) return;

 

  let cobrado = 0;

 

  let proveedores = 0;

 

  let utilidad = 0;

 

  let pendiente = 0;

 

  servicios.forEach(s => {

 

    const p = calcularPagoServicio(s);

 

    if (p.requiereCostoGrua) return;

 

    cobrado += p.totalCliente;

 

    proveedores += p.costoProveedor;

 

    utilidad += p.comisionAsClick;

 

    if (p.estadoProveedor !== "pagado") pendiente += p.costoProveedor;

 

  });

 

  const datos = [

 

    ["Cobrado a clientes",formatearDinero(cobrado),"Servicios finalizados","$"],

 

    ["Pago a proveedores",formatearDinero(proveedores),"Costo total de proveedor","▱"],

 

    ["Utilidad AS CLICK",formatearDinero(utilidad),"Comisión / margen","↗"],

 

    ["Pendiente por liquidar",formatearDinero(pendiente),"A proveedores","◷"]

 

  ];

 

  box.innerHTML = datos.map(([label,value,sub,icon]) => `

 

    <article class="paymentKpiCard">

 

      <div class="paymentKpiLabel">${escaparHtml(label)}</div>

 

      <div class="paymentKpiValue">${escaparHtml(value)}</div>

 

      <div class="paymentKpiSub">${escaparHtml(sub)}</div>

 

      <div class="paymentKpiIcon">${icon}</div>

 

    </article>

 

  `).join("");

 

}

 

function renderPayments(){

 

  const body = document.getElementById("paymentsBody");

 

  if (!body) return;

 

  const servicios = obtenerServiciosPago();

 

  renderPaymentKpis(servicios);

 

  if (!servicios.length) {

 

    body.innerHTML = `<tr><td colspan="10">No hay servicios finalizados en el periodo seleccionado.</td></tr>`;

 

    return;

 

  }

 

  body.innerHTML = servicios.map(s => {

 

    const p = calcularPagoServicio(s);

 

    const fechaMs = pagoFechaServicio(s);

 

    const fecha = fechaMs ? new Date(fechaMs).toLocaleDateString("es-MX") : "—";

 

    const estado = p.estadoProveedor === "pagado" ? "Pagado" : "Pendiente";

 

    const estadoClase = p.estadoProveedor === "pagado" ? "paymentPaid" : "paymentPending";

 

    const importeCliente = p.requiereCostoGrua

 

      ? `<span class="paymentMuted">Pendiente de costo</span>`

 

      : escaparHtml(formatearDinero(p.totalCliente));

 

    const pagoProveedor = p.requiereCostoGrua

 

      ? `<span class="paymentMuted">Capturar costo</span>`

 

      : escaparHtml(formatearDinero(p.costoProveedor));

 

    const utilidad = p.requiereCostoGrua

 

      ? `<span class="paymentMuted">10% al capturar</span>`

 

      : escaparHtml(formatearDinero(p.comisionAsClick));

 

    let accion = "";

 

    if (p.requiereCostoGrua) {

 

      accion = `<button class="tableAction" onclick="capturarCostoGruaPago('${escaparHtml(s.id)}')">Capturar costo</button>`;

 

    } else if (p.estadoProveedor === "pagado") {

 

      accion = `<button class="tableAction paymentUndo" onclick="cambiarEstadoPagoProveedor('${escaparHtml(s.id)}','pendiente')">Marcar pendiente</button>`;

 

    } else {

 

      accion = `<button class="tableAction paymentPay" onclick="cambiarEstadoPagoProveedor('${escaparHtml(s.id)}','pagado')">Marcar pagado</button>`;

 

    }

 

    return `

 

      <tr>

 

        <td><b>${escaparHtml(s.folio)}</b></td>

 

        <td>${escaparHtml(fecha)}</td>

 

        <td>${escaparHtml(s.cliente)}</td>

 

        <td>${escaparHtml(p.tipo)}</td>

 

        <td>${escaparHtml(s.proveedor || "Sin asignar")}</td>

 

        <td>${importeCliente}</td>

 

        <td>${pagoProveedor}</td>

 

        <td>${utilidad}</td>

 

        <td><span class="paymentStatus ${estadoClase}">${estado}</span></td>

 

        <td>${accion}</td>

 

      </tr>

 

    `;

 

  }).join("");

 

}

 

window.capturarCostoGruaPago = id => {

 

  const servicio = state.services.find(s => s.id === id);

 

  if (!servicio) return;

 

  openModal(

 

    `Costo de grúa ${servicio.folio}`,

 

    `

 

      <p>Captura el <b>costo que cobra el proveedor de grúa</b>. AS CLICK agregará automáticamente el <b>10%</b>.</p>

 

      <label class="paymentModalLabel">Costo proveedor</label>

 

      <input id="towPaymentProviderCost" class="paymentModalInput" type="number" min="0" step="0.01" placeholder="Ej. 2000">

 

      <div id="towPaymentPreview" class="paymentPreview">AS CLICK: $0.00 · Total cliente: $0.00</div>

 

      <div class="cardActions"><button class="approve" onclick="guardarCostoGruaPago('${escaparHtml(id)}')">Guardar costo</button></div>

 

    `

 

  );

 

  const input = document.getElementById("towPaymentProviderCost");

 

  const preview = document.getElementById("towPaymentPreview");

 

  input?.addEventListener("input",() => {

 

    const costo = convertirImporteANumero(input.value);

 

    const comision = Number((costo*0.10).toFixed(2));

 

    const total = Number((costo+comision).toFixed(2));

 

    if (preview) preview.textContent = `AS CLICK: ${formatearDinero(comision)} · Total cliente: ${formatearDinero(total)}`;

 

  });

 

};

 

window.guardarCostoGruaPago = async id => {

 

  if (!firebaseReady || !firestoreUpdateDoc || !firestoreDoc) return;

 

  const servicio = state.services.find(s => s.id === id);

 

  const input = document.getElementById("towPaymentProviderCost");

 

  const costo = convertirImporteANumero(input?.value);

 

  if (!servicio || costo <= 0) {

 

    window.alert("Captura un costo válido de grúa.");

 

    return;

 

  }

 

  const comision = Number((costo*0.10).toFixed(2));

 

  const total = Number((costo+comision).toFixed(2));

 

  try {

 

    await firestoreUpdateDoc(firestoreDoc(db,"solicitudes",id),{

 

      costoProveedor: costo,

 

      comisionAsClick: comision,

 

      precioCliente: total,

 

      total,

 

      "pagoProveedor.monto": costo,

 

      "pagoProveedor.estado": "pendiente",

 

      "pagoProveedor.actualizadoEn": firestoreServerTimestamp(),

 

      "pago.costoProveedor": costo,

 

      "pago.comisionAsClick": comision,

 

      "pago.totalCliente": total,

 

      "pago.estadoProveedor": "pendiente",

 

      "pago.actualizadoEn": firestoreServerTimestamp()

 

    });

 

    closeModal();

 

  } catch (error) {

 

    console.error("Error guardando costo de grúa:",error);

 

    window.alert("No fue posible guardar el costo de la grúa.");

 

  }

 

};

 

window.cambiarEstadoPagoProveedor = async (id,estado) => {

 

  if (!firebaseReady || !firestoreUpdateDoc || !firestoreDoc) return;

 

  const servicio = state.services.find(s => s.id === id);

 

  if (!servicio) return;

 

  const p = calcularPagoServicio(servicio);

 

  if (p.requiereCostoGrua) {

 

    window.alert("Primero captura el costo de la grúa.");

 

    return;

 

  }

 

  const nuevoEstado = estado === "pagado" ? "pagado" : "pendiente";

 

  if (nuevoEstado === "pagado" && !window.confirm(`¿Marcar como pagado ${formatearDinero(p.costoProveedor)} a ${servicio.proveedor || "este proveedor"}?`)) return;

 

  try {

 

    await firestoreUpdateDoc(firestoreDoc(db,"solicitudes",id),{

 

      "pagoProveedor.monto": p.costoProveedor,

 

      "pagoProveedor.estado": nuevoEstado,

 

      "pagoProveedor.fechaPago": nuevoEstado === "pagado" ? firestoreServerTimestamp() : null,

 

      "pagoProveedor.actualizadoEn": firestoreServerTimestamp(),

 

      "pago.estadoProveedor": nuevoEstado,

 

      "pago.fechaPagoProveedor": nuevoEstado === "pagado" ? firestoreServerTimestamp() : null,

 

      "pago.actualizadoEn": firestoreServerTimestamp(),

 

      costoProveedor: p.costoProveedor,

 

      comisionAsClick: p.comisionAsClick

 

    });

 

  } catch (error) {

 

    console.error("Error actualizando pago de proveedor:",error);

 

    window.alert("No fue posible actualizar el estado del pago.");

 

  }

 

};

 

function exportarPagosCsv(){

 

  const servicios = obtenerServiciosPago();

 

  const encabezados = ["Folio","Fecha","Cliente","Servicio","Proveedor","Cobrado cliente","Pago proveedor","AS CLICK","Estado proveedor"];

 

  const filas = servicios.map(s => {

 

    const p = calcularPagoServicio(s);

 

    return [

 

      s.folio,

 

      pagoFechaServicio(s) ? new Date(pagoFechaServicio(s)).toLocaleString("es-MX") : "",

 

      s.cliente,

 

      p.tipo,

 

      s.proveedor,

 

      p.requiereCostoGrua ? "" : p.totalCliente,

 

      p.requiereCostoGrua ? "" : p.costoProveedor,

 

      p.requiereCostoGrua ? "" : p.comisionAsClick,

 

      p.requiereCostoGrua ? "Costo de grúa pendiente" : p.estadoProveedor

 

    ];

 

  });

 

  const esc = v => `"${String(v ?? "").replaceAll('"','""')}"`;

 

  const csv = "\uFEFF" + [encabezados,...filas].map(f => f.map(esc).join(",")).join("\r\n");

 

  const blob = new Blob([csv],{type:"text/csv;charset=utf-8;"});

 

  const url = URL.createObjectURL(blob);

 

  const a = document.createElement("a");

 

  a.href = url;

 

  a.download = `pagos-as-click-${pagoFechaLocalInput(new Date())}.csv`;

 

  document.body.appendChild(a);

 

  a.click();

 

  a.remove();

 

  URL.revokeObjectURL(url);

 

}

 

function inicializarPagos(){

 

  if (!document.getElementById("section-pagos")) return;

 

  const hoy = new Date();

 

  const desde = new Date(hoy);

 

  desde.setDate(desde.getDate()-29);

 

  const desdeEl = document.getElementById("paymentDateFrom");

 

  const hastaEl = document.getElementById("paymentDateTo");

 

  if (desdeEl && !desdeEl.value) desdeEl.value = pagoFechaLocalInput(desde);

 

  if (hastaEl && !hastaEl.value) hastaEl.value = pagoFechaLocalInput(hoy);

 

  ["paymentDateFrom","paymentDateTo","paymentTypeFilter","paymentStatusFilter"].forEach(id => {

 

    document.getElementById(id)?.addEventListener("input",renderPayments);

 

  });

 

  document.getElementById("paymentExportBtn")?.addEventListener("click",exportarPagosCsv);

 

  renderPayments();

 

}

 

function reportFechaLocalInput(fecha){

 

  const y = fecha.getFullYear();

 

  const m = String(fecha.getMonth() + 1).padStart(2,"0");

 

  const d = String(fecha.getDate()).padStart(2,"0");

 

  return `${y}-${m}-${d}`;

 

}

 

function reportFechaServicio(servicio){

 

  return obtenerMilisegundos(

 

    servicio?.fechaCreacion ||

 

    servicio?.fecha ||

 

    servicio?.raw?.creadoEn ||

 

    servicio?.raw?.fechaCreacion ||

 

    servicio?.raw?.fechaSolicitud

 

  );

 

}

 

function reportCanalServicio(servicio){

 

  const d = servicio?.raw || {};

 

  const c = d.cliente || {};

 

  const textoCanal = String(

 

    d.canal ||

 

    d.empresa ||

 

    d.convenio ||

 

    d.origenCliente ||

 

    c.canal ||

 

    c.empresa ||

 

    c.convenio ||

 

    c.tipoCliente ||

 

    ""

 

  ).trim().toLowerCase();

 

  if (textoCanal.includes("montec")) return "MONTEC";

 

  if (textoCanal.includes("acme")) return "ACME";

 

  const tieneMembresia =

 

    c.tieneMembresia === true ||

 

    Boolean(

 

      c.numeroMiembro ||

 

      c.numeroMembresia ||

 

      c.numeroSocio ||

 

      d.numeroMiembro ||

 

      d.numeroMembresia

 

    );

 

  return tieneMembresia ? "Membresía" : "Particular";

 

}

 

function reportCalificacionServicio(servicio){

 

  const d = servicio?.raw || {};

 

  const valores = [

 

    d.calificacionCliente,

 

    d.calificacion,

 

    d.encuesta?.calificacion,

 

    d.calificacionServicio

 

  ];

 

  const numero = valores.map(v => Number(v?.estrellas ?? v)).find(v => Number.isFinite(v) && v >= 1 && v <= 5);

 

  return numero || 0;

 

}

 

function reportMinutosLlegada(servicio){

 

  const d = servicio?.raw || {};

 

  const inicio = obtenerMilisegundos(

 

    d.fechaAsignacion ||

 

    d.asignadoEn ||

 

    d.fechaAceptacion ||

 

    d.aceptadoEn ||

 

    servicio?.fechaCreacion ||

 

    servicio?.fecha

 

  );

 

  const llegada = obtenerMilisegundos(

 

    d.fechaArribo ||

 

    d.arriboEn ||

 

    d.fechaEnSitio ||

 

    d.enSitioEn ||

 

    d.actualizadoEnArribo

 

  );

 

  if (!inicio || !llegada || llegada < inicio) return 0;

 

  return Math.round((llegada - inicio) / 60000);

 

}

 

function obtenerRangoReportes(){

 

  const desdeInput = document.getElementById("reportDateFrom")?.value || "";

 

  const hastaInput = document.getElementById("reportDateTo")?.value || "";

 

  const desde = desdeInput ? new Date(`${desdeInput}T00:00:00`) : null;

 

  const hasta = hastaInput ? new Date(`${hastaInput}T23:59:59.999`) : null;

 

  return {

 

    desdeMs: desde && !Number.isNaN(desde.getTime()) ? desde.getTime() : 0,

 

    hastaMs: hasta && !Number.isNaN(hasta.getTime()) ? hasta.getTime() : Number.MAX_SAFE_INTEGER

 

  };

 

}

 

function obtenerServiciosReporte(){

 

  const {desdeMs,hastaMs} = obtenerRangoReportes();

 

  const tipo = document.getElementById("reportTypeFilter")?.value || "";

 

  const estado = document.getElementById("reportStatusFilter")?.value || "";

 

  const canal = document.getElementById("reportChannelFilter")?.value || "";

 

  return state.services.filter(servicio => {

 

    const fechaMs = reportFechaServicio(servicio);

 

    if (!fechaMs || fechaMs < desdeMs || fechaMs > hastaMs) return false;

 

    if (tipo && servicio.servicio !== tipo) return false;

 

    if (estado && servicio.estado !== estado) return false;

 

    if (canal && reportCanalServicio(servicio) !== canal) return false;

 

    return true;

 

  });

 

}

 

function aplicarRangoRapidoReportes(rango = "30"){

 

  const hoy = new Date();

 

  hoy.setHours(0,0,0,0);

 

  let desde = new Date(hoy);

 

  let hasta = new Date(hoy);

 

  if (rango === "today") {

 

    // mismo día

 

  } else if (rango === "week") {

    desde.setDate(desde.getDate() - ((desde.getDay()+6)%7));

  } else if (rango === "year") {

    desde = new Date(hoy.getFullYear(),0,1);

  } else if (rango === "month") {

 

    desde = new Date(hoy.getFullYear(),hoy.getMonth(),1);

 

  } else {

 

    const dias = Math.max(1,Number(rango) || 30);

 

    desde.setDate(desde.getDate() - (dias - 1));

 

  }

 

  const desdeEl = document.getElementById("reportDateFrom");

 

  const hastaEl = document.getElementById("reportDateTo");

 

  if (desdeEl) desdeEl.value = reportFechaLocalInput(desde);

 

  if (hastaEl) hastaEl.value = reportFechaLocalInput(hasta);

 

  document.querySelectorAll(".reportRangeBtn").forEach(btn => {

 

    btn.classList.toggle("active",btn.dataset.reportRange === String(rango));

 

  });

 

  renderReports();

 

}

 

function reportAgrupar(lista,obtenerClave){

 

  return lista.reduce((map,item) => {

 

    const key = obtenerClave(item) || "Sin dato";

 

    map.set(key,(map.get(key) || 0) + 1);

 

    return map;

 

  },new Map());

 

}

 

function renderReportBreakdown(id,map,total){

 

  const el = document.getElementById(id);

 

  if (!el) return;

 

  const items = [...map.entries()].sort((a,b) => b[1] - a[1]);

 

  if (!items.length) {

 

    el.innerHTML = `<div class="reportEmpty">Sin datos para el periodo seleccionado.</div>`;

 

    return;

 

  }

 

  const max = Math.max(...items.map(([,v]) => v),1);

 

  el.innerHTML = items.map(([nombre,valor]) => {

 

    const porcentajeTotal = total ? Math.round((valor / total) * 100) : 0;

 

    const ancho = Math.max(3,Math.round((valor / max) * 100));

 

    return `

 

      <div class="reportBreakdownRow">

 

        <b>${escaparHtml(nombre)}</b>

 

        <div class="reportBreakdownTrack">

 

          <div class="reportBreakdownFill" style="width:${ancho}%"></div>

 

        </div>

 

        <span>${valor} · ${porcentajeTotal}%</span>

 

      </div>

 

    `;

 

  }).join("");

 

}

 

function reportDibujarBarras(canvasId,datos){

 

  const c = document.getElementById(canvasId);

 

  if (!c) return;

 

  const ctx = c.getContext("2d");

 

  const w = c.width;

 

  const h = c.height;

 

  const padL = 44;

 

  const padR = 18;

 

  const padT = 22;

 

  const padB = 48;

 

  ctx.clearRect(0,0,w,h);

 

  ctx.font = "11px Segoe UI";

 

  ctx.fillStyle = "#9db1c5";

 

  ctx.strokeStyle = "#29435c";

 

  ctx.lineWidth = 1;

 

  if (!datos.length) {

 

    ctx.fillText("Sin datos para el periodo seleccionado.",padL,45);

 

    return;

 

  }

 

  const max = Math.max(...datos.map(d => d.valor),1);

 

  for (let i=0;i<5;i++) {

 

    const y = padT + i * ((h-padT-padB)/4);

 

    ctx.beginPath();

 

    ctx.moveTo(padL,y);

 

    ctx.lineTo(w-padR,y);

 

    ctx.stroke();

 

    const v = Math.round(max - (max/4)*i);

 

    ctx.fillText(String(v),8,y+4);

 

  }

 

  const usableW = w-padL-padR;

 

  const slot = usableW / datos.length;

 

  const barW = Math.max(5,Math.min(28,slot*.58));

 

  datos.forEach((d,i) => {

 

    const bh = (d.valor/max)*(h-padT-padB);

 

    const x = padL + slot*i + (slot-barW)/2;

 

    const y = h-padB-bh;

 

    ctx.fillStyle = "#2a8cff";

 

    ctx.fillRect(x,y,barW,bh);

 

    ctx.save();

 

    ctx.translate(x + barW/2,h-12);

 

    ctx.rotate(datos.length > 12 ? -0.55 : 0);

 

    ctx.fillStyle = "#9db1c5";

 

    ctx.textAlign = "center";

 

    ctx.fillText(d.label,0,0);

 

    ctx.restore();

 

  });

 

}

 

function reportDibujarTipos(canvasId,map){

 

  const c = document.getElementById(canvasId);

 

  if (!c) return;

 

  const ctx = c.getContext("2d");

 

  const w = c.width;

 

  const h = c.height;

 

  ctx.clearRect(0,0,w,h);

 

  const items = [...map.entries()].sort((a,b)=>b[1]-a[1]);

 

  if (!items.length) {

 

    ctx.fillStyle = "#9db1c5";

 

    ctx.font = "12px Segoe UI";

 

    ctx.fillText("Sin datos para el periodo seleccionado.",30,45);

 

    return;

 

  }

 

  const max = Math.max(...items.map(([,v])=>v),1);

 

  const left = 125;

 

  const top = 32;

 

  const gap = 53;

 

  const maxW = w-left-55;

 

  ctx.font = "12px Segoe UI";

 

  items.forEach(([nombre,valor],i) => {

 

    const y = top + i*gap;

 

    const width = (valor/max)*maxW;

 

    ctx.fillStyle = "#b7c6d5";

 

    ctx.textAlign = "right";

 

    ctx.fillText(nombre,left-12,y+15);

 

    ctx.fillStyle = "#0a1521";

 

    ctx.fillRect(left,y,maxW,22);

 

    ctx.fillStyle = "#23c16b";

 

    ctx.fillRect(left,y,width,22);

 

    ctx.fillStyle = "#eef6ff";

 

    ctx.textAlign = "left";

 

    ctx.fillText(String(valor),left+width+8,y+15);

 

  });

 

}

 

function renderReportProviders(servicios){

 

  const body = document.getElementById("reportProvidersBody");

 

  const count = document.getElementById("reportProviderCount");

 

  if (!body) return;

 

  const mapa = new Map();

 

  servicios.forEach(s => {

 

    const uid = String(s.uidProveedor || s.raw?.asignacion?.uidProveedor || "").trim();

 

    const nombre = s.proveedor || "Sin asignar";

 

    const key = uid || `nombre:${nombre}`;

 

    if (!mapa.has(key)) {

 

      const proveedor = uid ? obtenerProveedorPorUid(uid) : state.providers.find(p => p.name === nombre);

 

      mapa.set(key,{

 

        nombre,

 

        tipo: proveedor?.type || s.servicio || "—",

 

        total:0,

 

        finalizados:0,

 

        cancelados:0,

 

        ingresos:0,

 

        ratings:[]

 

      });

 

    }

 

    const item = mapa.get(key);

 

    item.total += 1;

 

    if (s.estado === "Finalizado") {

 

      item.finalizados += 1;

 

      item.ingresos += Number(s.monto) || 0;

 

    }

 

    if (s.estado === "Cancelado") item.cancelados += 1;

 

    const rating = reportCalificacionServicio(s);

 

    if (rating) item.ratings.push(rating);

 

  });

 

  const filas = [...mapa.values()]

 

    .filter(p => p.nombre !== "Sin asignar")

 

    .sort((a,b)=>b.total-a.total);

 

  if (count) count.textContent = `${filas.length} ${filas.length === 1 ? "proveedor" : "proveedores"}`;

 

  body.innerHTML = filas.length

 

    ? filas.map(p => {

 

        const rating = p.ratings.length

 

          ? (p.ratings.reduce((a,b)=>a+b,0)/p.ratings.length).toFixed(1)

 

          : "—";

 

        return `

 

          <tr>

 

            <td><b>${escaparHtml(p.nombre)}</b></td>

 

            <td>${escaparHtml(p.tipo)}</td>

 

            <td>${p.total}</td>

 

            <td>${p.finalizados}</td>

 

            <td>${p.cancelados}</td>

 

            <td>${escaparHtml(formatearDinero(p.ingresos))}</td>

 

            <td>${rating === "—" ? "—" : `★ ${rating}`}</td>

 

          </tr>

 

        `;

 

      }).join("")

 

    : `<tr><td colspan="7">No hay proveedores con servicios en el periodo seleccionado.</td></tr>`;

 

}

 

function renderReports(){

 

  const contenedor = document.getElementById("reportKpis");

 

  if (!contenedor) return;

 

  const servicios = obtenerServiciosReporte();

 

  const total = servicios.length;

 

  const finalizados = servicios.filter(s => s.estado === "Finalizado");

 

  const cancelados = servicios.filter(s => s.estado === "Cancelado");

 

  const enCurso = servicios.filter(s => ["Asignado","En camino","En sitio"].includes(s.estado));

 

  const ingresos = finalizados.reduce((sum,s)=>sum+(Number(s.monto)||0),0);

 

  const ticket = finalizados.length ? ingresos/finalizados.length : 0;

 

  const tiempos = servicios.map(reportMinutosLlegada).filter(v => v > 0 && v < 24*60);

 

  const tiempoProm = tiempos.length

 

    ? Math.round(tiempos.reduce((a,b)=>a+b,0)/tiempos.length)

 

    : 0;

 

  const ratings = servicios.map(reportCalificacionServicio).filter(v => v > 0);

 

  const ratingProm = ratings.length

 

    ? (ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1)

 

    : "—";

 

  const kpis = [

 

    ["Servicios",total.toLocaleString("es-MX"),"Total del periodo","▣"],

 

    ["Finalizados",finalizados.length.toLocaleString("es-MX"),total ? `${Math.round(finalizados.length/total*100)}% del total` : "0% del total","✓"],

 

    ["Cancelados",cancelados.length.toLocaleString("es-MX"),total ? `${Math.round(cancelados.length/total*100)}% del total` : "0% del total","×"],

 

    ["En curso",enCurso.length.toLocaleString("es-MX"),"Servicios activos","⌖"],

 

    ["Ingresos",formatearDinero(ingresos),`Ticket prom. ${formatearDinero(ticket)}`,"$"],

 

    ["Llegada / rating",tiempoProm ? `${tiempoProm} min` : "—",ratingProm === "—" ? "Sin calificaciones" : `★ ${ratingProm} promedio`,"◷"]

 

  ];

 

  contenedor.innerHTML = kpis.map(([label,value,sub,icon]) => `

 

    <article class="reportKpiCard">

 

      <div class="reportKpiLabel">${escaparHtml(label)}</div>

 

      <div class="reportKpiValue">${escaparHtml(value)}</div>

 

      <div class="reportKpiSub">${escaparHtml(sub)}</div>

 

      <div class="reportKpiIcon">${icon}</div>

 

    </article>

 

  `).join("");

 

  const tipos = reportAgrupar(servicios,s => s.servicio || "Sin tipo");

 

  const canales = reportAgrupar(servicios,reportCanalServicio);

 

  const estados = reportAgrupar(servicios,s => s.estado || "Sin estado");

 

  renderReportBreakdown("reportChannels",canales,total);

 

  renderReportBreakdown("reportStatuses",estados,total);

 

  reportDibujarTipos("reportTypesChart",tipos);

 

  renderReportProviders(servicios);

 

  const dias = new Map();

 

  servicios.forEach(s => {

 

    const ms = reportFechaServicio(s);

 

    if (!ms) return;

 

    const f = new Date(ms);

 

    const key = reportFechaLocalInput(f);

 

    dias.set(key,(dias.get(key)||0)+1);

 

  });

 

  const datosDias = [...dias.entries()]

 

    .sort((a,b)=>a[0].localeCompare(b[0]))

 

    .map(([fecha,valor]) => ({

 

      valor,

 

      label:new Date(`${fecha}T12:00:00`).toLocaleDateString("es-MX",{day:"2-digit",month:"short"})

 

    }));

 

  reportDibujarBarras("reportServicesChart",datosDias);

 

  const totalLabel = document.getElementById("reportTotalServicesLabel");

 

  if (totalLabel) totalLabel.textContent = `${total} ${total === 1 ? "servicio" : "servicios"}`;

 

  const periodLabel = document.getElementById("reportPeriodLabel");

 

  const desde = document.getElementById("reportDateFrom")?.value;

 

  const hasta = document.getElementById("reportDateTo")?.value;

 

  if (periodLabel) periodLabel.textContent = desde && hasta ? `${desde} → ${hasta}` : "Periodo seleccionado";

 

}

 

function exportarReporteExcel(servicios = obtenerServiciosReporte()){

  if (!Array.isArray(servicios)) servicios = obtenerServiciosReporte();

  if (!window.XLSX) { alert("No se cargó la biblioteca Excel. Revisa tu conexión."); return false; }

  const filas = servicios.map(s => {

    const d = s.raw || {}, cliente = d.cliente || {}, v = d.vehiculo || cliente.vehiculo || {};

    const p = calcularPagoServicio(s);

    return [s.id,s.folio,reportFechaServicio(s) ? new Date(reportFechaServicio(s)).toLocaleString("es-MX") : "",s.cliente,cliente.telefono || d.telefonoCliente || "",cliente.numeroMiembro || cliente.numeroMembresia || "",v.marca || "",v.subMarca || v.modelo || "",v.placas || d.placas || "",reportCanalServicio(s),s.servicio,s.proveedor,s.estado,Number(s.monto)||0,p.costoProveedor,p.comisionAsClick,p.estadoProveedor,reportMinutosLlegada(s) || "",d.origen?.direccion || d.ubicacion?.direccion || "",d.destino?.direccion || ""];

  });

  const hoja = XLSX.utils.aoa_to_sheet([["ID","Folio","Fecha","Cliente","Teléfono","Membresía","Marca","Modelo","Placas","Canal","Servicio","Proveedor","Estado","Importe registrado o estimado","Costo proveedor calculado","Utilidad calculada","Estado pago proveedor","Minutos llegada","Origen","Destino"],...filas]);

  hoja["!cols"] = [24,18,23,30,16,18,18,18,16,18,20,28,18,26,26,24,24,20,40,40].map(wch=>({wch}));

  hoja["!autofilter"] = {ref:hoja["!ref"]};

  const libro = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(libro,hoja,"Servicios");

  XLSX.writeFile(libro,`servicios-as-click-${reportFechaLocalInput(new Date())}.xlsx`);

  return true;

}

function inicializarReportes(){

 

  if (!document.getElementById("section-reportes")) return;

 

  const hoy = new Date();

 

  const desde = new Date(hoy);

 

  desde.setDate(desde.getDate()-29);

 

  const desdeEl = document.getElementById("reportDateFrom");

 

  const hastaEl = document.getElementById("reportDateTo");

 

  if (desdeEl && !desdeEl.value) desdeEl.value = reportFechaLocalInput(desde);

 

  if (hastaEl && !hastaEl.value) hastaEl.value = reportFechaLocalInput(hoy);

 

  document.querySelectorAll(".reportRangeBtn").forEach(btn => {

 

    btn.addEventListener("click",() => aplicarRangoRapidoReportes(btn.dataset.reportRange));

 

  });

 

  [

 

    "reportDateFrom",

 

    "reportDateTo",

 

    "reportTypeFilter",

 

    "reportStatusFilter",

 

    "reportChannelFilter"

 

  ].forEach(id => {

 

    document.getElementById(id)?.addEventListener("input",() => {

 

      document.querySelectorAll(".reportRangeBtn").forEach(btn => btn.classList.remove("active"));

 

      renderReports();

 

    });

 

  });

 

  document.getElementById("reportExportExcelBtn")

 

    ?.addEventListener("click",exportarReporteExcel);

 

  document.getElementById("reportExportPdfBtn")

 

    ?.addEventListener("click",() => window.print());

 

  renderReports();

 

}

 

const titles = {

 

  inicio:["Dashboard","Bienvenido, Administrador"],

 

  servicios:["Servicios","Control y seguimiento operativo"],

 

  mapa:["Mapa en vivo","Proveedores y servicios activos"],

 

  autorizaciones:["Autorizaciones","Solicitudes pendientes de revisión"],

 

  clientes:["Clientes","Administración de clientes"],

 

  vehiculos:["Vehículos","Control de vehículos"],

 

  membresias:["Membresías","Administración de membresías"],

 

  proveedores:["Proveedores","Control de proveedores"],

 

  gremios:["MONTEC / ACME","Afiliaciones gremiales"],

 

  pagos:["Pagos","Ingresos y liquidaciones"],

 

  incidencias:["Incidencias","Casos y soporte"],

 

  reportes:["Reportes","Indicadores y estadísticas"],

 

  auditoria:["Auditoría","Registro de movimientos"],

 

  administradores:["Administradores","Roles y permisos"],

 

  configuracion:["Configuración","Parámetros del sistema"],

 

  ayuda:["Ayuda","Soporte y documentación"]

 

};

 

function changeSection(section){

 

  document

 

    .querySelectorAll(".pageSection")

 

    .forEach(s => s.classList.remove("active"));

 

  document

 

    .getElementById(`section-${section}`)

 

    ?.classList.add("active");

 

  document

 

    .querySelectorAll(".navItem")

 

    .forEach(n =>

 

      n.classList.toggle(

 

        "active",

 

        n.dataset.section === section

 

      )

 

    );

 

  const [t,sub] = titles[section] || [section,""];

 

  document.getElementById("pageTitle").textContent = t;

 

  document.getElementById("pageSubtitle").textContent = sub;

 

  document.getElementById("sidebar").classList.remove("open");

 

  document.getElementById("mobileOverlay").classList.remove("active");

 

  if (section === "mapa") {

 

    setTimeout(() => {

 

      initFullMap();

 

      fullMap?.invalidateSize();

 

    },80);

 

  }

 

  if (section === "pagos") {

 

    setTimeout(renderPayments,30);

 

  }

 

  if (section === "reportes") {

 

    setTimeout(renderReports,30);

 

  }

 

  window.scrollTo({

 

    top:0,

 

    behavior:"smooth"

 

  });

 

}

 

document

 

  .querySelectorAll(".navItem")

 

  .forEach(b =>

 

    b.addEventListener(

 

      "click",

 

      () => changeSection(b.dataset.section)

 

    )

 

  );

 

document

 

  .querySelectorAll("[data-section-link]")

 

  .forEach(b =>

 

    b.addEventListener(

 

      "click",

 

      () => changeSection(b.dataset.sectionLink)

 

    )

 

  );

 

function openModal(title,html){

 

  document.getElementById("modalTitle").textContent = title;

 

  document.getElementById("modalContent").innerHTML = html;

 

  document.getElementById("modalOverlay").hidden = false;

 

}

 

function closeModal(){

 

  document.getElementById("modalOverlay").hidden = true;

 

}

 

window.closeModal = closeModal;

 

document

 

  .getElementById("modalClose")

 

  .addEventListener("click",closeModal);

 

document

 

  .getElementById("modalOverlay")

 

  .addEventListener("click",e => {

 

    if (e.target.id === "modalOverlay") {

 

      closeModal();

 

    }

 

  });

 

function obtenerCoordenadasServicio(valor = {}){

 

  const latitud = Number(

    valor?.latitud ??

    valor?.latitude ??

    valor?.lat ??

    null

  );

 

  const longitud = Number(

    valor?.longitud ??

    valor?.longitude ??

    valor?.lng ??

    valor?.lon ??

    null

  );

 

  if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) return null;

 

  return { latitud, longitud };

 

}

 

function obtenerCoordenadasDesdeEnlace(enlace){

 

  const textoEnlace = String(enlace || "");

 

  const match = textoEnlace.match(

    /[?&](?:q|query)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i

  );

 

  if (!match) return null;

 

  return {

    latitud: Number(match[1]),

    longitud: Number(match[2])

  };

 

}

 

function calcularDistanciaKmAdmin(origen,destino){

 

  if (!origen || !destino) return null;

 

  const rad = grados => grados * Math.PI / 180;

  const radioTierraKm = 6371;

 

  const dLat = rad(destino.latitud - origen.latitud);

  const dLon = rad(destino.longitud - origen.longitud);

 

  const a =

    Math.sin(dLat / 2) * Math.sin(dLat / 2) +

    Math.cos(rad(origen.latitud)) *

    Math.cos(rad(destino.latitud)) *

    Math.sin(dLon / 2) *

    Math.sin(dLon / 2);

 

  return radioTierraKm * 2 * Math.atan2(Math.sqrt(a),Math.sqrt(1 - a));

 

}

 

function datosCotizacionGruaAdmin(datos = {}){

 

  const grua = datos.grua || {};

 

  const ubicacionEnlace =

    datos.ubicacion?.enlaceGoogleMaps ||

    datos.ubicacionDatos?.enlaceGoogleMaps ||

    (typeof datos.ubicacion === "string" ? datos.ubicacion : "") ||

    "";

 

  const destinoDatos =

    datos.destinoDatos ||

    grua.destinoDatos ||

    {};

 

  const destinoTexto =

    destinoDatos.direccion ||

    destinoDatos.nombre ||

    grua.destino ||

    datos.destino ||

    "-";

 

  const destinoEnlace =

    destinoDatos.enlaceGoogleMaps ||

    destinoDatos.googleMapsUrl ||

    "";

 

  const origenCoords =

    obtenerCoordenadasServicio(datos.ubicacion) ||

    obtenerCoordenadasServicio(datos.ubicacionDatos) ||

    obtenerCoordenadasDesdeEnlace(ubicacionEnlace);

 

  const destinoCoords =

    obtenerCoordenadasServicio(destinoDatos) ||

    obtenerCoordenadasServicio(grua.destinoDatos) ||

    obtenerCoordenadasDesdeEnlace(destinoEnlace);

 

  const distanciaGuardada = Number(

    grua.distanciaTrasladoKm ??

    datos.distanciaTrasladoKm ??

    datos.distanciaKm ??

    destinoDatos.distanciaKm ??

    null

  );

 

  const distanciaCalculada =

    Number.isFinite(distanciaGuardada) && distanciaGuardada > 0

      ? distanciaGuardada

      : calcularDistanciaKmAdmin(origenCoords,destinoCoords);

 

  const vehiculo = datos.vehiculo || datos.vehiculoDatos || {};

 

  const tipoUnidad =

    vehiculo.tipoUnidad ||

    vehiculo.tipo ||

    datos.tipoUnidad ||

    grua.tipoUnidad ||

    [vehiculo.marca,vehiculo.subMarca,vehiculo.modelo].filter(Boolean).join(" ") ||

    "No especificada";

 

  const carga = grua.esVehiculoCarga

    ? `${grua.estadoCarga || ""} ${grua.tipoCarga || ""} ${grua.pesoCargaAproximado || ""}`.trim()

    : "No";

 

  return {

    grua,

    ubicacionEnlace,

    destinoTexto,

    destinoEnlace,

    distanciaKm: Number.isFinite(distanciaCalculada)

      ? Number(distanciaCalculada.toFixed(1))

      : null,

    tipoUnidad,

    carga

  };

 

}

 

window.enviarCotizacionGruaWhatsAppAdmin = id => {

 

  const s = state.services.find(x => x.id === id);

 

  if (!s || s.servicio !== "Grúa") return;

 

  const datos = s.raw || {};

  const info = datosCotizacionGruaAdmin(datos);

 

  const mensaje = [

    "AS CLICK - SOLICITUD DE COTIZACIÓN GRÚA",

    `Folio: ${s.folio}`,

    `Tipo / categoría de grúa: ${info.grua.categoria || "-"}`,

    `Tipo de unidad: ${info.tipoUnidad}`,

    `Condición: ${info.grua.condicion || "-"}`,

    `Liberación: ${info.grua.liberacion || "-"}`,

    `Carga: ${info.carga}`,

    `Ubicación: ${info.ubicacionEnlace || "-"}`,

    `Destino: ${info.destinoTexto}`,

    info.destinoEnlace ? `GPS destino: ${info.destinoEnlace}` : "",

    `Distancia ubicación → destino: ${info.distanciaKm != null ? `${info.distanciaKm} km` : "No disponible"}`,

    datos.comentarios || info.grua.comentarios

      ? `Comentarios: ${datos.comentarios || info.grua.comentarios}`

      : "",

    "",

    "Favor de enviar costo y tiempo estimado."

  ].filter(Boolean).join("\n");

 

  const url = `https://wa.me/?text=${encodeURIComponent(mensaje)}`;

 

  window.open(url,"_blank","noopener,noreferrer");

 

};

 

window.openService = folio => {

 

  const s = state.services.find(x => x.folio === folio);

 

  if (!s) return;

 

  const datos = s.raw || {};

 

  const ubicacion =

 

    datos.ubicacion?.enlaceGoogleMaps ||

 

    datos.ubicacionDatos?.enlaceGoogleMaps ||

 

    datos.ubicacion ||

 

    "";

 

  const infoGrua = s.servicio === "Grúa"

    ? datosCotizacionGruaAdmin(datos)

    : null;

 

  openModal(

 

    `Servicio ${s.folio}`,

 

    `

 

      <p><b>Cliente:</b> ${escaparHtml(s.cliente)}</p>

 

      <p><b>Servicio:</b> ${escaparHtml(s.servicio)}</p>

 

      <p><b>Proveedor:</b> ${escaparHtml(s.proveedor)}</p>

 

      <p><b>Estado:</b> ${escaparHtml(s.estado)}</p>

      ${cancelacionPendienteAdmin(s) ? `

        <p class="statusBadge status-cancelado">⚠ Cancelación solicitada por el cliente</p>

        <p>Solicitud: ${escaparHtml(formatearHora(datos.fechaSolicitudCancelacion))}</p>

        <p>Condición vigente: después de 15 minutos corresponde revisar el cobro del 50%.</p>

        <div class="cardActions"><button class="reject" data-id="${escaparHtml(s.id)}" onclick="confirmarCancelacionAdmin(this.dataset.id)">Confirmar cancelación</button></div>

      ` : ""}

 

      <p><b>Hora:</b> ${escaparHtml(s.hora)}</p>

 

      ${datos.grua ? `

        <p><b>Categoría grúa:</b> ${escaparHtml(datos.grua.categoria || "-")}</p>

        <p><b>Tipo de unidad:</b> ${escaparHtml(infoGrua?.tipoUnidad || "No especificada")}</p>

        <p><b>Condición:</b> ${escaparHtml(datos.grua.condicion || "-")}</p>

        <p><b>Liberación:</b> ${escaparHtml(datos.grua.liberacion || "-")}</p>

        <p><b>Carga:</b> ${escaparHtml(infoGrua?.carga || "No")}</p>

      ` : ""}

 

      ${

 

        ubicacion

 

          ? `<p><b>Ubicación:</b> ${escaparHtml(String(ubicacion))}</p>`

 

          : ""

 

      }

 

      ${infoGrua ? `

        <p><b>Destino:</b> ${escaparHtml(infoGrua.destinoTexto)}</p>

        ${infoGrua.destinoEnlace ? `<p><b>GPS destino:</b> ${escaparHtml(infoGrua.destinoEnlace)}</p>` : ""}

        <p><b>Distancia ubicación → destino:</b> ${infoGrua.distanciaKm != null ? `${escaparHtml(infoGrua.distanciaKm)} km` : "No disponible"}</p>

      ` : ""}

 

      <div class="cardActions">

 

        <button onclick="abrirReasignacionServicio('${escaparHtml(s.id)}')">Reasignar proveedor</button>

 

        <button onclick="abrirUbicacionServicio('${escaparHtml(s.id)}')">Ver ubicación</button>

 

        ${s.servicio === "Grúa" ? `<button onclick="enviarCotizacionGruaWhatsAppAdmin('${escaparHtml(s.id)}')">Enviar a grupo de Grúas por WhatsApp</button>` : ""}

 

      </div>

 

    `

 

  );

 

};

 

function obtenerProveedorPorUid(uid){

 

  const objetivo = String(uid || "").trim();

 

  if (!objetivo) return null;

 

  return state.providers.find(p =>

 

    proveedorCoincideConUid(p,objetivo)

 

  ) || null;

 

}

 

function proveedorDisponibleParaServicio(proveedor, servicio){

 

  if (!proveedor || !servicio) return false;

 

  if (proveedorEstaDeBaja(proveedor)) return false;

 

  const estadoActual = estadoProveedorEnTiempoReal(proveedor);

 

  if (estadoActual !== "Disponible") return false;

 

  const tipoProveedor = normalizarTipoServicio(

 

    proveedor.raw?.tipoProveedor ||

 

    proveedor.raw?.tipo ||

 

    proveedor.type ||

 

    ""

 

  );

 

  return tipoProveedor === servicio.servicio;

 

}

 

window.abrirUbicacionServicio = id => {

 

  const servicio = state.services.find(s => s.id === id);

 

  if (!servicio) return;

 

  const datos = servicio.raw || {};

 

  const url =

 

    datos.ubicacion?.enlaceGoogleMaps ||

 

    datos.ubicacionDatos?.enlaceGoogleMaps ||

 

    (

 

      datos.ubicacion?.latitud != null &&

 

      datos.ubicacion?.longitud != null

 

        ? `https://maps.google.com/?q=${datos.ubicacion.latitud},${datos.ubicacion.longitud}`

 

        : ""

 

    ) ||

 

    (

 

      datos.ubicacionDatos?.latitud != null &&

 

      datos.ubicacionDatos?.longitud != null

 

        ? `https://maps.google.com/?q=${datos.ubicacionDatos.latitud},${datos.ubicacionDatos.longitud}`

 

        : ""

 

    ) ||

 

    (typeof datos.ubicacion === "string" ? datos.ubicacion : "");

 

  if (!url) {

 

    openModal(

 

      "Ubicación no disponible",

 

      "<p>Este servicio no tiene una ubicación válida registrada.</p>"

 

    );

 

    return;

 

  }

 

  window.open(

 

    String(url),

 

    "_blank",

 

    "noopener,noreferrer"

 

  );

 

};

 

window.abrirReasignacionServicio = id => {

 

  const servicio = state.services.find(s => s.id === id);

 

  if (!servicio) return;

 

  const proveedoresDisponibles = state.providers

 

    .filter(p => proveedorDisponibleParaServicio(p,servicio))

 

    .sort((a,b) => a.name.localeCompare(b.name,"es"));

 

  const proveedorActual = servicio.uidProveedor

 

    ? obtenerProveedorPorUid(servicio.uidProveedor)

 

    : null;

 

  const proveedorActualTexto = proveedorActual?.name || servicio.proveedor || "Sin asignar";

 

  const opciones = proveedoresDisponibles.length

 

    ? proveedoresDisponibles.map(p => `

 

        <label style="display:flex;align-items:center;gap:10px;padding:12px;border:1px solid #29435c;border-radius:10px;margin-bottom:8px;cursor:pointer;">

 

          <input

 

            type="radio"

 

            name="proveedorReasignacion"

 

            value="${escaparHtml(p.id)}"

 

          >

 

          <span>

 

            <b>${escaparHtml(p.name)}</b><br>

 

            <small>${escaparHtml(p.type)} · ${escaparHtml(p.telefono)}</small>

 

          </span>

 

        </label>

 

      `).join("")

 

    : `<p>No hay proveedores <b>${escaparHtml(servicio.servicio)}</b> disponibles en este momento.</p>`;

 

  openModal(

 

    `Reasignar ${servicio.folio}`,

 

    `

 

      <p><b>Servicio:</b> ${escaparHtml(servicio.servicio)}</p>

 

      <p><b>Cliente:</b> ${escaparHtml(servicio.cliente)}</p>

 

      <p><b>Proveedor actual:</b> ${escaparHtml(proveedorActualTexto)}</p>

 

      <hr style="border:0;border-top:1px solid #29435c;margin:14px 0;">

 

      ${opciones}

 

      ${

 

        proveedoresDisponibles.length

 

          ? `

 

            <div class="cardActions" style="margin-top:14px;">

 

              <button

 

                class="approve"

 

                onclick="confirmarReasignacionServicio('${escaparHtml(servicio.id)}')"

 

              >

 

                Asignar proveedor

 

              </button>

 

            </div>

 

          `

 

          : ""

 

      }

 

    `

 

  );

 

};

 

async function liberarProveedorAnterior(servicio,nuevoProveedorId){

 

  const uidAnterior = String(servicio?.uidProveedor || "").trim();

 

  if (!uidAnterior) return;

 

  const proveedorAnterior = obtenerProveedorPorUid(uidAnterior);

 

  if (!proveedorAnterior) return;

 

  if (proveedorAnterior.id === nuevoProveedorId) return;

 

  await firestoreUpdateDoc(

 

    firestoreDoc(db,"proveedores",proveedorAnterior.id),

 

    {

 

      disponible: true,

 

      estadoConexion: "disponible",

 

      servicioActualId: null,

 

      ultimaActualizacion: firestoreServerTimestamp()

 

    }

 

  );

 

}

 

window.confirmarReasignacionServicio = async id => {

 

  const servicio = state.services.find(s => s.id === id);

  if (servicio?.estado === "Cancelado") return alert("Un servicio cancelado no puede reasignarse.");

 

  if (!servicio || !firestoreUpdateDoc || !firestoreDoc) return;

 

  const seleccionado = document.querySelector(

 

    'input[name="proveedorReasignacion"]:checked'

 

  );

 

  if (!seleccionado) {

 

    window.alert("Selecciona un proveedor.");

 

    return;

 

  }

 

  const proveedor = state.providers.find(

 

    p => p.id === seleccionado.value

 

  );

 

  if (!proveedor) {

 

    window.alert("El proveedor seleccionado ya no está disponible.");

 

    return;

 

  }

 

  if (!proveedorDisponibleParaServicio(proveedor,servicio)) {

 

    window.alert("Ese proveedor ya no está disponible. Actualiza y selecciona otro.");

 

    return;

 

  }

 

  const confirmar = window.confirm(

 

    `¿Asignar el servicio ${servicio.folio} a ${proveedor.name}?`

 

  );

 

  if (!confirmar) return;

 

  try {

 

    const solicitudRef = firestoreDoc(

 

      db,

 

      "solicitudes",

 

      servicio.id

 

    );

 

    await liberarProveedorAnterior(

 

      servicio,

 

      proveedor.id

 

    );

 

    await firestoreUpdateDoc(

 

      solicitudRef,

 

      {

 

        estado: "asignado",

 

        "asignacion.uidProveedor": proveedor.uid || proveedor.id,

 

        "asignacion.nombreProveedor": proveedor.name,

 

        "asignacion.telefonoProveedor":

 

          proveedor.raw?.telefono ||

 

          proveedor.raw?.celular ||

 

          "",

 

        "asignacion.fotoProveedor":

 

          proveedor.raw?.foto ||

 

          proveedor.raw?.fotoURL ||

 

          "",

 

        "asignacion.tipoProveedor":

 

          proveedor.raw?.tipoProveedor ||

 

          proveedor.raw?.tipo ||

 

          String(proveedor.type || "")

 

            .toLowerCase()

 

            .normalize("NFD")

 

            .replace(/[\u0300-\u036f]/g,"")

 

            .replace(/\s+/g,"_"),

 

        fechaAsignacion: firestoreServerTimestamp(),

 

        actualizadoEn: firestoreServerTimestamp()

 

      }

 

    );

 

    await firestoreUpdateDoc(

 

      firestoreDoc(

 

        db,

 

        "proveedores",

 

        proveedor.id

 

      ),

 

      {

 

        disponible: false,

 

        estadoConexion: "ocupado",

 

        servicioActualId: servicio.id,

 

        ultimaActualizacion: firestoreServerTimestamp()

 

      }

 

    );

 

    closeModal();

 

  } catch (error) {

 

    console.error("Error reasignando proveedor:",error);

 

    openModal(

 

      "No fue posible reasignar",

 

      `

 

        <p>Firebase rechazó la actualización.</p>

 

        <p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>

 

      `

 

    );

 

  }

 

};

 

window.openProvider = id => {

 

  const p = state.providers.find(item => item.id === id);

 

  if (!p) return;

 

  const estadoActual = estadoProveedorEnTiempoReal(p);

 

  openModal(

 

    p.name,

 

    `

 

      <p><b>Tipo:</b> ${escaparHtml(p.type)}</p>

 

      <p><b>Calificación:</b> ${escaparHtml(resumenEstrellasAdmin(p))}</p>

 

      <p><b>Servicios:</b> ${escaparHtml(p.services)}</p>

 

      <p><b>Estado:</b> ${escaparHtml(estadoActual)}</p>

 

      <p><b>Teléfono:</b> ${escaparHtml(p.telefono)}</p>

 

      <div class="cardActions">

 

        ${

 

          estadoActual === "Baja"

 

            ? `<button class="approve" onclick="closeModal();darAltaProveedor('${escaparHtml(p.id)}')">Dar de alta</button>`

 

            : `<button class="reject" onclick="closeModal();darBajaProveedor('${escaparHtml(p.id)}')">Dar de baja</button>`

 

        }

 

      </div>

 

    `

 

  );

 

};

 

window.darBajaProveedor = async id => {

 

  const proveedor = state.providers.find(p => p.id === id);

 

  if (!proveedor || !firestoreUpdateDoc || !firestoreDoc) return;

 

  if (proveedorTieneServicioActivo(proveedor)) {

 

    openModal(

 

      "Proveedor ocupado",

 

      "<p>No se puede dar de baja a este proveedor mientras tenga un servicio activo. Finaliza o reasigna primero el servicio.</p>"

 

    );

 

    return;

 

  }

 

  const confirmar = window.confirm(

 

    `¿Dar de baja a ${proveedor.name}? Dejará de aparecer como disponible.`

 

  );

 

  if (!confirmar) return;

 

  try {

 

    await firestoreUpdateDoc(

 

      firestoreDoc(db,"proveedores",id),

 

      {

 

        bajaAdmin: true,

 

        suspendido: true,

 

        activo: false,

 

        disponible: false,

 

        estadoConexion: "suspendido",

 

        servicioActualId: null,

 

        bajaAdminEn: firestoreServerTimestamp(),

 

        ultimaActualizacion: firestoreServerTimestamp()

 

      }

 

    );

 

  } catch (error) {

 

    console.error("Error dando de baja proveedor:",error);

 

    openModal(

 

      "No fue posible dar de baja",

 

      `<p>Firebase rechazó la actualización.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

window.darAltaProveedor = async id => {

 

  const proveedor = state.providers.find(p => p.id === id);

 

  if (!proveedor || !firestoreUpdateDoc || !firestoreDoc) return;

 

  const confirmar = window.confirm(

 

    `¿Dar de alta nuevamente a ${proveedor.name}?`

 

  );

 

  if (!confirmar) return;

 

  try {

 

    await firestoreUpdateDoc(

 

      firestoreDoc(db,"proveedores",id),

 

      {

 

        bajaAdmin: false,

 

        suspendido: false,

 

        activo: true,

 

        disponible: true,

 

        estadoConexion: "disponible",

 

        altaAdminEn: firestoreServerTimestamp(),

 

        ultimaActualizacion: firestoreServerTimestamp()

 

      }

 

    );

 

  } catch (error) {

 

    console.error("Error dando de alta proveedor:",error);

 

    openModal(

 

      "No fue posible dar de alta",

 

      `<p>Firebase rechazó la actualización.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

window.openAuth = i => {

 

  const a = state.authorizations[i];

 

  if (!a) return;

 

  const v = a.raw || {};

 

  openModal(

 

    "Expediente de autorización",

 

    `

 

      <p><b>${escaparHtml(a.name)}</b></p>

 

      <p><b>Vehículo:</b> ${escaparHtml(v.marca || "")} ${escaparHtml(v.subMarca || "")}</p>

 

      <p><b>Placas:</b> ${escaparHtml(v.placas || "Sin placas")}</p>

 

      <p><b>Serie:</b> ${escaparHtml(v.serie || "Sin serie")}</p>

 

      <p><b>Color:</b> ${escaparHtml(v.color || "Sin color")}</p>

 

      <p><b>Membresía solicitada:</b> ${escaparHtml(a.membership || "Sin número")}</p>

 

      <p><b>Solicitud:</b> ${escaparHtml(a.time)}</p>

 

      <div class="cardActions">

 

        <button class="approve" onclick="approveAuth(${i})">Aprobar</button>

 

        <button class="reject" onclick="rejectAuth(${i})">Rechazar</button>

 

      </div>

 

    `

 

  );

 

};

 

async function actualizarVehiculoPrincipalSiCoincide(a,cambios){

 

  if (!a?.uidCliente || !a?.vehicleId) return;

 

  const usuarioRef = firestoreDoc(db,"usuarios",a.uidCliente);

 

  const usuarioSnap = await firestoreGetDoc(usuarioRef);

 

  if (!usuarioSnap.exists()) return;

 

  const usuario = usuarioSnap.data();

 

  const principalId = usuario.vehiculoPrincipal?.id || "";

 

  if (principalId !== a.vehicleId) return;

 

  await firestoreUpdateDoc(usuarioRef,{

 

    "vehiculoPrincipal.membresiaAplicada": cambios.membresiaAplicada,

 

    "vehiculoPrincipal.estadoMembresiaVehiculo": cambios.estadoMembresiaVehiculo,

 

    "vehiculoPrincipal.requiereAutorizacion": cambios.requiereAutorizacion,

 

    actualizadoEn: firestoreServerTimestamp()

 

  });

 

}

 

window.verProveedorPendiente = id => {

 

  const proveedor = state.providers.find(

 

    p => p.id === id

 

  );

 

  if (!proveedor) return;

 

  const p = detalleProveedorPendiente(proveedor);

 

  const datos = proveedor.raw || {};

 

  openModal(

 

    "Expediente de proveedor",

 

    `

 

      <p><b>Nombre:</b> ${escaparHtml(p.name)}</p>

 

      <p><b>Tipo de proveedor:</b> ${escaparHtml(p.type)}</p>

 

      <p><b>Teléfono:</b> ${escaparHtml(p.telefono)}</p>

 

      <p><b>Correo:</b> ${escaparHtml(p.correo)}</p>

 

      <p><b>Unidad:</b> ${escaparHtml(p.unidad)}</p>

 

      <p><b>Estado:</b> Pendiente de autorización</p>

 

      <p><b>Solicitud:</b> ${escaparHtml(p.time)}</p>

 

      ${

 

        datos.placas

 

          ? `<p><b>Placas:</b> ${escaparHtml(datos.placas)}</p>`

 

          : ""

 

      }

 

      ${

 

        datos.marcaUnidad || datos.marca

 

          ? `<p><b>Marca:</b> ${escaparHtml(datos.marcaUnidad || datos.marca)}</p>`

 

          : ""

 

      }

 

      <div class="cardActions">

 

        <button

 

          class="approve"

 

          onclick="closeModal();aprobarProveedorPendiente('${escaparHtml(id)}')"

 

        >

 

          Autorizar proveedor

 

        </button>

 

        <button

 

          class="reject"

 

          onclick="closeModal();rechazarProveedorPendiente('${escaparHtml(id)}')"

 

        >

 

          Rechazar

 

        </button>

 

      </div>

 

    `

 

  );

 

};

 

window.aprobarProveedorPendiente = async id => {

 

  const proveedor = state.providers.find(

 

    p => p.id === id

 

  );

 

  if (!proveedor || !firestoreUpdateDoc || !firestoreDoc) {

 

    return;

 

  }

 

  if (

 

    !window.confirm(

 

      `¿Autorizar a ${proveedor.name} como ${proveedor.type}?`

 

    )

 

  ) {

 

    return;

 

  }

 

  try {

 

    await firestoreUpdateDoc(

 

      firestoreDoc(

 

        db,

 

        "proveedores",

 

        proveedor.id

 

      ),

 

      {

 

        activo: true,

 

        autorizado: true,

 

        estado: "autorizado",

 

        estadoSolicitud: "autorizado",

 

        bajaAdmin: false,

 

        suspendido: false,

 

        fechaAutorizacion:

 

          firestoreServerTimestamp(),

 

        ultimaActualizacion:

 

          firestoreServerTimestamp()

 

      }

 

    );

 

    closeModal();

 

  } catch (error) {

 

    console.error(

 

      "Error autorizando proveedor:",

 

      error

 

    );

 

    openModal(

 

      "No fue posible autorizar",

 

      `

 

        <p>Firebase rechazó la autorización del proveedor.</p>

 

        <p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>

 

      `

 

    );

 

  }

 

};

 

window.rechazarProveedorPendiente = async id => {

 

  const proveedor = state.providers.find(

 

    p => p.id === id

 

  );

 

  if (!proveedor || !firestoreUpdateDoc || !firestoreDoc) {

 

    return;

 

  }

 

  const motivo = window.prompt(

 

    `Motivo para rechazar a ${proveedor.name}:`,

 

    ""

 

  );

 

  if (motivo === null) return;

 

  try {

 

    await firestoreUpdateDoc(

 

      firestoreDoc(

 

        db,

 

        "proveedores",

 

        proveedor.id

 

      ),

 

      {

 

        activo: false,

 

        autorizado: false,

 

        estado: "rechazado",

 

        estadoSolicitud: "rechazado",

 

        motivoRechazo:

 

          String(motivo || "No especificado").trim(),

 

        fechaRechazo:

 

          firestoreServerTimestamp(),

 

        ultimaActualizacion:

 

          firestoreServerTimestamp()

 

      }

 

    );

 

    closeModal();

 

  } catch (error) {

 

    console.error(

 

      "Error rechazando proveedor:",

 

      error

 

    );

 

    openModal(

 

      "No fue posible rechazar",

 

      `

 

        <p>Firebase rechazó la actualización.</p>

 

        <p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>

 

      `

 

    );

 

  }

 

};

 

window.approveAuth = async i => {

  const a = state.authorizations[i];

  if (!a) return;

  closeModal();

  await window.aprobarVehiculoDesdeLista(a.uidCliente,a.vehicleId);

};

 

window.rejectAuth = async i => {

 

  const a = state.authorizations[i];

 

  if (!a || !firestoreUpdateDoc || !firestoreDoc) return;

 

  try {

 

    const vehiculoRef = firestoreDoc(

 

      db,

 

      "usuarios",

 

      a.uidCliente,

 

      "vehiculos",

 

      a.vehicleId

 

    );

 

    const cambios = {

 

      membresiaAplicada: false,

 

      estadoMembresiaVehiculo: "sin_membresia",

 

      requiereAutorizacion: false,

 

      autorizacionEstado: "rechazada",

 

      autorizacionRechazadaEn: firestoreServerTimestamp(),

 

      actualizadoEn: firestoreServerTimestamp()

 

    };

 

    await firestoreUpdateDoc(vehiculoRef,cambios);

 

    await actualizarVehiculoPrincipalSiCoincide(a,cambios);

 

    closeModal();

 

  } catch (error) {

 

    console.error("Error rechazando autorización:",error);

 

    openModal(

 

      "No fue posible rechazar",

 

      `<p>Firebase rechazó la actualización.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

document

 

  .getElementById("menuBtn")

 

  .addEventListener("click",() => {

 

    document.getElementById("sidebar").classList.toggle("open");

 

    document.getElementById("mobileOverlay").classList.toggle("active");

 

  });

 

document

 

  .getElementById("mobileOverlay")

 

  .addEventListener("click",() => {

 

    document.getElementById("sidebar").classList.remove("open");

 

    document.getElementById("mobileOverlay").classList.remove("active");

 

  });

 

document

 

  .getElementById("refreshBtn")

 

  .addEventListener("click",() => {

 

    renderKpis();

 

    renderServices();

 

    renderAuthorizations();

 

    renderProviders();

 

    renderClients();

 

    renderVehicles();

 

    renderMemberships();

 

    drawIncomeChart();

 

  });

 

[

 

  "serviceSearch",

 

  "serviceStatusFilter",

 

  "serviceTypeFilter"

 

].forEach(id =>

 

  document

 

    .getElementById(id)

 

    ?.addEventListener("input",renderAllServices)

 

);

 

[

 

  "vehicleSearch",

 

  "vehicleStatusFilter"

 

].forEach(id =>

 

  document

 

    .getElementById(id)

 

    ?.addEventListener("input",renderVehicles)

 

);

 

[

 

  "membershipSearch",

 

  "membershipStatusFilter"

 

].forEach(id =>

 

  document

 

    .getElementById(id)

 

    ?.addEventListener("input",renderMemberships)

 

);

 

document

 

  .getElementById("globalSearch")

 

  .addEventListener("keydown",e => {

 

    if (e.key === "Enter") {

 

      changeSection("servicios");

 

      document.getElementById("serviceSearch").value = e.target.value;

 

      renderAllServices();

 

    }

 

  });

 

document

 

  .getElementById("generateMembershipBtn")

 

  ?.addEventListener("click",() => {

 

    window.abrirGeneradorMembresias();

 

  });

 

document.getElementById("newServiceBtn")?.addEventListener("click",() => changeSection("reporteTelefonico"));

 

function actualizarInterfazFirebase(){

 

  recalcularKpis();

 

  renderServices();

 

  renderProviders();

 

  renderClients();

 

  renderVehicles();

 

  renderMemberships();

 

  renderMembershipKpis();

 

  renderAuthorizations();

 

  renderTowQuotes();

 

  renderPayments();

 

  renderProviderLocations();

 

  renderReports();

 

  drawIncomeChart();

 

}

 

async function iniciarFirebaseAdmin(){

 

  try {

 

    const firebaseConfigModule = await import("./firebase-config.js");

 

    const authModule = await import(

 

      "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js"

 

    );

 

    const firestoreModule = await import(

 

      "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js"

 

    );

 

    const auth = firebaseConfigModule.auth;

 

    db = firebaseConfigModule.db;

 

    firestoreCollection = firestoreModule.collection;

 

    firestoreOnSnapshot = firestoreModule.onSnapshot;

 

    firestoreCollectionGroup = firestoreModule.collectionGroup;

 

    firestoreDoc = firestoreModule.doc;

 

    firestoreGetDoc = firestoreModule.getDoc;

 

    firestoreUpdateDoc = firestoreModule.updateDoc;

 

    firestoreServerTimestamp = firestoreModule.serverTimestamp;

 

    firestoreSetDoc = firestoreModule.setDoc;

 

    firestoreWriteBatch = firestoreModule.writeBatch;

 

    firestoreTimestamp = firestoreModule.Timestamp;

 

    firestoreGetDocs = firestoreModule.getDocs;

 

    firestoreRunTransaction = firestoreModule.runTransaction;

 

    if (!db || !auth) {

 

      throw new Error("firebase-config.js debe exportar db y auth.");

 

    }

 

    authModule.onAuthStateChanged(auth, async user => {

    mecAdminDetener();

    incAdminDetener();

 

      if (!user) {

 

        firebaseReady = false;

 

        window.location.replace("./login.html");

 

        return;

 

      }

 

      try {

 

        // Leer el propio documento siempre está permitido por las reglas.

 

        const adminSnap = await firestoreGetDoc(

 

          firestoreDoc(db,"usuarios",user.uid)

 

        );

 

        const adminData = adminSnap.exists() ? adminSnap.data() : null;

 

        const esAdministrador =

 

          adminData &&

 

          String(adminData.rol || "").toLowerCase() === "admin" &&

 

          adminData.activo === true;

 

        if (!esAdministrador) {

 

          firebaseReady = false;

 

          console.error(

 

            "La sesión actual no corresponde a un administrador autorizado.",

 

            { uid:user.uid, email:user.email, rol:adminData?.rol, activo:adminData?.activo }

 

          );

 

          await authModule.signOut(auth);

 

          window.alert(

 

            "La sesión abierta pertenece a Cliente/Proveedor o no tiene permisos de administrador. Inicia sesión con tu cuenta Admin."

 

          );

 

          window.location.replace("./login.html");

 

          return;

 

        }

 

        // IMPORTANTE: los listeners arrancan solamente después de validar Admin.

 

        firebaseReady = true;

        mecAdminEscuchar();

        incAdminEscuchar(user.uid);

 

        escucharClientes();

 

        escucharProveedores();

 

        escucharUbicacionesProveedores();

 

        escucharServicios();

 

        escucharMembresias();

 

      } catch (error) {

 

        firebaseReady = false;

 

        console.error("Error validando administrador:",error);

 

        openModal(

 

          "No fue posible validar Admin",

 

          `<p>No se pudo validar la cuenta administrativa.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

        );

 

      }

 

    });

 

  } catch (error) {

 

    firebaseReady = false;

 

    console.error("No fue posible iniciar Firebase en Admin:",error);

 

    openModal(

 

      "Firebase no conectado",

 

      `

 

        <p>No fue posible conectar el Panel Administrativo con Firebase.</p>

 

        <p>Confirma que <b>firebase-config.js</b> esté en la misma carpeta que <b>app.js</b> e <b>index.html</b>.</p>

 

        <p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>

 

      `

 

    );

 

  }

 

}

 

function escucharClientes(){

 

  if (!firebaseReady) return;

 

  unsubscribeClients?.();

 

  unsubscribeClients = firestoreOnSnapshot(

 

    firestoreCollection(db,"usuarios"),

 

    snapshot => {

 

      state.clients = snapshot.docs.map(convertirCliente);

      mecAdminRender();

 

      escucharVehiculosPorUsuarios();

 

      state.vehicles = combinarVehiculosRaizYSubcolecciones(

 

        [...vehicleSnapshotsByUser.values()].flat()

 

      );

 

      reconstruirAutorizaciones();

 

      actualizarInterfazFirebase();

 

    },

 

    error => {

 

      console.error("Error leyendo usuarios:",error);

 

    }

 

  );

 

}

 

function escucharProveedores(){

 

  if (!firebaseReady) return;

 

  unsubscribeProviders?.();

 

  unsubscribeProviders = firestoreOnSnapshot(

 

    firestoreCollection(db,"proveedores"),

 

    snapshot => {

 

      state.providers = snapshot.docs.map(convertirProveedor);

 

      actualizarInterfazFirebase();

 

      renderProviderLocations();

 

    },

 

    error => {

 

      console.error("Error leyendo proveedores:",error);

 

    }

 

  );

 

}

 

function escucharUbicacionesProveedores(){

 

  if (!firebaseReady || !firestoreOnSnapshot || !firestoreCollection) return;

 

  unsubscribeProviderLocations?.();

 

  unsubscribeProviderLocations = firestoreOnSnapshot(

 

    firestoreCollection(db,"ubicacionesProveedores"),

 

    snapshot => {

 

      state.providerLocations = new Map(snapshot.docs.map(documento => [documento.id,{id:documento.id,...documento.data()}]));

 

      renderProviderLocations();

 

    },

 

    error => console.error("Error leyendo ubicaciones de proveedores:",error)

 

  );

 

}

 

function usuarioTieneVehiculoRaiz(datos = {}){

 

  return Boolean(

 

    datos.vehiculoPrincipal?.id ||

 

    datos.vehiculoPrincipal?.marca ||

 

    datos.vehiculoPrincipal?.placas ||

 

    datos.marca ||

 

    datos.placas ||

 

    datos.serie

 

  );

 

}

 

function convertirVehiculoRaizDesdeUsuario(cliente){

 

  const datos = cliente?.raw || {};

 

  const principal = datos.vehiculoPrincipal || {};

 

  return {

 

    id: principal.id || `principal_${cliente.id}`,

 

    uidCliente: cliente.id,

 

    path: `usuarios/${cliente.id}`,

 

    marca: principal.marca || datos.marca || "",

 

    subMarca: principal.subMarca || datos.subMarca || "",

 

    color: principal.color || datos.color || "",

 

    placas: principal.placas || datos.placas || "",

 

    serie: principal.serie || datos.serie || "",

 

    membresiaAplicada:

 

      principal.membresiaAplicada === true ||

 

      datos.membresiaAplicada === true,

 

    estadoMembresiaVehiculo:

 

      principal.estadoMembresiaVehiculo ||

 

      datos.estadoMembresiaVehiculo ||

 

      (

 

        principal.membresiaAplicada === true ||

 

        datos.membresiaAplicada === true

 

          ? "activo"

 

          : "sin_membresia"

 

      ),

 

    requiereAutorizacion:

 

      principal.requiereAutorizacion === true ||

 

      datos.requiereAutorizacion === true,

 

    numeroMembresiaSolicitada:

 

      principal.numeroMembresiaSolicitada ||

 

      datos.numeroMembresiaSolicitada ||

 

      datos.numeroMiembro ||

 

      datos.numeroMembresia ||

 

      "",

 

    solicitudMembresiaEn:

 

      principal.solicitudMembresiaEn ||

 

      datos.solicitudMembresiaEn ||

 

      null,

 

    creadoEn:

 

      principal.creadoEn ||

 

      datos.creadoEn ||

 

      null,

 

    raw: {

 

      ...datos,

 

      ...principal,

 

      origenVehiculoAdmin: "usuario_raiz"

 

    },

 

    fromUserRoot: true

 

  };

 

}

 

function combinarVehiculosRaizYSubcolecciones(vehiculosSubcoleccion){

 

  const resultado = [...vehiculosSubcoleccion];

 

  state.clients.forEach(cliente => {

 

    if (!usuarioTieneVehiculoRaiz(cliente.raw)) return;

 

    const raiz = convertirVehiculoRaizDesdeUsuario(cliente);

 

    const yaExiste = resultado.some(v => {

 

      if (v.uidCliente !== cliente.id) return false;

 

      if (raiz.id && v.id === raiz.id) return true;

 

      const placasA = String(v.placas || "").trim().toUpperCase();

 

      const placasB = String(raiz.placas || "").trim().toUpperCase();

 

      const serieA = String(v.serie || "").trim().toUpperCase();

 

      const serieB = String(raiz.serie || "").trim().toUpperCase();

 

      return (

 

        (placasA && placasB && placasA === placasB) ||

 

        (serieA && serieB && serieA === serieB)

 

      );

 

    });

 

    if (!yaExiste) {

 

      resultado.push(raiz);

 

    }

 

  });

 

  return resultado;

 

}

 

function fechaDesdeFirestore(valor){

 

  if (!valor) return null;

 

  if (typeof valor?.toDate === "function") {

 

    return valor.toDate();

 

  }

 

  if (typeof valor?.seconds === "number") {

 

    return new Date(valor.seconds * 1000);

 

  }

 

  const fecha = new Date(valor);

 

  return Number.isNaN(fecha.getTime()) ? null : fecha;

 

}

 

function formatearFechaMembresia(valor){

 

  const fecha = fechaDesdeFirestore(valor);

 

  if (!fecha) return "—";

 

  return fecha.toLocaleDateString("es-MX",{

 

    day:"2-digit",

 

    month:"2-digit",

 

    year:"numeric"

 

  });

 

}

 

function diasRestantesMembresia(valor){

 

  const fecha = fechaDesdeFirestore(valor);

 

  if (!fecha) return null;

 

  const hoy = new Date();

 

  hoy.setHours(0,0,0,0);

 

  const fin = new Date(fecha);

 

  fin.setHours(0,0,0,0);

 

  return Math.ceil((fin.getTime() - hoy.getTime()) / 86400000);

 

}

 

function normalizarEstadoMembresiaAdmin(membresia = {}){

 

  const raw = String(

 

    membresia.estadoMembresia ||

 

    membresia.estado ||

 

    ""

 

  )

 

    .trim()

 

    .toLowerCase()

 

    .normalize("NFD")

 

    .replace(/[\u0300-\u036f]/g,"")

 

    .replace(/\s+/g,"_");

 

  const uid = String(membresia.uidUsuario || "").trim();

 

  if (

 

    ["cancelada","cancelado"].includes(raw)

 

  ) return "cancelada";

 

  if (

 

    ["suspendida","suspendido"].includes(raw)

 

  ) return "suspendida";

 

  const fin =

 

    membresia.fechaFin ||

 

    membresia.finVigencia ||

 

    membresia.fin ||

 

    membresia.fechaVencimiento ||

 

    membresia.vencimiento ||

 

    membresia.vigencia ||

 

    null;

 

  const dias = diasRestantesMembresia(fin);

 

  if (uid && dias != null && dias < 0) {

 

    return "vencida";

 

  }

 

  if (uid && dias != null && dias <= 30) {

 

    return "vence_pronto";

 

  }

 

  if (

 

    !uid ||

 

    [

 

      "pendiente_activacion",

 

      "disponible",

 

      "pendiente",

 

      ""

 

    ].includes(raw)

 

  ) {

 

    return "pendiente_activacion";

 

  }

 

  if (

 

    [

 

      "activa",

 

      "activo",

 

      "asignada",

 

      "asignado",

 

      "vigente"

 

    ].includes(raw)

 

  ) {

 

    return "activa";

 

  }

 

  return uid ? "activa" : "pendiente_activacion";

 

}

 

function textoEstadoMembresiaAdmin(estado){

 

  const mapa = {

 

    pendiente_activacion: "Disponible",

 

    activa: "Activa",

 

    vence_pronto: "Vence pronto",

 

    vencida: "Vencida",

 

    suspendida: "Suspendida",

 

    cancelada: "Cancelada"

 

  };

 

  return mapa[estado] || estado;

 

}

 

function claseEstadoMembresiaAdmin(estado){

 

  if (estado === "activa") return "status-disponible";

 

  if (estado === "pendiente_activacion") return "status-asignado";

 

  if (estado === "vence_pronto") return "status-pendiente";

 

  if (["vencida","suspendida","cancelada"].includes(estado)) {

 

    return "status-cancelado";

 

  }

 

  return "status-finalizado";

 

}

 

function obtenerClienteDeMembresia(membresia){

 

  const uid = String(membresia.uidUsuario || "").trim();

 

  if (!uid) return null;

 

  return state.clients.find(c => c.id === uid) || null;

 

}

 

function renderMembershipKpis(){

 

  const contenedor = document.getElementById("membershipKpis");

 

  if (!contenedor) return;

 

  const estados = state.memberships.map(normalizarEstadoMembresiaAdmin);

 

  const disponibles = estados.filter(e => e === "pendiente_activacion").length;

 

  const activas = estados.filter(e => e === "activa").length;

 

  const vencen = estados.filter(e => e === "vence_pronto").length;

 

  const vencidas = estados.filter(e => e === "vencida").length;

 

  const datos = [

 

    ["Disponibles",String(disponibles),"▣","assigned"],

 

    ["Activas",String(activas),"✓","done"],

 

    ["Vencen ≤ 30 días",String(vencen),"◷","pending"],

 

    ["Vencidas",String(vencidas),"×","cancelled"]

 

  ];

 

  contenedor.innerHTML = datos.map(([label,value,icon,cls]) => `

 

    <article class="kpi ${cls}">

 

      <div class="label">${escaparHtml(label)}</div>

 

      <div class="value">${escaparHtml(value)}</div>

 

      <div class="sub">Membresías</div>

 

      <div class="icon">${icon}</div>

 

    </article>

 

  `).join("");

 

}

 

function renderMemberships(){

 

  const cuerpo = document.getElementById("membershipsBody");

 

  if (!cuerpo) return;

 

  const q = String(

 

    document.getElementById("membershipSearch")?.value || ""

 

  ).trim().toLowerCase();

 

  const filtro =

 

    document.getElementById("membershipStatusFilter")?.value || "";

 

  const filas = state.memberships

 

    .map(m => {

 

      const cliente = obtenerClienteDeMembresia(m);

 

      const estado = normalizarEstadoMembresiaAdmin(m);

 

      const inicio =

 

        m.fechaInicio ||

 

        m.inicioVigencia ||

 

        m.inicio ||

 

        m.fechaActivacion || null;

 

      const fin =

 

        m.fechaFin ||

 

        m.finVigencia ||

 

        m.fin ||

 

        m.fechaVencimiento ||

 

        m.vencimiento ||

 

        m.vigencia ||

 

        null;

 

      const dias = diasRestantesMembresia(fin);

 

      return {

 

        ...m,

 

        cliente,

 

        estado,

 

        inicio,

 

        fin,

 

        dias,

 

        numero:

 

          m.numeroMembresia ||

 

          m.id ||

 

          "",

 

        nombre:

 

          m.nombreRegistro ||

 

          cliente?.name ||

 

          "Sin asignar",

 

        telefono:

 

          m.telefonoRegistro ||

 

          cliente?.phone ||

 

          "—",

 

        correo:

 

          m.correo ||

 

          cliente?.raw?.correo ||

 

          "",

 

        plan:

 

          m.plan ||

 

          m.tipoMembresia ||

 

          "anual",

 

        tipo:

 

          m.tipoCliente ||

 

          cliente?.raw?.tipoCliente ||

 

          "—"

 

      };

 

    })

 

    .filter(item => {

 

      const textoBusqueda = [

 

        item.numero,

 

        item.nombre,

 

        item.telefono,

 

        item.correo,

 

        item.plan,

 

        item.tipo

 

      ].join(" ").toLowerCase();

 

      return (

 

        (!q || textoBusqueda.includes(q)) &&

 

        (!filtro || item.estado === filtro)

 

      );

 

    })

 

    .sort((a,b) =>

 

      String(a.numero).localeCompare(String(b.numero),"es",{

 

        numeric:true

 

      })

 

    );

 

  if (!filas.length) {

 

    cuerpo.innerHTML = `

 

      <tr>

 

        <td colspan="10">No hay membresías que coincidan con los filtros.</td>

 

      </tr>

 

    `;

 

    renderMembershipKpis();

 

    return;

 

  }

 

  cuerpo.innerHTML = filas.map(item => {

 

    const diasTexto =

 

      item.estado === "pendiente_activacion"

 

        ? "Sin activar"

 

        : item.dias == null

 

          ? "—"

 

          : item.dias < 0

 

            ? `${Math.abs(item.dias)} días vencida`

 

            : item.dias === 0

 

              ? "Vence hoy"

 

              : `${item.dias} días`;

 

    return `

 

      <tr>

 

        <td><b>${escaparHtml(item.numero)}</b></td>

 

        <td>${escaparHtml(item.nombre)}</td>

 

        <td>${escaparHtml(item.telefono)}</td>

 

        <td>${escaparHtml(item.plan)}</td>

 

        <td>${escaparHtml(item.tipo)}</td>

 

        <td>

 

          <span class="statusBadge ${claseEstadoMembresiaAdmin(item.estado)}">

 

            ${escaparHtml(item.estado === "pendiente_activacion" && item.uidUsuario ? "Pendiente de autorización" : textoEstadoMembresiaAdmin(item.estado))}

 

          </span>

 

        </td>

 

        <td>${escaparHtml(formatearFechaMembresia(item.inicio))}</td>

 

        <td>${escaparHtml(formatearFechaMembresia(item.fin))}</td>

 

        <td>${escaparHtml(diasTexto)}</td>

 

        <td>

 

          <div class="cardActions" style="margin-top:0">

 

            ${

 

              item.estado === "pendiente_activacion"

 

                ? (item.uidUsuario

                  ? `<button class="approve" onclick="activarMembresiaAdmin('${escaparHtml(item.id)}')">Activar membresía</button>`

                  : `<button onclick="copiarNumeroMembresia('${escaparHtml(item.numero)}')">Copiar</button>`)

 

                : `<button class="approve" onclick="renovarMembresia('${escaparHtml(item.id)}')">Renovar</button>`

 

            }

 

            ${

 

              !["pendiente_activacion","cancelada"].includes(item.estado)

 

                ? `<button onclick="suspenderMembresia('${escaparHtml(item.id)}')">Suspender</button>`

 

                : ""

 

            }

 

            ${

 

              item.estado !== "cancelada"

 

                ? `<button class="reject" onclick="cancelarMembresia('${escaparHtml(item.id)}')">Cancelar</button>`

 

                : ""

 

            }

 

          </div>

 

        </td>

 

      </tr>

 

    `;

 

  }).join("");

 

  renderMembershipKpis();

 

}

 

function extraerConsecutivoMembresia(valor){

 

  const match = String(valor || "")

 

    .trim()

 

    .toUpperCase()

 

    .match(/^ASC-(\d{6})$/);

 

  return match ? Number(match[1]) : null;

 

}

 

async function obtenerMayorMembresiaExistente(){

 

  if (!firestoreGetDocs) {

 

    throw new Error("No se pudo leer la colección de membresías.");

 

  }

 

  const snapshot = await firestoreGetDocs(

 

    firestoreCollection(db,"membresias")

 

  );

 

  let maximo = 0;

 

  snapshot.docs.forEach(documento => {

 

    const datos = documento.data();

 

    [

 

      documento.id,

 

      datos.numeroMembresia

 

    ].forEach(valor => {

 

      const numero = extraerConsecutivoMembresia(valor);

 

      if (numero != null) {

 

        maximo = Math.max(maximo,numero);

 

      }

 

    });

 

  });

 

  return maximo;

 

}

 

async function reservarMembresiasNuevas(cantidad,plan){

 

  if (!firestoreRunTransaction) {

 

    throw new Error("Firebase no tiene disponible la transacción de seguridad.");

 

  }

 

  /*

 

    La pantalla se conserva exactamente igual.

 

    Solo cambiamos la forma de crear los folios.

 

    1. Buscamos el número más alto REAL en Firestore.

 

    2. Dentro de una transacción comprobamos cada documento candidato.

 

    3. Solo se crea si NO existe.

 

    4. Si existe, avanzamos al siguiente.

 

    5. Al ser una transacción, Firestore vuelve a intentar si otro Admin

 

       crea el mismo folio al mismo tiempo.

 

    6. Jamás se usa update/merge sobre una membresía existente.

 

  */

 

  const mayorExistente = await obtenerMayorMembresiaExistente();

 

  return await firestoreRunTransaction(

 

    db,

 

    async transaction => {

 

      const numeros = [];

 

      const referencias = [];

 

      let candidato = mayorExistente + 1;

 

      while (numeros.length < cantidad) {

 

        if (candidato > 999999) {

 

          throw new Error("Se agotó el rango de números de membresía.");

 

        }

 

        const numero =

 

          `ASC-${String(candidato).padStart(6,"0")}`;

 

        const ref = firestoreDoc(

 

          db,

 

          "membresias",

 

          numero

 

        );

 

        const snap = await transaction.get(ref);

 

        if (!snap.exists()) {

 

          numeros.push(numero);

 

          referencias.push(ref);

 

        }

 

        candidato += 1;

 

      }

 

      referencias.forEach((ref,index) => {

 

        const numero = numeros[index];

 

        transaction.set(

 

          ref,

 

          {

 

            numeroMembresia: numero,

 

            estado: "disponible",

 

            estadoMembresia: "pendiente_activacion",

 

            plan,

 

            duracionMeses: 12,

 

            uidUsuario: "",

 

            nombreRegistro: "",

 

            telefonoRegistro: "",

 

            correo: "",

 

            tipoCliente: "",

 

            /*

 

              Como antes: el folio se entrega primero.

 

              La vigencia comienza cuando el cliente lo usa al registrarse.

 

            */

 

            fechaInicio: null,

 

            fechaFin: null,

 

            inicioVigencia: null,

 

            finVigencia: null,

 

            creadoEn: firestoreServerTimestamp(),

 

            creadoPorAdmin: true

 

          }

 

        );

 

      });

 

      return numeros;

 

    }

 

  );

 

}

 

window.abrirGeneradorMembresias = () => {

 

  openModal(

 

    "Generar membresías",

 

    `

 

      <p>Se crearán folios nuevos listos para entregar al cliente.</p>

 

      <p>

 

        <b>Cantidad</b><br>

 

        <select id="membershipGenerateQuantity" style="width:100%;padding:10px;margin-top:6px;">

 

          <option value="1">1 membresía</option>

 

          <option value="10">10 membresías</option>

 

          <option value="50">50 membresías</option>

 

          <option value="100">100 membresías</option>

 

        </select>

 

      </p>

 

      <p>

 

        <b>Plan</b><br>

 

        <select id="membershipGeneratePlan" style="width:100%;padding:10px;margin-top:6px;">

 

          <option value="anual">Anual · 12 meses</option>

 

        </select>

 

      </p>

 

      <p>

 

        La vigencia comenzará cuando el cliente use el folio al registrarse.

 

      </p>

 

      <div class="cardActions">

 

        <button class="approve" onclick="generarMembresiasAdmin()">Generar</button>

 

      </div>

 

    `

 

  );

 

};

 

window.generarMembresiasAdmin = async () => {

 

  if (

 

    !firebaseReady ||

 

    !firestoreDoc ||

 

    !firestoreGetDocs ||

 

    !firestoreRunTransaction

 

  ) {

 

    openModal(

 

      "Firebase no está listo",

 

      "<p>No se pudo iniciar el generador de membresías. Actualiza la página e inténtalo nuevamente.</p>"

 

    );

 

    return;

 

  }

 

  const cantidad = Math.min(

 

    100,

 

    Math.max(

 

      1,

 

      Number(

 

        document.getElementById("membershipGenerateQuantity")?.value || 1

 

      )

 

    )

 

  );

 

  const plan =

 

    document.getElementById("membershipGeneratePlan")?.value ||

 

    "anual";

 

  const confirmar = window.confirm(

 

    `¿Generar ${cantidad} membresía${cantidad === 1 ? "" : "s"} nueva${cantidad === 1 ? "" : "s"}? Las ya existentes NO serán modificadas.`

 

  );

 

  if (!confirmar) return;

 

  try {

 

    const numeros = await reservarMembresiasNuevas(

 

      cantidad,

 

      plan

 

    );

 

    openModal(

 

      "Membresías generadas",

 

      `

 

        <p>Se generaron <b>${numeros.length}</b> membresías nuevas.</p>

 

        <p><b>Primera:</b> ${escaparHtml(numeros[0])}</p>

 

        <p><b>Última:</b> ${escaparHtml(numeros[numeros.length - 1])}</p>

 

        <p><b>Ninguna membresía existente fue modificada.</b></p>

 

      `

 

    );

 

  } catch (error) {

 

    console.error("Error generando membresías:",error);

 

    openModal(

 

      "No fue posible generar",

 

      `

 

        <p><b>No se modificó ninguna membresía existente.</b></p>

 

        <p>Detalle: ${escaparHtml(error?.message || String(error))}</p>

 

      `

 

    );

 

  }

 

};

 

window.copiarNumeroMembresia = async numero => {

 

  try {

 

    await navigator.clipboard.writeText(numero);

 

    window.alert(`Copiado: ${numero}`);

 

  } catch (_) {

 

    window.prompt("Copia el número de membresía:",numero);

 

  }

 

};

 

function fechaFinRenovada(membresia){

 

  const finActual = fechaDesdeFirestore(

 

    membresia.fechaFin ||

 

    membresia.finVigencia ||

 

    membresia.fin ||

 

    membresia.fechaVencimiento ||

 

    membresia.vencimiento ||

 

    membresia.vigencia

 

  );

 

  const base = finActual && finActual > new Date()

 

    ? new Date(finActual)

 

    : new Date();

 

  base.setFullYear(base.getFullYear() + 1);

 

  return base;

 

}

 

async function actualizarUsuarioPorMembresia(membresia,cambiosUsuario){

 

  const uid = String(membresia.uidUsuario || "").trim();

 

  if (!uid) return;

 

  await firestoreUpdateDoc(

 

    firestoreDoc(db,"usuarios",uid),

 

    {

 

      ...cambiosUsuario,

 

      actualizadoEn: firestoreServerTimestamp()

 

    }

 

  );

 

}

 

window.activarMembresiaAdmin = async id => {

  if (!window.confirm("¿Autorizar esta membresía por 12 meses desde hoy?")) return;

  try {

    await firestoreRunTransaction(db, async tx => {

      const ref = firestoreDoc(db,"membresias",id);

      const snap = await tx.get(ref);

      if (!snap.exists()) throw new Error("La membresía no existe.");

      const m = snap.data();

      if (!m.uidUsuario || m.estado !== "asignada" || m.estadoMembresia !== "pendiente_activacion") throw new Error("La membresía no está pendiente de autorización.");

      const uref = firestoreDoc(db,"usuarios",m.uidUsuario);

      const us = await tx.get(uref);

      if (!us.exists()) throw new Error("El cliente no existe.");

      const u = us.data();

      const numero = m.numeroMembresia || id;

      if ((u.numeroMiembro || u.numeroMembresia) !== numero) throw new Error("El folio no coincide con el cliente.");

      const inicio = new Date();

      const fin = new Date(inicio);

      fin.setFullYear(fin.getFullYear()+1);

      const fechas = {fechaInicio:inicio,fechaFin:fin,inicioVigencia:inicio,finVigencia:fin,vigencia:fin};

      const cambios = {membresiaAplicada:true,estadoMembresiaVehiculo:"activo",requiereAutorizacion:false,numeroMembresiaSolicitada:numero,autorizacionEstado:"aprobada",autorizacionAprobadaEn:firestoreServerTimestamp(),actualizadoEn:firestoreServerTimestamp()};

      const principal = u.vehiculoPrincipal || {};

      const serie = String(m.serieRegistro || "").trim().toUpperCase();

      const coincide = v => serie && String(v.serie || "").trim().toUpperCase() === serie;

      const raiz = coincide(principal) || coincide(u);

      const candidatos = state.vehicles.filter(v => v.uidCliente === m.uidUsuario && !v.fromUserRoot && coincide(v));

      if (candidatos.length > 1) throw new Error("Hay vehículos duplicados; revisa antes de activar.");

      const vref = candidatos.length ? firestoreDoc(db,"usuarios",m.uidUsuario,"vehiculos",candidatos[0].id) : null;

      const vs = vref ? await tx.get(vref) : null;

      if (vs && (!vs.exists() || !coincide(vs.data()))) throw new Error("El vehículo cambió; actualiza la página.");

      if (!raiz && !vs) throw new Error("No se encontró el vehículo registrado en la membresía.");

      const perfil = {...fechas,estadoMembresia:"activa",tieneMembresia:true,puedeUsarAlertas:true,actualizadoEn:firestoreServerTimestamp()};

      if (raiz) Object.assign(perfil,cambios);

      if (coincide(principal) || (raiz && u.vehiculoPrincipal && !principal.serie)) for (const [k,v] of Object.entries(cambios)) perfil["vehiculoPrincipal."+k]=v;

      tx.update(ref,{...fechas,estado:"asignada",estadoMembresia:"activa",puedeUsarAlertas:true,tipoCliente:u.tipoCliente || m.tipoCliente || "",fechaActivacion:firestoreServerTimestamp()});

      tx.update(uref,perfil);

      if (vref) tx.update(vref,cambios);

    });

  } catch(error) {

    console.error("Error activando membresía:",error);

    openModal("No fue posible activar",`<p>${escaparHtml(error?.message || String(error))}</p>`);

  }

};

window.renovarMembresia = async id => {

 

  const membresia = state.memberships.find(m => m.id === id);

 

  if (!membresia || !membresia.uidUsuario || ["pendiente_activacion","cancelada"].includes(normalizarEstadoMembresiaAdmin(membresia))) return;

  const confirmar = window.confirm( `¿Renovar ${membresia.numeroMembresia || id} por 12 meses?`

 

  );

 

  if (!confirmar) return;

 

  const nuevaFechaFin = fechaFinRenovada(membresia);

 

  try {

 

    await firestoreUpdateDoc(

 

      firestoreDoc(db,"membresias",id),

 

      {

 

        estado: "asignada",

 

        estadoMembresia: "activa",

 

        fechaFin: nuevaFechaFin,

 

        finVigencia: nuevaFechaFin,

 

        vigencia: nuevaFechaFin,

 

        ultimaRenovacionEn: firestoreServerTimestamp()

 

      }

 

    );

 

    await actualizarUsuarioPorMembresia(

 

      membresia,

 

      {

 

        estadoMembresia: "activa",

 

        tieneMembresia: true,

 

        vigencia: nuevaFechaFin,

 

        puedeUsarAlertas: true

 

      }

 

    );

 

  } catch (error) {

 

    console.error("Error renovando membresía:",error);

 

    openModal(

 

      "No fue posible renovar",

 

      `<p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

window.suspenderMembresia = async id => {

 

  const membresia = state.memberships.find(m => m.id === id);

 

  if (!membresia) return;

 

  if (!window.confirm(`¿Suspender ${membresia.numeroMembresia || id}?`)) return;

 

  try {

 

    await firestoreUpdateDoc(

 

      firestoreDoc(db,"membresias",id),

 

      {

 

        estadoMembresia: "suspendida",

 

        suspendidaEn: firestoreServerTimestamp()

 

      }

 

    );

 

    await actualizarUsuarioPorMembresia(

 

      membresia,

 

      {

 

        estadoMembresia: "suspendida",

 

        puedeUsarAlertas: false

 

      }

 

    );

 

  } catch (error) {

 

    console.error("Error suspendiendo membresía:",error);

 

    openModal(

 

      "No fue posible suspender",

 

      `<p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

window.cancelarMembresia = async id => {

 

  const membresia = state.memberships.find(m => m.id === id);

 

  if (!membresia) return;

 

  if (!window.confirm(`¿Cancelar definitivamente ${membresia.numeroMembresia || id}?`)) return;

 

  try {

 

    await firestoreUpdateDoc(

 

      firestoreDoc(db,"membresias",id),

 

      {

 

        estado: "cancelada",

 

        estadoMembresia: "cancelada",

 

        canceladaEn: firestoreServerTimestamp()

 

      }

 

    );

 

    await actualizarUsuarioPorMembresia(

 

      membresia,

 

      {

 

        estadoMembresia: "cancelada",

 

        tieneMembresia: false,

 

        puedeUsarAlertas: false

 

      }

 

    );

 

  } catch (error) {

 

    console.error("Error cancelando membresía:",error);

 

    openModal(

 

      "No fue posible cancelar",

 

      `<p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

    );

 

  }

 

};

 

function recombinarVehiculosDesdeUsuarios(){

 

  const vehiculosSubcoleccion = [...vehicleSnapshotsByUser.values()]

 

    .flat();

 

  state.vehicles = combinarVehiculosRaizYSubcolecciones(

 

    vehiculosSubcoleccion

 

  ).sort((a,b) =>

 

    obtenerMilisegundos(b.creadoEn) - obtenerMilisegundos(a.creadoEn)

 

  );

 

  reconstruirAutorizaciones();

 

  actualizarInterfazFirebase();

 

}

 

function detenerListenersVehiculos(){

 

  unsubscribeVehicles.forEach(unsub => {

 

    try {

 

      unsub?.();

 

    } catch (error) {

 

      console.warn("No fue posible cerrar un listener de vehículos:",error);

 

    }

 

  });

 

  unsubscribeVehicles = [];

 

  vehicleSnapshotsByUser.clear();

 

}

 

function escucharVehiculosPorUsuarios(){

 

  if (!firebaseReady || !state.clients.length) {

 

    state.vehicles = combinarVehiculosRaizYSubcolecciones([]);

 

    renderVehicles();

 

    renderMemberships();

 

    return;

 

  }

 

  detenerListenersVehiculos();

 

  state.clients.forEach(cliente => {

 

    const referenciaVehiculos = firestoreCollection(

 

      db,

 

      "usuarios",

 

      cliente.id,

 

      "vehiculos"

 

    );

 

    const unsubscribe = firestoreOnSnapshot(

 

      referenciaVehiculos,

 

      snapshot => {

 

        const vehiculosCliente = snapshot.docs.map(documento => {

 

          const datos = documento.data();

 

          return {

 

            id: documento.id,

 

            uidCliente: cliente.id,

 

            path: documento.ref.path,

 

            marca: datos.marca || "",

 

            subMarca: datos.subMarca || "",

 

            color: datos.color || "",

 

            placas: datos.placas || "",

 

            serie: datos.serie || "",

 

            membresiaAplicada: datos.membresiaAplicada === true,

 

            estadoMembresiaVehiculo:

 

              datos.estadoMembresiaVehiculo ||

 

              (datos.membresiaAplicada === true ? "activo" : "sin_membresia"),

 

            requiereAutorizacion: datos.requiereAutorizacion === true,

 

            numeroMembresiaSolicitada: datos.numeroMembresiaSolicitada || "",

 

            solicitudMembresiaEn: datos.solicitudMembresiaEn || null,

 

            creadoEn: datos.creadoEn || null,

 

            raw: datos

 

          };

 

        });

 

        vehicleSnapshotsByUser.set(

 

          cliente.id,

 

          vehiculosCliente

 

        );

 

        recombinarVehiculosDesdeUsuarios();

 

      },

 

      error => {

 

        console.error(

 

          `Error leyendo vehículos de ${cliente.id}:`,

 

          error

 

        );

 

      }

 

    );

 

    unsubscribeVehicles.push(unsubscribe);

 

  });

 

}

 

function escucharMembresias(){

 

  if (!firebaseReady) return;

 

  if (typeof unsubscribeMemberships === "function") {

 

    unsubscribeMemberships();

 

  }

 

  unsubscribeMemberships = firestoreOnSnapshot(

 

    firestoreCollection(db,"membresias"),

 

    snapshot => {

 

      state.memberships = snapshot.docs.map(documento => ({

 

        id: documento.id,

 

        ...documento.data()

 

      }));

 

      console.log(

 

        "Membresías cargadas desde Firebase:",

 

        state.memberships.length

 

      );

 

      renderMemberships();

 

      renderMembershipKpis();

 

    },

 

    error => {

 

      console.error("Error leyendo membresías:",error);

 

      openModal(

 

        "Error leyendo membresías",

 

        `<p>Firebase no permitió leer la colección membresias.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

 

      );

 

    }

 

  );

 

}

 

function escucharServicios(){

 

  if (!firebaseReady) return;

 

  unsubscribeServices?.();

 

  unsubscribeServices = firestoreOnSnapshot(

 

    firestoreCollection(db,"solicitudes"),

 

    snapshot => {

 

      state.services = snapshot.docs.map(convertirSolicitud);

      cargarEvaluacionesAdmin().then(v=>{evaluacionesCacheAdmin=v;renderProviders();incAdminCalificaciones(v);}).catch(e=>console.warn("Evaluaciones:",e));

 

      sincronizarListenersCotizacionesGrua();

 

      actualizarInterfazFirebase();

 

    },

 

    error => {

 

      console.error("Error leyendo solicitudes:",error);

 

    }

 

  );

 

}

 

function obtenerSolicitudesGruaCotizacion(){

 

  return state.services.filter(s => s.servicio === "Grúa" && ["pendiente_cotizacion","esperando_autorizacion_cliente","asignado"].includes(String(s.estadoRaw || "")) && (s.raw?.grua || s.raw?.cotizacionAutorizada));

 

}

 

function sincronizarListenersCotizacionesGrua(){

 

  if (!firebaseReady || !firestoreOnSnapshot || !firestoreCollection) return;

 

  const ids = new Set(obtenerSolicitudesGruaCotizacion().map(s => s.id));

 

  for (const [id, unsub] of towQuoteUnsubscribers.entries()) {

 

    if (!ids.has(id)) { unsub?.(); towQuoteUnsubscribers.delete(id); state.towQuotes.delete(id); }

 

  }

 

  ids.forEach(id => {

 

    if (towQuoteUnsubscribers.has(id)) return;

 

    const unsub = firestoreOnSnapshot(firestoreCollection(db,"solicitudes",id,"cotizaciones"), snapshot => {

 

      state.towQuotes.set(id, snapshot.docs.map(d => ({id:d.id,...d.data()})));

 

      renderTowQuotes();

 

    }, error => console.error("Error leyendo cotizaciones",id,error));

 

    towQuoteUnsubscribers.set(id,unsub);

 

  });

 

}

 

function renderTowQuotes(){

 

  const body=document.getElementById("towQuotesBody"); if(!body) return;

 

  const list=obtenerSolicitudesGruaCotizacion().sort((a,b)=>obtenerMilisegundos(b.fecha)-obtenerMilisegundos(a.fecha));

 

  if(!list.length){body.innerHTML='<tr><td colspan="8">No hay solicitudes de grúa en cotización.</td></tr>';return;}

 

  body.innerHTML=list.map(s=>{

 

    const g=s.raw?.grua||{}; const quotes=state.towQuotes.get(s.id)||[];

 

    const carga=g.esVehiculoCarga ? (g.estadoCarga==="con_carga" ? `Con carga · ${g.tipoCarga||""} ${g.pesoCargaAproximado||""}`.trim() : "Vacío") : "No es carga";

 

    return `<tr><td><b>${escaparHtml(s.folio)}</b></td><td>${escaparHtml(s.cliente)}</td><td>${escaparHtml(g.categoria||"-")}</td><td>${escaparHtml(g.condicion||"-")}</td><td>${escaparHtml(carga)}</td><td><span class="quoteCount">${quotes.length}</span></td><td><span class="statusBadge ${statusClass(s.estado)}">${escaparHtml(s.estado)}</span></td><td><button class="tableAction" onclick="verCotizacionesGruaAdmin('${escaparHtml(s.id)}')">Ver</button></td></tr>`;

 

  }).join("");

 

}

 

window.verCotizacionesGruaAdmin=id=>{

 

  const s=state.services.find(x=>x.id===id); if(!s)return; const g=s.raw?.grua||{}; const quotes=state.towQuotes.get(id)||[];

 

  const propuestas=quotes.length?quotes.sort((a,b)=>Number(a.precio||0)-Number(b.precio||0)).map(q=>`<article><b>${escaparHtml(q.nombreProveedor||q.proveedorUid||"Proveedor")}</b> · ${formatearDinero(q.precio)}<small>ETA ${escaparHtml(q.tiempoEstimadoMinutos||"-")} min · ${escaparHtml(q.estado||"enviada")}</small>${q.observaciones?`<p>${escaparHtml(q.observaciones)}</p>`:""}</article>`).join(""):'<p>Aún no hay cotizaciones.</p>';

 

  openModal(`Cotizaciones ${s.folio}`,`<p><b>Categoría:</b> ${escaparHtml(g.categoria||"-")}</p><p><b>Condición:</b> ${escaparHtml(g.condicion||"-")}</p><p><b>Liberación:</b> ${escaparHtml(g.liberacion||"-")}</p><p><b>Destino:</b> ${escaparHtml(g.destino||s.raw?.destino||"-")}</p><p><b>Carga:</b> ${g.esVehiculoCarga?escaparHtml(`${g.estadoCarga||""} ${g.tipoCarga||""} ${g.pesoCargaAproximado||""}`.trim()):"No"}</p><hr style="border:0;border-top:1px solid #29435c"><div class="quoteDetail">${propuestas}</div>`);

 

};

 

window.addEventListener("beforeunload",() => {

 

  unsubscribeServices?.();

 

  unsubscribeProviders?.();

 

  unsubscribeProviderLocations?.();

 

  unsubscribeClients?.();

 

  towQuoteUnsubscribers.forEach(unsub=>unsub?.());

 

  towQuoteUnsubscribers.clear();

 

  detenerListenersVehiculos();

 

});

 

/* =========================================================

   AS CLICK - REPORTE TELEFÓNICO ADMIN

   Agregado sin modificar los demás módulos.

   Reutiliza la sección Auditoría del HTML como Reporte telefónico.

   ========================================================= */

function normalizarBusquedaReporteTelefonico(valor){

  return String(valor || "")

    .trim()

    .toLowerCase()

    .normalize("NFD")

    .replace(/[\u0300-\u036f]/g,"")

    .replace(/[\s\-_.]/g,"");

}

function datosClienteReporteTelefonico(cliente){

  const d = cliente?.raw || {};

  return {

    uid: cliente?.id || "",

    nombre: cliente?.name || d.nombre || d.nombreCompleto || "",

    telefono: cliente?.phone === "No registrado" ? "" : (cliente?.phone || d.telefono || d.celular || ""),

    membresia: [d.numeroMiembro,d.numeroMembresia,d.numeroSocio,cliente?.membership]

      .find(v => v && !String(v).toLowerCase().includes("sin membres")) || "",

    estadoMembresia: d.estadoMembresia || d.membresia?.estado || (cliente?.hasMembership ? "activa" : "")

  };

}

function buscarCoincidenciasReporteTelefonico(termino){

  const q = normalizarBusquedaReporteTelefonico(termino);

  if (!q) return [];

  const resultados = [];

  const vistos = new Set();

  state.clients.forEach(cliente => {

    const dc = datosClienteReporteTelefonico(cliente);

    const camposCliente = [dc.nombre,dc.membresia,dc.telefono].map(normalizarBusquedaReporteTelefonico);

    const vehiculos = state.vehicles.filter(v => v.uidCliente === cliente.id);

    const vehiculosCoinciden = vehiculos.filter(v =>

      [v.placas,v.serie,v.marca,v.subMarca].some(x => normalizarBusquedaReporteTelefonico(x).includes(q))

    );

    if (camposCliente.some(x => x.includes(q)) || vehiculosCoinciden.length) {

      const lista = vehiculosCoinciden.length ? vehiculosCoinciden : vehiculos;

      if (!lista.length) {

        const key = `${cliente.id}|`;

        if (!vistos.has(key)) {

          vistos.add(key);

          resultados.push({cliente,vehiculo:null});

        }

      } else {

        lista.forEach(vehiculo => {

          const key = `${cliente.id}|${vehiculo.id}`;

          if (!vistos.has(key)) {

            vistos.add(key);

            resultados.push({cliente,vehiculo});

          }

        });

      }

    }

  });

  return resultados.slice(0,20);

}

function htmlFormularioReporteTelefonico(){

  return `

    <div class="card" style="max-width:1100px;">

      <div style="display:grid;gap:16px;">

        <div>

          <label><b>Buscar cliente</b></label>

          <input id="rtBusqueda" type="text" placeholder="Nombre, número de membresía o placas"

            style="width:100%;margin-top:7px;" autocomplete="off">

          <div id="rtResultados" style="margin-top:8px;"></div>

        </div>

        <div id="rtClienteSeleccionado" style="display:none;border:1px solid #29435c;border-radius:12px;padding:14px;">

          <div><b>Cliente:</b> <span id="rtNombre"></span></div>

          <div><b>Teléfono:</b> <span id="rtTelefono"></span></div>

          <div><b>Membresía:</b> <span id="rtMembresia"></span></div>

          <div><b>Vehículo:</b> <span id="rtVehiculo"></span></div>

          <div><b>Placas:</b> <span id="rtPlacas"></span></div>

        </div>

        <input type="hidden" id="rtUidCliente">

        <input type="hidden" id="rtVehiculoId">

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">

          <div>

            <label><b>Tipo de servicio</b></label>

            <select id="rtTipoServicio" style="width:100%;margin-top:7px;">

              <option value="">Selecciona</option>

              <option value="Ajustador">Ajustador</option>

              <option value="Abogado">Abogado</option>

              <option value="Auxilio Vial">Auxilio vial</option>

              <option value="Grúa">Grúa</option>

            </select>

          </div>

          <div>

            <label><b>Forma de asignación</b></label>

            <select id="rtModoAsignacion" style="width:100%;margin-top:7px;">

              <option value="automatica">Automática - más cercano</option>

              <option value="manual">Manual</option>

            </select>

          </div>

        </div>

        <div id="rtUbicacionNormalBox">

          <label><b>Ubicación del servicio</b></label>

          <div style="display:flex;gap:8px;margin-top:7px;flex-wrap:wrap;">

            <input id="rtUbicacion" type="text" placeholder="Liga de Google Maps, dirección o referencia"

              style="flex:1;min-width:260px;">

            <button type="button" onclick="usarGpsReporteTelefonico('servicio')">📍 Usar GPS</button>

          </div>

        </div>

        <div id="rtUbicacionesGruaBox" style="display:none;">

          <div>

            <label><b>Origen / ubicación del vehículo</b></label>

            <div style="display:flex;gap:8px;margin-top:7px;flex-wrap:wrap;">

              <input id="rtGruaOrigen" type="text" placeholder="Liga de Google Maps, dirección o referencia"

                style="flex:1;min-width:260px;">

              <button type="button" onclick="usarGpsReporteTelefonico('origen')">📍 GPS origen</button>

            </div>

          </div>

          <div style="margin-top:12px;">

            <label><b>Destino</b></label>

            <div style="display:flex;gap:8px;margin-top:7px;flex-wrap:wrap;">

              <input id="rtGruaDestinoGps" type="text" placeholder="Liga de Google Maps, dirección o referencia"

                style="flex:1;min-width:260px;">

              <button type="button" onclick="usarGpsReporteTelefonico('destino')">📍 GPS destino</button>

            </div>

          </div>

        </div>

        <input id="rtLatitud" type="hidden">

        <input id="rtLongitud" type="hidden">

        <input id="rtGruaDestinoLatitud" type="hidden">

        <input id="rtGruaDestinoLongitud" type="hidden">

        <div id="rtProveedorManualBox" style="display:none;">

          <label><b>Proveedor para asignación manual</b></label>

          <select id="rtProveedorManual" style="width:100%;margin-top:7px;">

            <option value="">Selecciona primero el tipo de servicio</option>

          </select>

        </div>

        <div id="rtCamposGrua" style="display:none;border:1px solid #29435c;border-radius:12px;padding:14px;">

          <b>Datos para Grúa</b>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-top:10px;">

            <select id="rtGruaCondicion">

              <option value="">Condición del vehículo</option>

              <option value="Chocado">Chocado</option>

              <option value="Descompuesto">Descompuesto</option>

            </select>

            <select id="rtGruaLiberacion">

              <option value="">Liberación</option>

              <option value="Liberado">Liberado</option>

              <option value="No liberado">No liberado</option>

            </select>

            <select id="rtGruaCarga">

              <option value="No">Sin carga</option>

              <option value="Sí">Tiene carga</option>

            </select>

          </div>

        </div>

        <div>

          <label><b>Observaciones</b></label>

          <textarea id="rtObservaciones" rows="3" placeholder="Datos proporcionados durante la llamada"

            style="width:100%;margin-top:7px;"></textarea>

        </div>

        <div class="cardActions">

          <button class="approve" id="rtCrearBtn" type="button">Crear y asignar reporte</button>

          <button type="button" onclick="limpiarReporteTelefonico()">Limpiar</button>

        </div>

      </div>

    </div>

  `;

}

function instalarReporteTelefonicoAdmin(){

  const navAuditoria = document.querySelector('.navItem[data-section="auditoria"]');

  if (navAuditoria) {

    navAuditoria.dataset.section = "reporteTelefonico";

    navAuditoria.innerHTML = `<span aria-hidden="true">☎</span><span>Reporte telefónico</span>`;

  }

  const seccionAuditoria = document.getElementById("section-auditoria");

  if (seccionAuditoria) {

    seccionAuditoria.id = "section-reporteTelefonico";

    seccionAuditoria.innerHTML = htmlFormularioReporteTelefonico();

  }

  titles.reporteTelefonico = ["Reporte telefónico","Toma y asignación de servicios por llamada"];

  const busqueda = document.getElementById("rtBusqueda");

  busqueda?.addEventListener("input",mostrarResultadosReporteTelefonico);

  document.getElementById("rtTipoServicio")?.addEventListener("change",() => {

    actualizarCamposReporteTelefonico();

    actualizarProveedoresManualesReporteTelefonico();

  });

  document.getElementById("rtModoAsignacion")?.addEventListener("change",() => {

    actualizarCamposReporteTelefonico();

    actualizarProveedoresManualesReporteTelefonico();

  });

  document.getElementById("rtCrearBtn")?.addEventListener("click",crearReporteTelefonico);

  instalarAutocompletadosReporteTelefonico();

  const btnAnterior = document.getElementById("newServiceBtn");

  if (btnAnterior) {

    const nuevo = btnAnterior.cloneNode(true);

    btnAnterior.replaceWith(nuevo);

    nuevo.addEventListener("click",() => changeSection("reporteTelefonico"));

  }

}

function mostrarResultadosReporteTelefonico(){

  const cont = document.getElementById("rtResultados");

  if (!cont) return;

  const termino = document.getElementById("rtBusqueda")?.value || "";

  if (normalizarBusquedaReporteTelefonico(termino).length < 2) {

    cont.innerHTML = "";

    return;

  }

  const resultados = buscarCoincidenciasReporteTelefonico(termino);

  if (!resultados.length) {

    cont.innerHTML = `

      <div style="padding:10px;border:1px solid #29435c;border-radius:10px;">

        No se encontró cliente por nombre, membresía o placas.

        <div class="cardActions" style="margin-top:10px;">

          <button type="button" class="approve" onclick="capturarClienteSinMembresiaReporteTelefonico()">

            Continuar como cliente sin membresía

          </button>

        </div>

      </div>`;

    return;

  }

  cont.innerHTML = resultados.map((r,i) => {

    const dc = datosClienteReporteTelefonico(r.cliente);

    const v = r.vehiculo;

    const vehiculo = v ? [v.marca,v.subMarca,v.color].filter(Boolean).join(" ") : "Sin vehículo";

    return `

      <button type="button" data-rt-index="${i}"

        style="display:block;width:100%;text-align:left;padding:11px;margin-bottom:6px;border:1px solid #29435c;border-radius:10px;">

        <b>${escaparHtml(dc.nombre)}</b> · ${escaparHtml(dc.membresia || "Sin número")}<br>

        <small>${escaparHtml(vehiculo)} ${v?.placas ? `· ${escaparHtml(v.placas)}` : ""}</small>

      </button>`;

  }).join("");

  [...cont.querySelectorAll("[data-rt-index]")].forEach(btn => {

    btn.addEventListener("click",() => {

      const r = resultados[Number(btn.dataset.rtIndex)];

      seleccionarClienteReporteTelefonico(r?.cliente,r?.vehiculo);

    });

  });

}

window.capturarClienteSinMembresiaReporteTelefonico = () => {

  const nombreSugerido = (document.getElementById("rtBusqueda")?.value || "").trim();

  openModal(

    "Cliente sin membresía",

    `

      <p>Captura los datos proporcionados durante la llamada.</p>

      <div style="display:grid;gap:12px;">

        <div>

          <label><b>Nombre</b></label>

          <input id="rtSinMembresiaNombre" type="text" value="${escaparHtml(nombreSugerido)}" style="width:100%;margin-top:6px;">

        </div>

        <div>

          <label><b>Teléfono</b></label>

          <input id="rtSinMembresiaTelefono" type="text" style="width:100%;margin-top:6px;">

        </div>

        <div>

          <label><b>Placas</b> <span style="opacity:.75;">(opcional)</span></label>

          <input id="rtSinMembresiaPlacas" type="text" style="width:100%;margin-top:6px;">

        </div>

        <div>

          <label><b>Marca</b> <span style="opacity:.75;">(opcional)</span></label>

          <input id="rtSinMembresiaMarca" type="text" style="width:100%;margin-top:6px;">

        </div>

        <div>

          <label><b>Submarca</b> <span style="opacity:.75;">(opcional)</span></label>

          <input id="rtSinMembresiaSubMarca" type="text" style="width:100%;margin-top:6px;">

        </div>

        <div>

          <label><b>Color</b> <span style="opacity:.75;">(opcional)</span></label>

          <input id="rtSinMembresiaColor" type="text" style="width:100%;margin-top:6px;">

        </div>

        <div class="cardActions">

          <button class="approve" type="button" onclick="usarClienteSinMembresiaReporteTelefonico()">Usar cliente</button>

          <button type="button" onclick="closeModal()">Cancelar</button>

        </div>

      </div>

    `

  );

};

window.usarClienteSinMembresiaReporteTelefonico = () => {

  const nombre = document.getElementById("rtSinMembresiaNombre")?.value?.trim() || "";

  const telefono = document.getElementById("rtSinMembresiaTelefono")?.value?.trim() || "";

  const placas = document.getElementById("rtSinMembresiaPlacas")?.value?.trim() || "";

  const marca = document.getElementById("rtSinMembresiaMarca")?.value?.trim() || "";

  const subMarca = document.getElementById("rtSinMembresiaSubMarca")?.value?.trim() || "";

  const color = document.getElementById("rtSinMembresiaColor")?.value?.trim() || "";

  if (!nombre) {

    window.alert("Captura el nombre del cliente.");

    return;

  }

  document.getElementById("rtUidCliente").value = "";

  document.getElementById("rtVehiculoId").value = "";

  document.getElementById("rtNombre").textContent = nombre;

  document.getElementById("rtTelefono").textContent = telefono || "-";

  document.getElementById("rtMembresia").textContent = "Sin membresía";

  document.getElementById("rtVehiculo").textContent =

    [marca,subMarca,color].filter(Boolean).join(" ") || (placas ? "Vehículo sin registrar" : "Sin vehículo");

  document.getElementById("rtPlacas").textContent = placas || "-";

  const box = document.getElementById("rtClienteSeleccionado");

  box.style.display = "block";

  box.dataset.sinMembresia = "true";

  box.dataset.nombre = nombre;

  box.dataset.telefono = telefono;

  box.dataset.placas = placas;

  box.dataset.marca = marca;

  box.dataset.subMarca = subMarca;

  box.dataset.color = color;

  document.getElementById("rtResultados").innerHTML = "";

  document.getElementById("rtBusqueda").value = nombre;

  closeModal();

};

function seleccionarClienteReporteTelefonico(cliente,vehiculo){

  if (!cliente) return;

  const dc = datosClienteReporteTelefonico(cliente);

  const seleccionado = document.getElementById("rtClienteSeleccionado");

  if (seleccionado) {

    delete seleccionado.dataset.sinMembresia;

    delete seleccionado.dataset.nombre;

    delete seleccionado.dataset.telefono;

    delete seleccionado.dataset.placas;

    delete seleccionado.dataset.marca;

    delete seleccionado.dataset.subMarca;

    delete seleccionado.dataset.color;

  }

  document.getElementById("rtUidCliente").value = cliente.id;

  document.getElementById("rtVehiculoId").value = vehiculo?.id || "";

  document.getElementById("rtNombre").textContent = dc.nombre || "-";

  document.getElementById("rtTelefono").textContent = dc.telefono || "-";

  document.getElementById("rtMembresia").textContent = dc.membresia || "Sin membresía";

  document.getElementById("rtVehiculo").textContent =

    vehiculo ? [vehiculo.marca,vehiculo.subMarca,vehiculo.color].filter(Boolean).join(" ") || "-" : "Sin vehículo";

  document.getElementById("rtPlacas").textContent = vehiculo?.placas || "-";

  document.getElementById("rtClienteSeleccionado").style.display = "block";

  document.getElementById("rtResultados").innerHTML = "";

  document.getElementById("rtBusqueda").value =

    `${dc.nombre}${vehiculo?.placas ? ` · ${vehiculo.placas}` : ""}`;

}

function actualizarCamposReporteTelefonico(){

  const tipo = document.getElementById("rtTipoServicio")?.value || "";

  const modo = document.getElementById("rtModoAsignacion")?.value || "automatica";

  const grua = document.getElementById("rtCamposGrua");

  const manual = document.getElementById("rtProveedorManualBox");

  const ubicacionNormal = document.getElementById("rtUbicacionNormalBox");

  const ubicacionesGrua = document.getElementById("rtUbicacionesGruaBox");

  if (grua) grua.style.display = tipo === "Grúa" ? "block" : "none";

  if (ubicacionNormal) ubicacionNormal.style.display = tipo === "Grúa" ? "none" : "block";

  if (ubicacionesGrua) ubicacionesGrua.style.display = tipo === "Grúa" ? "block" : "none";

  if (manual) manual.style.display = modo === "manual" ? "block" : "none";

}

async function obtenerDireccionDesdeCoordenadasReporteTelefonico(lat,lng){

  try {

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1&accept-language=es`;

    const respuesta = await fetch(url,{

      headers:{"Accept":"application/json"}

    });

    if (!respuesta.ok) throw new Error("No fue posible consultar la dirección.");

    const datos = await respuesta.json();

    return datos?.display_name || `${lat}, ${lng}`;

  } catch(error) {

    console.warn("No fue posible convertir GPS a dirección:",error);

    return `${lat}, ${lng}`;

  }

}

window.usarGpsReporteTelefonico = destino => {

  if (!navigator.geolocation) {

    window.alert("Este navegador no permite obtener la ubicación por GPS.");

    return;

  }

  navigator.geolocation.getCurrentPosition(

    async posicion => {

      const lat = Number(posicion.coords.latitude);

      const lng = Number(posicion.coords.longitude);

      const direccion = await obtenerDireccionDesdeCoordenadasReporteTelefonico(lat,lng);

      if (destino === "destino") {

        const campo = document.getElementById("rtGruaDestinoGps");

        if (campo) campo.value = direccion;

        const latDestino = document.getElementById("rtGruaDestinoLatitud");

        const lngDestino = document.getElementById("rtGruaDestinoLongitud");

        if (latDestino) latDestino.value = lat;

        if (lngDestino) lngDestino.value = lng;

      } else {

        const campo = document.getElementById(

          destino === "origen" ? "rtGruaOrigen" : "rtUbicacion"

        );

        if (campo) campo.value = direccion;

        const latitud = document.getElementById("rtLatitud");

        const longitud = document.getElementById("rtLongitud");

        if (latitud) latitud.value = lat;

        if (longitud) longitud.value = lng;

      }

      actualizarProveedoresManualesReporteTelefonico();

    },

    error => {

      const mensajes = {

        1:"No se concedió permiso para usar la ubicación.",

        2:"No fue posible determinar la ubicación.",

        3:"La búsqueda de ubicación tardó demasiado."

      };

      window.alert(mensajes[error.code] || "No fue posible obtener la ubicación.");

    },

    {

      enableHighAccuracy:true,

      timeout:12000,

      maximumAge:0

    }

  );

};

let temporizadorDireccionReporteTelefonico = null;

async function buscarDireccionesReporteTelefonico(texto){

  const q = String(texto || "").trim();

  if (q.length < 4) return [];

  try {

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=mx&accept-language=es&q=${encodeURIComponent(q)}`;

    const respuesta = await fetch(url,{

      headers:{"Accept":"application/json"}

    });

    if (!respuesta.ok) return [];

    return await respuesta.json();

  } catch(error) {

    console.warn("No fue posible buscar direcciones:",error);

    return [];

  }

}

function instalarAutocompletadoDireccionReporteTelefonico(inputId,tipo){

  const input = document.getElementById(inputId);

  if (!input || input.dataset.autocompleteDireccion === "1") return;

  input.dataset.autocompleteDireccion = "1";

  const lista = document.createElement("div");

  lista.style.cssText = "display:none;position:absolute;z-index:9999;background:#0f1f2d;border:1px solid #35506a;border-radius:8px;max-height:240px;overflow:auto;box-shadow:0 8px 22px rgba(0,0,0,.35);";

  document.body.appendChild(lista);

  const posicionar = () => {

    const r = input.getBoundingClientRect();

    lista.style.left = `${r.left + window.scrollX}px`;

    lista.style.top = `${r.bottom + window.scrollY + 4}px`;

    lista.style.width = `${r.width}px`;

  };

  input.addEventListener("input",() => {

    clearTimeout(temporizadorDireccionReporteTelefonico);

    const texto = input.value.trim();

    if (texto.length < 4) {

      lista.style.display = "none";

      lista.innerHTML = "";

      return;

    }

    temporizadorDireccionReporteTelefonico = setTimeout(async () => {

      const resultados = await buscarDireccionesReporteTelefonico(texto);

      lista.innerHTML = "";

      if (!resultados.length) {

        lista.style.display = "none";

        return;

      }

      resultados.forEach(resultado => {

        const opcion = document.createElement("button");

        opcion.type = "button";

        opcion.textContent = resultado.display_name || "";

        opcion.style.cssText = "display:block;width:100%;padding:10px 12px;text-align:left;background:transparent;color:#fff;border:0;border-bottom:1px solid #29435c;cursor:pointer;";

        opcion.addEventListener("click",() => {

          input.value = resultado.display_name || "";

          const lat = Number(resultado.lat);

          const lng = Number(resultado.lon);

          if (tipo === "destino") {

            const latDestino = document.getElementById("rtGruaDestinoLatitud");

            const lngDestino = document.getElementById("rtGruaDestinoLongitud");

            if (latDestino) latDestino.value = lat;

            if (lngDestino) lngDestino.value = lng;

          } else {

            const latitud = document.getElementById("rtLatitud");

            const longitud = document.getElementById("rtLongitud");

            if (latitud) latitud.value = lat;

            if (longitud) longitud.value = lng;

          }

          lista.style.display = "none";

          lista.innerHTML = "";

          actualizarProveedoresManualesReporteTelefonico();

        });

        lista.appendChild(opcion);

      });

      posicionar();

      lista.style.display = "block";

    },450);

  });

  input.addEventListener("focus",posicionar);

  window.addEventListener("resize",posicionar);

  window.addEventListener("scroll",posicionar,true);

  document.addEventListener("click",e => {

    if (e.target !== input && !lista.contains(e.target)) {

      lista.style.display = "none";

    }

  });

}

function instalarAutocompletadosReporteTelefonico(){

  instalarAutocompletadoDireccionReporteTelefonico("rtUbicacion","servicio");

  instalarAutocompletadoDireccionReporteTelefonico("rtGruaOrigen","origen");

  instalarAutocompletadoDireccionReporteTelefonico("rtGruaDestinoGps","destino");

}

function coordsReporteTelefonico(){

  const latRaw = document.getElementById("rtLatitud")?.value?.trim() || "";

  const lngRaw = document.getElementById("rtLongitud")?.value?.trim() || "";

  let lat = latRaw === "" ? NaN : Number(latRaw);

  let lng = lngRaw === "" ? NaN : Number(lngRaw);

  if (

    Number.isFinite(lat) &&

    Number.isFinite(lng) &&

    lat >= -90 && lat <= 90 &&

    lng >= -180 && lng <= 180 &&

    !(lat === 0 && lng === 0)

  ) {

    return {latitud:lat,longitud:lng};

  }

  const tipo = document.getElementById("rtTipoServicio")?.value || "";

  const texto = tipo === "Grúa"

    ? (document.getElementById("rtGruaOrigen")?.value || "")

    : (document.getElementById("rtUbicacion")?.value || "");

  const m = texto.match(/(?:q=|@)(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/i);

  if (m) {

    lat = Number(m[1]);

    lng = Number(m[2]);

    if (

      Number.isFinite(lat) &&

      Number.isFinite(lng) &&

      lat >= -90 && lat <= 90 &&

      lng >= -180 && lng <= 180 &&

      !(lat === 0 && lng === 0)

    ) {

      document.getElementById("rtLatitud").value = lat;

      document.getElementById("rtLongitud").value = lng;

      return {latitud:lat,longitud:lng};

    }

  }

  return null;

}

function ubicacionProveedorReporteTelefonico(proveedor){

  const llaves = [proveedor?.uid,proveedor?.id].filter(Boolean);

  for (const llave of llaves) {

    const u = state.providerLocations.get(llave);

    if (!u) continue;

    const c = obtenerCoordenadasProveedorMapa(u);

    if (c) return {latitud:c[0],longitud:c[1]};

  }

  return null;

}

function proveedoresReporteTelefonico(tipo){

  const servicioTemporal = {servicio:normalizarTipoServicio(tipo)};

  return state.providers.filter(p => proveedorDisponibleParaServicio(p,servicioTemporal));

}

function proveedoresConDistanciaReporteTelefonico(tipo,origen){

  return proveedoresReporteTelefonico(tipo)

    .map(p => {

      const coords = ubicacionProveedorReporteTelefonico(p);

      const distancia = origen && coords ? calcularDistanciaKmAdmin(origen,coords) : null;

      return {p,distancia};

    })

    .sort((a,b) => {

      if (a.distancia == null && b.distancia == null) return a.p.name.localeCompare(b.p.name,"es");

      if (a.distancia == null) return 1;

      if (b.distancia == null) return -1;

      return a.distancia - b.distancia;

    });

}

function actualizarProveedoresManualesReporteTelefonico(){

  const select = document.getElementById("rtProveedorManual");

  if (!select) return;

  const tipo = document.getElementById("rtTipoServicio")?.value || "";

  if (!tipo) {

    select.innerHTML = `<option value="">Selecciona primero el tipo de servicio</option>`;

    return;

  }

  const origen = coordsReporteTelefonico();

  const lista = proveedoresConDistanciaReporteTelefonico(tipo,origen);

  select.innerHTML = `<option value="">Selecciona proveedor</option>` +

    lista.map(({p,distancia}) =>

      `<option value="${escaparHtml(p.id)}">${escaparHtml(p.name)}${distancia != null ? ` · ${distancia.toFixed(1)} km` : ""}</option>`

    ).join("");

}

function generarFolioReporteTelefonico(){

  const ahora = new Date();

  const y = String(ahora.getFullYear()).slice(-2);

  const m = String(ahora.getMonth()+1).padStart(2,"0");

  const d = String(ahora.getDate()).padStart(2,"0");

  const aleatorio = String(Math.floor(Math.random()*10000)).padStart(4,"0");

  return `ASC-${y}${m}${d}-${aleatorio}`;

}

async function marcarProveedorOcupadoReporteTelefonico(proveedor,solicitudId){

  if (!proveedor) return;

  await firestoreUpdateDoc(

    firestoreDoc(db,"proveedores",proveedor.id),

    {

      disponible:false,

      ocupado:true,

      estadoConexion:"ocupado",

      servicioActualId:solicitudId,

      ultimaActualizacion:firestoreServerTimestamp()

    }

  );

}

async function crearReporteTelefonico(){

  if (!firebaseReady || !db || !firestoreSetDoc || !firestoreDoc) {

    window.alert("Firebase todavía no está listo.");

    return;

  }

  const uidCliente = document.getElementById("rtUidCliente")?.value || "";

  const vehiculoId = document.getElementById("rtVehiculoId")?.value || "";

  const clienteSeleccionadoBox = document.getElementById("rtClienteSeleccionado");

  const clienteSinMembresiaManual = clienteSeleccionadoBox?.dataset.sinMembresia === "true";

  const tipo = document.getElementById("rtTipoServicio")?.value || "";

  const modo = document.getElementById("rtModoAsignacion")?.value || "automatica";

  const ubicacionTexto = tipo === "Grúa"

    ? (document.getElementById("rtGruaOrigen")?.value?.trim() || "")

    : (document.getElementById("rtUbicacion")?.value?.trim() || "");

  let origen = coordsReporteTelefonico();

  if (!origen && ubicacionTexto) {

    const coincidenciasDireccion = await buscarDireccionesReporteTelefonico(ubicacionTexto);

    const primeraDireccion = coincidenciasDireccion?.[0] || null;

    if (primeraDireccion) {

      const lat = Number(primeraDireccion.lat);

      const lng = Number(primeraDireccion.lon);

      if (

        Number.isFinite(lat) &&

        Number.isFinite(lng) &&

        lat >= -90 && lat <= 90 &&

        lng >= -180 && lng <= 180 &&

        !(lat === 0 && lng === 0)

      ) {

        document.getElementById("rtLatitud").value = lat;

        document.getElementById("rtLongitud").value = lng;

        origen = {latitud:lat,longitud:lng};

      }

    }

  }

  if (!uidCliente && !clienteSinMembresiaManual) {

    return window.alert("Selecciona un cliente registrado o continúa como cliente sin membresía.");

  }

  if (!tipo) return window.alert("Selecciona el tipo de servicio.");

  if (!ubicacionTexto && !origen) return window.alert("Captura la ubicación del servicio.");

  if (modo === "automatica" && !origen) {

    return window.alert("Para asignar al proveedor más cercano captura latitud y longitud o pega una liga de Google Maps con coordenadas.");

  }

  const cliente = uidCliente ? state.clients.find(c => c.id === uidCliente) : null;

  const vehiculo = uidCliente

    ? (state.vehicles.find(v => v.uidCliente === uidCliente && v.id === vehiculoId) || null)

    : null;

  if (uidCliente && !cliente) return window.alert("El cliente seleccionado ya no está disponible.");

  let proveedor = null;

  let distanciaProveedorKm = null;

  if (modo === "manual") {

    const proveedorId = document.getElementById("rtProveedorManual")?.value || "";

    proveedor = state.providers.find(p => p.id === proveedorId) || null;

    if (!proveedor) return window.alert("Selecciona un proveedor para la asignación manual.");

    if (!proveedorDisponibleParaServicio(proveedor,{servicio:tipo})) {

      return window.alert("Ese proveedor ya no está disponible.");

    }

    const pc = ubicacionProveedorReporteTelefonico(proveedor);

    distanciaProveedorKm = origen && pc ? calcularDistanciaKmAdmin(origen,pc) : null;

  } else {

    const candidatos = proveedoresConDistanciaReporteTelefonico(tipo,origen)

      .filter(x => x.distancia != null);

    if (!candidatos.length) {

      return window.alert(`No hay proveedores ${tipo} disponibles con ubicación en tiempo real.`);

    }

    proveedor = candidatos[0].p;

    distanciaProveedorKm = candidatos[0].distancia;

  }

  const dc = cliente

    ? datosClienteReporteTelefonico(cliente)

    : {

        uid:"",

        nombre:clienteSeleccionadoBox?.dataset.nombre || "",

        telefono:clienteSeleccionadoBox?.dataset.telefono || "",

        membresia:"",

        estadoMembresia:"sin_membresia"

      };

  const placasSinMembresia = clienteSeleccionadoBox?.dataset.placas || "";

  const marcaSinMembresia = clienteSeleccionadoBox?.dataset.marca || "";

  const subMarcaSinMembresia = clienteSeleccionadoBox?.dataset.subMarca || "";

  const colorSinMembresia = clienteSeleccionadoBox?.dataset.color || "";

  const folio = generarFolioReporteTelefonico();

  const solicitudId = `tel_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;

  const solicitudRef = firestoreDoc(db,"solicitudes",solicitudId);

  const datosSolicitud = {

    folio,

    folioOficial:folio,

    canal:"telefono",

    origenSolicitud:"admin_reporte_telefonico",

    creadoPorAdmin:true,

    tipoServicio:tipo,

    servicio:{tipo},

    estado:"asignado",

    creadoEn:firestoreServerTimestamp(),

    fechaCreacion:firestoreServerTimestamp(),

    actualizadoEn:firestoreServerTimestamp(),

    cliente:{

      uid:cliente?.id || "",

      nombre:dc.nombre,

      telefono:dc.telefono,

      numeroMembresia:dc.membresia,

      tieneMembresia:cliente?.hasMembership === true,

      estadoMembresia:dc.estadoMembresia || (cliente?.hasMembership ? "activa" : "sin_membresia")

    },

    uidCliente:cliente?.id || "",

    vehiculo:vehiculo ? {

      id:vehiculo.id,

      marca:vehiculo.marca || "",

      subMarca:vehiculo.subMarca || "",

      color:vehiculo.color || "",

      placas:vehiculo.placas || "",

      serie:vehiculo.serie || ""

    } : ((placasSinMembresia || marcaSinMembresia || subMarcaSinMembresia || colorSinMembresia) ? {

      id:"",

      marca:marcaSinMembresia,

      subMarca:subMarcaSinMembresia,

      color:colorSinMembresia,

      placas:placasSinMembresia,

      serie:""

    } : {}),

    ubicacion:{

      texto:ubicacionTexto,

      enlaceGoogleMaps:ubicacionTexto.includes("http") ? ubicacionTexto : "",

      latitud:origen?.latitud ?? null,

      longitud:origen?.longitud ?? null

    },

    asignacion:{

      modo,

      uidProveedor:proveedor.uid || proveedor.id,

      nombreProveedor:proveedor.name,

      telefonoProveedor:proveedor.raw?.telefono || proveedor.raw?.celular || "",

      tipoProveedor:proveedor.raw?.tipoProveedor || proveedor.raw?.tipo || proveedor.type || "",

      distanciaKm:distanciaProveedorKm != null ? Number(distanciaProveedorKm.toFixed(2)) : null

    },

    uidProveedor:proveedor.uid || proveedor.id,

    proveedorId:proveedor.id,

    fechaAsignacion:firestoreServerTimestamp(),

    comentarios:document.getElementById("rtObservaciones")?.value?.trim() || ""

  };

  if (tipo === "Grúa") {

    datosSolicitud.grua = {

      condicion:document.getElementById("rtGruaCondicion")?.value || "",

      liberacion:document.getElementById("rtGruaLiberacion")?.value || "",

      tieneCarga:document.getElementById("rtGruaCarga")?.value === "Sí",

      carga:document.getElementById("rtGruaCarga")?.value || "No",

      destino:document.getElementById("rtGruaDestinoGps")?.value?.trim() || "",

      destinoLatitud:Number(document.getElementById("rtGruaDestinoLatitud")?.value) || null,

      destinoLongitud:Number(document.getElementById("rtGruaDestinoLongitud")?.value) || null

    };

  }

  const boton = document.getElementById("rtCrearBtn");

  if (boton) boton.disabled = true;

  try {

    await firestoreSetDoc(solicitudRef,datosSolicitud);

    await marcarProveedorOcupadoReporteTelefonico(proveedor,solicitudId);

    openModal(

      "Reporte telefónico creado",

      `<p><b>Número de reporte:</b> ${escaparHtml(folio)}</p>

       <p><b>Servicio:</b> ${escaparHtml(tipo)}</p>

       <p><b>Proveedor asignado:</b> ${escaparHtml(proveedor.name)}</p>

       ${distanciaProveedorKm != null ? `<p><b>Distancia aproximada:</b> ${distanciaProveedorKm.toFixed(1)} km</p>` : ""}

       <div class="cardActions">

         <button class="approve" onclick="closeModal();changeSection('servicios')">Ver servicios</button>

         <button onclick="closeModal();limpiarReporteTelefonico()">Tomar otro reporte</button>

       </div>`

    );

  } catch (error) {

    console.error("Error creando reporte telefónico:",error);

    openModal(

      "No fue posible crear el reporte",

      `<p>Firebase rechazó la operación.</p><p><b>Detalle:</b> ${escaparHtml(error?.message || String(error))}</p>`

    );

  } finally {

    if (boton) boton.disabled = false;

  }

}

window.limpiarReporteTelefonico = () => {

  const ids = ["rtBusqueda","rtUidCliente","rtVehiculoId","rtUbicacion","rtGruaOrigen","rtGruaDestinoGps","rtLatitud","rtLongitud","rtGruaDestinoLatitud","rtGruaDestinoLongitud","rtObservaciones"];

  ids.forEach(id => { const e=document.getElementById(id); if(e) e.value=""; });

  const cliente = document.getElementById("rtClienteSeleccionado");

  const resultados = document.getElementById("rtResultados");

  if (cliente) {

    cliente.style.display="none";

    delete cliente.dataset.sinMembresia;

    delete cliente.dataset.nombre;

    delete cliente.dataset.telefono;

    delete cliente.dataset.placas;

    delete cliente.dataset.marca;

    delete cliente.dataset.subMarca;

    delete cliente.dataset.color;

  }

  if (resultados) resultados.innerHTML="";

  const tipo = document.getElementById("rtTipoServicio");

  const modo = document.getElementById("rtModoAsignacion");

  if (tipo) tipo.value="";

  if (modo) modo.value="automatica";

  actualizarCamposReporteTelefonico();

  actualizarProveedoresManualesReporteTelefonico();

};

/* FIN REPORTE TELEFÓNICO ADMIN */

instalarReporteTelefonicoAdmin();

renderKpis();

 

renderServices();

 

renderAuthorizations();

 

renderProviders();

 

renderClients();

 

renderVehicles();

 

renderMemberships();

 

setToday();

 

inicializarPagos();

 

inicializarReportes();

 

initMaps();

 

drawIncomeChart();

 

/* AS CLICK - SOLO SUSPENDER PROVEEDOR Y LIBERAR OPERADOR */

window.suspenderProveedorAdmin = async id => {

  const proveedor = state.providers.find(p => p.id === id);

  if (!proveedor || !firestoreUpdateDoc || !firestoreDoc) return;

  if (proveedorTieneServicioActivo(proveedor)) {

    openModal(

      "Proveedor ocupado",

      "<p>Primero libera al operador de su servicio activo. Después podrás suspenderlo.</p>"

    );

    return;

  }

  if (!window.confirm(`¿Suspender temporalmente a ${proveedor.name}? No recibirá nuevas asignaciones.`)) return;

  try {

    await firestoreUpdateDoc(

      firestoreDoc(db,"proveedores",id),

      {

        suspendidoTemporalAdmin:true,

        suspendido:true,

        disponible:false,

        estadoConexion:"suspendido",

        ultimaActualizacion:firestoreServerTimestamp()

      }

    );

  } catch(error) {

    console.error("Error suspendiendo proveedor:",error);

    openModal("No fue posible suspender al proveedor",`<p>${escaparHtml(error?.message || String(error))}</p>`);

  }

};

window.liberarOperadorAdmin = async id => {

  const proveedor = state.providers.find(p => p.id === id);

  if (!proveedor || !firestoreUpdateDoc || !firestoreDoc) return;

  const servicio = state.services.find(s =>

    servicioMantieneProveedorOcupado(s) &&

    proveedorCoincideConUid(proveedor,s.uidProveedor)

  );

  if (!servicio) {

    if (!window.confirm(

      `No se encontró un servicio activo para ${proveedor.name}, pero el proveedor aparece ocupado. ¿Forzar su liberación y dejarlo Disponible?`

    )) return;

    try {

      await firestoreUpdateDoc(

        firestoreDoc(db,"proveedores",proveedor.id),

        {

          disponible:true,

          ocupado:false,

          estadoConexion:"disponible",

          servicioActualId:null,

          ultimaActualizacion:firestoreServerTimestamp(),

          liberadoForzadoPorAdmin:true,

          fechaLiberacionForzadaAdmin:firestoreServerTimestamp()

        }

      );

      openModal(

        "Operador liberado",

        `<p><b>${escaparHtml(proveedor.name)}</b> no tenía un servicio activo registrado.</p>

         <p>Se limpió el estado atorado y quedó <b>Disponible</b>.</p>`

      );

    } catch(error) {

      console.error("Error liberando operador atorado:",error);

      openModal(

        "No fue posible liberar al operador",

        `<p>${escaparHtml(error?.message || String(error))}</p>`

      );

    }

    return;

  }

  if (!window.confirm(

    `¿Liberar a ${proveedor.name} del reporte ${servicio.folio}? El servicio quedará Pendiente / Sin asignar y el proveedor quedará Disponible.`

  )) return;

  try {

    await firestoreUpdateDoc(

      firestoreDoc(db,"solicitudes",servicio.id),

      {

        estado:"pendiente",

        uidProveedor:null,

        proveedorId:null,

        "asignacion.uidProveedor":null,

        "asignacion.nombreProveedor":null,

        "asignacion.telefonoProveedor":null,

        "asignacion.fotoProveedor":null,

        "asignacion.tipoProveedor":null,

        "asignacion.distanciaKm":null,

        fechaAsignacion:null,

        actualizadoEn:firestoreServerTimestamp(),

        liberadoPorAdmin:true,

        fechaLiberacionAdmin:firestoreServerTimestamp()

      }

    );

    await firestoreUpdateDoc(

      firestoreDoc(db,"proveedores",proveedor.id),

      {

        disponible:true,

        ocupado:false,

        estadoConexion:"disponible",

        servicioActualId:null,

        ultimaActualizacion:firestoreServerTimestamp()

      }

    );

    openModal(

      "Operador liberado",

      `<p><b>${escaparHtml(servicio.folio)}</b> quedó Pendiente / Sin asignar.</p>

       <p><b>${escaparHtml(proveedor.name)}</b> quedó Disponible.</p>`

    );

  } catch(error) {

    console.error("Error liberando operador:",error);

    openModal("No fue posible liberar al operador",`<p>${escaparHtml(error?.message || String(error))}</p>`);

  }

};

/* FIN SUSPENDER PROVEEDOR Y LIBERAR OPERADOR */

iniciarFirebaseAdmin();

/* Reportes y eliminación administrativa de servicios cerrados. */

function servicioBorrableAdmin(s){ return Boolean(s?.id); }

let borradoServiciosEnCurso = false;

async function eliminarServiciosSeleccionadosAdmin(){

  if (borradoServiciosEnCurso || !firebaseReady) return;

  const ids = [...document.querySelectorAll("#allServicesBody input[data-delete-service]:checked")].map(e=>e.dataset.deleteService);

  const seleccion = state.services.filter(s=>ids.includes(s.id) && servicioBorrableAdmin(s));

  if (!seleccion.length) return alert("Selecciona servicios para eliminar.");

  if (!confirm(`Se eliminarán definitivamente ${seleccion.length} servicios, incluso si están en curso. Esto interrumpe su atención. Se exportará un respaldo Excel antes de continuar. ¿Continuar?`)) return;

  if (prompt("Escribe ELIMINAR para confirmar el borrado definitivo.") !== "ELIMINAR") return;

  borradoServiciosEnCurso = true;

  const boton = document.getElementById("deleteSelectedServicesBtn"); boton.disabled = true;

  let completados = 0;

  try {

    if (!exportarReporteExcel(seleccion)) return;

    const {getDocFromServer, getDocsFromServer} = await import("https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js");

    const historicos = await getDocsFromServer(firestoreCollection(db,"servicios"));

    for (const s of seleccion){

      const ref = firestoreDoc(db,"solicitudes",s.id);

      const actual = await getDocFromServer(ref);

      if (!actual.exists()) throw new Error(`El servicio ${s.folio} cambió de estado.`);

      const hijos = [];

      for (const nombre of ["cotizaciones","rechazos","seguimiento"]){

        const snap = await getDocsFromServer(firestoreCollection(db,"solicitudes",s.id,nombre));

        hijos.push(...snap.docs.map(d=>d.ref));

      }

      const vinculados = historicos.docs.filter(d=>{

        const v=d.data();

        return v.solicitudId === s.id || v.idSolicitud === s.id || (d.id === s.id && (!v.solicitudId || v.solicitudId === s.id)) || (!v.solicitudId && !v.idSolicitud && (v.folio || v.folioOficial) === s.folio && state.services.filter(x=>x.folio===s.folio).length===1);

      });

      const evaluacion = extraerEvaluacionAdmin(actual, vinculados);

      const proveedorRefs = state.providers.filter(p=>[s.id,...vinculados.map(d=>d.id)].includes(p.raw?.servicioActualId)).map(p=>firestoreDoc(db,"proveedores",p.id));

      const proveedoresActuales = await Promise.all(proveedorRefs.map(r=>getDocFromServer(r)));

      if (hijos.length + vinculados.length + proveedoresActuales.length + 2 > 450) throw new Error("Demasiados registros relacionados; requiere limpieza desde servidor.");

      const lote = firestoreWriteBatch(db);

      if (evaluacion) lote.set(firestoreDoc(db,"evaluacionesAdmin",s.id),evaluacion,{merge:true});

      for (const p of proveedoresActuales) {

        if (!p.exists()) continue;

        const d=p.data();

        if (![s.id,...vinculados.map(x=>x.id)].includes(d.servicioActualId)) continue;

        const disponible=d.activo!==false && d.suspendido!==true && d.bajaAdmin!==true && d.autorizado===true;

        lote.update(p.ref,{servicioActualId:null,ocupado:false,disponible,estadoConexion:disponible?"disponible":(d.estadoConexion==="ocupado"?"desconectado":d.estadoConexion||"desconectado"),ultimaActualizacion:firestoreServerTimestamp()});

      }

      hijos.forEach(r=>lote.delete(r)); vinculados.forEach(d=>lote.delete(d.ref)); lote.delete(ref);

      await lote.commit();

      const comprobaciones = await Promise.all([ref, ...vinculados.map(d=>d.ref)].map(r=>getDocFromServer(r)));

      if (comprobaciones.some(d=>d.exists())) throw new Error(`Firebase todavía conserva registros del servicio ${s.folio}.`);

      for (const nombre of ["cotizaciones","rechazos","seguimiento"]){

        const restantes = await getDocsFromServer(firestoreCollection(db,"solicitudes",s.id,nombre));

        if (!restantes.empty) throw new Error(`Quedan registros de ${nombre} para ${s.folio}.`);

      }

      completados++;

      state.services = state.services.filter(item=>item.id !== s.id);

      actualizarInterfazFirebase();

    }

    const confirmados = await getDocsFromServer(firestoreCollection(db,"solicitudes"));

    state.services = confirmados.docs.map(convertirSolicitud);

    sincronizarListenersCotizacionesGrua();

    actualizarInterfazFirebase();

    if (state.services.some(s=>ids.includes(s.id))) throw new Error("Uno o más servicios reaparecieron en Firebase después del borrado.");

    alert(`Servicios eliminados y verificados en Firebase: ${completados}.`);

  } catch(e){ console.error(e); alert(`Eliminados: ${completados}. Operación detenida: ${e.message}`); }

  finally { borradoServiciosEnCurso=false; boton.disabled=false; }

}

document.getElementById("deleteSelectedServicesBtn")?.addEventListener("click",eliminarServiciosSeleccionadosAdmin);

document.getElementById("selectClosedServicesBtn")?.addEventListener("click",()=>{

  const cajas=[...document.querySelectorAll("#allServicesBody input[data-delete-service]")];

  const marcar=cajas.some(c=>!c.checked); cajas.forEach(c=>c.checked=marcar);

});

/* Evaluaciones administrativas: conserva las encuestas al borrar servicios. */

function extraerEvaluacionAdmin(snap,historicos=[]){

  const s=convertirSolicitud(snap);

  const fuentes=[...historicos.map(d=>d.data()),snap.data()];

  const d=fuentes.find(x=>{const n=reportCalificacionServicio({raw:x});return n>=1&&n<=5;}) || fuentes.find(x=>x.encuestaContestada===true);

  if(!d) return null;

  const n=reportCalificacionServicio({raw:d});

  const comentario=fuentes.map(x=>x.calificacionCliente?.comentario || x.calificacion?.comentario || x.observaciones || x.encuesta?.observaciones || x.encuesta?.comentario || x.comentarioCliente || "").find(x=>typeof x==="string"&&x.trim())||"";

  return {solicitudId:s.id,folio:s.folio,uidProveedor:s.uidProveedor||d.uidProveedor||d.proveedorAsignadoUid||d.asignacion?.uidProveedor||"",proveedor:s.proveedor,cliente:s.cliente,tipo:s.servicio,estrellas:n>=1&&n<=5?n:0,comentario,etiquetas:d.calificacionCliente?.etiquetas||d.calificacion?.etiquetas||[],nombreAtendio:texto(d.nombreAtendio),fechaMs:obtenerMilisegundos(d.calificacionCliente?.fecha||d.calificacion?.fecha||d.fechaEncuesta||s.fechaFinalizacion||s.fecha)};

}

var evaluacionesCacheAdmin=[];

function resumenEstrellasAdmin(p){const v=(evaluacionesCacheAdmin||[]).filter(e=>proveedorCoincideConUid(p,e.uidProveedor)&&e.estrellas>=1&&e.estrellas<=5);return v.length?"★ "+(v.reduce((a,e)=>a+e.estrellas,0)/v.length).toFixed(1)+" ("+v.length+")":"Sin calificaciones";}

async function cargarEvaluacionesAdmin(){

    const [sol,hist,arch]=await Promise.all(["solicitudes","servicios","evaluacionesAdmin"].map(c=>firestoreGetDocs(firestoreCollection(db,c))));

    const mapa=new Map(arch.docs.map(d=>[d.id,d.data()]));

    const usados=new Set();

    for(const d of sol.docs){

      const vinculados=hist.docs.filter(h=>{const x=h.data();return x.solicitudId===d.id||x.idSolicitud===d.id||h.id===d.id||(!x.solicitudId&&!x.idSolicitud&&x.folio&&x.folio===d.data().folio&&sol.docs.filter(z=>z.data().folio===x.folio).length===1);});

      vinculados.forEach(h=>usados.add(h.id));

      const e=extraerEvaluacionAdmin(d,vinculados);if(e)mapa.set(d.id,e);

    }

    for(const h of hist.docs){if(usados.has(h.id))continue;const e=extraerEvaluacionAdmin(h);if(e&&!mapa.has(h.data().solicitudId||h.id))mapa.set(h.data().solicitudId||h.id,e);}

    return [...mapa.values()];

}

window.verEvaluacionesAdmin=async function(id=""){

  try {

    const todos=await cargarEvaluacionesAdmin(); evaluacionesCacheAdmin=todos; renderProviders();

    const p=state.providers.find(x=>x.id===id);

    const lista=todos.filter(e=>!id||(p&&proveedorCoincideConUid(p,e.uidProveedor))).sort((a,b)=>b.fechaMs-a.fechaMs);

    const resumen=state.providers.filter(x=>!id||x.id===id).map(x=>{const v=todos.filter(e=>proveedorCoincideConUid(x,e.uidProveedor)&&e.estrellas>=1&&e.estrellas<=5);return `<p><b>${escaparHtml(x.name)}</b> — ${v.length?"★ "+(v.reduce((a,e)=>a+e.estrellas,0)/v.length).toFixed(2):"Sin calificaciones"} (${v.length} evaluaciones)</p>`;}).join("");

    openModal("Calificaciones y comentarios",resumen+`<hr><div style="max-height:55vh;overflow:auto">${lista.map(e=>`<article style="padding:12px;border-bottom:1px solid #667"><b>${escaparHtml(e.folio)} · ${escaparHtml(e.proveedor)}</b><p>${e.estrellas?"★ "+escaparHtml(e.estrellas)+" / 5":"Sin estrellas"} · ${escaparHtml(e.cliente)} · ${escaparHtml(e.tipo)}</p><p>${escaparHtml(e.fechaMs?new Date(e.fechaMs).toLocaleString("es-MX"):"Sin fecha")}</p><p style="white-space:pre-wrap">${escaparHtml(e.comentario||"Sin comentarios")}</p><p>${escaparHtml(Array.isArray(e.etiquetas)?e.etiquetas.join(" · "):"")}</p></article>`).join("")||"Sin evaluaciones registradas."}</div>`);

  }catch(e){console.error(e);alert("No fue posible consultar evaluaciones: "+e.message);}

};

const selectorTodosAdmin=document.getElementById("selectClosedServicesBtn");

if(selectorTodosAdmin){selectorTodosAdmin.textContent="Seleccionar todos visibles";const b=document.createElement("button");b.type="button";b.className="dateBtn";b.textContent="Calificaciones y comentarios";b.addEventListener("click",()=>verEvaluacionesAdmin());selectorTodosAdmin.parentElement.appendChild(b);}

/* AS CLICK: confirmación de cancelaciones solicitadas. */

const cancelacionesAdminEnCurso=new Set();

window.confirmarCancelacionAdmin=async id=>{

  if(!firebaseReady || cancelacionesAdminEnCurso.has(id)) return;

  const servicio=state.services.find(s=>s.id===id);

  if(!cancelacionPendienteAdmin(servicio)) return alert("La solicitud ya no está pendiente de cancelación.");

  if(!confirm(`¿Confirmar cancelación del folio ${servicio.folio}? Se avisará al cliente y se conservará el historial.`)) return;

  cancelacionesAdminEnCurso.add(id);

  try{

    const ref=firestoreDoc(db,"solicitudes",id);

    await firestoreRunTransaction(db,async tx=>{

      const snap=await tx.get(ref);

      if(!snap.exists()) throw new Error("La solicitud ya no existe.");

      const d=snap.data();

      const estado=normalizarEstadoServicio(d.estado);

      if(d.cancelacionSolicitada!==true || ["Finalizado","Cancelado"].includes(estado)) throw new Error("El servicio ya cambió de estado.");

      const uid=d.uidCliente || d.usuarioId || "";

      const historicoId=d.servicioId;

      if(uid && !historicoId) throw new Error("No se encontró el ID del historial vinculado. Revisa este folio antes de cancelar.");

      const historicoRef=historicoId ? firestoreDoc(db,"servicios",historicoId) : null;

      const historico=historicoRef ? await tx.get(historicoRef) : null;

      if(historicoRef && (!historico.exists() || historico.data().usuarioId!==uid || historico.data().folio!==d.folio))

        throw new Error("No coincide el historial del cliente. No se cambió ningún registro.");

      const proveedorUid=d.asignacion?.uidProveedor || d.uidProveedor || d.proveedorId || "";

      const ficha=proveedorUid ? obtenerProveedorPorUid(proveedorUid) : null;

      const proveedorRef=proveedorUid ? firestoreDoc(db,"proveedores",ficha?.id || proveedorUid) : null;

      const proveedorSnap=proveedorRef ? await tx.get(proveedorRef) : null;

      const payload={estado:"cancelado",cancelacionSolicitada:false,fechaCancelacion:firestoreServerTimestamp(),actualizadoEn:firestoreServerTimestamp()};

      tx.update(ref,payload);

      if(historicoRef) tx.update(historicoRef,payload);

      if(proveedorSnap?.exists()){

        const p=proveedorSnap.data();

        const otroActivo=state.services.some(s=>s.id!==id && servicioMantieneProveedorOcupado(s) && proveedorCoincideConUid(ficha || {id:proveedorUid},s.uidProveedor));

        if(!otroActivo && [id,historicoId].filter(Boolean).includes(p.servicioActualId)){

          const disponible=p.activo!==false && p.autorizado===true && p.suspendido!==true && p.bajaAdmin!==true && p.estadoConexion!=="desconectado";

          tx.update(proveedorRef,{servicioActualId:null,ocupado:false,disponible,estadoConexion:disponible?"disponible":(p.estadoConexion==="ocupado"?"desconectado":p.estadoConexion || "desconectado"),ultimaActualizacion:firestoreServerTimestamp()});

        }

      }

      if(uid) tx.set(firestoreDoc(db,"notificaciones","cancelacion_"+id),{

        uidUsuario:uid,tipo:"servicio",titulo:"Servicio cancelado",mensaje:`La cabina confirmó la cancelación de tu servicio. Folio: ${d.folio || id}.`,folio:d.folio || id,solicitudId:id,leida:false,fechaCreacion:firestoreServerTimestamp()

      });

    });

    closeModal();

    alert("Cancelación registrada y aviso del cliente guardado.");

  }catch(e){console.error("Error confirmando cancelación:",e);alert("No fue posible confirmar: "+(e.message||e));}

  finally{cancelacionesAdminEnCurso.delete(id);}

};

/* AS CLICK: agenda de mecánica administrativa. */

const mecAdmin = {

  citas: [], detener: null, listaValida: false, ocupadas: new Set(),

  version: 0, error: ""

};

const mecAdminActivas = ["solicitada","confirmada","en_proceso"];

function mecAdminEl(id) { return document.getElementById(id); }

function mecAdminHoy(fecha=new Date()) {

  const p = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(fecha);

  const v = tipo => p.find(x=>x.type===tipo).value;

  return v("year")+"-"+v("month")+"-"+v("day");

}

function mecAdminHora(n) { return String(n).padStart(2,"0")+":00"; }

function mecAdminFechaHora(t) {

  try { return t.toDate().toLocaleString("es-MX",{timeZone:"America/Mexico_City"}); }

  catch { return ""; }

}

function mecAdminEstado(c) {

  if(c.estado==="cancelada" || c.estado==="rechazada") {

    const por = c.canceladaPor==="cliente"?" por cliente":c.canceladaPor==="admin"?" por ADMIN":"";

    return (c.estado==="cancelada"?"Cancelada":"Rechazada")+por;

  }

  return ({solicitada:"Solicitada",confirmada:"Confirmada",en_proceso:"En proceso",finalizada:"Finalizada"})[c.estado] || c.estado || "Sin estado";

}

function mecAdminInstalar() {

  if(mecAdminEl("section-mecanica")) return;

  const servicios = document.querySelector('.navItem[data-section="servicios"]');

  const principal = mecAdminEl("section-inicio");

  if(!servicios || !principal) return;

  titles.mecanica=["Mecánica","Agenda de taller y mecánica a domicilio"];

  const nav = document.createElement("button");

  nav.type="button"; nav.className="navItem"; nav.dataset.section="mecanica";

  nav.innerHTML='<span>⚒</span><b>Mecánica</b><em id="mecAdminBadge" hidden>0</em><i>›</i>';

  nav.addEventListener("click",()=>{ changeSection("mecanica"); mecAdminRender(); });

  servicios.after(nav);

  const aviso=document.createElement("button");

  aviso.id="mecAdminAviso"; aviso.type="button"; aviso.className="dateBtn";

  aviso.style.cssText="margin-bottom:14px;width:100%;text-align:left;padding:12px;";

  aviso.textContent="Agenda de mecánica · Consultando citas...";

  aviso.addEventListener("click",()=>{

    mecAdminEl("mecAdminTodas").checked=true;

    mecAdminEl("mecAdminFecha").disabled=true;

    mecAdminEl("mecAdminModalidad").value="";

    mecAdminEl("mecAdminFiltro").value="";

    changeSection("mecanica"); mecAdminRender();

  });

  (mecAdminEl("kpiTop") || principal.firstElementChild).before(aviso);

  const sec=document.createElement("section");

  sec.id="section-mecanica";sec.className="pageSection";

  sec.innerHTML=`

    <style>

      #section-mecanica .mec-filtros{display:flex;flex-wrap:wrap;align-items:end;gap:12px;margin:12px 0}

      #section-mecanica label{display:grid;gap:5px;font-size:13px;color:#b8c9dc}

      #section-mecanica input,#section-mecanica select{color:inherit;background:#132337;border:1px solid #35495e;padding:9px;border-radius:7px;max-width:100%;color-scheme:dark}

      #section-mecanica .mec-resumen{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:16px 0}

      #section-mecanica .mec-tarjeta{background:#101c2b;border:1px solid #34465b;border-radius:10px;padding:15px;overflow-wrap:anywhere}

      #section-mecanica .mec-tarjeta h3{margin:0 0 10px}

      #section-mecanica .mec-citas{display:grid;gap:12px}

      #section-mecanica .mec-cabecera{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}

      #section-mecanica p{margin:7px 0}

      #section-mecanica .mec-acciones{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}

      #section-mecanica .mec-acciones button{padding:8px 12px;border:1px solid #36516a;border-radius:7px;background:#18334c;color:#fff;cursor:pointer}

      #section-mecanica .mec-acciones button[data-accion="cancelar"]{background:#632d2d;border-color:#a65b5b}

      #section-mecanica .mec-acciones button:disabled{opacity:.5;cursor:default}

    </style>

    <h2>Agenda de mecánica</h2>

    <div class="mec-filtros">

      <label>Fecha<input type="date" id="mecAdminFecha"></label>

      <label><span>Mostrar todas las fechas</span><input type="checkbox" id="mecAdminTodas"></label>

      <label>Modalidad<select id="mecAdminModalidad"><option value="">Todas</option><option value="taller">En taller</option><option value="domicilio">A domicilio</option></select></label>

      <label>Estado<select id="mecAdminFiltro"><option value="">Todos</option><option value="solicitada">Solicitadas</option><option value="confirmada">Confirmadas</option><option value="en_proceso">En proceso</option><option value="finalizada">Finalizadas</option><option value="cliente">Canceladas por cliente</option><option value="admin">Canceladas por ADMIN</option><option value="cancelada">Todas las canceladas</option></select></label>

      <button type="button" class="dateBtn" id="mecAdminHoy">Hoy</button>

    </div>

    <div class="mec-resumen" id="mecAdminResumen"></div>

    <p id="mecAdminMensaje" role="status">Consultando agenda...</p>

    <div class="mec-citas" id="mecAdminCitas"></div>`;

  principal.after(sec);

  mecAdminEl("mecAdminFecha").value=mecAdminHoy();

  for(const id of ["mecAdminFecha","mecAdminTodas","mecAdminModalidad","mecAdminFiltro"]){

    mecAdminEl(id).addEventListener("change",()=>{

      mecAdminEl("mecAdminFecha").disabled=mecAdminEl("mecAdminTodas").checked;

      mecAdminRender();

    });

  }

  mecAdminEl("mecAdminHoy").addEventListener("click",()=>{

    mecAdminEl("mecAdminFecha").value=mecAdminHoy();

    mecAdminEl("mecAdminTodas").checked=false;

    mecAdminEl("mecAdminFecha").disabled=false;

    mecAdminRender();

  });

  mecAdminEl("mecAdminCitas").addEventListener("click",e=>{

    const b=e.target.closest("button[data-accion][data-cita]");

    if(b) mecAdminAccion(b.dataset.cita,b.dataset.accion);

  });

}

function mecAdminDetener(){

  ++mecAdmin.version;

  mecAdmin.detener?.();mecAdmin.detener=null;

  mecAdmin.listaValida=false;mecAdmin.citas=[];mecAdmin.error="";

  mecAdminRender();

}

function mecAdminEscuchar(){

  mecAdminDetener();

  if(!firebaseReady) return;

  mecAdminInstalar();

  const version=mecAdmin.version;

  mecAdmin.detener=firestoreOnSnapshot(firestoreCollection(db,"mecanicaCitas"),{includeMetadataChanges:true},snap=>{

    if(version!==mecAdmin.version) return;

    mecAdmin.listaValida=!snap.metadata.fromCache && !snap.metadata.hasPendingWrites;

    mecAdmin.citas=mecAdmin.listaValida?snap.docs.map(d=>({...d.data(),id:d.id})):[];

    mecAdmin.error="";

    mecAdminRender();

  },error=>{

    if(version!==mecAdmin.version)return;

    mecAdmin.listaValida=false;mecAdmin.citas=[];

    mecAdmin.error="No fue posible consultar mecánica. Verifica permisos de Firebase.";

    console.error("Agenda mecánica:",error);

    mecAdminRender();

  });

}

function mecAdminRender(){

  const lista=mecAdminEl("mecAdminCitas");

  if(!lista) return;

  const citas=mecAdmin.citas;

  const hoy=mecAdminHoy();

  const pendientes=citas.filter(c=>c.estado==="solicitada").length;

  const canceladasHoy=citas.filter(c=>c.estado==="cancelada" && c.canceladaPor==="cliente" &&

    c.fechaCancelacion?.toDate && mecAdminHoy(c.fechaCancelacion.toDate())===hoy).length;

  const aviso=mecAdminEl("mecAdminAviso");

  aviso.textContent=mecAdmin.listaValida?

    `Mecánica: ${pendientes} por confirmar · ${canceladasHoy} canceladas hoy por cliente · Ver agenda →`:

    "Agenda de mecánica · "+(mecAdmin.error||"Consultando citas...");

  const badge=mecAdminEl("mecAdminBadge");

  badge.hidden=!mecAdmin.listaValida || pendientes===0;badge.textContent=pendientes;

  const fecha=mecAdminEl("mecAdminFecha").value;

  const todas=mecAdminEl("mecAdminTodas").checked;

  const modalidad=mecAdminEl("mecAdminModalidad").value;

  const filtro=mecAdminEl("mecAdminFiltro").value;

  const mensaje=mecAdminEl("mecAdminMensaje");

  const resumen=mecAdminEl("mecAdminResumen");

  lista.replaceChildren();resumen.replaceChildren();

  if(!mecAdmin.listaValida){ mensaje.textContent=mecAdmin.error||"Consultando agenda en Firebase...";return; }

  const delDia=citas.filter(c=>c.fecha===fecha);

  const esc=escaparHtml;

  if(!todas && fecha){

    resumen.innerHTML=["taller","domicilio"].map(m=>{

      const ocupadas=delDia.filter(c=>c.modalidad===m && !["cancelada","rechazada"].includes(c.estado)).length;

      return `<div class="mec-tarjeta"><b>${m==="taller"?"En taller":"A domicilio"}</b><h3>${ocupadas} / 5 citas</h3><p>${Math.max(0,5-ocupadas)} cupos restantes · 09:00 a 18:00</p></div>`;

    }).join("");

  }

  const resultado=citas.filter(c=>(todas || c.fecha===fecha) && (!modalidad || c.modalidad===modalidad) &&

    (!filtro || (["cliente","admin"].includes(filtro)?c.estado==="cancelada" && c.canceladaPor===filtro:c.estado===filtro)))

    .sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a.horaInicio)-Number(b.horaInicio));

  mensaje.textContent=resultado.length?resultado.length+" citas encontradas.":"No hay citas para estos filtros.";

  lista.innerHTML=resultado.map(c=>{

    const cliente=state.clients.find(x=>x.id===c.uidCliente);

    const id=esc(c.id);

    const disabled=mecAdmin.ocupadas.has(c.id)?"disabled":"";

    const cancelable=mecAdminActivas.includes(c.estado);

    const horario=(c.hora||mecAdminHora(c.horaInicio))+" a "+mecAdminHora(Number(c.horaInicio)+Number(c.duracion))+" h";

    const color=c.estado==="cancelada"||c.estado==="rechazada"?"#ff9187":c.estado==="solicitada"?"#ffbf66":"#75d3a4";

    return `<article class="mec-tarjeta">

      <div class="mec-cabecera"><b>${esc(c.fecha)} · ${esc(horario)} · ${c.modalidad==="taller"?"En taller":"A domicilio"}</b><b style="color:${color}">${esc(mecAdminEstado(c))}</b></div>

      <p><b>Cliente:</b> ${esc(cliente?.name||c.uidCliente)} · ${esc(cliente?.phone||"Teléfono no disponible")}</p>

      <p><b>Vehículo:</b> ${esc(c.vehiculoNombre||"Sin datos")} · <b>Servicios:</b> ${esc(c.servicioNombre||c.servicio)} · ${esc(c.duracion)} h</p>

      ${c.direccion?`<p><b>Dirección:</b> ${esc(c.direccion)}</p>`:""}

      ${c.observaciones?`<p><b>Observaciones:</b> ${esc(c.observaciones)}</p>`:""}

      ${c.fechaCancelacion?`<p><b>Cancelación:</b> ${esc(mecAdminFechaHora(c.fechaCancelacion))} ${esc(c.motivoCancelacion||"")}</p>`:""}

      ${cancelable?`<div class="mec-acciones">

      ${c.estado==="solicitada"?`<button data-accion="confirmar" data-cita="${id}" ${disabled}>Confirmar cita</button>`:""}

      ${c.estado==="confirmada"?`<button data-accion="iniciar" data-cita="${id}" ${disabled}>Iniciar atención</button>`:""}

      ${c.estado==="en_proceso"?`<button data-accion="finalizar" data-cita="${id}" ${disabled}>Finalizar cita</button>`:""}

      <button data-accion="cancelar" data-cita="${id}" ${disabled}>Cancelar cita</button></div>`:""}

      </article>`;

  }).join("");

}

async function mecAdminAccion(id,accion){

  if(!firebaseReady || !mecAdmin.listaValida || mecAdmin.ocupadas.has(id))return;

  const cambios={confirmar:["solicitada","confirmada"],iniciar:["confirmada","en_proceso"],finalizar:["en_proceso","finalizada"]};

  const cancelar=accion==="cancelar";

  if(!cancelar&&!cambios[accion])return;

  if(!window.confirm(cancelar?"¿Cancelar esta cita y liberar el horario?":"¿"+({confirmar:"Confirmar la cita",iniciar:"Iniciar la atención",finalizar:"Finalizar la cita"})[accion]+"?"))return;

  mecAdmin.ocupadas.add(id);mecAdminRender();

  try{

    const ref=firestoreDoc(db,"mecanicaCitas",id);

    await firestoreRunTransaction(db,async tx=>{

      const snap=await tx.get(ref);

      if(!snap.exists())throw new Error("La cita ya no existe.");

      const c=snap.data();

      if(cancelar){

        if(!mecAdminActivas.includes(c.estado))throw new Error("La cita ya no está activa.");

        if(!["taller","domicilio"].includes(c.modalidad) || ![1,2,3,4,5].some(n=>c.turnoId===c.fecha+"_"+c.modalidad+"_"+n))

          throw new Error("La cita no tiene turno vinculado válido.");

        const turnoRef=firestoreDoc(db,"mecanicaTurnos",c.turnoId);

        const turnoSnap=await tx.get(turnoRef);

        const t=turnoSnap.exists()?turnoSnap.data():null;

        if(!t||t.estado!=="reservado"||t.citaId!==id||t.fecha!==c.fecha||t.modalidad!==c.modalidad||t.horaInicio!==c.horaInicio||t.duracion!==c.duracion)

          throw new Error("No coincide el turno reservado. No se modificó la cita.");

        tx.update(ref,{estado:"cancelada",canceladaPor:"admin",fechaCancelacion:firestoreServerTimestamp(),actualizadoEn:firestoreServerTimestamp()});

        tx.delete(turnoRef);

      }else{

        const [antes,despues]=cambios[accion];

        if(c.estado!==antes)throw new Error("El estado de la cita ya cambió.");

        tx.update(ref,{estado:despues,actualizadoEn:firestoreServerTimestamp()});

      }

    });

    window.alert(cancelar?"Cita cancelada. El horario quedó disponible.":"Estado de la cita actualizado.");

  }catch(error){

    console.error("Mecánica ADMIN:",error);

    window.alert("No fue posible actualizar la cita: "+error.message);

  }finally{mecAdmin.ocupadas.delete(id);mecAdminRender();}

}

mecAdminInstalar();

/* FIN AGENDA MECÁNICA ADMIN */

/* AS CLICK — gestión de incidencias (ADMIN). */

const incAdmin={uid:"",items:[],unsubscribe:null,version:0,listo:false,procesando:new Set(),autoVistas:new Set(),error:"",guardando:false};

const INC_ESTADOS=["Abierta","En investigación","Pendiente de respuesta","Resuelta","Cerrada"];

const INC_PRIORIDADES=["Baja","Media","Alta","Urgente"];

const INC_CATEGORIAS=["Proveedor no llegó","Retraso en atención","Mala atención","Cobro incorrecto","Membresía","Daños durante el servicio","Zona de alto riesgo","Problema técnico","Calificación baja","Otro"];

const incEl=id=>document.getElementById(id);

const incTexto=(v,n=200)=>String(v??"").trim().slice(0,n);

function incFecha(t){try{return t.toDate().toLocaleString("es-MX",{timeZone:"America/Mexico_City"});}catch{return "";}}

function incMilis(t){try{return t.toMillis();}catch{return 0;}}

function incOpciones(lista,seleccion=""){return lista.map(x=>`<option value="${escaparHtml(x)}" ${x===seleccion?"selected":""}>${escaparHtml(x)}</option>`).join("");}

function incValidaUrl(s){try{const u=new URL(s);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}

function incEvidencias(texto){const urls=String(texto||"").split(/\n/).map(x=>x.trim()).filter(Boolean);if(urls.length>5||urls.some(x=>x.length>1500||!incValidaUrl(x)))throw new Error("Usa hasta cinco enlaces http/https válidos.");return [...new Set(urls)];}

function incAdminInstalar(){

  const sec=incEl("section-incidencias");

  if(!sec||incEl("incLista"))return;

  sec.classList.remove("placeholder");

  sec.innerHTML=`<style>

    #section-incidencias .inc-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:14px 0}

    #section-incidencias .inc-card{background:#101c2b;border:1px solid #35495e;border-radius:10px;padding:14px;overflow-wrap:anywhere}

    #section-incidencias .inc-card h3{margin:0 0 5px}

    #section-incidencias .inc-filtros{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:15px 0}

    #section-incidencias .inc-filtros label{display:grid;gap:4px;color:#b7c7db;font-size:13px}

    #section-incidencias .inc-filtros input,#section-incidencias .inc-filtros select{background:#132337;border:1px solid #35495e;color:#eaf4ff;border-radius:8px;padding:9px;max-width:100%;color-scheme:dark}

    #section-incidencias .inc-lista{display:grid;gap:10px}

    #section-incidencias .inc-fila{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}

    #section-incidencias .inc-card p{margin:7px 0}

    .inc-form{display:grid;gap:10px}

    .inc-form label{display:grid;gap:5px;font-size:13px}

    .inc-form input,.inc-form textarea,.inc-form select{width:100%;box-sizing:border-box;background:#132337;color:#eaf4ff;border:1px solid #35495e;border-radius:7px;padding:9px;color-scheme:dark}

    .inc-form input[type=checkbox]{width:auto}

  </style>

  <div class="inc-fila"><h2>Incidencias</h2><button class="primaryBtn" id="incNueva" type="button" disabled>+ Nueva incidencia</button></div>

  <div class="inc-kpis" id="incKpis"></div>

  <div class="inc-filtros">

    <label>Buscar<input id="incBuscar" placeholder="Folio, cliente, proveedor o categoría"></label>

    <label>Estado<select id="incEstado"><option value="">Todos</option>${incOpciones(INC_ESTADOS)}</select></label>

    <label>Prioridad<select id="incPrioridad"><option value="">Todas</option>${incOpciones(INC_PRIORIDADES)}</select></label>

  </div>

  <p id="incMensaje" role="status">Consultando incidencias...</p>

  <div id="incLista" class="inc-lista"></div>`;

  incEl("incNueva").addEventListener("click",incAdminNueva);

  ["incBuscar","incEstado","incPrioridad"].forEach(id=>incEl(id).addEventListener(id==="incBuscar"?"input":"change",incAdminRender));

  incEl("incLista").addEventListener("click",e=>{const b=e.target.closest("button[data-inc]");if(b)incAdminDetalle(b.dataset.inc);});

}

function incAdminDetener(){

  ++incAdmin.version;incAdmin.unsubscribe?.();incAdmin.unsubscribe=null;incAdmin.uid="";incAdmin.items=[];incAdmin.listo=false;incAdmin.error="";incAdmin.autoVistas.clear();incAdminRender();

}

function incAdminEscuchar(uid){

  incAdminDetener();if(!firebaseReady||!uid)return;

  incAdminInstalar();incAdmin.uid=uid;const version=incAdmin.version;

  incAdmin.unsubscribe=firestoreOnSnapshot(firestoreCollection(db,"incidencias"),{includeMetadataChanges:true},snap=>{

    if(version!==incAdmin.version)return;

    incAdmin.listo=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;

    incAdmin.items=snap.docs.map(d=>({...d.data(),id:d.id}));incAdmin.error="";incAdminRender();

  },e=>{if(version!==incAdmin.version)return;incAdmin.listo=false;incAdmin.error="No se pudo consultar incidencias. Verifica que estén publicadas las nuevas reglas.";console.warn("Incidencias",e);incAdminRender();});

}

function incAdminRender(){

  const lista=incEl("incLista");if(!lista)return;

  const datos=incAdmin.items;const activa=i=>!["Resuelta","Cerrada"].includes(i.estado);

  const kpis=[["Abiertas",datos.filter(i=>i.estado==="Abierta").length],["En seguimiento",datos.filter(i=>["En investigación","Pendiente de respuesta"].includes(i.estado)).length],["Resueltas / cerradas",datos.filter(i=>!activa(i)).length],["Urgentes",datos.filter(i=>activa(i)&&i.prioridad==="Urgente").length]];

  incEl("incKpis").innerHTML=kpis.map(([t,n])=>`<div class="inc-card"><p>${t}</p><h3>${incAdmin.listo?n:"—"}</h3></div>`).join("");

  incEl("incNueva").disabled=!incAdmin.listo;

  const nav=document.querySelector('.navItem[data-section="incidencias"]');

  if(nav){let badge=nav.querySelector("#incBadge");if(!badge){badge=document.createElement("em");badge.id="incBadge";nav.append(badge);}const n=datos.filter(activa).length;badge.textContent=n;badge.hidden=!incAdmin.listo||n===0;}

  if(!incAdmin.listo){lista.replaceChildren();incEl("incMensaje").textContent=incAdmin.error||"Consultando incidencias en Firebase...";return;}

  const buscar=incEl("incBuscar").value.trim().toLowerCase(),estado=incEl("incEstado").value,prioridad=incEl("incPrioridad").value;

  const visibles=datos.filter(i=>(!estado||i.estado===estado)&&(!prioridad||i.prioridad===prioridad)&&(!buscar||[i.folio,i.id,i.cliente,i.proveedor,i.categoria,i.titulo,i.area].some(x=>String(x||"").toLowerCase().includes(buscar)))).sort((a,b)=>incMilis(b.actualizadoEn)-incMilis(a.actualizadoEn));

  incEl("incMensaje").textContent=visibles.length?visibles.length+" incidencias encontradas.":"No hay incidencias para estos filtros.";

  const esc=escaparHtml;

  lista.innerHTML=visibles.map(i=>`<article class="inc-card"><div class="inc-fila"><div><b>${esc(i.titulo||i.categoria)}</b><p>${esc(i.folio||"Sin folio")} · ${esc(i.area||"General")} · ${esc(incFecha(i.creadoEn))}</p></div><b style="color:${["Alta","Urgente"].includes(i.prioridad)?"#ff9388":"#9fc4e6"}">${esc(i.prioridad)} · ${esc(i.estado)}</b></div><p>Cliente: ${esc(i.cliente||"No vinculado")} · Proveedor: ${esc(i.proveedor||"Sin asignar")}</p><p>Responsable: ${esc(i.responsable||"Sin asignar")}</p><button class="dateBtn" data-inc="${esc(i.id)}">Ver / dar seguimiento</button></article>`).join("");

}

function incReferencia(folio){

  const f=String(folio||"").trim().toLowerCase();

  if(!f)return null;

  const s=state.services.find(x=>[x.id,x.folio].some(v=>String(v||"").toLowerCase()===f));

  if(s)return {solicitudId:s.id,folio:s.folio,cliente:s.cliente||"",uidCliente:s.raw?.uidCliente||"",proveedor:s.proveedor||"",uidProveedor:s.uidProveedor||"",area:s.servicio||"General"};

  const c=mecAdmin.citas.find(x=>String(x.id).toLowerCase()===f);

  if(c){const ficha=state.clients.find(x=>x.id===c.uidCliente);return {solicitudId:c.id,folio:c.id,cliente:ficha?.name||"",uidCliente:c.uidCliente||"",proveedor:"",uidProveedor:"",area:"Mecánica"};}

  return null;

}

function incAdminNueva(){

  if(!firebaseReady||!incAdmin.listo)return;

  openModal("Nueva incidencia",`<form id="incNuevaForm" class="inc-form">

    <label>Folio de servicio o ID de cita (opcional)<input id="incFolioNuevo" maxlength="120" placeholder="ASC-..."></label>

    <p id="incVinculoNuevo">Puedes registrar un caso sin folio.</p>

    <label>Área<select id="incAreaNuevo">${incOpciones(["General","Auxilio Vial","Ajustador","Abogado","Grúa","Mecánica","Pagos","Membresías","Plataforma"])}</select></label>

    <label>Categoría<select id="incCategoriaNuevo">${incOpciones(INC_CATEGORIAS)}</select></label>

    <label>Prioridad<select id="incPrioridadNuevo">${incOpciones(INC_PRIORIDADES,"Media")}</select></label>

    <label>Cliente (si no hay servicio vinculado)<input id="incClienteNuevo" maxlength="200"></label>

    <label>Descripción<textarea id="incDescripcionNuevo" maxlength="2000" rows="4" required></textarea></label>

    <label>Responsable<input id="incResponsableNuevo" maxlength="100"></label>

    <label>Enlaces de evidencias (uno por línea, opcional)<textarea id="incEvidenciaNuevo" rows="3" maxlength="7500"></textarea></label>

    <button class="primaryBtn" type="submit" id="incCrearBtn">Guardar incidencia</button>

  </form>`);

  const input=incEl("incFolioNuevo");input.addEventListener("input",()=>{const r=incReferencia(input.value);incEl("incVinculoNuevo").textContent=r?"Vinculado: "+r.cliente+" · "+r.proveedor+" · "+r.area:"Sin vínculo automático. Verifica el folio o déjalo vacío."});

  incEl("incNuevaForm").addEventListener("submit",incAdminCrear);

}

async function incAdminCrear(e){

  e.preventDefault();if(!firebaseReady||!incAdmin.listo||incAdmin.guardando)return;

  const btn=incEl("incCrearBtn");const referencia=incTexto(incEl("incFolioNuevo").value,120);

  const r=incReferencia(referencia);

  if(referencia&&!r){alert("No se encontró el folio o ID. Corrígelo o déjalo vacío para un caso independiente.");return;}

  const categoria=incEl("incCategoriaNuevo").value,prioridad=incEl("incPrioridadNuevo").value,descripcion=incTexto(incEl("incDescripcionNuevo").value,2000);

  if(!descripcion||!INC_CATEGORIAS.includes(categoria)||!INC_PRIORIDADES.includes(prioridad))return;

  let evidencias;try{evidencias=incEvidencias(incEl("incEvidenciaNuevo").value);}catch(e){alert(e.message);return;}

  const datos={titulo:categoria,categoria,prioridad,descripcion,estado:"Abierta",area:r?.area||incEl("incAreaNuevo").value,solicitudId:r?.solicitudId||"",folio:r?.folio||"",uidCliente:r?.uidCliente||"",cliente:r?.cliente||incTexto(incEl("incClienteNuevo").value,200),uidProveedor:r?.uidProveedor||"",proveedor:r?.proveedor||"",responsable:incTexto(incEl("incResponsableNuevo").value,100),evidencias,origen:"manual",creadoPor:incAdmin.uid,creadoEn:firestoreServerTimestamp(),actualizadoEn:firestoreServerTimestamp()};

  incAdmin.guardando=true;btn.disabled=true;

  try{

    const ref=firestoreDoc(firestoreCollection(db,"incidencias"));

    const lote=firestoreWriteBatch(db);lote.set(ref,datos);

    lote.set(firestoreDoc(firestoreCollection(db,"incidencias",ref.id,"seguimiento")),{estado:"Abierta",nota:"Incidencia registrada por cabina.",autor:incAdmin.uid,fecha:firestoreServerTimestamp()});

    await lote.commit();closeModal();alert("Incidencia registrada.");

  }catch(e){console.error(e);alert("No se pudo registrar: "+e.message);}finally{incAdmin.guardando=false;btn.disabled=false;}

}

async function incAdminDetalle(id){

  if(!firebaseReady||!incAdmin.listo)return;

  const i=incAdmin.items.find(x=>x.id===id);if(!i)return;

  const esc=escaparHtml;

  const evidencia=(i.evidencias||[]).filter(incValidaUrl).map((url,n)=>`<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer" style="color:#80c4ff">Evidencia ${n+1}</a></li>`).join("");

  openModal("Incidencia · "+(i.folio||i.id.slice(0,8)),`<p><b>${esc(i.titulo)}</b> · ${esc(i.area)}</p><p>Cliente: ${esc(i.cliente||"Sin vincular")} · Proveedor: ${esc(i.proveedor||"No asignado")}</p>

    <p style="white-space:pre-wrap">${esc(i.descripcion)}</p>${evidencia?"<ul>"+evidencia+"</ul>":""}

    <h3>Historial</h3><div id="incHistorial" style="max-height:180px;overflow:auto">Cargando...</div>

    <form id="incEditarForm" class="inc-form">

      <label>Estado<select id="incEditarEstado">${incOpciones(INC_ESTADOS,i.estado)}</select></label>

      <label>Prioridad<select id="incEditarPrioridad">${incOpciones(INC_PRIORIDADES,i.prioridad)}</select></label>

      <label>Responsable<input id="incEditarResponsable" maxlength="100" value="${esc(i.responsable)}"></label>

      <label>Nota interna / solución<textarea id="incEditarNota" rows="3" maxlength="2000" required></textarea></label>

      <label>Agregar enlaces de evidencias<textarea id="incEditarEvidencia" rows="2" maxlength="7500"></textarea></label>

      ${i.uidCliente?`<label>Mensaje para notificar al cliente (opcional, no se envía la nota interna)<textarea id="incEditarMensajeCliente" rows="2" maxlength="1000"></textarea></label>`:""}

      <button class="primaryBtn" type="submit" id="incGuardarBtn">Guardar seguimiento</button>

    </form>`);

  const form=incEl("incEditarForm");

  form.addEventListener("submit",e=>incAdminActualizar(e,id,i));

  const historial=incEl("incHistorial");

  try{const snap=await firestoreGetDocs(firestoreCollection(db,"incidencias",id,"seguimiento"));if(!historial.isConnected)return;historial.innerHTML=snap.docs.map(d=>d.data()).sort((a,b)=>incMilis(b.fecha)-incMilis(a.fecha)).map(h=>`<p style="border-bottom:1px solid #34465b;padding:7px 0"><b>${esc(h.estado)} · ${esc(incFecha(h.fecha))}</b><br>${esc(h.nota)}</p>`).join("")||"Sin notas.";}catch(e){if(historial.isConnected)historial.textContent="No fue posible consultar historial.";}

}

async function incAdminActualizar(e,id,anterior){

  e.preventDefault();if(!firebaseReady||!incAdmin.listo||incAdmin.guardando)return;

  const btn=incEl("incGuardarBtn"),estado=incEl("incEditarEstado").value,prioridad=incEl("incEditarPrioridad").value;

  const nota=incTexto(incEl("incEditarNota").value,2000),responsable=incTexto(incEl("incEditarResponsable").value,100),mensaje=incTexto(incEl("incEditarMensajeCliente")?.value,1000);

  if(!nota||!INC_ESTADOS.includes(estado)||!INC_PRIORIDADES.includes(prioridad))return;

  let nuevos;try{nuevos=incEvidencias(incEl("incEditarEvidencia").value);}catch(e){alert(e.message);return;}

  incAdmin.guardando=true;btn.disabled=true;

  try{

    const ref=firestoreDoc(db,"incidencias",id);

    const histRef=firestoreDoc(firestoreCollection(db,"incidencias",id,"seguimiento"));

    const notRef=firestoreDoc(firestoreCollection(db,"notificaciones"));

    await firestoreRunTransaction(db,async tx=>{

      const snap=await tx.get(ref);if(!snap.exists())throw new Error("La incidencia ya no existe.");

      const d=snap.data();if(incMilis(d.actualizadoEn)!==incMilis(anterior.actualizadoEn))throw new Error("Otro administrador actualizó el caso. Vuelve a abrirlo.");

      const evidencias=[...new Set([...(d.evidencias||[]),...nuevos])];if(evidencias.length>20)throw new Error("Máximo 20 evidencias por caso.");

      tx.update(ref,{estado,prioridad,responsable,evidencias,actualizadoEn:firestoreServerTimestamp(),...(estado==="Resuelta"||estado==="Cerrada"?{solucion:nota}: {})});

      tx.set(histRef,{estado,nota,autor:incAdmin.uid,fecha:firestoreServerTimestamp()});

      if(mensaje&&d.uidCliente)tx.set(notRef,{uidUsuario:d.uidCliente,tipo:"incidencia",titulo:"Actualización de incidencia AS CLICK",mensaje,folio:d.folio||"",incidenciaId:id,leida:false,fechaCreacion:firestoreServerTimestamp()});

    });

    closeModal();alert(mensaje?"Seguimiento guardado y aviso registrado en la cuenta del cliente.":"Seguimiento guardado.");

  }catch(e){console.error(e);alert("No se pudo guardar: "+e.message);}finally{incAdmin.guardando=false;btn.disabled=false;}

}

// Conciliación al recibir las evaluaciones existentes: id fijo evita tickets duplicados.

async function incAdminCalificaciones(evaluaciones){

  if(!firebaseReady||!incAdmin.uid)return;

  const version=incAdmin.version,autor=incAdmin.uid;

  for(const e of evaluaciones){

    if(version!==incAdmin.version||!firebaseReady)return;

    if(![1,2].includes(Number(e.estrellas))||!e.solicitudId)continue;

    const id="cal_"+e.solicitudId;

    if(incAdmin.autoVistas.has(id)||incAdmin.procesando.has(id))continue;

    incAdmin.procesando.add(id);

    try{

      const ref=firestoreDoc(db,"incidencias",id);

      const h=firestoreDoc(db,"incidencias",id,"seguimiento","creacion");

      const s=state.services.find(x=>x.id===e.solicitudId);

      await firestoreRunTransaction(db,async tx=>{

        const snap=await tx.get(ref);if(snap.exists())return;

        const nota="Calificación de "+e.estrellas+" estrella(s). "+incTexto(e.comentario,1800);

        tx.set(ref,{titulo:"Calificación baja",categoria:"Calificación baja",prioridad:Number(e.estrellas)===1?"Alta":"Media",estado:"Abierta",descripcion:nota,area:incTexto(e.tipo)||"General",solicitudId:e.solicitudId,folio:incTexto(e.folio),uidCliente:s?.raw?.uidCliente||"",cliente:incTexto(e.cliente),uidProveedor:incTexto(e.uidProveedor),proveedor:incTexto(e.proveedor),responsable:"",evidencias:[],origen:"calificacion",estrellas:Number(e.estrellas),creadoPor:autor,creadoEn:firestoreServerTimestamp(),actualizadoEn:firestoreServerTimestamp()});

        tx.set(h,{estado:"Abierta",nota:"Incidencia generada por calificación baja.",autor,fecha:firestoreServerTimestamp()});

      });

      if(version===incAdmin.version)incAdmin.autoVistas.add(id);

    }catch(e){console.warn("No se pudo registrar incidencia automática:",e);}

    finally{incAdmin.procesando.delete(id);}

  }

}

incAdminInstalar();

/* FIN INCIDENCIAS ADMIN */

