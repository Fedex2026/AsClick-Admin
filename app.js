/*

 Cambia estos dos números por los reales.

  Formato:

 52 + lada + número

  Sin espacios, guiones ni signo +

 */

const TELEFONO_CABINA = "525519750497";

const PRECIO_MEMBRESIA_AS_CLICK = 1000;

const PRECIOS_SERVICIOS_AS_CLICK = {

  miembro: { ajustador: 500, abogado: 900, "auxilio vial": 190 },

  publico: { ajustador: 1800, abogado: 2400, "auxilio vial": 380 }

};

function obtenerCostoServicioCliente(servicio) {

  const tipo = String(servicio || "").trim().toLowerCase().normalize("NFD")

    .replace(/[\u0300-\u036f]/g, "").replace(/_/g, " ");

  if (tipo === "grua") return null;

  const esMiembro = perfilActual?.tieneMembresia === true && perfilActual?.estadoMembresia === "activa";

  return (esMiembro ? PRECIOS_SERVICIOS_AS_CLICK.miembro : PRECIOS_SERVICIOS_AS_CLICK.publico)[tipo] ?? null;

}

function formatearCostoServicioCliente(servicio) {

  const costo = obtenerCostoServicioCliente(servicio);

  return costo == null ? "A cotizar" : `$${Number(costo).toLocaleString("es-MX")} MXN`;

}

function actualizarPreciosServiciosCliente() {

  const precios = { precioServicioAjustador:"Ajustador", precioServicioAbogado:"Abogado", precioServicioAuxilio:"Auxilio vial", precioServicioGrua:"Grúa" };

  Object.entries(precios).forEach(([id, servicio]) => { const el=document.getElementById(id); if(el) el.textContent=formatearCostoServicioCliente(servicio); });

  const membresia=document.getElementById("precioMembresiaAsClick");

  if(membresia) membresia.textContent=`$${PRECIO_MEMBRESIA_AS_CLICK.toLocaleString("es-MX")} MXN`;

}

const TELEFONO_EMERGENCIAS = "525585373051";

const TELEFONO_ASESOR = "525519750497";

 /* =========================================

  VARIABLES

========================================= */

let seccionActual = "inicio";

let usuarioActual = null;

let historialServicios = [];

let vehiculosUsuario = [];

let notificacionesActuales = [];

let cancelarEscuchaNotificaciones = null;

let perfilActual = {

  nombre: "Usuario",

  telefono: "",

  correo: "",

  tipoCliente: "particular",

  tieneMembresia: false,

  numeroMiembro: "",

  estadoMembresia: "sin_membresia",

  tipoMembresia: "",

  vigencia: "",

  tarifa: "publico_general",

  puedeUsarAlertas: false,

  afiliaciones: {},

  afiliacionGremial: "ninguna",

  numeroEstampaMontec: "",

  numeroEstampaAcme: "",

  marca: "",

  subMarca: "",

  color: "",

  placas: "",

  serie: ""

};

/* =========================================

   PROTEGER EL DASHBOARD

========================================= */

let auth = null;

let db = null;

let firebaseSignOut = null;

let firestoreDoc = null;

let firestoreGetDoc = null;

let firestoreSetDoc = null;

let firestoreCollection = null;

let firestoreQuery = null;

let firestoreWhere = null;

let firestoreGetDocs = null;

let firestoreAddDoc = null;

let firestoreServerTimestamp = null;

let firestoreOnSnapshot = null;

let firestoreUpdateDoc = null;

let firestoreDeleteDoc = null;

let firestoreRunTransaction = null;

let cancelarEscuchaCotizacionesGrua = null;

let solicitudCotizacionGruaActual = null;

// Solo para el flujo de Grúa: conserva la ubicación GPS actual mientras se cotiza.

let ubicacionGruaActual = "";

let ubicacionGruaObteniendo = false;

// Solo para Destino de Grúa: dirección seleccionada y coordenadas GPS.

let destinoGruaSeleccionado = { direccion: "", latitud: null, longitud: null };

let temporizadorAutocompleteDestinoGrua = null;

let controladorAutocompleteDestinoGrua = null;

async function iniciarFirebase() {

  try {

    const firebaseConfigModule = await import("./firebase-config.js");

    const authModule = await import(

      "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js"

    );

    const firestoreModule = await import(

      "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js"

    );

    auth = firebaseConfigModule.auth;

    db = firebaseConfigModule.db;

    firebaseSignOut = authModule.signOut;

    firestoreDoc = firestoreModule.doc;

    firestoreGetDoc = firestoreModule.getDoc;

    firestoreSetDoc = firestoreModule.setDoc;

    firestoreCollection = firestoreModule.collection;

    firestoreQuery = firestoreModule.query;

    firestoreWhere = firestoreModule.where;

    firestoreGetDocs = firestoreModule.getDocs;

    firestoreAddDoc = firestoreModule.addDoc;

    firestoreServerTimestamp = firestoreModule.serverTimestamp;

    firestoreOnSnapshot = firestoreModule.onSnapshot;

    firestoreUpdateDoc = firestoreModule.updateDoc;

    firestoreDeleteDoc = firestoreModule.deleteDoc;

    firestoreRunTransaction = firestoreModule.runTransaction;

    authModule.onAuthStateChanged(auth, async user => {

      if (!user) {

        window.location.replace("./login.html");

        return;

      }

      usuarioActual = user;

      try {

        await cargarDatosUsuario(user);

        await cargarHistorialServicios();

        await cargarVehiculos();

        iniciarEscuchaNotificaciones(user.uid);

        if (seccionActual === "mecanica") inicializarMecanicaCliente();

      } catch (error) {

        console.error("Error al cargar los datos del usuario:", error);

        cargarDatosBasicos(user);

        mostrarModal(

          "⚠",

          "No fue posible cargar tu perfil",

          "Tu sesión está activa, pero no pudimos cargar todos tus datos. Revisa tu conexión e inténtalo nuevamente."

        );

      }

    });

  } catch (error) {

    console.error("No fue posible iniciar Firebase:", error);

    mostrarModal(

      "⚠",

      "Problema de conexión",

      "La interfaz está disponible, pero Firebase no pudo iniciar. Revisa la conexión o la configuración."

    );

  }

}

/* =========================================

   CARGAR PERFIL DESDE FIRESTORE

========================================= */

async function cargarDatosUsuario(user) {

  const referenciaUsuario = firestoreDoc(db, "usuarios", user.uid);

  const documentoUsuario = await firestoreGetDoc(referenciaUsuario);

  if (!documentoUsuario.exists()) {

    throw new Error("No existe el perfil registrado del cliente.");

  }

  const datosUsuario = documentoUsuario.data();

  // El administrador es la única autoridad para activar la membresía.

  // El dashboard lee el perfil sin consultar listados ni reescribir permisos.

  const estado = String(datosUsuario.estadoMembresia || "sin_membresia").trim().toLowerCase();

  const activa = datosUsuario.tieneMembresia === true && estado === "activa";

  perfilActual = construirPerfilDashboard(user, {

    ...datosUsuario,

    estadoMembresia: ["asignada", "asignado", "disponible"].includes(estado) ? "pendiente_activacion" : estado,

    tarifa: activa ? "preferencial" : "publico_general"

  });

  perfilActual.puedeUsarAlertas = activa && datosUsuario.puedeUsarAlertas === true;

  actualizarDatosPantalla(perfilActual);

}

async function buscarMembresiaVinculada(user, datosUsuario) {

  const numero =

    datosUsuario.numeroMiembro ||

    datosUsuario.numeroMembresia ||

    datosUsuario.numeroSocio ||

    "";

  if (numero) {

    const directa = await firestoreGetDoc(

      firestoreDoc(db, "membresias", numero)

    );

    if (directa.exists()) {

      return {

        id: directa.id,

        ...directa.data()

      };

    }

  }

  const criterios = [

    ["uidUsuario", user.uid],

    ["correo", String(user.email || "").trim().toLowerCase()]

  ];

  for (const [campo, valor] of criterios) {

    if (!valor) continue;

    const consulta = firestoreQuery(

      firestoreCollection(db, "membresias"),

      firestoreWhere(campo, "==", valor)

    );

    const resultado = await firestoreGetDocs(consulta);

    if (!resultado.empty) {

      const documento = resultado.docs[0];

      return {

        id: documento.id,

        ...documento.data()

      };

    }

  }

  return null;

}

function combinarUsuarioYMembresia(user, usuario = {}, membresia = null) {

  const datosMembresia = membresia || {};

  const numeroMiembro =

    usuario.numeroMiembro ||

    usuario.numeroMembresia ||

    usuario.numeroSocio ||

    datosMembresia.numeroMembresia ||

    datosMembresia.numeroMiembro ||

    datosMembresia.id ||

    "";

  const estadoMembresia = normalizarEstado(

    datosMembresia.estadoMembresia ||

    usuario.estadoMembresia ||

    datosMembresia.estado ||

    usuario.estado ||

    (numeroMiembro ? "activa" : "sin_membresia")

  );

  const tieneMembresia = Boolean(numeroMiembro) &&

    !["cancelada", "vencida", "sin_membresia"].includes(estadoMembresia);

  const vehiculoUsuario = usuario.vehiculoPrincipal || {};

  return {

    ...usuario,

    nombre:

      usuario.nombre ||

      datosMembresia.nombreRegistro ||

      user.displayName ||

      obtenerNombreCorreo(user.email) ||

      "Usuario",

    telefono:

      usuario.telefono ||

      datosMembresia.telefonoRegistro ||

      "",

    correo:

      usuario.correo ||

      datosMembresia.correo ||

      user.email ||

      "",

    tipoCliente:

      usuario.tipoCliente ||

      datosMembresia.tipoCliente ||

      "particular",

    tieneMembresia,

    numeroMiembro: tieneMembresia ? numeroMiembro : "",

    estadoMembresia: tieneMembresia ? estadoMembresia : "sin_membresia",

    tipoMembresia:

      datosMembresia.tipoMembresia ||

      datosMembresia.plan ||

      usuario.tipoMembresia ||

      (tieneMembresia ? usuario.tipoCliente || "particular" : ""),

    vigencia:

      datosMembresia.vigencia ||

      datosMembresia.finVigencia ||

      usuario.vigencia ||

      usuario.finVigencia ||

      "",

    tarifa: tieneMembresia ? "preferencial" : "publico_general",

    puedeUsarAlertas: tieneMembresia,

    marca:

      usuario.marca ||

      vehiculoUsuario.marca ||

      datosMembresia.marcaRegistro ||

      "",

    subMarca:

      usuario.subMarca ||

      usuario.submarca ||

      vehiculoUsuario.subMarca ||

      vehiculoUsuario.submarca ||

      datosMembresia.subMarcaRegistro ||

      "",

    color:

      usuario.color ||

      vehiculoUsuario.color ||

      datosMembresia.colorRegistro ||

      "",

    placas:

      usuario.placas ||

      vehiculoUsuario.placas ||

      datosMembresia.placasRegistro ||

      "",

    serie:

      usuario.serie ||

      vehiculoUsuario.serie ||

      datosMembresia.serieRegistro ||

      "",

    vehiculoPrincipal: {

      marca:

        usuario.marca ||

        vehiculoUsuario.marca ||

        datosMembresia.marcaRegistro ||

        "",

      subMarca:

        usuario.subMarca ||

        usuario.submarca ||

        vehiculoUsuario.subMarca ||

        vehiculoUsuario.submarca ||

        datosMembresia.subMarcaRegistro ||

        "",

      color:

        usuario.color ||

        vehiculoUsuario.color ||

        datosMembresia.colorRegistro ||

        "",

      placas:

        usuario.placas ||

        vehiculoUsuario.placas ||

        datosMembresia.placasRegistro ||

        "",

      serie:

        usuario.serie ||

        vehiculoUsuario.serie ||

        datosMembresia.serieRegistro ||

        ""

    }

  };

}

function construirPerfilDashboard(user, datos) {

  const vehiculo = datos.vehiculoPrincipal || {};

  return {

    nombre:

      datos.nombre ||

      user.displayName ||

      obtenerNombreCorreo(user.email) ||

      "Usuario",

    telefono: datos.telefono || "",

    correo: datos.correo || user.email || "",

    tipoCliente: datos.tipoCliente || "particular",

    tieneMembresia: datos.tieneMembresia === true,

    numeroMiembro:

      datos.numeroMiembro ||

      datos.numeroSocio ||

      datos.numeroMembresia ||

      "",

    estadoMembresia: normalizarEstado(

      datos.estadoMembresia ||

      (datos.tieneMembresia ? "activa" : "sin_membresia")

    ),

    tipoMembresia: datos.tipoMembresia || datos.plan || "",

    vigencia: formatearVigencia(

      datos.vigencia || datos.finVigencia || ""

    ),

    tarifa:

      datos.tarifa ||

      (datos.tieneMembresia ? "preferencial" : "publico_general"),

    puedeUsarAlertas:

      datos.tieneMembresia === true &&

      normalizarEstado(datos.estadoMembresia || "activa") === "activa",

    afiliaciones: datos.afiliaciones || {},

    afiliacionGremial: datos.afiliacionGremial || "ninguna",

    numeroEstampaMontec: datos.numeroEstampaMontec || "",

    numeroEstampaAcme: datos.numeroEstampaAcme || "",

    marca: datos.marca || vehiculo.marca || "",

    subMarca:

      datos.subMarca ||

      datos.submarca ||

      vehiculo.subMarca ||

      vehiculo.submarca ||

      "",

    color: datos.color || vehiculo.color || "",

    placas: datos.placas || vehiculo.placas || "",

    serie: datos.serie || vehiculo.serie || ""

  };

}

function cargarDatosBasicos(user) {

  perfilActual = {

    nombre:

      user.displayName ||

      obtenerNombreCorreo(user.email) ||

      "Usuario",

    telefono: "",

    correo: user.email || "",

    tipoCliente: "particular",

    tieneMembresia: false,

    numeroMiembro: "",

    estadoMembresia: "sin_membresia",

    tipoMembresia: "",

    vigencia: "",

    tarifa: "publico_general",

    puedeUsarAlertas: false,

    marca: "",

    subMarca: "",

    color: "",

    placas: "",

    serie: ""

  };

  actualizarDatosPantalla(perfilActual);

}

function obtenerNombreCorreo(correo) {

  if (!correo) return "";

  const nombre = correo.split("@")[0] || "";

  return nombre

    .replace(/[._-]/g, " ")

    .replace(/\b\w/g, letra =>

      letra.toUpperCase()

    );

}

function normalizarEstado(estado) {

  const valor = String(estado || "")

    .trim()

    .toLowerCase()

    .replace(/\s+/g, "_");

  const equivalencias = {

    activo: "activa",

    active: "activa",

    asignada: "activa",

    asignado: "activa",

    disponible: "activa",

    vigente: "activa",

    cancelado: "cancelada",

    vencido: "vencida"

  };

  return equivalencias[valor] || valor;

}

function formatearVigencia(valor) {

  if (!valor) return "";

  if (

    typeof valor === "object" &&

    typeof valor.toDate === "function"

  ) {

    return valor

      .toDate()

      .toLocaleDateString(

        "es-MX",

        {

          day: "2-digit",

          month: "long",

          year: "numeric"

        }

      );

  }

  const texto = String(valor).trim();

  if (!texto) return "";

  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {

    const fecha = new Date(texto);

    if (!Number.isNaN(fecha.getTime())) {

      return fecha.toLocaleDateString(

        "es-MX",

        {

          day: "2-digit",

          month: "long",

          year: "numeric"

        }

      );

    }

  }

  return texto;

}

/* =========================================

   ACTUALIZAR PANTALLA

========================================= */

function actualizarDatosPantalla(perfil) {

  actualizarPreciosServiciosCliente();

  actualizarAfiliacionesPantalla(perfil);

  const esMiembroActivo =

    perfil.tieneMembresia === true &&

    perfil.estadoMembresia === "activa";

  actualizarTexto(

    "nombreBienvenida",

    `Hola, ${perfil.nombre}`

  );

  actualizarTexto(

    "nombreUsuarioTop",

    perfil.nombre

  );

  actualizarTexto(

    "avatarUsuario",

    perfil.nombre

      .trim()

      .charAt(0)

      .toUpperCase() || "U"

  );

  actualizarTexto(

    "numeroMembresiaPrincipal",

    perfil.tieneMembresia

      ? (

          perfil.numeroMiembro ||

          "PENDIENTE"

        )

      : "SIN MEMBRESÍA"

  );

  actualizarTexto(

    "estadoMembresiaPrincipal",

    obtenerTextoEstado(perfil)

  );

  actualizarTexto(

    "vigenciaPrincipal",

    perfil.tieneMembresia

      ? (

          perfil.vigencia ||

          "Pendiente de asignar"

        )

      : "No aplica"

  );

  actualizarTexto(

    "planPrincipal",

    perfil.tieneMembresia

      ? (

          perfil.tipoMembresia ||

          obtenerTipoClienteTexto(

            perfil.tipoCliente

          )

        )

      : "Público general"

  );

  actualizarTexto(

    "membresiaInformacion",

    perfil.tieneMembresia

      ? (

          perfil.tipoMembresia ||

          "AS CLICK"

        )

      : "Sin membresía"

  );

  actualizarTexto(

    "numeroMembresiaInformacion",

    perfil.tieneMembresia

      ? (

          perfil.numeroMiembro ||

          "PENDIENTE"

        )

      : "No aplica"

  );

  actualizarTexto(

    "vigenciaInformacion",

    perfil.tieneMembresia

      ? (

          perfil.vigencia ||

          "Pendiente"

        )

      : "No aplica"

  );

  const badge =

    document.getElementById(

      "badgeMembresia"

    );

  if (badge) {

    if (esMiembroActivo) {

      badge.textContent =

        "✓ Membresía activa";

    } else if (perfil.tieneMembresia) {

      badge.textContent =

        "⚠ Membresía inactiva";

    } else {

      badge.textContent =

        "Cliente sin membresía";

    }

  }

  const estadoPrincipal =

    document.getElementById(

      "estadoMembresiaPrincipal"

    );

  if (estadoPrincipal) {

    estadoPrincipal.classList.toggle(

      "inactive",

      !esMiembroActivo

    );

  }

  actualizarVehiculoPantalla(perfil);

  actualizarPerfilPantalla(perfil);

  configurarAlertas(

    perfil.puedeUsarAlertas

  );

  const tituloMembresia =

    document.querySelector(

      ".membershipInfo h2"

    );

  if (tituloMembresia) {

    tituloMembresia.textContent =

      perfil.tieneMembresia

        ? "Información de tu membresía"

        : "Información de tu cuenta";

  }

  const beneficiosTexto =

    document.querySelector(

      "#seccion-beneficios .placeholderPage p"

    );

  if (beneficiosTexto) {

    beneficiosTexto.textContent =

      esMiembroActivo

        ? "Consulta los beneficios incluidos en tu membresía activa."

        : "Puedes solicitar servicios con tarifa de público general. Las alertas de robo y montachoques son exclusivas para miembros activos.";

  }

}

function actualizarAfiliacionesPantalla(perfil) {

  const contenedor = document.getElementById("affiliationLogos");

  const logoMontec = document.getElementById("logoMontec");

  const logoAcme = document.getElementById("logoAcme");

  if (!contenedor || !logoMontec || !logoAcme) return;

  const afiliaciones = perfil?.afiliaciones || {};

  const seleccion = String(perfil?.afiliacionGremial || "").trim().toLowerCase();

  const montecActivo =

    afiliaciones?.montec?.activo === true ||

    seleccion === "montec" ||

    seleccion === "ambos";

  const acmeActivo =

    afiliaciones?.acme?.activo === true ||

    seleccion === "acme" ||

    seleccion === "ambos";

  logoMontec.hidden = !montecActivo;

  logoAcme.hidden = !acmeActivo;

  contenedor.hidden = !(montecActivo || acmeActivo);

}

function actualizarTexto(id, texto) {

  const elemento =

    document.getElementById(id);

  if (elemento) {

    elemento.textContent = texto;

  }

}

function obtenerTextoEstado(perfil) {

  if (!perfil.tieneMembresia) {

    return "PÚBLICO GENERAL";

  }

  const textos = {

    activa: "ACTIVA",

    asignada: "ACTIVA",

    disponible: "ACTIVA",

    pendiente: "PENDIENTE",

    pendiente_activacion: "PENDIENTE",

    vencida: "VENCIDA",

    cancelada: "CANCELADA"

  };

  return (

    textos[perfil.estadoMembresia] ||

    perfil.estadoMembresia

      .replace(/_/g, " ")

      .toUpperCase()

  );

}

function obtenerTipoClienteTexto(tipo) {

  return tipo === "servicio_publico"

    ? "Servicio público"

    : "Particular";

}

/* =========================================

   PERFIL

========================================= */

function actualizarPerfilPantalla(perfil) {

  const inicial =

    perfil.nombre?.trim().charAt(0).toUpperCase() || "U";

  const nombreVehiculo =

    [perfil.marca, perfil.subMarca]

      .filter(Boolean)

      .join(" ") || "Vehículo sin registrar";

  actualizarTexto("perfilAvatar", inicial);

  actualizarTexto("perfilNombreResumen", perfil.nombre || "Usuario");

  actualizarTexto("perfilCorreoResumen", perfil.correo || "Correo no registrado");

  actualizarTexto(

    "perfilEstadoMembresia",

    perfil.tieneMembresia

      ? `Membresía ${obtenerTextoEstado(perfil).toLowerCase()}`

      : "Cliente registrado"

  );

  actualizarTexto(

    "perfilNumeroMembresia",

    perfil.tieneMembresia

      ? perfil.numeroMiembro || "Pendiente"

      : "No aplica"

  );

  actualizarTexto(

    "perfilVigencia",

    perfil.tieneMembresia

      ? perfil.vigencia || "Pendiente"

      : "No aplica"

  );

  actualizarTexto(

    "perfilTarifa",

    perfil.tieneMembresia && perfil.estadoMembresia === "activa"

      ? "Preferencial"

      : "Público general"

  );

  actualizarTexto("perfilNombre", perfil.nombre || "No registrado");

  actualizarTexto("perfilTelefono", perfil.telefono || "No registrado");

  actualizarTexto("perfilCorreo", perfil.correo || "No registrado");

  actualizarTexto(

    "perfilTipoCliente",

    obtenerTipoClienteTexto(perfil.tipoCliente)

  );

  actualizarTexto("perfilVehiculoNombre", nombreVehiculo);

  actualizarTexto(

    "perfilVehiculoPlacas",

    `Placas: ${perfil.placas || "Sin registrar"}`

  );

  actualizarTexto(

    "perfilVehiculoColor",

    `Color: ${perfil.color || "Sin registrar"}`

  );

  actualizarTexto(

    "perfilVehiculoSerie",

    `Serie: ${perfil.serie || "Sin registrar"}`

  );

}

/* =========================================

   VEHÍCULO

========================================= */

function actualizarVehiculoPantalla(perfil) {

  const nombreVehiculo =

    [

      perfil.marca,

      perfil.subMarca

    ]

      .filter(Boolean)

      .join(" ");

  const tituloVehiculo =

    nombreVehiculo ||

    "Vehículo sin registrar";

  const vehicleBody =

    document.querySelector(

      ".vehicleBody"

    );

  if (vehicleBody) {

    const titulo =

      vehicleBody.querySelector("b");

    const textos =

      vehicleBody.querySelectorAll(

        "span"

      );

    if (titulo) {

      titulo.textContent =

        tituloVehiculo;

    }

    if (textos[0]) {

      textos[0].textContent =

        `Placas: ${

          perfil.placas ||

          "Sin registrar"

        }`;

    }

    if (textos[1]) {

      textos[1].textContent =

        `Color: ${

          perfil.color ||

          "Sin registrar"

        }`;

    }

  }

  const vehicleFullCard =

    document.querySelector(

      ".vehicleFullCard"

    );

  if (vehicleFullCard) {

    const titulo =

      vehicleFullCard.querySelector(

        "h3"

      );

    const parrafos =

      vehicleFullCard.querySelectorAll(

        "p"

      );

    const etiqueta =

      vehicleFullCard.querySelector(

        "span"

      );

    if (titulo) {

      titulo.textContent =

        tituloVehiculo;

    }

    if (parrafos[0]) {

      parrafos[0].textContent =

        `Placas: ${

          perfil.placas ||

          "Sin registrar"

        }`;

    }

    if (parrafos[1]) {

      parrafos[1].textContent =

        `Color: ${

          perfil.color ||

          "Sin registrar"

        }`;

    }

    if (etiqueta) {

      etiqueta.textContent =

        perfil.serie

          ? `Serie: ${perfil.serie}`

          : "Vehículo principal";

    }

  }

}

/* =========================================

   ALERTAS

========================================= */

function configurarAlertas(

  puedeUsarlas

) {

  const seccionAlertas =

    document.querySelector(

      ".emergencySection"

    );

  if (!seccionAlertas) return;

  seccionAlertas.style.display =

    puedeUsarlas

      ? ""

      : "none";

}

/* =========================================

   CAMBIAR SECCIÓN

========================================= */

function cambiarSeccion(

  seccion,

  boton = null

) {

  seccionActual = seccion;

  if (seccion === "mecanica") inicializarMecanicaCliente();

  else if (mecanicaCliente.iniciado) cerrarEscuchasMecanicaCliente();

  if (seccion === "historial") {

    cargarHistorialServicios();

  }

  if (seccion === "vehiculos") {

    cargarVehiculos();

  }

  document

    .querySelectorAll(".pageSection")

    .forEach(section => {

      section.classList.remove("active");

    });

  const seccionDestino =

    document.getElementById(

      `seccion-${seccion}`

    );

  if (seccionDestino) {

    seccionDestino.classList.add("active");

  }

  document

    .querySelectorAll(".navItem")

    .forEach(item => {

      item.classList.remove("active");

      if (

        item.dataset.section === seccion

      ) {

        item.classList.add("active");

      }

    });

  document

    .querySelectorAll(

      ".mobileBottomNav button"

    )

    .forEach(item => {

      item.classList.remove("active");

    });

  if (

    boton &&

    boton.closest(".mobileBottomNav")

  ) {

    boton.classList.add("active");

  } else {

    const mobileButton =

      Array.from(

        document.querySelectorAll(

          ".mobileBottomNav button"

        )

      ).find(item =>

        item

          .getAttribute("onclick")

          ?.includes(`'${seccion}'`)

      );

    mobileButton?.classList.add("active");

  }

  document

    .querySelectorAll(

      ".topNavigation button"

    )

    .forEach(item => {

      item.classList.remove("active");

    });

  const topButton =

    Array.from(

      document.querySelectorAll(

        ".topNavigation button"

      )

    ).find(item =>

      item

        .getAttribute("onclick")

        ?.includes(`'${seccion}'`)

    );

  topButton?.classList.add("active");

  cerrarMenuMovil();

  window.scrollTo({

    top: 0,

    behavior: "smooth"

  });

}

/* =========================================

   MENÚ MÓVIL

========================================= */

function abrirMenuMovil() {

  document

    .getElementById("sidebar")

    ?.classList.add("mobileOpen");

  document

    .getElementById("menuOverlay")

    ?.classList.add("active");

}

function cerrarMenuMovil() {

  document

    .getElementById("sidebar")

    ?.classList.remove("mobileOpen");

  document

    .getElementById("menuOverlay")

    ?.classList.remove("active");

}

/* =========================================

   COTIZACIÓN DE GRÚA

========================================= */

function prepararUbicacionActualGrua() {

  const form = document.getElementById("gruaCotizacionForm");

  if (!form) return;

  let box = document.getElementById("gruaUbicacionActualBox");

  if (!box) {

    box = document.createElement("div");

    box.id = "gruaUbicacionActualBox";

    box.style.cssText = "margin:0 0 14px;padding:12px 14px;border:1px solid rgba(59,130,246,.35);border-radius:12px;background:rgba(15,23,42,.55);";

    box.innerHTML = `

 

      <div style="font-weight:800;margin-bottom:6px;">📍 Ubicación actual</div>

 

      <div id="gruaUbicacionActualTexto" style="font-size:13px;opacity:.85;margin-bottom:8px;">Obteniendo ubicación...</div>

 

      <button id="gruaActualizarUbicacionBtn" type="button" style="border:0;border-radius:9px;padding:8px 11px;font-weight:700;cursor:pointer;">Actualizar ubicación</button>

 

    `;

    const destino = document.getElementById("gruaDestino");

    const destinoContenedor = destino?.closest(".formGroup, .gruaFormGroup, .field, label") || destino?.parentElement;

    if (destinoContenedor?.parentNode) {

      destinoContenedor.parentNode.insertBefore(box, destinoContenedor);

    } else {

      form.prepend(box);

    }

    document.getElementById("gruaActualizarUbicacionBtn")?.addEventListener("click", () => {

      actualizarUbicacionActualGrua(true);

    });

  }

  const destino = document.getElementById("gruaDestino");

  if (destino) {

    destino.placeholder = "Escribe nombre del lugar o dirección";

    destino.setAttribute("autocomplete", "off");

    configurarAutocompleteDestinoGrua();

  }

}

function configurarAutocompleteDestinoGrua() {

  const input = document.getElementById("gruaDestino");

  const lista = document.getElementById("gruaDestinoSugerencias");

  const botonGps = document.getElementById("gruaDestinoGpsBtn");

  if (!input || !lista) return;

  if (input.dataset.autocompleteGpsListo === "1") return;

  input.dataset.autocompleteGpsListo = "1";

  input.addEventListener("input", () => {

    destinoGruaSeleccionado = { direccion: "", latitud: null, longitud: null };

    clearTimeout(temporizadorAutocompleteDestinoGrua);

    const texto = input.value.trim();

    if (texto.length < 3) {

      lista.innerHTML = "";

      lista.hidden = true;

      return;

    }

    temporizadorAutocompleteDestinoGrua = setTimeout(() => {

      buscarSugerenciasDestinoGrua(texto);

    }, 350);

  });

  input.addEventListener("focus", () => {

    if (lista.children.length) lista.hidden = false;

  });

  document.addEventListener("click", event => {

    if (!event.target.closest("#gruaDestinoAutocomplete")) lista.hidden = true;

  });

  botonGps?.addEventListener("click", usarGpsComoDestinoGrua);

}

async function buscarSugerenciasDestinoGrua(texto) {

  const lista = document.getElementById("gruaDestinoSugerencias");

  if (!lista) return;

  if (controladorAutocompleteDestinoGrua) controladorAutocompleteDestinoGrua.abort();

  controladorAutocompleteDestinoGrua = new AbortController();

  try {

    let vista = "";

    const matchOrigen = String(ubicacionGruaActual || "").match(/[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);

    if (matchOrigen) {

      const lat = Number(matchOrigen[1]);

      const lon = Number(matchOrigen[2]);

      if (Number.isFinite(lat) && Number.isFinite(lon)) {

        vista = `&viewbox=${lon - 0.7},${lat + 0.7},${lon + 0.7},${lat - 0.7}&bounded=0`;

      }

    }

    const endpoint =

      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=mx&q=${encodeURIComponent(texto)}` +

      vista;

    const respuesta = await fetch(endpoint, {

      signal: controladorAutocompleteDestinoGrua.signal,

      headers: { "Accept": "application/json" }

    });

    if (!respuesta.ok) throw new Error("No fue posible consultar direcciones.");

    const resultados = await respuesta.json();

    lista.innerHTML = "";

    resultados.forEach(resultado => {

      const direccion = String(resultado.display_name || "").trim();

      const latitud = Number(resultado.lat);

      const longitud = Number(resultado.lon);

      if (!direccion || !Number.isFinite(latitud) || !Number.isFinite(longitud)) return;

      const opcion = document.createElement("button");

      opcion.type = "button";

      opcion.className = "gruaDestinoSugerencia";

      opcion.textContent = direccion;

      opcion.addEventListener("click", () => seleccionarDestinoGrua(direccion, latitud, longitud));

      lista.appendChild(opcion);

    });

    lista.hidden = lista.children.length === 0;

  } catch (error) {

    if (error?.name === "AbortError") return;

    console.warn("No fue posible autocompletar el destino de grúa:", error);

    lista.innerHTML = "";

    lista.hidden = true;

  }

}

function seleccionarDestinoGrua(direccion, latitud, longitud) {

  const input = document.getElementById("gruaDestino");

  const lista = document.getElementById("gruaDestinoSugerencias");

  destinoGruaSeleccionado = {

    direccion: String(direccion || "").trim(),

    latitud: Number(latitud),

    longitud: Number(longitud)

  };

  if (input) input.value = destinoGruaSeleccionado.direccion;

  if (lista) {

    lista.innerHTML = "";

    lista.hidden = true;

  }

}

async function usarGpsComoDestinoGrua() {

  const boton = document.getElementById("gruaDestinoGpsBtn");

  const errorBox = document.getElementById("gruaFormError");

  if (boton) boton.disabled = true;

  if (errorBox) errorBox.textContent = "";

  try {

    if (!navigator.geolocation) throw new Error("GPS no disponible.");

    const posicion = await new Promise((resolve, reject) => {

      navigator.geolocation.getCurrentPosition(resolve, reject, {

        enableHighAccuracy: true,

        timeout: 10000,

        maximumAge: 15000

      });

    });

    const latitud = posicion.coords.latitude;

    const longitud = posicion.coords.longitude;

    let direccion = `${latitud.toFixed(6)}, ${longitud.toFixed(6)}`;

    try {

      const endpoint =

        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitud)}&lon=${encodeURIComponent(longitud)}`;

      const respuesta = await fetch(endpoint, { headers: { "Accept": "application/json" } });

      if (respuesta.ok) {

        const datos = await respuesta.json();

        if (datos?.display_name) direccion = datos.display_name;

      }

    } catch (_) {}

    seleccionarDestinoGrua(direccion, latitud, longitud);

  } catch (error) {

    if (errorBox) errorBox.textContent = "No fue posible usar el GPS como destino. Revisa el permiso de ubicación.";

  } finally {

    if (boton) boton.disabled = false;

  }

}

async function actualizarUbicacionActualGrua(mostrarError = false) {

  if (ubicacionGruaObteniendo) return ubicacionGruaActual;

  ubicacionGruaObteniendo = true;

  const texto = document.getElementById("gruaUbicacionActualTexto");

  const boton = document.getElementById("gruaActualizarUbicacionBtn");

  if (texto) texto.textContent = "Obteniendo ubicación actual...";

  if (boton) boton.disabled = true;

  try {

    const ubicacion = await obtenerUbicacion();

    const esMapa = /^https?:\/\/maps\.google\.com\/\?q=-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?/i.test(String(ubicacion || ""));

    if (!esMapa) {

      ubicacionGruaActual = "";

      if (texto) texto.textContent = "No fue posible obtener tu ubicación. Activa la ubicación del navegador.";

      if (mostrarError) {

        const errorBox = document.getElementById("gruaFormError");

        if (errorBox) errorBox.textContent = "Para cotizar una grúa necesitamos tu ubicación actual.";

      }

      return "";

    }

    ubicacionGruaActual = ubicacion;

    if (texto) texto.textContent = "Ubicación actual lista ✓";

    return ubicacionGruaActual;

  } finally {

    ubicacionGruaObteniendo = false;

    if (boton) boton.disabled = false;

  }

}

function abrirCotizacionGrua() {

  if (!usuarioActual) {

    mostrarModal("⚠", "Sesión no disponible", "Inicia sesión nuevamente para cotizar una grúa.");

    return;

  }

  const overlay = document.getElementById("gruaCotizacionOverlay");

  const form = document.getElementById("gruaCotizacionForm");

  const vista = document.getElementById("gruaCotizacionesVista");

  const error = document.getElementById("gruaFormError");

  if (!overlay || !form || !vista) return;

  form.reset();

  destinoGruaSeleccionado = { direccion: "", latitud: null, longitud: null };

  const listaDestinoGrua = document.getElementById("gruaDestinoSugerencias");

  if (listaDestinoGrua) {

    listaDestinoGrua.innerHTML = "";

    listaDestinoGrua.hidden = true;

  }

  ubicacionGruaActual = "";

  prepararUbicacionActualGrua();

  actualizarUbicacionActualGrua(false);

  form.hidden = false;

  vista.hidden = true;

  if (error) error.textContent = "";

  actualizarFormularioGrua();

  overlay.classList.add("active");

  document.body.style.overflow = "hidden";

}

function cerrarCotizacionGrua() {

  document.getElementById("gruaCotizacionOverlay")?.classList.remove("active");

  document.body.style.overflow = "";

  if (cancelarEscuchaCotizacionesGrua) {

    cancelarEscuchaCotizacionesGrua();

    cancelarEscuchaCotizacionesGrua = null;

  }

}

function actualizarFormularioGrua() {

  const condicion = document.getElementById("gruaCondicion")?.value || "";

  const esCarga = document.getElementById("gruaEsCarga")?.value === "si";

  const estadoCarga = document.getElementById("gruaEstadoCarga")?.value || "";

  const liberacionField = document.getElementById("gruaLiberacionField");

  const liberacion = document.getElementById("gruaLiberacion");

  if (liberacionField) liberacionField.hidden = condicion !== "siniestro";

  if (liberacion) liberacion.required = condicion === "siniestro";

  const estadoCargaField = document.getElementById("gruaEstadoCargaField");

  const estadoCargaSelect = document.getElementById("gruaEstadoCarga");

  if (estadoCargaField) estadoCargaField.hidden = !esCarga;

  if (estadoCargaSelect) estadoCargaSelect.required = esCarga;

  const conCarga = esCarga && estadoCarga === "con_carga";

  const tipoCargaField = document.getElementById("gruaTipoCargaField");

  const pesoCargaField = document.getElementById("gruaPesoCargaField");

  const tipoCarga = document.getElementById("gruaTipoCarga");

  const pesoCarga = document.getElementById("gruaPesoCarga");

  if (tipoCargaField) tipoCargaField.hidden = !conCarga;

  if (pesoCargaField) pesoCargaField.hidden = !conCarga;

  if (tipoCarga) tipoCarga.required = conCarga;

  if (pesoCarga) pesoCarga.required = conCarga;

}

async function enviarSolicitudCotizacionGrua(event) {

  event?.preventDefault();

  if (!usuarioActual) return;

  const errorBox = document.getElementById("gruaFormError");

  const boton = document.getElementById("gruaEnviarCotizacionBtn");

  const categoria = document.getElementById("gruaCategoria")?.value || "";

  const condicion = document.getElementById("gruaCondicion")?.value || "";

  const liberacion = document.getElementById("gruaLiberacion")?.value || "";

  const esCarga = document.getElementById("gruaEsCarga")?.value || "";

  const estadoCarga = document.getElementById("gruaEstadoCarga")?.value || "";

  const tipoCarga = document.getElementById("gruaTipoCarga")?.value.trim() || "";

  const pesoCarga = document.getElementById("gruaPesoCarga")?.value.trim() || "";

  const destino = document.getElementById("gruaDestino")?.value.trim() || "";

  const comentarios = document.getElementById("gruaComentarios")?.value.trim() || "";

  if (!categoria || !condicion || !esCarga || !destino) {

    if (errorBox) errorBox.textContent = "Completa los datos obligatorios.";

    return;

  }

  if (condicion === "siniestro" && !liberacion) {

    if (errorBox) errorBox.textContent = "Indica si la unidad ya fue liberada.";

    return;

  }

  if (esCarga === "si" && !estadoCarga) {

    if (errorBox) errorBox.textContent = "Indica si la unidad de carga está vacía o con carga.";

    return;

  }

  if (esCarga === "si" && estadoCarga === "con_carga" && (!tipoCarga || !pesoCarga)) {

    if (errorBox) errorBox.textContent = "Indica qué carga lleva y su peso aproximado.";

    return;

  }

  const tipoBloqueoGrua = "grua";

  if (solicitudesServicioEnProceso.has(tipoBloqueoGrua)) {

    mostrarBloqueoSolicitudDuplicada("Grúa");

    return;

  }

  solicitudesServicioEnProceso.add(tipoBloqueoGrua);

  try {

    if (await existeSolicitudActivaMismoProveedor("Grúa")) {

      solicitudesServicioEnProceso.delete(tipoBloqueoGrua);

      mostrarBloqueoSolicitudDuplicada("Grúa");

      return;

    }

  } catch (error) {

    solicitudesServicioEnProceso.delete(tipoBloqueoGrua);

    console.error("No fue posible validar solicitudes activas de grúa:", error);

    if (errorBox) errorBox.textContent = "No fue posible validar tu solicitud. Inténtalo nuevamente.";

    return;

  }

  if (boton) boton.disabled = true;

  if (errorBox) errorBox.textContent = "";

  try {

    const ubicacion = ubicacionGruaActual || await actualizarUbicacionActualGrua(true);

    if (!ubicacion) {

      if (errorBox) errorBox.textContent = "Activa tu ubicación para solicitar la cotización de grúa.";

      return;

    }

    const resultado = await guardarSolicitudCotizacionGrua({

      categoria, condicion, liberacion, esCarga, estadoCarga,

      tipoCarga, pesoCarga, destino, comentarios, ubicacion,

      destinoLatitud: Number.isFinite(destinoGruaSeleccionado.latitud) ? destinoGruaSeleccionado.latitud : null,

      destinoLongitud: Number.isFinite(destinoGruaSeleccionado.longitud) ? destinoGruaSeleccionado.longitud : null

    });

    solicitudesServicioEnProceso.delete(tipoBloqueoGrua);

    if (!resultado?.solicitudId) throw new Error("No fue posible crear la solicitud de cotización.");

    solicitudCotizacionGruaActual = resultado.solicitudId;

    document.getElementById("gruaCotizacionForm").hidden = true;

    document.getElementById("gruaCotizacionesVista").hidden = false;

    document.getElementById("gruaCotizacionTitle").textContent = `Cotizaciones · ${resultado.folio}`;

    escucharCotizacionesGrua(resultado.solicitudId);

    await cargarHistorialServicios();

  } catch (error) {

    console.error("Error creando cotización de grúa:", error);

    if (errorBox) errorBox.textContent = error?.message || "No fue posible solicitar cotizaciones.";

  } finally {

    solicitudesServicioEnProceso.delete(tipoBloqueoGrua);

    if (boton) boton.disabled = false;

  }

}

async function guardarSolicitudCotizacionGrua(datosGrua) {

  const folio = generarFolioServicio();

  const ubicacionTexto = String(datosGrua.ubicacion || "");

  const match = ubicacionTexto.match(/[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);

  const latitud = match ? Number(match[1]) : null;

  const longitud = match ? Number(match[2]) : null;

  const tipoTarifa = perfilActual.tieneMembresia && perfilActual.estadoMembresia === "activa"

    ? "Tarifa preferencial de miembro" : "Tarifa de público general";

  const cliente = {

    nombre: perfilActual.nombre || "", telefono: perfilActual.telefono || "",

    correo: perfilActual.correo || "", tipoCliente: perfilActual.tipoCliente || "particular",

    tieneMembresia: perfilActual.tieneMembresia === true,

    numeroMiembro: perfilActual.numeroMiembro || "", estadoMembresia: perfilActual.estadoMembresia || "sin_membresia"

  };

  const vehiculo = {

    marca: perfilActual.marca || "", subMarca: perfilActual.subMarca || "",

    color: perfilActual.color || "", placas: perfilActual.placas || "", serie: perfilActual.serie || ""

  };

  const destinoTieneGps =

    Number.isFinite(datosGrua.destinoLatitud) &&

    Number.isFinite(datosGrua.destinoLongitud);

  const destinoMapsUrl = destinoTieneGps

    ? `https://maps.google.com/?q=${datosGrua.destinoLatitud},${datosGrua.destinoLongitud}`

    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(datosGrua.destino)}`;

  const destinoDatos = {

    direccion: datosGrua.destino,

    nombre: datosGrua.destino,

    latitud: destinoTieneGps ? datosGrua.destinoLatitud : null,

    longitud: destinoTieneGps ? datosGrua.destinoLongitud : null,

    enlaceGoogleMaps: destinoMapsUrl

  };

  const detalleGrua = {

    categoria: datosGrua.categoria,

    condicion: datosGrua.condicion,

    liberacion: datosGrua.condicion === "siniestro" ? datosGrua.liberacion : "no_aplica",

    esVehiculoCarga: datosGrua.esCarga === "si",

    estadoCarga: datosGrua.esCarga === "si" ? datosGrua.estadoCarga : "no_aplica",

    tipoCarga: datosGrua.tipoCarga || "",

    pesoCargaAproximado: datosGrua.pesoCarga || "",

    destino: datosGrua.destino,

    comentarios: datosGrua.comentarios || ""

  };

  // Generamos ambos IDs primero para guardar las referencias cruzadas desde la creación.

  // Así evitamos un update adicional que las reglas normales de servicios no permiten.

  const servicioRef = firestoreDoc(firestoreCollection(db, "servicios"));

  const solicitudRef = firestoreDoc(firestoreCollection(db, "solicitudes"));

  await firestoreSetDoc(servicioRef, {

    usuarioId: usuarioActual.uid, uid: usuarioActual.uid, folio,

    solicitudId: solicitudRef.id,

    servicio: "Grúa", tipoServicio: "grua", estado: "pendiente_cotizacion",

    tipoTarifa, ubicacion: ubicacionTexto,

    ubicacionDatos: { latitud, longitud, precision: null, enlaceGoogleMaps: ubicacionTexto },

    destino: datosGrua.destino, destinoDatos, cliente, vehiculo, grua: detalleGrua,

    creadoEn: firestoreServerTimestamp(), fechaCreacion: new Date().toISOString()

  });

  await firestoreSetDoc(solicitudRef, {

    usuarioId: usuarioActual.uid, uid: usuarioActual.uid, uidCliente: usuarioActual.uid,

    servicioId: servicioRef.id, folio, estado: "pendiente_cotizacion", tipoTarifa,

    servicio: { nombre: "Grúa", tipo: "grua" }, tipoServicio: "grua",

    cliente, vehiculo, grua: detalleGrua,

    ubicacion: { latitud, longitud, precision: null, enlaceGoogleMaps: ubicacionTexto },

    destino: datosGrua.destino,

    destinoDatos,

    asignacion: { uidProveedor: "", nombreProveedor: "", telefonoProveedor: "", fotoProveedor: "", tiempoEstimadoMinutos: null },

    cotizacionAutorizada: false, rechazadoPor: [], radioBusquedaKm: 70,

    creadoEn: firestoreServerTimestamp(), fechaCreacion: new Date().toISOString()

  });

  return { folio, solicitudId: solicitudRef.id, servicioId: servicioRef.id };

}

function escucharCotizacionesGrua(solicitudId) {

  if (cancelarEscuchaCotizacionesGrua) cancelarEscuchaCotizacionesGrua();

  const quotesRef = firestoreCollection(db, "solicitudes", solicitudId, "cotizaciones");

  cancelarEscuchaCotizacionesGrua = firestoreOnSnapshot(quotesRef, snapshot => {

    // Solo se muestran las primeras 3 cotizaciones recibidas.

    // Si llega 1 o 2, el cliente puede elegir inmediatamente sin esperar a completar 3.

    const obtenerTiempoCotizacion = cotizacion => {

      const fecha = cotizacion?.creadoEn;

      if (fecha && typeof fecha.toMillis === "function") return fecha.toMillis();

      if (fecha && typeof fecha.toDate === "function") return fecha.toDate().getTime();

      const alternativa = Date.parse(cotizacion?.fechaCreacion || cotizacion?.fechaCotizacion || "");

      return Number.isFinite(alternativa) ? alternativa : Number.MAX_SAFE_INTEGER;

    };

    const cotizaciones = snapshot.docs

      .map((docu, indice) => ({ id: docu.id, __ordenLlegada: indice, ...docu.data() }))

      .filter(c => c.estado !== "retirada")

      .sort((a, b) => {

        const diferencia = obtenerTiempoCotizacion(a) - obtenerTiempoCotizacion(b);

        return diferencia || a.__ordenLlegada - b.__ordenLlegada;

      })

      .slice(0, 3);

    renderizarCotizacionesGrua(solicitudId, cotizaciones);

  }, error => {

    console.error("Error leyendo cotizaciones:", error);

    document.getElementById("gruaCotizacionesLista").innerHTML = '<p class="gruaFormError">No fue posible cargar las cotizaciones.</p>';

  });

}

function renderizarCotizacionesGrua(solicitudId, cotizaciones) {

  const lista = document.getElementById("gruaCotizacionesLista");

  const waiting = document.getElementById("gruaWaitingBox");

  if (!lista) return;

  if (waiting) waiting.hidden = cotizaciones.length > 0;

  if (!cotizaciones.length) { lista.innerHTML = ""; return; }

  lista.innerHTML = cotizaciones.map(c => {

    const precio = Number(c.precio || 0).toLocaleString("es-MX", {style:"currency",currency:"MXN"});

    const nombre = c.nombreProveedor || "Proveedor de grúa";

    const eta = Number(c.tiempoEstimadoMinutos || 0);

    const tipoGrua = c.categoriaGrua || c.tipoGrua || "Grúa";

    return `

 

 

 

      <article class="gruaQuoteCard">

 

 

 

        <div class="gruaQuoteTop"><div><b>${escaparHtml(nombre)}</b></div><span class="gruaQuotePrice">${escaparHtml(precio)}</span></div>

 

 

 

        <div class="gruaQuoteMeta"><span>★ ${escaparHtml(String(c.calificacion ?? "5.0"))}</span>${eta ? `<span>ETA: ${eta} min</span>` : ""}<span>Tipo: ${escaparHtml(tipoGrua)}</span></div>

 

 

 

        ${c.observaciones ? `<p>${escaparHtml(c.observaciones)}</p>` : ""}

 

 

 

        <button type="button" onclick="autorizarCotizacionGrua('${escaparAtributo(solicitudId)}','${escaparAtributo(c.id)}')">Autorizar esta cotización</button>

 

 

 

      </article>`;

  }).join("");

}

async function abrirCotizacionesGruaExistentes(solicitudId, folio = "") {

  solicitudCotizacionGruaActual = solicitudId;

  const overlay = document.getElementById("gruaCotizacionOverlay");

  if (!overlay) return;

  document.getElementById("gruaCotizacionForm").hidden = true;

  document.getElementById("gruaCotizacionesVista").hidden = false;

  document.getElementById("gruaCotizacionTitle").textContent = folio ? `Cotizaciones · ${folio}` : "Cotizaciones de grúa";

  overlay.classList.add("active");

  document.body.style.overflow = "hidden";

  escucharCotizacionesGrua(solicitudId);

}

async function autorizarCotizacionGrua(solicitudId, proveedorUid) {

  if (!firestoreRunTransaction || !usuarioActual) return;

  if (!window.confirm("¿Autorizar esta cotización y asignar el servicio a este proveedor?")) return;

  let folioSeguimiento = "";

  try {

    await firestoreRunTransaction(db, async transaction => {

      const solicitudRef = firestoreDoc(db, "solicitudes", solicitudId);

      const cotizacionRef = firestoreDoc(db, "solicitudes", solicitudId, "cotizaciones", proveedorUid);

      const solicitudSnap = await transaction.get(solicitudRef);

      const cotizacionSnap = await transaction.get(cotizacionRef);

      if (!solicitudSnap.exists() || !cotizacionSnap.exists()) throw new Error("La cotización ya no está disponible.");

      const solicitud = solicitudSnap.data();

      const cotizacion = cotizacionSnap.data();

      folioSeguimiento = solicitud.folio || solicitudId;

      if (solicitud.uidCliente !== usuarioActual.uid && solicitud.usuarioId !== usuarioActual.uid) throw new Error("No puedes autorizar esta solicitud.");

      if (solicitud.estado !== "pendiente_cotizacion" && solicitud.estado !== "esperando_autorizacion_cliente") throw new Error("Este servicio ya fue asignado o cerrado.");

      const proveedorRef = firestoreDoc(db, "proveedores", proveedorUid);

      const proveedorSnap = await transaction.get(proveedorRef);

      if (!proveedorSnap.exists()) throw new Error("El proveedor ya no está disponible.");

      const proveedor = proveedorSnap.data();

      if (proveedor.activo !== true || proveedor.autorizado !== true || proveedor.disponible !== true || proveedor.servicioActualId) throw new Error("El proveedor ya no está disponible. Elige otra cotización.");

      const asignacion = {

        uidProveedor: proveedorUid,

        nombreProveedor: cotizacion.nombreProveedor || proveedor.nombre || proveedor.nombreCompleto || "Proveedor",

        telefonoProveedor: cotizacion.telefonoProveedor || proveedor.telefono || proveedor.celular || "",

        fotoProveedor: cotizacion.fotoProveedor || proveedor.fotoProveedor || proveedor.foto || proveedor.fotoURL || "",

        tipoProveedor: "grua",

        tiempoEstimadoMinutos: Number(cotizacion.tiempoEstimadoMinutos || 0) || null

      };

      transaction.update(solicitudRef, {

        estado: "asignado", asignacion, cotizacionAutorizada: true,

        precioAutorizado: Number(cotizacion.precio || 0), proveedorAsignadoUid: proveedorUid,

        fechaAutorizacionCotizacion: firestoreServerTimestamp(), actualizadoEn: firestoreServerTimestamp()

      });

      transaction.update(cotizacionRef, { estado: "autorizada", autorizada: true, fechaAutorizacion: firestoreServerTimestamp() });

      // El cliente no modifica el documento del proveedor.

      // El propio proveedor se marca ocupado al detectar el servicio asignado.

      if (solicitud.servicioId) {

        const servicioRef = firestoreDoc(db, "servicios", solicitud.servicioId);

        transaction.update(servicioRef, {

          estado: "asignado", asignacion, precioAutorizado: Number(cotizacion.precio || 0),

          proveedorAsignadoUid: proveedorUid, fechaAsignacion: firestoreServerTimestamp(), actualizadoEn: firestoreServerTimestamp()

        });

      }

    });

    cerrarCotizacionGrua();

    await cargarHistorialServicios();

    mostrarModal("✓", "Cotización autorizada", "El proveedor elegido quedó asignado. Abriendo el seguimiento del servicio...");

    if (folioSeguimiento) {

      setTimeout(() => {

        window.location.href = `./servicio-seguimiento.html?folio=${encodeURIComponent(folioSeguimiento)}`;

      }, 700);

    }

  } catch (error) {

    console.error("Error autorizando cotización:", error);

    window.alert(error?.message || "No fue posible autorizar la cotización.");

  }

}

// Bloqueo de solicitudes duplicadas por tipo de proveedor.

// No impide solicitar un servicio diferente al que ya está activo.

const solicitudesServicioEnProceso = new Set();

function normalizarTipoProveedorCliente(servicio) {

  const tipo = String(servicio || "")

    .trim()

    .toLowerCase()

    .normalize("NFD")

    .replace(/[\u0300-\u036f]/g, "")

    .replace(/_/g, " " );

  const equivalencias = {

    ajustador: "ajustador",

    abogado: "abogado",

    "auxilio vial": "auxilio_vial",

    grua: "grua"

  };

  return equivalencias[tipo] || tipo.replace(/\s+/g, "_");

}

async function existeSolicitudActivaMismoProveedor(servicio) {

  if (!usuarioActual || !db) return false;

  const tipoProveedor = normalizarTipoProveedorCliente(servicio);

  const consulta = firestoreQuery(

    firestoreCollection(db, "solicitudes"),

    firestoreWhere("uidCliente", "==", usuarioActual.uid)

  );

  const resultado = await firestoreGetDocs(consulta);

  const estadosCerrados = new Set([

    "finalizado", "finalizada", "cancelado", "cancelada"

  ]);

  return resultado.docs.some(documento => {

    const datos = documento.data() || {};

    const estado = String(datos.estado || "").trim().toLowerCase();

    const tipo = normalizarTipoProveedorCliente(

      datos.tipoServicio || datos.servicio?.tipo || datos.servicio?.nombre || ""

    );

    return tipo === tipoProveedor && !estadosCerrados.has(estado);

  });

}

function mostrarBloqueoSolicitudDuplicada(servicio) {

  mostrarModal(

    "⚠",

    "Servicio ya solicitado",

    `Ya tienes un servicio de ${servicio} activo. Debes finalizarlo o cancelarlo antes de solicitar otro del mismo tipo.`

  );

}

/* =========================================

   SOLICITAR SERVICIO

========================================= */

async function solicitarServicio(servicio, detalleServicio = "") {

  if (!usuarioActual) {

    mostrarModal(

      "⚠",

      "Sesión no disponible",

      "Inicia sesión nuevamente para solicitar el servicio."

    );

    return;

  }

  const tipoBloqueo = normalizarTipoProveedorCliente(servicio);

  if (solicitudesServicioEnProceso.has(tipoBloqueo)) {

    mostrarBloqueoSolicitudDuplicada(servicio);

    return;

  }

  solicitudesServicioEnProceso.add(tipoBloqueo);

  try {

    if (await existeSolicitudActivaMismoProveedor(servicio)) {

      solicitudesServicioEnProceso.delete(tipoBloqueo);

      mostrarBloqueoSolicitudDuplicada(servicio);

      return;

    }

  } catch (error) {

    solicitudesServicioEnProceso.delete(tipoBloqueo);

    console.error("No fue posible validar solicitudes activas:", error);

    mostrarModal("⚠", "No fue posible validar tu solicitud", "Inténtalo nuevamente.");

    return;

  }

  const tipoTarifa =

    perfilActual.tieneMembresia &&

    perfilActual.estadoMembresia === "activa"

      ? "Tarifa preferencial de miembro"

      : "Tarifa de público general";

  const costoCliente = obtenerCostoServicioCliente(servicio);

  const ubicacion = await obtenerUbicacion();

  const folio = await guardarSolicitudServicio(

    servicio,

    tipoTarifa,

    ubicacion,

    detalleServicio,

    costoCliente

  );

  solicitudesServicioEnProceso.delete(tipoBloqueo);

  const mensaje = construirMensajeServicio(

    servicio,

    tipoTarifa,

    ubicacion,

    detalleServicio,

    costoCliente

  );

  const url =

    `https://wa.me/${TELEFONO_CABINA}` +

    `?text=${encodeURIComponent(mensaje)}`;

  const esIOS =

    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||

    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (esIOS) {

    /*

     * iPhone/iPad:

     * El servicio ya quedó guardado en Firebase antes de llegar aquí.

     * Abrimos la app de WhatsApp con su esquema nativo para NO mandar

     * al cliente a WhatsApp Web y conservar AS CLICK en segundo plano.

     * Cuando el cliente regresa de WhatsApp, AS CLICK abre seguimiento.

     */

    const urlWhatsAppIOS =

      `whatsapp://send?phone=${TELEFONO_CABINA}` +

      `&text=${encodeURIComponent(mensaje)}`;

    if (folio) {

      let salioAWhatsApp = false;

      let redireccionRealizada = false;

      const abrirSeguimiento = () => {

        if (redireccionRealizada) return;

        redireccionRealizada = true;

        document.removeEventListener("visibilitychange", detectarRegresoWhatsApp);

        window.location.href =

          `./servicio-seguimiento.html?folio=${encodeURIComponent(folio)}`;

      };

      const detectarRegresoWhatsApp = () => {

        if (document.hidden) {

          salioAWhatsApp = true;

          return;

        }

        if (salioAWhatsApp) {

          abrirSeguimiento();

        }

      };

      document.addEventListener("visibilitychange", detectarRegresoWhatsApp);

      // Respaldo: si iOS no dispara visibilitychange al regresar,

      // el temporizador continúa cuando Safari/PWA vuelve al frente.

      setTimeout(abrirSeguimiento, 2500);

    }

    window.location.href = urlWhatsAppIOS;

    return;

  }

  window.open(url, "_blank", "noopener,noreferrer");

  if (folio) {

    window.location.href =

      `./servicio-seguimiento.html?folio=${encodeURIComponent(folio)}`;

  }

}

function abrirAuxilioVial() {

  crearInterfazAuxilioVial();

  const overlay = document.getElementById("auxilioVialOverlay");

  if (!overlay) return;

  document.querySelectorAll('input[name="tipoAuxilioVial"]').forEach(input => {

    input.checked = false;

  });

  const aviso = document.getElementById("avisoGasolina");

  const aceptar = document.getElementById("aceptarCostoGasolina");

  const confirmar = document.getElementById("confirmarAuxilioVial");

  if (aviso) aviso.hidden = true;

  if (aceptar) aceptar.checked = false;

  if (confirmar) confirmar.disabled = true;

  overlay.classList.add("active");

  document.body.style.overflow = "hidden";

}

function seleccionarTipoAuxilioVial() {

  const seleccionado = document.querySelector(

    'input[name="tipoAuxilioVial"]:checked'

  );

  const aviso = document.getElementById("avisoGasolina");

  const aceptar = document.getElementById("aceptarCostoGasolina");

  const confirmar = document.getElementById("confirmarAuxilioVial");

  const esGasolina = seleccionado?.value === "Surtir gasolina";

  if (aviso) aviso.hidden = !esGasolina;

  if (aceptar && !esGasolina) aceptar.checked = false;

  if (confirmar) {

    confirmar.disabled = !seleccionado || (esGasolina && !aceptar?.checked);

  }

}

async function confirmarAuxilioVial() {

  const seleccionado = document.querySelector(

    'input[name="tipoAuxilioVial"]:checked'

  );

  if (!seleccionado) return;

  if (

    seleccionado.value === "Surtir gasolina" &&

    !document.getElementById("aceptarCostoGasolina")?.checked

  ) {

    return;

  }

  cerrarAuxilioVial();

  await solicitarServicio("Auxilio vial", seleccionado.value);

}

function cerrarAuxilioVial(event = null) {

  if (event && event.target.id !== "auxilioVialOverlay") return;

  document

    .getElementById("auxilioVialOverlay")

    ?.classList.remove("active");

  document.body.style.overflow = "";

}

function crearInterfazAuxilioVial() {

  if (document.getElementById("auxilioVialOverlay")) return;

  agregarEstilosFuncionesNuevas();

  const overlay = document.createElement("div");

  overlay.id = "auxilioVialOverlay";

  overlay.className = "asClickCustomOverlay";

  overlay.addEventListener("click", cerrarAuxilioVial);

  overlay.innerHTML = `

 

 

 

    <section class="asClickCustomModal" role="dialog" aria-modal="true" aria-labelledby="auxilioVialTitulo">

 

 

 

      <button type="button" class="asClickCustomClose" onclick="cerrarAuxilioVial()" aria-label="Cerrar">✕</button>

 

 

 

      <div class="asClickCustomIcon">🔧</div>

 

 

 

      <h2 id="auxilioVialTitulo">Auxilio Vial</h2>

 

 

 

      <p class="asClickCustomIntro">Selecciona el tipo de auxilio que necesitas.</p>

 

 

 

      <div class="asClickOptionList">

 

 

 

        <label class="asClickOption">

 

 

 

          <input type="radio" name="tipoAuxilioVial" value="Paso de corriente" onchange="seleccionarTipoAuxilioVial()">

 

 

 

          <span>🔋</span><b>Paso de corriente</b>

 

 

 

        </label>

 

 

 

        <label class="asClickOption">

 

 

 

          <input type="radio" name="tipoAuxilioVial" value="Cambio de llanta" onchange="seleccionarTipoAuxilioVial()">

 

 

 

          <span>🛞</span><b>Cambio de llanta</b>

 

 

 

        </label>

 

 

 

        <label class="asClickOption">

 

 

 

          <input type="radio" name="tipoAuxilioVial" value="Surtir gasolina" onchange="seleccionarTipoAuxilioVial()">

 

 

 

          <span>⛽</span><b>Surtir gasolina</b>

 

 

 

        </label>

 

 

 

      </div>

 

 

 

      <div id="avisoGasolina" class="asClickFuelNotice" hidden>

 

 

 

        <b>⚠ Aviso importante</b>

 

 

 

        <p>El costo del combustible corre por cuenta del cliente. AS CLICK únicamente proporciona el servicio para llevar el combustible hasta tu ubicación.</p>

 

 

 

        <label>

 

 

 

          <input id="aceptarCostoGasolina" type="checkbox" onchange="seleccionarTipoAuxilioVial()">

 

 

 

          He leído y acepto que el costo del combustible será cubierto por mí.

 

 

 

        </label>

 

 

 

      </div>

 

 

 

      <div class="asClickCustomActions">

 

 

 

        <button type="button" class="asClickSecondaryButton" onclick="cerrarAuxilioVial()">Cancelar</button>

 

 

 

        <button type="button" id="confirmarAuxilioVial" class="asClickPrimaryButton" onclick="confirmarAuxilioVial()" disabled>Solicitar servicio</button>

 

 

 

      </div>

 

 

 

    </section>

 

 

 

  `;

  document.body.appendChild(overlay);

}

function construirMensajeServicio(

  servicio,

  tipoTarifa,

  ubicacion,

  detalleServicio = "",

  costoCliente = null

) {

  const numeroMembresia =

    perfilActual.tieneMembresia

      ? (

          perfilActual.numeroMiembro ||

          "Pendiente"

        )

      : "Sin membresía";

  return [

    `*SOLICITUD AS CLICK - ${servicio.toUpperCase()}*`,

    "",

    `Tipo de tarifa: ${tipoTarifa}`,

    `Tipo de cliente: ${obtenerTipoClienteTexto(perfilActual.tipoCliente)}`,

    `Membresía: ${numeroMembresia}`,

    `Estado: ${obtenerTextoEstado(perfilActual)}`,

    "",

    "*DATOS DEL CLIENTE*",

    `Nombre: ${perfilActual.nombre || "No registrado"}`,

    `Teléfono: ${perfilActual.telefono || "No registrado"}`,

    `Correo: ${perfilActual.correo || "No registrado"}`,

    "",

    "*DATOS DEL VEHÍCULO*",

    `Marca: ${perfilActual.marca || "No registrada"}`,

    `Submarca: ${perfilActual.subMarca || "No registrada"}`,

    `Color: ${perfilActual.color || "No registrado"}`,

    `Placas: ${perfilActual.placas || "No registradas"}`,

    `Serie / VIN: ${perfilActual.serie || "No registrada"}`,

    "",

    "*SERVICIO SOLICITADO*",

    `Servicio: ${servicio}`,

    `Costo: ${costoCliente == null ? "A cotizar" : `$${Number(costoCliente).toLocaleString("es-MX")} MXN`}`,

    ...(detalleServicio ? [`Tipo de auxilio: ${detalleServicio}`] : []),

    `Ubicación: ${ubicacion}`,

    "",

    "Comentarios:"

  ].join("\n");

}

/* =========================================

   HISTORIAL DE SERVICIOS

========================================= */

async function guardarSolicitudServicio(servicio, tipoTarifa, ubicacion, detalleServicio = "", costoCliente = null) {

  if (!usuarioActual) return;

  const folio = generarFolioServicio();

  const servicioNormalizado = String(servicio || "")

    .trim()

    .toLowerCase()

    .normalize("NFD")

    .replace(/[\u0300-\u036f]/g, "");

  const tiposProveedor = {

    ajustador: "ajustador",

    abogado: "abogado",

    "auxilio vial": "auxilio_vial",

    grua: "grua"

  };

  const tipoProveedor =

    tiposProveedor[servicioNormalizado] ||

    servicioNormalizado.replace(/\s+/g, "_");

  const datosCliente = {

    nombre: perfilActual.nombre || "",

    telefono: perfilActual.telefono || "",

    correo: perfilActual.correo || "",

    tipoCliente: perfilActual.tipoCliente || "particular",

    tieneMembresia: perfilActual.tieneMembresia === true,

    numeroMiembro: perfilActual.numeroMiembro || "",

    estadoMembresia: perfilActual.estadoMembresia || "sin_membresia"

  };

  const datosVehiculo = {

    marca: perfilActual.marca || "",

    subMarca: perfilActual.subMarca || "",

    color: perfilActual.color || "",

    placas: perfilActual.placas || "",

    serie: perfilActual.serie || ""

  };

  const ubicacionTexto = String(ubicacion || "");

  const coincidenciaUbicacion = ubicacionTexto.match(/[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);

  const latitud = coincidenciaUbicacion ? Number(coincidenciaUbicacion[1]) : null;

  const longitud = coincidenciaUbicacion ? Number(coincidenciaUbicacion[2]) : null;

  try {

    const documentoServicio = await firestoreAddDoc(

      firestoreCollection(db, "servicios"),

      {

        usuarioId: usuarioActual.uid,

        uid: usuarioActual.uid,

        folio,

        servicio,

        tipoServicio: tipoProveedor,

        tipoAuxilio: detalleServicio || "",

        estado: "solicitado",

        tipoTarifa,

        costoCliente,

        precioCliente: costoCliente,

        monto: costoCliente,

        moneda: "MXN",

        ubicacion: ubicacionTexto,

        ubicacionDatos: {

          latitud,

          longitud,

          precision: null,

          enlaceGoogleMaps: ubicacionTexto

        },

        cliente: datosCliente,

        vehiculo: datosVehiculo,

        creadoEn: firestoreServerTimestamp(),

        fechaCreacion: new Date().toISOString()

      }

    );

    await firestoreAddDoc(

      firestoreCollection(db, "solicitudes"),

      {

        usuarioId: usuarioActual.uid,

        uid: usuarioActual.uid,

        uidCliente: usuarioActual.uid,

        servicioId: documentoServicio.id,

        folio,

        estado: "pendiente_cabina",

        tipoTarifa,

        costoCliente,

        precioCliente: costoCliente,

        monto: costoCliente,

        moneda: "MXN",

        servicio: {

          nombre: servicio,

          tipo: tipoProveedor,

          tipoAuxilio: detalleServicio || ""

        },

        tipoServicio: tipoProveedor,

        tipoAuxilio: detalleServicio || "",

        cliente: datosCliente,

        vehiculo: datosVehiculo,

        ubicacion: {

          latitud,

          longitud,

          precision: null,

          enlaceGoogleMaps: ubicacionTexto

        },

        asignacion: {

          uidProveedor: "",

          nombreProveedor: "",

          telefonoProveedor: "",

          fotoProveedor: "",

          tiempoEstimadoMinutos: null

        },

        rechazadoPor: [],

        radioBusquedaKm: 10,

        creadoEn: firestoreServerTimestamp(),

        fechaCreacion: new Date().toISOString()

      }

    );

    await cargarHistorialServicios();

    return folio;

  } catch (error) {

    console.error("No fue posible guardar la solicitud:", error);

    return "";

  }

}

function generarFolioServicio() {

  const fecha = new Date();

  const anio = fecha.getFullYear().toString().slice(-2);

  const mes = String(fecha.getMonth() + 1).padStart(2, "0");

  const dia = String(fecha.getDate()).padStart(2, "0");

  const aleatorio = Math.floor(1000 + Math.random() * 9000);

  return `ASC-${anio}${mes}${dia}-${aleatorio}`;

}

async function cargarHistorialServicios() {

  if (!usuarioActual) return;

  try {

    const consulta = firestoreQuery(

      firestoreCollection(db, "servicios"),

      firestoreWhere("usuarioId", "==", usuarioActual.uid)

    );

    const resultado = await firestoreGetDocs(consulta);

    historialServicios = resultado.docs

      .map(documento => ({

        id: documento.id,

        ...documento.data()

      }))

      .sort((a, b) => obtenerMilisegundos(b) - obtenerMilisegundos(a));

    actualizarResumenHistorial();

    renderizarHistorial(historialServicios);

  } catch (error) {

    console.error("Error al cargar el historial:", error);

    renderizarHistorial([]);

  }

}

function obtenerMilisegundos(servicio) {

  const fecha = servicio.creadoEn || servicio.fechaCreacion || servicio.fecha || "";

  if (fecha && typeof fecha.toDate === "function") {

    return fecha.toDate().getTime();

  }

  const valor = new Date(fecha).getTime();

  return Number.isNaN(valor) ? 0 : valor;

}

function actualizarResumenHistorial() {

  const estadosProceso = [

    "solicitado",

    "asignado",

    "en_camino",

    "en_proceso",

    "aceptado",

    "arribo"

  ];

  actualizarTexto("historialTotal", String(historialServicios.length));

  actualizarTexto(

    "historialProceso",

    String(historialServicios.filter(item =>

      estadosProceso.includes(normalizarEstado(item.estado))

    ).length)

  );

  actualizarTexto(

    "historialTerminados",

    String(historialServicios.filter(item =>

      ["finalizado", "terminado", "completado"].includes(

        normalizarEstado(item.estado)

      )

    ).length)

  );

  actualizarTexto(

    "historialCancelados",

    String(historialServicios.filter(item =>

      ["cancelado", "cancelada"].includes(normalizarEstado(item.estado))

    ).length)

  );

}

function filtrarHistorial() {

  const busqueda =

    document.getElementById("buscadorHistorial")

      ?.value.trim().toLowerCase() || "";

  const estado =

    document.getElementById("filtroEstadoHistorial")?.value || "todos";

  const tipo =

    document.getElementById("filtroTipoHistorial")?.value || "todos";

  const filtrados = historialServicios.filter(item => {

    const vehiculo = item.vehiculo || {};

    const texto = [

      item.folio,

      item.servicio,

      item.tipoServicio,

      vehiculo.marca,

      vehiculo.subMarca,

      vehiculo.placas,

      item.marca,

      item.subMarca,

      item.placas

    ]

      .filter(Boolean)

      .join(" ")

      .toLowerCase();

    const estadoItem = normalizarEstado(item.estado || "solicitado");

    const tipoItem = String(item.servicio || item.tipoServicio || "")

      .trim()

      .toLowerCase();

    return (

      (!busqueda || texto.includes(busqueda)) &&

      (estado === "todos" || estadoItem === estado) &&

      (tipo === "todos" || tipoItem === tipo)

    );

  });

  renderizarHistorial(filtrados);

}

function renderizarHistorial(servicios) {

  const cuerpo = document.getElementById("historialServiciosBody");

  if (!cuerpo) return;

  if (!servicios.length) {

    cuerpo.innerHTML = `

 

 

 

      <tr class="emptyHistoryRow">

 

 

 

        <td colspan="6">

 

 

 

          <div class="emptyHistory">

 

 

 

            <span>◷</span>

 

 

 

            <b>No hay servicios para mostrar</b>

 

 

 

            <p>Las solicitudes que coincidan con tus filtros aparecerán aquí.</p>

 

 

 

          </div>

 

 

 

        </td>

 

 

 

      </tr>

 

 

 

    `;

    return;

  }

  cuerpo.innerHTML = servicios.map(item => {

    const vehiculo = item.vehiculo || {};

    const servicio = item.servicio || item.tipoServicio || "Servicio";

    const estado = normalizarEstado(item.estado || "solicitado");

    const nombreVehiculo = [

      vehiculo.marca || item.marca,

      vehiculo.subMarca || item.subMarca

    ].filter(Boolean).join(" ") || "Vehículo no registrado";

    const placas = vehiculo.placas || item.placas || "Sin placas";

    return `

 

 

 

      <tr>

 

 

 

        <td><b>${escaparHtml(item.folio || item.id.slice(0, 8).toUpperCase())}</b></td>

 

 

 

        <td>${escaparHtml(servicio)}</td>

 

 

 

        <td>${escaparHtml(nombreVehiculo)}<br><small>${escaparHtml(placas)}</small></td>

 

 

 

        <td>${escaparHtml(formatearFechaServicio(item))}</td>

 

 

 

        <td><span class="status ${obtenerClaseEstado(estado)}">${escaparHtml(obtenerEtiquetaEstado(estado))}</span></td>

 

 

 

        <td><button type="button" class="detailButton" onclick="verDetalle('${escaparAtributo(item.folio || item.id)}')">Ver detalle</button>${item.solicitudId && ["pendiente_cotizacion","cotizando","esperando_autorizacion_cliente"].includes(estado) ? `<button type="button" class="detailButton quoteButton" onclick="abrirCotizacionesGruaExistentes('${escaparAtributo(item.solicitudId)}','${escaparAtributo(item.folio || "") }')">Cotizaciones</button>` : ""}</td>

 

 

 

      </tr>

 

 

 

    `;

  }).join("");

}

function formatearFechaServicio(item) {

  const valor = item.creadoEn || item.fechaCreacion || item.fecha || "";

  let fecha;

  if (valor && typeof valor.toDate === "function") {

    fecha = valor.toDate();

  } else {

    fecha = new Date(valor);

  }

  if (!fecha || Number.isNaN(fecha.getTime())) return "Sin fecha";

  return fecha.toLocaleDateString("es-MX", {

    day: "2-digit",

    month: "short",

    year: "numeric",

    hour: "2-digit",

    minute: "2-digit"

  });

}

function obtenerEtiquetaEstado(estado) {

  const etiquetas = {

    solicitado: "Solicitado",

    asignado: "Asignado",

    aceptado: "Aceptado",

    en_camino: "En camino",

    arribo: "En sitio",

    en_proceso: "En proceso",

    finalizado: "Finalizado",

    terminado: "Finalizado",

    completado: "Finalizado",

    cancelado: "Cancelado",

    cancelada: "Cancelado"

  };

  return etiquetas[estado] || estado.replace(/_/g, " ");

}

function obtenerClaseEstado(estado) {

  if (["finalizado", "terminado", "completado"].includes(estado)) {

    return "finished";

  }

  if (["cancelado", "cancelada"].includes(estado)) {

    return "cancelled";

  }

  return "process";

}

function escaparHtml(valor) {

  return String(valor ?? "")

    .replaceAll("&", "&amp;")

    .replaceAll("<", "&lt;")

    .replaceAll(">", "&gt;")

    .replaceAll('"', "&quot;")

    .replaceAll("'", "&#039;");

}

function escaparAtributo(valor) {

  return String(valor ?? "")

    .replaceAll("\\", "\\\\")

    .replaceAll("'", "\\'")

    .replaceAll("\n", " ")

    .replaceAll("\r", " ");

}

/* =========================================

   UBICACIÓN

========================================= */

function obtenerUbicacion() {

  return new Promise(resolve => {

    if (!navigator.geolocation) {

      resolve(

        "El cliente la compartirá por WhatsApp"

      );

      return;

    }

    navigator.geolocation.getCurrentPosition(

      posicion => {

        const latitud =

          posicion.coords.latitude;

        const longitud =

          posicion.coords.longitude;

        resolve(

          `https://maps.google.com/?q=${latitud},${longitud}`

        );

      },

      () => {

        resolve(

          "El cliente la compartirá por WhatsApp"

        );

      },

      {

        enableHighAccuracy: true,

        timeout: 8000,

        maximumAge: 60000

      }

    );

  });

}

/* =========================================

   ALERTAS DE EMERGENCIA

========================================= */

async function activarAlerta(tipo) {

  if (!perfilActual.puedeUsarAlertas) {

    mostrarModal(

      "🔒",

      "Función exclusiva para miembros",

      "Las alertas de robo y montachoques están disponibles únicamente para miembros AS CLICK activos."

    );

    return;

  }

  const confirmar = confirm(

    `¿Confirmas que deseas activar la alerta de ${tipo}? Esta función debe utilizarse únicamente en una emergencia real.`

  );

  if (!confirmar) return;

  try {

    const ubicacion = await obtenerUbicacion();

    const folio = generarFolioEmergencia();

    const nombrePublico = String(

      perfilActual.nombre || "Miembro"

    )

      .trim()

      .split(/\s+/)[0];

    const serieCompleta = String(

      perfilActual.serie || ""

    ).trim();

    const seriePublica = serieCompleta

      ? serieCompleta.slice(-6)

      : "No registrada";

    const referenciaAlerta = await firestoreAddDoc(

      firestoreCollection(db, "alertasEmergencia"),

      {

        folio,

        tipo,

        estado: "en_seguimiento",

        usuarioId: usuarioActual?.uid || "",

        uid: usuarioActual?.uid || "",

        numeroMembresia: perfilActual.numeroMiembro || "",

        cliente: {

          nombre: nombrePublico

        },

        vehiculo: {

          marca: perfilActual.marca || "",

          subMarca: perfilActual.subMarca || "",

          color: perfilActual.color || "",

          placas: perfilActual.placas || "",

          serie: seriePublica

        },

        ubicacionActual: ubicacion,

        ubicacionInicial: ubicacion,

        creadoEn: firestoreServerTimestamp(),

        fechaCreacion: new Date().toISOString(),

        ultimaActualizacion: new Date().toISOString(),

        actualizaciones: []

      }

    );

    await firestoreSetDoc(

      firestoreDoc(

        db,

        "alertasEmergencia",

        referenciaAlerta.id,

        "privado",

        "datos"

      ),

      {

        cliente: {

          nombre: perfilActual.nombre || "",

          telefono: perfilActual.telefono || "",

          correo: perfilActual.correo || ""

        },

        vehiculo: {

          serie: perfilActual.serie || ""

        },

        usuarioId: usuarioActual?.uid || "",

        uid: usuarioActual?.uid || "",

        creadoEn: firestoreServerTimestamp(),

        actualizadoEn: firestoreServerTimestamp()

      }

    );

    const enlaceSeguimiento = generarEnlaceSeguimiento(referenciaAlerta.id);

    await firestoreUpdateDoc(

      firestoreDoc(db, "alertasEmergencia", referenciaAlerta.id),

      {

        idAlerta: referenciaAlerta.id,

        enlaceSeguimiento,

        actualizadoEn: firestoreServerTimestamp()

      }

    );

    const ubicacionPublica =

      ubicacion?.enlaceGoogleMaps ||

      ubicacion?.mensaje ||

      "Ubicación no disponible";

    const mensaje = [

      `*🚨 ALERTA AS CLICK - ${tipo.toUpperCase()}*`,

      "",

      `*FOLIO: ${folio}*`,

      "Estado: EN SEGUIMIENTO",

      "",

      "*MIEMBRO ACTIVO*",

      `Membresía: ${perfilActual.numeroMiembro || "No registrada"}`,

      `Nombre: ${nombrePublico}`,

      "",

      "*VEHÍCULO*",

      `Marca: ${perfilActual.marca || "No registrada"}`,

      `Submarca: ${perfilActual.subMarca || "No registrada"}`,

      `Color: ${perfilActual.color || "No registrado"}`,

      `Placas: ${perfilActual.placas || "No registradas"}`,

      `Serie: ${seriePublica}`,

      "",

      `Ubicación actual: ${ubicacionPublica}`,

      "",

      "*SEGUIMIENTO DEL CASO*",

      enlaceSeguimiento,

      "",

      "Desde este enlace se podrán registrar actualizaciones como:",

      "• Voy para allá",

      "• Llegó la policía",

      "• Cliente está bien",

      "• Vehículo localizado",

      "• Vehículo recuperado",

      "",

      "⚠ Esta alerta fue enviada desde el botón de emergencia de AS CLICK."

    ].join("\n");

    const url =

      `https://wa.me/${TELEFONO_EMERGENCIAS}` +

      `?text=${encodeURIComponent(mensaje)}`;

    window.location.href = url;

  } catch (error) {

    console.error("No fue posible activar la alerta:", error);

    mostrarModal(

      "⚠",

      "No fue posible activar la alerta",

      "Revisa tu conexión, permite la ubicación e inténtalo nuevamente."

    );

  }

}

function generarFolioEmergencia() {

  const fecha = new Date();

  const anio = fecha.getFullYear().toString().slice(-2);

  const mes = String(fecha.getMonth() + 1).padStart(2, "0");

  const dia = String(fecha.getDate()).padStart(2, "0");

  const hora = String(fecha.getHours()).padStart(2, "0");

  const minuto = String(fecha.getMinutes()).padStart(2, "0");

  const aleatorio = Math.floor(100 + Math.random() * 900);

  return `ASC-EM-${anio}${mes}${dia}-${hora}${minuto}-${aleatorio}`;

}

function generarEnlaceSeguimiento(idAlerta) {

  const rutaActual = window.location.pathname;

  const carpetaBase = rutaActual.substring(0, rutaActual.lastIndexOf("/") + 1);

  return `${window.location.origin}${carpetaBase}seguimiento.html?id=${encodeURIComponent(idAlerta)}`;

}

/* =========================================

   WHATSAPP ASESOR

========================================= */

function hablarAsesor() {

  const mensaje = [

    "Hola, necesito hablar con un asesor de AS CLICK.",

    "",

    `Nombre: ${perfilActual.nombre || ""}`,

    `Teléfono: ${perfilActual.telefono || ""}`,

    `Membresía: ${

      perfilActual.tieneMembresia

        ? (

            perfilActual.numeroMiembro ||

            "Pendiente"

          )

        : "Sin membresía"

    }`

  ].join("\n");

  const url =

    `https://wa.me/${TELEFONO_ASESOR}` +

    `?text=${encodeURIComponent(mensaje)}`;

  window.open(

    url,

    "_blank",

    "noopener,noreferrer"

  );

}

/* =========================================

   OTRAS FUNCIONES

========================================= */

function verDetalle(folio) {

  mostrarModal(

    "▣",

    `Servicio ${folio}`,

    "Aquí aparecerá el seguimiento completo, operador asignado, ubicación, estado y detalles del servicio."

  );

}

function verMembresia() {

  cambiarSeccion("beneficios");

}

function agregarVehiculo() {

  const overlay = document.getElementById("vehicleModalOverlay");

  const formulario = document.getElementById("vehicleForm");

  const error = document.getElementById("vehicleFormError");

  formulario?.reset();

  if (error) error.textContent = "";

  const principal = document.getElementById("nuevoVehiculoPrincipal");

  if (principal) principal.checked = vehiculosUsuario.length === 0;

  overlay?.classList.add("active");

  overlay?.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";

}

function cerrarModalVehiculo(event = null) {

  if (event && event.target.id !== "vehicleModalOverlay") return;

  const overlay = document.getElementById("vehicleModalOverlay");

  overlay?.classList.remove("active");

  overlay?.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";

}

async function cargarVehiculos() {

  const lista = document.getElementById("vehiclesList");

  if (!lista || !usuarioActual || !db || !firestoreGetDocs) return;

  lista.innerHTML = `

 

 

 

    <div class="vehiclesEmptyState">

 

 

 

      <span>🚙</span>

 

 

 

      <b>Cargando vehículos...</b>

 

 

 

    </div>

 

 

 

  `;

  try {

    const referenciaVehiculos = firestoreCollection(

      db,

      "usuarios",

      usuarioActual.uid,

      "vehiculos"

    );

    let resultado = await firestoreGetDocs(referenciaVehiculos);

    if (resultado.empty && (perfilActual.marca || perfilActual.placas || perfilActual.serie)) {

      const referenciaInicial = firestoreDoc(

        db,

        "usuarios",

        usuarioActual.uid,

        "vehiculos",

        "vehiculo-principal"

      );

      await firestoreSetDoc(referenciaInicial, {

        marca: perfilActual.marca || "",

        subMarca: perfilActual.subMarca || "",

        color: perfilActual.color || "",

        placas: String(perfilActual.placas || "").toUpperCase(),

        serie: String(perfilActual.serie || "").toUpperCase(),

        principal: true,

        membresiaAplicada: perfilActual.tieneMembresia === true && perfilActual.estadoMembresia === "activa",

        estadoMembresiaVehiculo:

          perfilActual.tieneMembresia === true && perfilActual.estadoMembresia === "activa"

            ? "activo"

            : "sin_membresia",

        requiereAutorizacion: false,

        creadoEn: firestoreServerTimestamp()

      }, { merge: true });

      resultado = await firestoreGetDocs(referenciaVehiculos);

    }

    vehiculosUsuario = resultado.docs.map(documento => ({

      id: documento.id,

      ...documento.data()

    }));

    if (vehiculosUsuario.length && !vehiculosUsuario.some(item => item.principal === true)) {

      await establecerVehiculoPrincipal(vehiculosUsuario[0].id, false);

      return;

    }

    vehiculosUsuario.sort((a, b) => Number(b.principal === true) - Number(a.principal === true));

    renderizarVehiculos();

  } catch (error) {

    console.error("Error al cargar los vehículos:", error);

    vehiculosUsuario = [];

    lista.innerHTML = `

 

 

 

      <div class="vehiclesEmptyState">

 

 

 

        <span>⚠</span>

 

 

 

        <b>No fue posible cargar los vehículos</b>

 

 

 

        <p>Revisa tu conexión e inténtalo nuevamente.</p>

 

 

 

      </div>

 

 

 

    `;

  }

}

function renderizarVehiculos() {

  const lista = document.getElementById("vehiclesList");

  if (!lista) return;

  if (!vehiculosUsuario.length) {

    lista.innerHTML = `

 

 

 

      <div class="vehiclesEmptyState">

 

 

 

        <span>🚙</span>

 

 

 

        <b>No tienes vehículos registrados</b>

 

 

 

        <p>Presiona “Agregar vehículo” para registrar el primero.</p>

 

 

 

      </div>

 

 

 

    `;

    return;

  }

  lista.innerHTML = vehiculosUsuario.map(vehiculo => {

    const nombre = [vehiculo.marca, vehiculo.subMarca].filter(Boolean).join(" ") || "Vehículo";

    const estadoVehiculo = vehiculo.estadoMembresiaVehiculo ||

      (vehiculo.membresiaAplicada === true ? "activo" : "sin_membresia");

    const textoMembresiaVehiculo =

      estadoVehiculo === "activo"

        ? "✅ Con beneficios de membresía"

        : estadoVehiculo === "pendiente_autorizacion"

          ? "⏳ Pendiente de autorización"

          : "⚠ Sin beneficios de membresía";

    return `

 

 

 

      <article class="savedVehicleCard ${vehiculo.principal ? "principal" : ""}">

 

 

 

        <div class="savedVehicleIcon">🚙</div>

 

 

 

        <div class="savedVehicleData">

 

 

 

          <h3>${escaparHtml(nombre)}</h3>

 

 

 

          <p>Placas: ${escaparHtml(vehiculo.placas || "Sin registrar")}</p>

 

 

 

          <p>Color: ${escaparHtml(vehiculo.color || "Sin registrar")}</p>

 

 

 

          <small>Serie: ${escaparHtml(vehiculo.serie || "Sin registrar")}</small>

 

 

 

          <small class="vehicleMembershipStatus">${textoMembresiaVehiculo}</small>

 

 

 

        </div>

 

 

 

        <div class="savedVehicleActions">

 

 

 

          ${vehiculo.principal

            ? '<span class="principalVehicleBadge">Vehículo principal</span>'

            : `<button type="button" onclick="establecerVehiculoPrincipal('${escaparAtributo(vehiculo.id)}')">Usar como principal</button>`}

 

 

 

          <button type="button" class="deleteVehicleButton" onclick="eliminarVehiculo('${escaparAtributo(vehiculo.id)}')">Eliminar</button>

 

 

 

        </div>

 

 

 

      </article>

 

 

 

    `;

  }).join("");

}

async function guardarNuevoVehiculo(event) {

  event?.preventDefault();

  if (!usuarioActual || !db || !firestoreAddDoc) return;

  const boton = document.getElementById("guardarVehiculoButton");

  const error = document.getElementById("vehicleFormError");

  const marca = document.getElementById("nuevoVehiculoMarca")?.value.trim() || "";

  const subMarca = document.getElementById("nuevoVehiculoSubMarca")?.value.trim() || "";

  const color = document.getElementById("nuevoVehiculoColor")?.value.trim() || "";

  const placas = document.getElementById("nuevoVehiculoPlacas")?.value.trim().toUpperCase() || "";

  const serie = document.getElementById("nuevoVehiculoSerie")?.value.trim().toUpperCase() || "";

  const principalSolicitado = document.getElementById("nuevoVehiculoPrincipal")?.checked === true;

  const coberturaSeleccionada =

    document.querySelector('input[name="nuevoVehiculoCobertura"]:checked')?.value ||

    "sin_membresia";

  const solicitaAutorizacion = coberturaSeleccionada === "solicitar_autorizacion";

  if (!marca || !subMarca || !color || !placas || !serie) {

    if (error) error.textContent = "Completa todos los datos del vehículo.";

    return;

  }

  if (solicitaAutorizacion && !(perfilActual.tieneMembresia === true && perfilActual.estadoMembresia === "activa")) {

    if (error) {

      error.textContent = "Necesitas una membresía AS CLICK activa para solicitar beneficios para este vehículo.";

    }

    return;

  }

  if (vehiculosUsuario.some(item => String(item.placas || "").toUpperCase() === placas)) {

    if (error) error.textContent = "Ya tienes un vehículo registrado con esas placas.";

    return;

  }

  if (boton) {

    boton.disabled = true;

    boton.textContent = "Guardando...";

  }

  if (error) error.textContent = "";

  try {

    const debeSerPrincipal = principalSolicitado || vehiculosUsuario.length === 0;

    if (debeSerPrincipal) {

      await Promise.all(vehiculosUsuario.map(item =>

        firestoreUpdateDoc(

          firestoreDoc(db, "usuarios", usuarioActual.uid, "vehiculos", item.id),

          { principal: false }

        )

      ));

    }

    const referencia = await firestoreAddDoc(

      firestoreCollection(db, "usuarios", usuarioActual.uid, "vehiculos"),

      {

        marca,

        subMarca,

        color,

        placas,

        serie,

        principal: debeSerPrincipal,

        membresiaAplicada: false,

        estadoMembresiaVehiculo:

          solicitaAutorizacion

            ? "pendiente_autorizacion"

            : "sin_membresia",

        requiereAutorizacion: solicitaAutorizacion,

        numeroMembresiaSolicitada:

          solicitaAutorizacion

            ? (perfilActual.numeroMiembro || "")

            : "",

        solicitudMembresiaEn:

          solicitaAutorizacion

            ? firestoreServerTimestamp()

            : null,

        creadoEn: firestoreServerTimestamp()

      }

    );

    if (debeSerPrincipal) {

      await actualizarVehiculoPrincipalUsuario({

        id: referencia.id,

        marca,

        subMarca,

        color,

        placas,

        serie,

        principal: true

      });

    }

    cerrarModalVehiculo();

    await cargarVehiculos();

  } catch (errorGuardar) {

    console.error("Error al guardar el vehículo:", errorGuardar);

    if (error) error.textContent = "No fue posible guardar el vehículo.";

  } finally {

    if (boton) {

      boton.disabled = false;

      boton.textContent = "Guardar vehículo";

    }

  }

}

async function establecerVehiculoPrincipal(idVehiculo, recargar = true) {

  if (!usuarioActual || !idVehiculo) return;

  try {

    await Promise.all(vehiculosUsuario.map(item =>

      firestoreUpdateDoc(

        firestoreDoc(db, "usuarios", usuarioActual.uid, "vehiculos", item.id),

        { principal: item.id === idVehiculo }

      )

    ));

    const seleccionado = vehiculosUsuario.find(item => item.id === idVehiculo);

    if (seleccionado) {

      await actualizarVehiculoPrincipalUsuario({ ...seleccionado, principal: true });

    }

    if (recargar) await cargarVehiculos();

  } catch (error) {

    console.error("Error al cambiar el vehículo principal:", error);

    mostrarModal("⚠", "No fue posible actualizar", "Inténtalo nuevamente en unos momentos.");

  }

}

async function actualizarVehiculoPrincipalUsuario(vehiculo) {

  if (!usuarioActual || !vehiculo) return;

  const datos = {

    marca: vehiculo.marca || "",

    subMarca: vehiculo.subMarca || "",

    color: vehiculo.color || "",

    placas: vehiculo.placas || "",

    serie: vehiculo.serie || "",

    vehiculoPrincipal: {

      id: vehiculo.id || "",

      marca: vehiculo.marca || "",

      subMarca: vehiculo.subMarca || "",

      color: vehiculo.color || "",

      placas: vehiculo.placas || "",

      serie: vehiculo.serie || "",

      membresiaAplicada: vehiculo.membresiaAplicada === true,

      estadoMembresiaVehiculo:

        vehiculo.estadoMembresiaVehiculo ||

        (vehiculo.membresiaAplicada === true ? "activo" : "sin_membresia"),

      requiereAutorizacion: vehiculo.requiereAutorizacion === true

    },

    actualizadoEn: firestoreServerTimestamp()

  };

  await firestoreSetDoc(

    firestoreDoc(db, "usuarios", usuarioActual.uid),

    datos,

    { merge: true }

  );

  perfilActual = { ...perfilActual, ...datos, vehiculoPrincipal: datos.vehiculoPrincipal };

  actualizarVehiculoPantalla(perfilActual);

  actualizarPerfilPantalla(perfilActual);

}

async function eliminarVehiculo(idVehiculo) {

  if (!usuarioActual || !idVehiculo || !firestoreDeleteDoc) return;

  const vehiculo = vehiculosUsuario.find(item => item.id === idVehiculo);

  if (!vehiculo) return;

  if (!confirm(`¿Deseas eliminar ${[vehiculo.marca, vehiculo.subMarca].filter(Boolean).join(" ") || "este vehículo"}?`)) return;

  try {

    await firestoreDeleteDoc(

      firestoreDoc(db, "usuarios", usuarioActual.uid, "vehiculos", idVehiculo)

    );

    vehiculosUsuario = vehiculosUsuario.filter(item => item.id !== idVehiculo);

    if (vehiculo.principal && vehiculosUsuario.length) {

      await establecerVehiculoPrincipal(vehiculosUsuario[0].id, false);

    } else if (vehiculo.principal) {

      await actualizarVehiculoPrincipalUsuario({

        id: "", marca: "", subMarca: "", color: "", placas: "", serie: ""

      });

    }

    await cargarVehiculos();

  } catch (error) {

    console.error("Error al eliminar el vehículo:", error);

    mostrarModal("⚠", "No fue posible eliminar", "Inténtalo nuevamente en unos momentos.");

  }

}

function mostrarTerminos() {

  mostrarModal(

    "⚠",

    "Términos de las alertas",

    "Las alertas de robo y montachoques son exclusivas para miembros activos. Deben utilizarse únicamente en situaciones reales. El uso falso o irresponsable puede ocasionar sanciones o cancelación de la membresía."

  );

}

function iniciarEscuchaNotificaciones(uidUsuario) {

  if (!firestoreOnSnapshot || !uidUsuario) return;

  if (typeof cancelarEscuchaNotificaciones === "function") {

    cancelarEscuchaNotificaciones();

  }

  const consulta = firestoreQuery(

    firestoreCollection(db, "notificaciones"),

    firestoreWhere("uidUsuario", "==", uidUsuario)

  );

  cancelarEscuchaNotificaciones = firestoreOnSnapshot(

    consulta,

    resultado => {

      notificacionesActuales = resultado.docs

        .map(documento => ({ id: documento.id, ...documento.data() }))

        .sort((a, b) => obtenerFechaNotificacion(b) - obtenerFechaNotificacion(a));

      actualizarContadorNotificaciones();

      if (document.getElementById("notificacionesOverlay")?.classList.contains("active")) {

        renderizarNotificaciones();

      }

    },

    error => {

      console.error("No fue posible cargar las notificaciones:", error);

      notificacionesActuales = [];

      actualizarContadorNotificaciones();

    }

  );

}

function obtenerFechaNotificacion(notificacion) {

  const valor =

    notificacion.fechaCreacion ||

    notificacion.creadoEn ||

    notificacion.fecha ||

    "";

  if (valor && typeof valor.toDate === "function") {

    return valor.toDate().getTime();

  }

  const fecha = new Date(valor).getTime();

  return Number.isNaN(fecha) ? 0 : fecha;

}

function actualizarContadorNotificaciones() {

  const contador = document.getElementById("notificationCounter") ||

    document.querySelector(".notificationCounter");

  if (!contador) return;

  const noLeidas = notificacionesActuales.filter(item => item.leida !== true).length;

  contador.textContent = String(noLeidas);

  contador.style.display = noLeidas > 0 ? "inline-flex" : "none";

}

function abrirNotificaciones() {

  crearInterfazNotificaciones();

  renderizarNotificaciones();

  document.getElementById("notificacionesOverlay")?.classList.add("active");

  document.body.style.overflow = "hidden";

}

function cerrarNotificaciones(event = null) {

  if (event && event.target.id !== "notificacionesOverlay") return;

  document.getElementById("notificacionesOverlay")?.classList.remove("active");

  document.body.style.overflow = "";

}

function crearInterfazNotificaciones() {

  if (document.getElementById("notificacionesOverlay")) return;

  agregarEstilosFuncionesNuevas();

  const overlay = document.createElement("div");

  overlay.id = "notificacionesOverlay";

  overlay.className = "asClickCustomOverlay";

  overlay.addEventListener("click", cerrarNotificaciones);

  overlay.innerHTML = `

 

 

 

    <section class="asClickCustomModal asClickNotificationModal" role="dialog" aria-modal="true" aria-labelledby="notificacionesTitulo">

 

 

 

      <button type="button" class="asClickCustomClose" onclick="cerrarNotificaciones()" aria-label="Cerrar">✕</button>

 

 

 

      <div class="asClickNotificationHeader">

 

 

 

        <div>

 

 

 

          <span class="asClickNotificationBell">🔔</span>

 

 

 

          <div><h2 id="notificacionesTitulo">Notificaciones</h2><p>Avisos de tu cuenta y servicios.</p></div>

 

 

 

        </div>

 

 

 

        <button type="button" class="asClickTextButton" onclick="marcarTodasNotificacionesLeidas()">Marcar todas como leídas</button>

 

 

 

      </div>

 

 

 

      <div id="listaNotificaciones" class="asClickNotificationList"></div>

 

 

 

    </section>

 

 

 

  `;

  document.body.appendChild(overlay);

}

function renderizarNotificaciones() {

  const lista = document.getElementById("listaNotificaciones");

  if (!lista) return;

  if (!notificacionesActuales.length) {

    lista.innerHTML = `

 

 

 

      <div class="asClickEmptyNotifications">

 

 

 

        <span>🔔</span>

 

 

 

        <b>No tienes notificaciones</b>

 

 

 

        <p>Cuando exista una actualización de tu cuenta o servicio aparecerá aquí.</p>

 

 

 

      </div>

 

 

 

    `;

    return;

  }

  lista.innerHTML = notificacionesActuales.map(item => {

    const noLeida = item.leida !== true;

    return `

 

 

 

      <article class="asClickNotificationItem ${noLeida ? "unread" : ""}">

 

 

 

        <div class="asClickNotificationType">${escaparHtml(obtenerIconoNotificacion(item.tipo))}</div>

 

 

 

        <div class="asClickNotificationContent">

 

 

 

          <b>${escaparHtml(item.titulo || "Notificación AS CLICK")}</b>

 

 

 

          <p>${escaparHtml(item.mensaje || item.texto || "")}</p>

 

 

 

          <small>${escaparHtml(formatearFechaNotificacion(item))}</small>

 

 

 

        </div>

 

 

 

        ${noLeida ? `<button type="button" class="asClickReadButton" onclick="marcarNotificacionLeida('${escaparAtributo(item.id)}')">Marcar leída</button>` : ""}

 

 

 

      </article>

 

 

 

    `;

  }).join("");

}

function obtenerIconoNotificacion(tipo) {

  const iconos = {

    servicio: "🚙",

    membresia: "⭐",

    emergencia: "🚨",

    promocion: "🎁",

    cuenta: "👤"

  };

  return iconos[normalizarEstado(tipo)] || "🔔";

}

function formatearFechaNotificacion(item) {

  const milisegundos = obtenerFechaNotificacion(item);

  if (!milisegundos) return "";

  return new Date(milisegundos).toLocaleDateString("es-MX", {

    day: "2-digit",

    month: "short",

    year: "numeric",

    hour: "2-digit",

    minute: "2-digit"

  });

}

async function marcarNotificacionLeida(idNotificacion) {

  if (!idNotificacion || !firestoreUpdateDoc) return;

  try {

    await firestoreUpdateDoc(

      firestoreDoc(db, "notificaciones", idNotificacion),

      { leida: true }

    );

  } catch (error) {

    console.error("No fue posible marcar la notificación como leída:", error);

  }

}

async function marcarTodasNotificacionesLeidas() {

  const pendientes = notificacionesActuales.filter(item => item.leida !== true);

  if (!pendientes.length || !firestoreUpdateDoc) return;

  try {

    await Promise.all(

      pendientes.map(item =>

        firestoreUpdateDoc(

          firestoreDoc(db, "notificaciones", item.id),

          { leida: true }

        )

      )

    );

  } catch (error) {

    console.error("No fue posible marcar todas las notificaciones:", error);

  }

}

function agregarEstilosFuncionesNuevas() {

  if (document.getElementById("asClickFuncionesNuevasStyles")) return;

  const estilos = document.createElement("style");

  estilos.id = "asClickFuncionesNuevasStyles";

  estilos.textContent = `

 

 

 

    .asClickCustomOverlay{position:fixed;inset:0;background:rgba(3,24,48,.64);display:none;align-items:center;justify-content:center;padding:20px;z-index:9999}

 

 

 

    .asClickCustomOverlay.active{display:flex}

 

 

 

    .asClickCustomModal{position:relative;width:min(520px,100%);max-height:90vh;overflow:auto;background:#fff;border-radius:16px;padding:28px;box-shadow:0 24px 80px rgba(0,0,0,.28);font-family:inherit;color:#102f52}

 

 

 

    .asClickCustomClose{position:absolute;top:14px;right:14px;border:0;background:transparent;font-size:20px;color:#6b7f96;cursor:pointer}

 

 

 

    .asClickCustomIcon{width:58px;height:58px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:#e9f8f0;font-size:28px}

 

 

 

    .asClickCustomModal>h2{text-align:center;margin:0 0 8px;font-size:25px}

 

 

 

    .asClickCustomIntro{text-align:center;color:#687d94;margin:0 0 20px}

 

 

 

    .asClickOptionList{display:grid;gap:10px}

 

 

 

    .asClickOption{display:flex;align-items:center;gap:12px;border:1px solid #d9e3ee;border-radius:10px;padding:14px;cursor:pointer}

 

 

 

    .asClickOption:hover{border-color:#1f6fdd;background:#f5f9ff}

 

 

 

    .asClickOption input{width:18px;height:18px}

 

 

 

    .asClickOption span{font-size:23px}

 

 

 

    .asClickFuelNotice{margin-top:16px;padding:14px;border:1px solid #f0c56a;border-radius:10px;background:#fff8e8;color:#684b0c}

 

 

 

    .asClickFuelNotice p{margin:8px 0 12px;line-height:1.45}

 

 

 

    .asClickFuelNotice label{display:flex;gap:9px;align-items:flex-start;font-size:13px;font-weight:600}

 

 

 

    .asClickCustomActions{display:flex;gap:10px;margin-top:22px}

 

 

 

    .asClickCustomActions button{flex:1;border-radius:8px;padding:12px 14px;font-weight:700;cursor:pointer}

 

 

 

    .asClickPrimaryButton{border:0;background:#176ddc;color:#fff}.asClickPrimaryButton:disabled{opacity:.45;cursor:not-allowed}

 

 

 

    .asClickSecondaryButton{border:1px solid #cad7e5;background:#fff;color:#173b63}

 

 

 

    .asClickNotificationModal{width:min(650px,100%);padding:22px}

 

 

 

    .asClickNotificationHeader{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-right:30px;margin-bottom:16px}

 

 

 

    .asClickNotificationHeader>div{display:flex;gap:12px;align-items:center}.asClickNotificationHeader h2{margin:0;font-size:23px}.asClickNotificationHeader p{margin:3px 0 0;color:#71849a;font-size:13px}

 

 

 

    .asClickNotificationBell{width:44px;height:44px;border-radius:12px;background:#eef5ff;display:grid;place-items:center;font-size:22px}

 

 

 

    .asClickTextButton,.asClickReadButton{border:0;background:transparent;color:#176ddc;font-weight:700;cursor:pointer}

 

 

 

    .asClickNotificationList{display:grid;gap:9px;max-height:60vh;overflow:auto}

 

 

 

    .asClickNotificationItem{display:flex;gap:12px;align-items:flex-start;border:1px solid #e0e7ef;border-radius:11px;padding:14px;background:#fff}

 

 

 

    .asClickNotificationItem.unread{border-left:4px solid #176ddc;background:#f5f9ff}

 

 

 

    .asClickNotificationType{font-size:22px}.asClickNotificationContent{flex:1}.asClickNotificationContent b{display:block;margin-bottom:4px}.asClickNotificationContent p{margin:0 0 7px;color:#526a82;line-height:1.4}.asClickNotificationContent small{color:#8192a5}

 

 

 

    .asClickEmptyNotifications{text-align:center;padding:42px 18px;color:#71849a}.asClickEmptyNotifications span{display:block;font-size:38px;margin-bottom:10px}.asClickEmptyNotifications b{display:block;color:#173b63;margin-bottom:6px}

 

 

 

    @media(max-width:600px){.asClickNotificationHeader{align-items:flex-start;flex-direction:column}.asClickCustomActions{flex-direction:column}.asClickNotificationItem{flex-wrap:wrap}.asClickReadButton{margin-left:38px}}

 

 

 

  `;

  document.head.appendChild(estilos);

}

function abrirMenuUsuario() {

  cambiarSeccion("perfil");

}

/* =========================================

   CERRAR SESIÓN

========================================= */

async function cerrarSesion() {

  const confirmar = confirm(

    "¿Deseas cerrar tu sesión?"

  );

  if (!confirmar) return;

  try {

    if (!firebaseSignOut || !auth) {

      throw new Error("Firebase Authentication no está disponible.");

    }

    await firebaseSignOut(auth);

    window.location.replace(

      "./login.html"

    );

  } catch (error) {

    console.error(

      "Error al cerrar sesión:",

      error

    );

    alert(

      "No fue posible cerrar la sesión. Inténtalo nuevamente."

    );

  }

}

/* =========================================

   MODAL

========================================= */

function mostrarModal(

  icono,

  titulo,

  texto

) {

  const modalIcon =

    document.getElementById(

      "modalIcon"

    );

  const modalTitle =

    document.getElementById(

      "modalTitle"

    );

  const modalText =

    document.getElementById(

      "modalText"

    );

  const modalOverlay =

    document.getElementById(

      "modalOverlay"

    );

  if (modalIcon) {

    modalIcon.textContent = icono;

  }

  if (modalTitle) {

    modalTitle.textContent = titulo;

  }

  if (modalText) {

    modalText.textContent = texto;

  }

  modalOverlay?.classList.add("active");

}

function cerrarModal(event = null) {

  if (

    event &&

    event.target.id !== "modalOverlay"

  ) {

    return;

  }

  document

    .getElementById("modalOverlay")

    ?.classList.remove("active");

}

/* =========================================

   EVENTOS

========================================= */

document.addEventListener(

  "keydown",

  event => {

    if (event.key === "Escape") {

      cerrarMenuMovil();

      cerrarModal();

    }

  }

);

window.addEventListener(

  "resize",

  () => {

    if (window.innerWidth > 760) {

      cerrarMenuMovil();

    }

  }

);

/* =========================================

   EXPONER FUNCIONES AL HTML

========================================= */

window.cambiarSeccion =

  cambiarSeccion;

window.abrirMenuMovil =

  abrirMenuMovil;

window.cerrarMenuMovil =

  cerrarMenuMovil;

window.solicitarServicio =

  solicitarServicio;

window.activarAlerta =

  activarAlerta;

window.hablarAsesor =

  hablarAsesor;

window.verDetalle =

  verDetalle;

window.verMembresia =

  verMembresia;

window.agregarVehiculo =

  agregarVehiculo;

window.cerrarModalVehiculo = cerrarModalVehiculo;

window.guardarNuevoVehiculo = guardarNuevoVehiculo;

window.establecerVehiculoPrincipal = establecerVehiculoPrincipal;

window.eliminarVehiculo = eliminarVehiculo;

window.mostrarTerminos =

  mostrarTerminos;

window.abrirNotificaciones =

  abrirNotificaciones;

window.abrirMenuUsuario =

  abrirMenuUsuario;

window.cerrarSesion =

  cerrarSesion;

window.cerrarModal =

  cerrarModal;

window.filtrarHistorial =

  filtrarHistorial;

window.abrirAuxilioVial = abrirAuxilioVial;

window.seleccionarTipoAuxilioVial = seleccionarTipoAuxilioVial;

window.confirmarAuxilioVial = confirmarAuxilioVial;

window.cerrarAuxilioVial = cerrarAuxilioVial;

window.cerrarNotificaciones = cerrarNotificaciones;

window.marcarNotificacionLeida = marcarNotificacionLeida;

window.marcarTodasNotificacionesLeidas = marcarTodasNotificacionesLeidas;

window.mostrarModal = mostrarModal;

window.abrirCotizacionGrua = abrirCotizacionGrua;

window.cerrarCotizacionGrua = cerrarCotizacionGrua;

window.actualizarFormularioGrua = actualizarFormularioGrua;

window.enviarSolicitudCotizacionGrua = enviarSolicitudCotizacionGrua;

window.abrirCotizacionesGruaExistentes = abrirCotizacionesGruaExistentes;

window.autorizarCotizacionGrua = autorizarCotizacionGrua;

iniciarFirebase();

/* =========================================

   COBERTURA DE MEMBRESÍA DEL VEHÍCULO

========================================= */

document.addEventListener("change", event => {

  if (event.target?.name !== "nuevoVehiculoCobertura") return;

  const sinMembresia = event.target.value === "sin_membresia";

  const avisoSinMembresia = document.getElementById("vehicleNoMembershipNotice");

  const avisoAutorizacion = document.getElementById("vehicleAuthorizationNotice");

  if (avisoSinMembresia) avisoSinMembresia.hidden = !sinMembresia;

  if (avisoAutorizacion) avisoAutorizacion.hidden = sinMembresia;

});

/* =========================================

   MECÁNICA AS CLICK — CITAS DEL CLIENTE

   Independiente de solicitudes de asistencia vial.

========================================= */

const mecanicaCliente = {

  iniciado: false, guardando: false, uid: "", vehiculos: [], cancelando: new Set(),

  turnos: new Map(), detenerAgenda: null, detenerCitas: null, versionAgenda: 0

};

const mecanicaEl = id => document.getElementById(id);

function mecanicaAhoraMX() {

  const partes = new Intl.DateTimeFormat("en-CA", {

    timeZone: "America/Mexico_City", year:"numeric", month:"2-digit", day:"2-digit",

    hour:"2-digit", minute:"2-digit", hourCycle:"h23"

  }).formatToParts(new Date());

  const p = Object.fromEntries(partes.map(x => [x.type,x.value]));

  return { fecha: p.year+"-"+p.month+"-"+p.day, hora:p.hour+":"+p.minute };

}

function mecanicaModalidadCliente() {

  return document.querySelector('input[name="mecanicaModalidad"]:checked')?.value || "taller";

}

function mecanicaMensajeCliente(mensaje) {

  const el=mecanicaEl("mecanicaDisponibilidad");

  if(el) el.textContent=mensaje;

}

// Selección múltiple de servicios sin modificar el index.html existente.

function mecanicaInstalarServiciosMultiples() {

  const select=mecanicaEl("mecanicaServicio");

  if(!select || select.tagName!=="SELECT") return;

  const opciones=Array.from(select.options).filter(o=>o.value);

  const campo=document.createElement("fieldset");

  campo.id="mecanicaServicio";

  campo.style.cssText="min-width:0;margin:0;padding:10px 12px;border:1px solid #cbd7e5;border-radius:8px";

  const leyenda=document.createElement("legend");

  leyenda.textContent="Servicios";

  leyenda.style.cssText="color:#536980;font-weight:600;font-size:14px;padding:0 4px";

  campo.append(leyenda);

  opciones.forEach(opcion=>{

    const etiqueta=document.createElement("label");

    etiqueta.style.cssText="display:flex;flex-direction:row;align-items:center;gap:8px;padding:5px 0;cursor:pointer";

    const casilla=document.createElement("input");

    casilla.type="checkbox";casilla.name="mecanicaServicios";casilla.value=opcion.value;

    casilla.dataset.nombre=opcion.textContent;

    casilla.style.cssText="width:auto;min-width:16px;padding:0;accent-color:#1f6fe5";

    casilla.checked=opcion.selected;

    const texto=document.createElement("span");texto.textContent=opcion.textContent;

    etiqueta.append(casilla,texto);campo.append(etiqueta);

  });

  const nota=document.createElement("small");

  nota.textContent="Un servicio: 1 hora. Dos o más: 2 horas. Cabina confirma cobertura y trabajos adicionales.";

  nota.style.cssText="display:block;color:#536980;font-size:12px;line-height:1.5;margin-top:8px";

  campo.append(nota);

  const etiquetaAnterior=select.closest("label");

  if(etiquetaAnterior) etiquetaAnterior.replaceWith(campo);

  else select.replaceWith(campo);

}

function mecanicaServiciosSeleccionados() {

  return Array.from(mecanicaEl("mecanicaServicio")?.querySelectorAll('input[name="mecanicaServicios"]:checked')||[])

    .map(x=>({id:x.value,nombre:x.dataset.nombre}));

}

function mecanicaActualizarBoton() {

  const boton=mecanicaEl("mecanicaAgendarBtn");

  if(!boton) return;

  boton.disabled=mecanicaCliente.guardando || !usuarioActual ||

    !mecanicaCliente.turnos.has(mecanicaEl("mecanicaHorario")?.value) ||

    !mecanicaCliente.vehiculos.some(v=>v.id===mecanicaEl("mecanicaVehiculo")?.value) ||

    !mecanicaServiciosSeleccionados().length ||

    (mecanicaModalidadCliente()==="domicilio" && !mecanicaEl("mecanicaDireccion")?.value.trim());

}

function mecanicaOpcion(valor,texto) {

  const opcion=document.createElement("option");

  opcion.value=valor; opcion.textContent=texto;

  return opcion;

}

async function mecanicaCargarVehiculos(uid) {

  const select=mecanicaEl("mecanicaVehiculo");

  if(!select) return;

  select.disabled=true;

  mecanicaCliente.vehiculos=[];

  select.replaceChildren(mecanicaOpcion("","Cargando vehículos..."));

  try {

    const snap=await firestoreGetDocs(firestoreCollection(db,"usuarios",uid,"vehiculos"));

    if(usuarioActual?.uid!==uid || mecanicaCliente.uid!==uid) return;

    mecanicaCliente.vehiculos=snap.docs.map(x=>({...x.data(),id:x.id}));

    select.replaceChildren(mecanicaOpcion("","Selecciona tu vehículo"));

    mecanicaCliente.vehiculos.forEach(v=>{

      const nombre=[v.marca,v.subMarca||v.modelo,v.placas].filter(Boolean).join(" · ");

      select.append(mecanicaOpcion(v.id,nombre||"Vehículo registrado"));

    });

    if(mecanicaCliente.vehiculos.length) {

      select.disabled=false;

      const principal=mecanicaCliente.vehiculos.find(v=>v.principal===true);

      if(principal) select.value=principal.id;

    } else select.replaceChildren(mecanicaOpcion("","Registra un vehículo en el menú Vehículos"));

  } catch(e) {

    console.warn("Mecánica: error al consultar vehículos",e);

    select.replaceChildren(mecanicaOpcion("","No se pudieron cargar los vehículos"));

  }

  mecanicaActualizarBoton();

}

function mecanicaDuracionCliente() {

  return mecanicaServiciosSeleccionados().length>1 ? 2 : 1;

}

function mecanicaHoraTexto(h) {return String(h).padStart(2,"0")+":00";}

function mecanicaIdsTurnos(fecha,modalidad) {

  return [1,2,3,4,5].map(n=>fecha+"_"+modalidad+"_"+n);

}

function mecanicaHorariosLibres(reservas,fecha,modalidad,duracion,ahora=mecanicaAhoraMX()) {

  if(!["taller","domicilio"].includes(modalidad) || fecha<ahora.fecha ||

    ![1,2].includes(duracion) || reservas.length>=5) return [];

  const ids=mecanicaIdsTurnos(fecha,modalidad);

  if(reservas.some(r=>!ids.includes(r.id)||r.fecha!==fecha||r.modalidad!==modalidad||

    r.estado!=="reservado"||!Number.isInteger(r.horaInicio)||r.horaInicio<9||

    ![1,2].includes(r.duracion)||r.horaInicio+r.duracion>18)) return [];

  const libres=[];

  for(let hora=9;hora+duracion<=18;hora++){

    if(fecha===ahora.fecha&&mecanicaHoraTexto(hora)<=ahora.hora) continue;

    if(reservas.some(r=>hora<r.horaInicio+r.duracion && r.horaInicio<hora+duracion)) continue;

    libres.push({horaInicio:hora,hora:mecanicaHoraTexto(hora),fin:mecanicaHoraTexto(hora+duracion),duracion});

  }

  return libres;

}

function mecanicaEscucharAgenda() {

  const select=mecanicaEl("mecanicaHorario");

  const fecha=mecanicaEl("mecanicaFecha")?.value||"";

  const modalidad=mecanicaModalidadCliente();

  const duracion=mecanicaDuracionCliente();

  if(!select) return;

  const anterior=select.value;

  const version=++mecanicaCliente.versionAgenda;

  mecanicaCliente.detenerAgenda?.();

  mecanicaCliente.detenerAgenda=null;

  mecanicaCliente.turnos.clear();

  select.disabled=true;

  select.replaceChildren(mecanicaOpcion("","Selecciona una fecha"));

  mecanicaActualizarBoton();

  if(!usuarioActual || !db || !firestoreOnSnapshot) {

    mecanicaMensajeCliente("Inicia sesión para consultar la disponibilidad."); return;

  }

  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha<mecanicaAhoraMX().fecha) {

    mecanicaMensajeCliente("Selecciona una fecha vigente."); return;

  }

  mecanicaMensajeCliente("Consultando horarios de 09:00 a 18:00...");

  const consulta=firestoreQuery(firestoreCollection(db,"mecanicaTurnos"),

    firestoreWhere("fecha","==",fecha),firestoreWhere("modalidad","==",modalidad));

  mecanicaCliente.detenerAgenda=firestoreOnSnapshot(consulta,{includeMetadataChanges:true},snap=>{

    if(version!==mecanicaCliente.versionAgenda) return;

    if(snap.metadata.fromCache) {

      mecanicaCliente.turnos.clear();select.disabled=true;

      select.replaceChildren(mecanicaOpcion("","Verificando disponibilidad..."));

      mecanicaActualizarBoton();return;

    }

    const preferido=select.value||anterior;

    const reservas=snap.docs.map(x=>({...x.data(),id:x.id}));

    const disponibles=mecanicaHorariosLibres(reservas,fecha,modalidad,duracion);

    mecanicaCliente.turnos=new Map(disponibles.map(x=>[String(x.horaInicio),x]));

    select.replaceChildren(mecanicaOpcion("",disponibles.length?"Selecciona un horario":"Sin horarios disponibles"));

    disponibles.forEach(x=>select.append(mecanicaOpcion(String(x.horaInicio),x.hora+" a "+x.fin+" h")));

    select.disabled=!disponibles.length;

    if(mecanicaCliente.turnos.has(preferido)) select.value=preferido;

    mecanicaMensajeCliente(disponibles.length

      ? "Duración: "+duracion+" h. Citas ocupadas: "+reservas.length+" de 5. Cabina confirmará la atención."

      : (reservas.length>=5?"Cupo completo: 5 citas para esta fecha.":"No hay horarios libres para la duración seleccionada. Elige otra fecha."));

    mecanicaActualizarBoton();

  },e=>{

    if(version!==mecanicaCliente.versionAgenda) return;

    console.warn("Mecánica: consulta de agenda",e);

    mecanicaCliente.turnos.clear();

    select.disabled=true;

    select.replaceChildren(mecanicaOpcion("","Agenda no disponible"));

    mecanicaMensajeCliente("No fue posible consultar la agenda. Comprueba que esté habilitada en Firebase.");

    mecanicaActualizarBoton();

  });

}

function mecanicaEscucharMisCitas(uid) {

  mecanicaCliente.detenerCitas?.();

  const lista=mecanicaEl("mecanicaMisCitas");

  if(!lista) return;

  lista.textContent="Consultando tus citas...";

  const consulta=firestoreQuery(firestoreCollection(db,"mecanicaCitas"),firestoreWhere("uidCliente","==",uid));

  mecanicaCliente.detenerCitas=firestoreOnSnapshot(consulta,snap=>{

    if(mecanicaCliente.uid!==uid) return;

    const citas=snap.docs.map(x=>({...x.data(),id:x.id})).sort((a,b)=>

      (String(b.fecha||"")+" "+String(b.hora||"")).localeCompare(String(a.fecha||"")+" "+String(a.hora||"")));

    lista.replaceChildren();

    if(!citas.length) {lista.textContent="Todavía no tienes citas de mecánica."; return;}

    const estados={solicitada:"Pendiente de confirmación",confirmada:"Confirmada",en_proceso:"En atención",finalizada:"Finalizada",cancelada:"Cancelada",rechazada:"No autorizada"};

    citas.forEach(c=>{

      const fila=document.createElement("div");

      fila.style.cssText="padding:12px 0;border-bottom:1px solid #dce5f0";

      const titulo=document.createElement("strong");

      titulo.textContent=[c.fecha,c.hora+(c.duracion?" a "+mecanicaHoraTexto(c.horaInicio+c.duracion):""),c.modalidad==="taller"?"En taller":"A domicilio"].filter(Boolean).join(" · ");

      const detalle=document.createElement("p");

      const estado=c.estado==="cancelada"

        ? (c.canceladaPor==="cliente"?"Cancelada por cliente":c.canceladaPor==="admin"?"Cancelada por cabina":"Cancelada")

        : (estados[c.estado]||"Consultar con cabina");

      detalle.textContent=[c.servicioNombre||c.servicio,c.vehiculoNombre,estado].filter(Boolean).join(" · ");

      detalle.style.margin="6px 0 0";

      fila.append(titulo,detalle);

      if(c.estado==="cancelada" && c.fechaCancelacion?.toDate) {

        const fechaCancelada=document.createElement("small");

        fechaCancelada.textContent="Cancelación: "+c.fechaCancelacion.toDate().toLocaleString("es-MX",{timeZone:"America/Mexico_City"});

        fila.append(fechaCancelada);

      }

      if(["solicitada","confirmada"].includes(c.estado)) {

        const cancelar=document.createElement("button");

        cancelar.type="button"; cancelar.textContent="Cancelar cita";

        cancelar.style.cssText="display:block;margin-top:10px;padding:8px 12px;border:1px solid #c82431;border-radius:8px;background:#fff;color:#c82431;cursor:pointer;font:inherit;font-weight:700";

        cancelar.disabled=mecanicaCliente.cancelando.has(c.id);

        cancelar.addEventListener("click",()=>mecanicaCancelarCitaCliente(c.id,cancelar));

        fila.append(cancelar);

      }

      lista.append(fila);

    });

  },e=>{

    console.warn("Mecánica: consulta de citas",e);

    if(mecanicaCliente.uid===uid) lista.textContent="No fue posible consultar tus citas.";

  });

}

async function mecanicaCancelarCitaCliente(citaId,boton) {

  if(!usuarioActual || !db || !firestoreRunTransaction || mecanicaCliente.cancelando.has(citaId)) return;

  if(!window.confirm("¿Cancelar esta cita de mecánica? El horario se liberará y la cita quedará en tu historial.")) return;

  const uid=usuarioActual.uid;

  mecanicaCliente.cancelando.add(citaId);

  if(boton) boton.disabled=true;

  try {

    const citaRef=firestoreDoc(db,"mecanicaCitas",citaId);

    await firestoreRunTransaction(db,async tx=>{

      const citaSnap=await tx.get(citaRef);

      if(!citaSnap.exists()) throw new Error("La cita ya no existe.");

      const c=citaSnap.data();

      if(c.uidCliente!==uid || !["solicitada","confirmada"].includes(c.estado))

        throw new Error("Esta cita ya no se puede cancelar desde el cliente. Consulta con cabina.");

      if(!mecanicaIdsTurnos(c.fecha,c.modalidad).includes(c.turnoId))

        throw new Error("No se pudo verificar el horario de esta cita.");

      const turnoRef=firestoreDoc(db,"mecanicaTurnos",c.turnoId);

      const turnoSnap=await tx.get(turnoRef);

      if(!turnoSnap.exists()) throw new Error("No se encontró el turno de la cita. Consulta con cabina.");

      const t=turnoSnap.data();

      if(t.citaId!==citaId || t.estado!=="reservado" || t.fecha!==c.fecha ||

        t.modalidad!==c.modalidad || t.horaInicio!==c.horaInicio || t.duracion!==c.duracion)

        throw new Error("El turno no coincide con tu cita. Consulta con cabina.");

      tx.update(citaRef,{

        estado:"cancelada",canceladaPor:"cliente",fechaCancelacion:firestoreServerTimestamp(),

        actualizadoEn:firestoreServerTimestamp()

      });

      tx.delete(turnoRef);

    });

    mostrarModal("✓","Cita cancelada","La cita se canceló y el horario quedó liberado. Puedes consultarla en tu historial.");

  } catch(e) {

    console.error("Mecánica: error cancelando cita",e);

    mostrarModal("⚠","No se canceló la cita",e.code==="permission-denied"?

      "No fue posible autorizar la cancelación. Comunícate con cabina.":(e.message||"Revisa tu conexión."));

  } finally {

    mecanicaCliente.cancelando.delete(citaId);

    if(boton) boton.disabled=false;

  }

}

async function mecanicaSolicitarCita() {

  if(mecanicaCliente.guardando || !usuarioActual || !firestoreRunTransaction) return;

  const form=mecanicaEl("mecanicaCitaForm");

  if(!form?.reportValidity()) return;

  const uid=usuarioActual.uid;

  const modalidad=mecanicaModalidadCliente();

  const fecha=mecanicaEl("mecanicaFecha").value;

  const horarioElegido=mecanicaEl("mecanicaHorario").value;

  const vehiculoId=mecanicaEl("mecanicaVehiculo").value;

  const vehiculo=mecanicaCliente.vehiculos.find(v=>v.id===vehiculoId);

  const seleccion=mecanicaServiciosSeleccionados();

  const servicios=seleccion.map(x=>x.id);

  const servicio=servicios[0]||"";

  const servicioNombre=seleccion.map(x=>x.nombre).join(", ");

  const turno=mecanicaCliente.turnos.get(horarioElegido);

  const duracion=servicios.length>1?2:1;

  const direccion=modalidad==="domicilio"?mecanicaEl("mecanicaDireccion").value.trim():"";

  const observaciones=mecanicaEl("mecanicaObservaciones").value.trim();

  if(!turno || !vehiculo || !servicio || !["taller","domicilio"].includes(modalidad) ||

    turno.duracion!==duracion || (modalidad==="domicilio"&&!direccion)) {

    mecanicaMensajeCliente("Revisa los datos y selecciona un horario disponible."); return;

  }

  if(direccion.length>500 || observaciones.length>1000) {

    mecanicaMensajeCliente("La dirección admite 500 caracteres y las observaciones 1000.");return;

  }

  if(!window.confirm("¿Solicitar "+servicioNombre+" para "+fecha+" a las "+turno.hora+" h? Cabina confirmará la atención y la duración.")) return;

  mecanicaCliente.guardando=true;

  mecanicaActualizarBoton();

  mecanicaMensajeCliente("Registrando solicitud...");

  try {

    const citaRef=firestoreDoc(firestoreCollection(db,"mecanicaCitas"));

    const ids=mecanicaIdsTurnos(fecha,modalidad);

    const vehiculoRef=firestoreDoc(db,"usuarios",uid,"vehiculos",vehiculoId);

    await firestoreRunTransaction(db,async tx=>{

      const turnosSnap=await Promise.all(ids.map(id=>tx.get(firestoreDoc(db,"mecanicaTurnos",id))));

      const vSnap=await tx.get(vehiculoRef);

      const reservas=turnosSnap.filter(s=>s.exists()).map(s=>({...s.data(),id:s.id}));

      const libres=mecanicaHorariosLibres(reservas,fecha,modalidad,duracion);

      const libre=libres.find(x=>x.horaInicio===turno.horaInicio);

      const turnoId=ids.find((id,i)=>!turnosSnap[i].exists());

      if(!libre || !turnoId) throw new Error("El horario o el cupo ya no están disponibles.");

      const turnoRef=firestoreDoc(db,"mecanicaTurnos",turnoId);

      if(!vSnap.exists()) throw new Error("El vehículo ya no está registrado.");

      const v=vSnap.data();

      const vehiculoNombre=[v.marca,v.subMarca||v.modelo,v.placas].filter(Boolean).join(" · ").slice(0,200);

      tx.set(citaRef,{

        uidCliente:uid, turnoId, fecha, hora:turno.hora, horaInicio:turno.horaInicio, duracion, modalidad, vehiculoId, vehiculoNombre,

        servicio, servicios, servicioNombre, direccion, observaciones, estado:"solicitada",

        creadoEn:firestoreServerTimestamp()

      });

      tx.set(turnoRef,{fecha,modalidad,horaInicio:turno.horaInicio,duracion,estado:"reservado",citaId:citaRef.id,creadoEn:firestoreServerTimestamp()});

    });

    mecanicaEl("mecanicaObservaciones").value="";

    mecanicaEl("mecanicaHorario").value="";

    mecanicaMensajeCliente("Cita solicitada correctamente. Espera la confirmación de cabina.");

    mostrarModal("✓","Cita solicitada","Tu cita quedó registrada. Consulta el estado en Mis citas.");

  } catch(e) {

    console.error("Mecánica: no se pudo registrar la cita",e);

    mecanicaMensajeCliente("No se pudo registrar la cita. Verifica la disponibilidad e inténtalo de nuevo.");

    mostrarModal("⚠","No se registró la cita",e.code==="permission-denied"?

      "La agenda aún no está habilitada para reservas. Comunícate con cabina.":(e.message||"Revisa tu conexión."));

  } finally {

    mecanicaCliente.guardando=false;

    mecanicaActualizarBoton();

  }

}

function mecanicaActualizarModalidad() {

  const domicilio=mecanicaModalidadCliente()==="domicilio";

  const campo=mecanicaEl("mecanicaDomicilioCampo");

  const direccion=mecanicaEl("mecanicaDireccion");

  if(campo) campo.hidden=!domicilio;

  if(direccion) {direccion.disabled=!domicilio;direccion.required=domicilio;direccion.maxLength=500;}

  mecanicaEscucharAgenda();

}

function inicializarMecanicaCliente() {

  if(!mecanicaEl("mecanicaCitaForm")) return;

  if(!mecanicaCliente.iniciado) {

    mecanicaCliente.iniciado=true;

    mecanicaInstalarServiciosMultiples();

    const fecha=mecanicaEl("mecanicaFecha");

    fecha.min=mecanicaAhoraMX().fecha;

    if(!fecha.value) fecha.value=fecha.min;

    mecanicaEl("mecanicaObservaciones").maxLength=1000;

    mecanicaEl("mecanicaAgendarBtn").addEventListener("click",mecanicaSolicitarCita);

    mecanicaEl("mecanicaCitaForm").addEventListener("submit",e=>{e.preventDefault();mecanicaSolicitarCita();});

    fecha.addEventListener("change",mecanicaEscucharAgenda);

    document.querySelectorAll('input[name="mecanicaModalidad"]').forEach(el=>el.addEventListener("change",mecanicaActualizarModalidad));

    mecanicaEl("mecanicaServicio").addEventListener("change",mecanicaEscucharAgenda);

    ["mecanicaVehiculo","mecanicaHorario","mecanicaDireccion"].forEach(id=>

      mecanicaEl(id)?.addEventListener("input",mecanicaActualizarBoton));

  }

  if(!usuarioActual || !db || !firestoreGetDocs) {

    mecanicaMensajeCliente("Conectando con tu cuenta..."); return;

  }

  const uid=usuarioActual.uid;

  mecanicaCliente.uid=uid;

  mecanicaCargarVehiculos(uid);

  mecanicaEscucharMisCitas(uid);

  mecanicaActualizarModalidad();

}

function cerrarEscuchasMecanicaCliente() {

  ++mecanicaCliente.versionAgenda;

  mecanicaCliente.detenerAgenda?.(); mecanicaCliente.detenerAgenda=null;

  mecanicaCliente.detenerCitas?.(); mecanicaCliente.detenerCitas=null;

  mecanicaCliente.turnos.clear();

}
