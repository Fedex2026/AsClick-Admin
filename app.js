rules_version = '2';

service cloud.firestore {

  match /databases/{database}/documents {

    // FUNCIONES GENERALES

    function signedIn() {

      return request.auth != null;

    }

    function esAdmin() {

      return signedIn()

        && exists(/databases/$(database)/documents/usuarios/$(request.auth.uid))

        && get(/databases/$(database)/documents/usuarios/$(request.auth.uid)).data.rol == "admin"

        && get(/databases/$(database)/documents/usuarios/$(request.auth.uid)).data.activo == true;

    }

    function proveedorGruaAutorizado(proveedorId) {

      return exists(/databases/$(database)/documents/proveedores/$(proveedorId))

        && get(/databases/$(database)/documents/proveedores/$(proveedorId)).data.activo == true

        && get(/databases/$(database)/documents/proveedores/$(proveedorId)).data.autorizado == true

        && get(/databases/$(database)/documents/proveedores/$(proveedorId)).data.tipoProveedor == "grua";

    }

    function cotizacionGruaValida(solicitudId, proveedorId) {

      return exists(/databases/$(database)/documents/solicitudes/$(solicitudId)/cotizaciones/$(proveedorId))

        && get(/databases/$(database)/documents/solicitudes/$(solicitudId)/cotizaciones/$(proveedorId)).data.proveedorUid == proveedorId

        && get(/databases/$(database)/documents/solicitudes/$(solicitudId)/cotizaciones/$(proveedorId)).data.estado == "enviada";

    }

    // USUARIOS Y MEMBRESIAS: activacion exclusiva del administrador.

    function perfilPendienteSeguro(d) {

      return d.get("rol", "cliente") == "cliente"

        && d.get("activo", true) == true

        && d.get("puedeUsarAlertas", false) == false

        && d.get("tarifa", "publico_general") == "publico_general"

        && d.get("vigencia", "") == ""

        && (

          (d.get("tieneMembresia", false) == false

            && d.get("numeroMiembro", "") == ""

            && d.get("estadoMembresia", "sin_membresia") == "sin_membresia")

          ||

          (d.get("tieneMembresia", false) == true

            && d.estadoMembresia == "pendiente_activacion"

            && d.numeroMiembro is string

            && d.numeroMiembro.matches("ASC-[0-9]{6}")

            && getAfter(/databases/$(database)/documents/membresias/$(d.numeroMiembro)).data.uidUsuario == request.auth.uid

            && getAfter(/databases/$(database)/documents/membresias/$(d.numeroMiembro)).data.estadoMembresia == "pendiente_activacion")

        );

    }

    function camposPerfilRegistro() {

      return ["uid","nombre","telefono","correo","rol","tipoCliente",

        "tieneMembresia","numeroMiembro","estadoMembresia","tipoMembresia",

        "vigencia","tarifa","puedeUsarAlertas","afiliacionGremial","afiliaciones",

        "marca","subMarca","color","placas","serie","vehiculoPrincipal",

        "activo","fechaRegistro","actualizadoEn"];

    }

    function vehiculoSinActivar(d) {

      return d.get("membresiaAplicada", false) == false

        && d.get("puedeUsarAlertas", false) == false

        && d.get("estadoMembresiaVehiculo", "sin_membresia") in

          ["sin_membresia","pendiente_autorizacion","pendiente_activacion"]

        && d.get("estadoMembresia", "sin_membresia") in

          ["sin_membresia","pendiente_autorizacion","pendiente_activacion"]

        && d.get("tieneMembresia", false) == false

        && d.get("tarifa", "publico_general") == "publico_general"

        && d.get("autorizacionEstado", "pendiente") in ["pendiente",""]

        && !d.keys().hasAny(["fechaInicio","fechaFin","inicioVigencia",

          "finVigencia","vigencia","autorizacionAprobadaEn","numeroMiembro","numeroMembresia"]);

    }

    match /usuarios/{userId} {

      allow create: if signedIn() && request.auth.uid == userId

        && request.resource.data.keys().hasOnly(camposPerfilRegistro())

        && request.resource.data.get("uid", userId) == userId

        && perfilPendienteSeguro(request.resource.data)

        && request.resource.data.get("vehiculoPrincipal", {}).keys()

          .hasOnly(["marca","subMarca","color","placas","serie"]);

      allow read: if signedIn() && (request.auth.uid == userId || esAdmin());

      allow update: if esAdmin() || (signedIn() && request.auth.uid == userId

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          "nombre","telefono","correo","actualizadoEn","fcmToken",

          "fcmTokenActualizadoEn","foto","fotoURL"

        ]));

      allow delete: if false;

    }

    match /usuarios/{userId}/vehiculos/{vehiculoId} {

      allow read: if signedIn() && (request.auth.uid == userId || esAdmin());

      allow create: if signedIn() && request.auth.uid == userId

        && vehiculoSinActivar(request.resource.data);

      allow update: if esAdmin() || (signedIn() && request.auth.uid == userId

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          "marca","subMarca","color","placas","serie","modelo","anio","actualizadoEn"

        ]));

      allow delete: if signedIn() && request.auth.uid == userId

        && vehiculoSinActivar(resource.data);

    }

    match /membresias/{id} {

      allow get: if signedIn() && (esAdmin() || resource == null

        || resource.data.get("uidUsuario", "") == request.auth.uid

        || (resource.data.get("uidUsuario", "") == ""

          && resource.data.estado == "disponible"));

      allow list: if esAdmin();

      allow create: if esAdmin();

      allow update: if esAdmin() || (signedIn()

        && resource.data.get("uidUsuario", "") == ""

        && resource.data.estado == "disponible"

        && resource.data.estadoMembresia == "pendiente_activacion"

        && request.resource.data.numeroMembresia == id

        && request.resource.data.uidUsuario == request.auth.uid

        && request.resource.data.estado == "asignada"

        && request.resource.data.estadoMembresia == "pendiente_activacion"

        && request.resource.data.puedeUsarAlertas == false

        && request.resource.data.fechaVinculacion == request.time

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          "numeroMembresia","uidUsuario","correo","nombreRegistro","telefonoRegistro",

          "estado","estadoMembresia","puedeUsarAlertas","tipoCliente","fechaVinculacion",

          "marcaRegistro","subMarcaRegistro","colorRegistro","placasRegistro","serieRegistro"

        ])

        && !exists(/databases/$(database)/documents/usuarios/$(request.auth.uid))

        && getAfter(/databases/$(database)/documents/usuarios/$(request.auth.uid)).data.numeroMiembro == id

        && getAfter(/databases/$(database)/documents/usuarios/$(request.auth.uid)).data.estadoMembresia == "pendiente_activacion");

      allow delete: if false;

    }

    // SERVICIOS

    match /evaluacionesAdmin/{evaluacionId} {

      allow read, create, update: if esAdmin();

      allow delete: if false;

    }

    match /servicios/{servicioId} {

      // Cancelación confirmada: únicamente administrador y campos de esta operación.

      allow update: if esAdmin()

        && !(resource.data.get("estado", "") in ["finalizado","finalizada","terminado","completado"])

        && request.resource.data.estado == "cancelado"

        && request.resource.data.fechaCancelacion == request.time

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          "estado","cancelacionSolicitada","fechaCancelacion","actualizadoEn"

        ]);

      allow create: if signedIn()

        && request.resource.data.usuarioId == request.auth.uid;

      allow read: if signedIn()

        && (

          resource.data.usuarioId == request.auth.uid

          || esAdmin()

        );

      allow update: if signedIn()

        && resource.data.usuarioId == request.auth.uid

        && request.resource.data.usuarioId == resource.data.usuarioId

        && (

          (

            !(resource.data.get("estado", "") in ["cancelado","cancelada"])

            && request.resource.data.estado == "finalizado"

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "estado",

                "finalizadoEn",

                "fechaFinalizacion",

                "calificacion",

                "nombreAtendio",

                "observaciones",

                "recomendaria",

                "encuestaContestada",

                "fechaEncuesta"

              ])

          )

          ||

          (

            request.resource.data.clienteConfirmoArribo == true

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "clienteConfirmoArribo",

                "fechaConfirmacionArriboCliente"

              ])

          )

          ||

          (

            request.resource.data.calificado == true

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "calificacion",

                "calificado"

              ])

          )

          ||

          (

            resource.data.estado == "pendiente_cotizacion"

            && request.resource.data.estado == "asignado"

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "estado",

                "asignacion",

                "precioAutorizado",

                "proveedorAsignadoUid",

                "fechaAsignacion",

                "actualizadoEn"

              ])

          )

        );

      allow delete: if esAdmin();

    }

    // SOLICITUDES

    match /solicitudes/{solicitudId} {

      // El cliente solo solicita la cancelación de su propio servicio.

      allow update: if signedIn()

        && resource.data.uidCliente == request.auth.uid

        && !(resource.data.get("estado", "") in [

          "finalizado","finalizada","terminado","completado","cancelado","cancelada"

        ])

        && resource.data.get("cancelacionSolicitada", false) != true

        && request.resource.data.cancelacionSolicitada == true

        && request.resource.data.fechaSolicitudCancelacion == request.time

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          "cancelacionSolicitada","fechaSolicitudCancelacion"

        ]);

      allow create: if signedIn()

        && (

          esAdmin()

          || request.resource.data.uidCliente == request.auth.uid

        );

      allow read: if signedIn()

        && (

          esAdmin()

          ||

          resource.data.uidCliente == request.auth.uid

          ||

          (

            exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

            && (

              resource.data.estado == "pendiente_cabina"

              ||

              (

                resource.data.estado == "pendiente_cotizacion"

                && resource.data.tipoServicio == "grua"

                && proveedorGruaAutorizado(request.auth.uid)

              )

            )

          )

          ||

          (

            exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

            && resource.data.asignacion.uidProveedor == request.auth.uid

          )

        );

      allow update: if signedIn()

        && (

          esAdmin()

          ||

          (

            resource.data.uidCliente == request.auth.uid

            && request.resource.data.uidCliente == resource.data.uidCliente

            && request.resource.data.clienteConfirmoArribo == true

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "clienteConfirmoArribo",

                "fechaConfirmacionArriboCliente"

              ])

          )

          ||

          (

            resource.data.uidCliente == request.auth.uid

            && request.resource.data.uidCliente == resource.data.uidCliente

            && resource.data.estado == "finalizado"

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "calificacionCliente"

              ])

          )

          ||

          (

            resource.data.uidCliente == request.auth.uid

            && request.resource.data.uidCliente == resource.data.uidCliente

            && resource.data.estado == "pendiente_cotizacion"

            && request.resource.data.estado == "asignado"

            && request.resource.data.cotizacionAutorizada == true

            && request.resource.data.proveedorAsignadoUid

               == request.resource.data.asignacion.uidProveedor

            && proveedorGruaAutorizado(

              request.resource.data.asignacion.uidProveedor

            )

            && cotizacionGruaValida(

              solicitudId,

              request.resource.data.asignacion.uidProveedor

            )

            && request.resource.data.precioAutorizado > 0

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "estado",

                "asignacion",

                "cotizacionAutorizada",

                "precioAutorizado",

                "proveedorAsignadoUid",

                "fechaAutorizacionCotizacion",

                "actualizadoEn"

              ])

          )

          ||

          (

            exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

            && resource.data.estado == "pendiente_cabina"

            && request.resource.data.estado == "asignado"

            && (

              !("asignacion" in resource.data)

              ||

              !("uidProveedor" in resource.data.asignacion)

              ||

              resource.data.asignacion.uidProveedor == ""

            )

            && request.resource.data.asignacion.uidProveedor == request.auth.uid

            && request.resource.data.uidCliente == resource.data.uidCliente

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "estado",

                "asignacion",

                "distanciaProveedorKm",

                "fechaAsignacion",

                "actualizadoEn"

              ])

          )

          ||

          (

            exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

            && resource.data.asignacion.uidProveedor == request.auth.uid

            && request.resource.data.asignacion.uidProveedor == request.auth.uid

            && request.resource.data.uidCliente == resource.data.uidCliente

            && (

              (

                resource.data.estado == "asignado"

                && request.resource.data.estado == "en_camino"

              )

              ||

              (

                resource.data.estado == "en_camino"

                && request.resource.data.estado == "arribo"

              )

              ||

              (

                resource.data.estado == "arribo"

                && (

                  request.resource.data.estado == "en_traslado"

                  ||

                  (

                    request.resource.data.estado == "finalizado"

                    && (

                      (

                        "servicio" in resource.data

                        && "tipo" in resource.data.servicio

                        && (

                          resource.data.servicio.tipo == "ajustador"

                          || resource.data.servicio.tipo == "Ajustador"

                          || resource.data.servicio.tipo == "abogado"

                          || resource.data.servicio.tipo == "Abogado"

                          || resource.data.servicio.tipo == "auxilio_vial"

                          || resource.data.servicio.tipo == "Auxilio vial"

                          || resource.data.servicio.tipo == "Auxilio Vial"

                        )

                      )

                      ||

                      (

                        "tipoServicio" in resource.data

                        && (

                          resource.data.tipoServicio == "ajustador"

                          || resource.data.tipoServicio == "Ajustador"

                          || resource.data.tipoServicio == "abogado"

                          || resource.data.tipoServicio == "Abogado"

                          || resource.data.tipoServicio == "auxilio_vial"

                          || resource.data.tipoServicio == "Auxilio vial"

                          || resource.data.tipoServicio == "Auxilio Vial"

                        )

                      )

                      ||

                      (

                        "tipo" in resource.data

                        && (

                          resource.data.tipo == "ajustador"

                          || resource.data.tipo == "Ajustador"

                          || resource.data.tipo == "abogado"

                          || resource.data.tipo == "Abogado"

                          || resource.data.tipo == "auxilio_vial"

                          || resource.data.tipo == "Auxilio vial"

                          || resource.data.tipo == "Auxilio Vial"

                        )

                      )

                    )

                  )

                )

              )

              ||

              (

                resource.data.estado == "en_traslado"

                && request.resource.data.estado == "destino"

              )

              ||

              (

                resource.data.estado == "destino"

                && request.resource.data.estado == "finalizado"

              )

            )

            && request.resource.data.diff(resource.data)

              .affectedKeys().hasOnly([

                "estado",

                "fechaEnCamino",

                "fechaArribo",

                "fechaInicioTraslado",

                "fechaLlegadaDestino",

                "fechaFinalizacion",

                "actualizadoEn"

              ])

          )

        );

      allow delete: if esAdmin();

      // COTIZACIONES DE GRUA

      match /cotizaciones/{proveedorId} {

        allow read: if signedIn()

          && (

            esAdmin()

            || request.auth.uid == proveedorId

            || get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.uidCliente == request.auth.uid

          );

        allow create: if signedIn()

          && request.auth.uid == proveedorId

          && proveedorGruaAutorizado(proveedorId)

          && get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.estado == "pendiente_cotizacion"

          && get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.tipoServicio == "grua"

          && request.resource.data.proveedorUid == proveedorId

          && request.resource.data.precio > 0;

        allow update: if signedIn()

          && (

            (

              request.auth.uid == proveedorId

              && proveedorGruaAutorizado(proveedorId)

              && resource.data.proveedorUid == proveedorId

              && request.resource.data.proveedorUid == proveedorId

            )

            ||

            (

              get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.uidCliente == request.auth.uid

              && resource.data.proveedorUid == proveedorId

              && request.resource.data.diff(resource.data)

                .affectedKeys().hasOnly([

                  "estado",

                  "autorizada",

                  "fechaAutorizacion"

                ])

              && request.resource.data.estado == "autorizada"

              && request.resource.data.autorizada == true

            )

            ||

            esAdmin()

          );

        allow delete: if esAdmin();

      }

      // RECHAZOS DE PROVEEDORES

      match /rechazos/{proveedorId} {

        allow create: if signedIn()

          && request.auth.uid == proveedorId

          && exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

          && request.resource.data.proveedorId == request.auth.uid

          && request.resource.data.keys().hasOnly([

            "proveedorId",

            "proveedorNombre",

            "fecha"

          ]);

        allow update: if signedIn()

          && request.auth.uid == proveedorId

          && exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

          && resource.data.proveedorId == request.auth.uid

          && request.resource.data.proveedorId == request.auth.uid

          && request.resource.data.diff(resource.data)

            .affectedKeys().hasOnly([

              "proveedorNombre",

              "fecha"

            ]);

        allow read: if esAdmin();

        allow read: if signedIn()

          && request.auth.uid == proveedorId;

        allow delete: if esAdmin();

      }

      // SEGUIMIENTO GPS DEL PROVEEDOR

      match /seguimiento/{documentoSeguimiento} {

        allow read: if esAdmin();

        allow read: if signedIn()

          && (

            get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.uidCliente == request.auth.uid

            ||

            get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.asignacion.uidProveedor == request.auth.uid

          );

        allow create: if signedIn()

          && documentoSeguimiento == "ubicacionProveedor"

          && exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

          && get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.asignacion.uidProveedor == request.auth.uid

          && request.resource.data.proveedorId == request.auth.uid

          && request.resource.data.keys().hasOnly([

            "proveedorId",

            "latitude",

            "longitude",

            "latitud",

            "longitud",

            "accuracy",

            "estado",

            "actualizadoEn"

          ]);

        allow update: if signedIn()

          && documentoSeguimiento == "ubicacionProveedor"

          && exists(/databases/$(database)/documents/proveedores/$(request.auth.uid))

          && get(/databases/$(database)/documents/solicitudes/$(solicitudId)).data.asignacion.uidProveedor == request.auth.uid

          && resource.data.proveedorId == request.auth.uid

          && request.resource.data.proveedorId == request.auth.uid

          && request.resource.data.diff(resource.data)

            .affectedKeys().hasOnly([

              "latitude",

              "longitude",

              "latitud",

              "longitud",

              "accuracy",

              "estado",

              "actualizadoEn"

            ]);

        allow delete: if esAdmin();

      }

    }

    // ALERTAS DE EMERGENCIA EXISTENTES

    // Se conserva la compatibilidad con seguimiento.js.

    // No utilizar para controlar alarmas fisicas.

    match /alertasEmergencia/{alertaId} {

      allow create: if signedIn()

        && (

          request.resource.data.usuarioId == request.auth.uid

          ||

          request.resource.data.uid == request.auth.uid

        );

      allow read: if true;

      allow update: if true;

      allow delete: if false;

      match /privado/{documentoPrivado} {

        allow create: if signedIn()

          && (

            get(/databases/$(database)/documents/alertasEmergencia/$(alertaId)).data.usuarioId == request.auth.uid

            ||

            get(/databases/$(database)/documents/alertasEmergencia/$(alertaId)).data.uid == request.auth.uid

          );

        allow read: if esAdmin();

        allow update: if esAdmin();

        allow delete: if false;

      }

      match /actualizaciones/{actualizacionId} {

        allow read: if true;

        allow create: if true;

        allow update: if false;

        allow delete: if false;

      }

    }

    // NOTIFICACIONES

    match /notificaciones/{notificacionId} {

      allow read: if signedIn()

        && (

          resource.data.uidUsuario == request.auth.uid

          || esAdmin()

        );

      allow create: if signedIn()

        && (

          request.resource.data.uidUsuario == request.auth.uid

          || esAdmin()

        );

      allow update: if signedIn()

        && (

          (

            resource.data.uidUsuario == request.auth.uid

            && request.resource.data.uidUsuario == resource.data.uidUsuario

          )

          ||

          esAdmin()

        );

      allow delete: if false;

    }

    // PROVEEDORES

    match /proveedores/{proveedorId} {

      allow create: if signedIn()

        && request.auth.uid == proveedorId

        && request.resource.data.uid == request.auth.uid

        && request.resource.data.activo == false

        && request.resource.data.estado == "pendiente"

        && request.resource.data.estadoSolicitud == "pendiente";

      allow read: if signedIn()

        && (

          request.auth.uid == proveedorId

          || esAdmin()

        );

      allow update: if signedIn()

        && (

          esAdmin()

          ||

          (

            request.auth.uid == proveedorId

            && (

              request.resource.data.diff(resource.data)

                .affectedKeys().hasOnly([

                  "disponible",

                  "estadoConexion",

                  "servicioActualId",

                  "ultimaActualizacion"

                ])

              ||

              (

                resource.data.get("foto", "") == ""

                && resource.data.get("fotoURL", "") == ""

                && request.resource.data.get("foto", "") != ""

                && request.resource.data.get("fotoURL", "")

                   == request.resource.data.get("foto", "")

                && request.resource.data.diff(resource.data)

                  .affectedKeys().hasOnly([

                    "foto",

                    "fotoURL",

                    "ultimaActualizacion"

                  ])

              )

              ||

              (

                request.resource.data.diff(resource.data)

                  .affectedKeys().hasOnly([

                    "fcmToken",

                    "fcmTokenActualizadoEn"

                  ])

                && request.resource.data.get("fcmToken", "") != ""

              )

            )

          )

        );

      allow delete: if false;

    }

    // UBICACIONES DE PROVEEDORES

    match /ubicacionesProveedores/{proveedorId} {

      allow read: if signedIn()

        && (

          request.auth.uid == proveedorId

          || esAdmin()

        );

      allow create, update: if signedIn()

        && request.auth.uid == proveedorId;

      allow delete: if false;

    }

    // =========================================

    // NUEVO SISTEMA DE ALARMAS AS CLICK

    // =========================================

    // DISPOSITIVOS DE ALARMA VEHICULAR

    match /dispositivosAlarma/{dispositivoId} {

      allow read: if signedIn()

        && (

          esAdmin()

          ||

          resource.data.uidUsuario == request.auth.uid

        );

      allow create, update, delete: if false;

    }

    // COMANDOS DE ACTIVACION Y DESACTIVACION

    match /comandosAlarma/{comandoId} {

      allow read: if signedIn()

        && (

          esAdmin()

          ||

          resource.data.uidUsuario == request.auth.uid

        );

      allow create, update, delete: if false;

    }

    // HISTORIAL DE ALARMAS

    match /historialAlarmas/{historialId} {

      allow read: if signedIn()

        && (

          esAdmin()

          ||

          resource.data.uidUsuario == request.auth.uid

        );

      allow create, update, delete: if false;

    }

    // SEGURIDAD PRIVADA

    // PIN protegidos, permisos y autorizaciones.

    // Acceso exclusivo mediante servidor autorizado.

    match /seguridadAlarmas/{dispositivoId} {

      allow read, write: if false;

    }

    // MECÁNICA AS CLICK — agenda automática, independiente de asistencia vial.

    function mecHoraValida(d) {

      return d.fecha is string

        && d.fecha.matches('[0-9]{4}-[0-9]{2}-[0-9]{2}')

        && d.modalidad in ['taller','domicilio']

        && d.horaInicio is int && d.horaInicio >= 9

        && d.duracion in [1,2] && d.horaInicio + d.duracion <= 18

        && request.time < timestamp.date(

          int(d.fecha[0:4]), int(d.fecha[5:7]), int(d.fecha[8:10])

        ) + duration.value(d.horaInicio + 6, 'h');

    }

    function mecBase(d) {

      return d.fecha + '_' + d.modalidad;

    }

    function mecIdValido(id,d) {

      return id in [

        mecBase(d)+'_1', mecBase(d)+'_2', mecBase(d)+'_3',

        mecBase(d)+'_4', mecBase(d)+'_5'

      ];

    }

    function mecSinTraslape(id, propio, d) {

      let ruta = /databases/$(database)/documents/mecanicaTurnos/$(id);

      return id == propio

        || !existsAfter(ruta)

        || (

          getAfter(ruta).data.estado == 'reservado'

          && (

            d.horaInicio + d.duracion <= getAfter(ruta).data.horaInicio

            || d.horaInicio >= getAfter(ruta).data.horaInicio + getAfter(ruta).data.duracion

          )

        );

    }

    function mecCupoValido(id,d) {

      let base = mecBase(d);

      return mecSinTraslape(base+'_1',id,d)

        && mecSinTraslape(base+'_2',id,d)

        && mecSinTraslape(base+'_3',id,d)

        && mecSinTraslape(base+'_4',id,d)

        && mecSinTraslape(base+'_5',id,d);

    }

    function mecCoincide(c,t,id) {

      return c.turnoId == id && c.fecha == t.fecha

        && c.modalidad == t.modalidad && c.horaInicio == t.horaInicio

        && c.duracion == t.duracion;

    }

    function mecCitaNuevaVinculada(id,d) {

      let ruta = /databases/$(database)/documents/mecanicaCitas/$(d.citaId);

      let c = getAfter(ruta).data;

      return !exists(ruta) && c.uidCliente == request.auth.uid

        && c.estado == 'solicitada' && c.creadoEn == request.time

        && mecCoincide(c,d,id);

    }

    function mecTurnoNuevoVinculado(citaId,d) {

      let ruta = /databases/$(database)/documents/mecanicaTurnos/$(d.turnoId);

      let t = getAfter(ruta).data;

      return !exists(ruta) && t.estado == 'reservado'

        && t.citaId == citaId && t.creadoEn == request.time

        && mecCoincide(d,t,d.turnoId);

    }

    // La cita y el turno se cancelan en la misma transacción.

    function mecTurnoLiberado(citaId,c) {

      let ruta = /databases/$(database)/documents/mecanicaTurnos/$(c.turnoId);

      let t = get(ruta).data;

      return t.citaId == citaId && t.estado == 'reservado'

        && mecCoincide(c,t,c.turnoId) && !existsAfter(ruta);

    }

    function mecPuedeLiberarTurno(turnoId,t) {

      let ruta = /databases/$(database)/documents/mecanicaCitas/$(t.citaId);

      let antes = get(ruta).data;

      let despues = getAfter(ruta).data;

      return mecCoincide(antes,t,turnoId)

        && despues.fechaCancelacion == request.time

        && despues.actualizadoEn == request.time

        && (

          (esAdmin() && antes.estado in ['solicitada','confirmada','en_proceso']

            && despues.estado in ['cancelada','rechazada'] && despues.canceladaPor == 'admin')

          || (signedIn() && antes.uidCliente == request.auth.uid

            && antes.estado in ['solicitada','confirmada']

            && despues.estado == 'cancelada' && despues.canceladaPor == 'cliente')

        );

    }

    // Incidencias: gestión e historial exclusivamente de administradores.

    match /incidencias/{incidenciaId} {

      allow read, create, update: if esAdmin();

      allow delete: if false;

      match /seguimiento/{registroId} {

        allow read, create: if esAdmin();

        allow update, delete: if false;

      }

    }

    // Los turnos solo guardan disponibilidad; datos del cliente en mecanicaCitas.

    match /mecanicaTurnos/{turnoId} {

      allow read: if signedIn();

      allow create: if signedIn()

        && request.resource.data.keys().hasOnly([

          'fecha','modalidad','horaInicio','duracion','estado','citaId','creadoEn'

        ])

        && request.resource.data.estado == 'reservado'

        && request.resource.data.citaId is string

        && request.resource.data.citaId.matches('[A-Za-z0-9]{20}')

        && request.resource.data.creadoEn == request.time

        && mecHoraValida(request.resource.data)

        && mecIdValido(turnoId,request.resource.data)

        && mecCupoValido(turnoId,request.resource.data)

        && mecCitaNuevaVinculada(turnoId,request.resource.data);

      allow update: if false;

      // No se permite liberar un turno sin cancelar su cita vinculada.

      allow delete: if signedIn() && mecPuedeLiberarTurno(turnoId,resource.data);

    }

    // Presupuesto orientativo del cliente; cabina verifica ruta y precio.

    function mecUbicacionValida(d) {

      let u = d.ubicacionMecanica;

      return d.modalidad == 'domicilio'

        && u is map

        && u.keys().hasAll(['latitud','longitud','centro','distanciaCentroCentKm','kmExtraCentKm','visitaCentavos'])

        && u.keys().hasOnly(['latitud','longitud','centro','distanciaCentroCentKm','kmExtraCentKm','visitaCentavos'])

        && (u.latitud is int || u.latitud is float) && u.latitud >= -90 && u.latitud <= 90

        && (u.longitud is int || u.longitud is float) && u.longitud >= -180 && u.longitud <= 180

        && u.centro in ['Naucalpan','Tlalnepantla','Atizapán']

        && u.distanciaCentroCentKm is int && u.distanciaCentroCentKm >= 0 && u.distanciaCentroCentKm <= 2010000

        && u.kmExtraCentKm is int && u.kmExtraCentKm == (u.distanciaCentroCentKm > 500 ? u.distanciaCentroCentKm - 500 : 0)

        && u.visitaCentavos is int && u.visitaCentavos == 50000 + 30 * u.kmExtraCentKm;

    }

    // La activación y vigencia de este perfil solo pueden cambiarse desde ADMIN.

    function mecMembresiaVigente(uid) {

      let u = get(/databases/$(database)/documents/usuarios/$(uid)).data;

      let fin = u.get('vigencia', u.get('finVigencia', u.get('fechaFin', null)));

      return u.get('activo', true) != false

        && u.get('tieneMembresia', false) == true

        && u.get('estadoMembresia', '') == 'activa'

        && fin is timestamp && fin > request.time;

    }

    match /mecanicaCitas/{citaId} {

      allow read: if signedIn() && (esAdmin() || resource.data.uidCliente == request.auth.uid);

      allow create: if signedIn()

        && mecMembresiaVigente(request.auth.uid)

        && citaId.matches('[A-Za-z0-9]{20}')

        && request.resource.data.keys().hasOnly([

          'uidCliente','turnoId','fecha','hora','horaInicio','duracion','modalidad',

          'vehiculoId','vehiculoNombre','servicio','servicios','servicioNombre',

          'direccion','observaciones','estado','creadoEn','ubicacionMecanica'

        ])

        && request.resource.data.uidCliente == request.auth.uid

        && request.resource.data.estado == 'solicitada'

        && request.resource.data.creadoEn == request.time

        && mecHoraValida(request.resource.data)

        && mecIdValido(request.resource.data.turnoId,request.resource.data)

        && request.resource.data.hora ==

          (request.resource.data.horaInicio < 10 ? '0' : '') + string(request.resource.data.horaInicio) + ':00'

        && request.resource.data.servicios is list

        && request.resource.data.servicios.size() >= 1

        && request.resource.data.servicios.size() <= 5

        && request.resource.data.servicios.toSet().size() == request.resource.data.servicios.size()

        && request.resource.data.servicios.hasOnly([

          'afinacion','frenos','aceite','diagnostico','otro'

        ])

        && request.resource.data.servicio == request.resource.data.servicios[0]

        && request.resource.data.duracion == (request.resource.data.servicios.size() == 1 ? 1 : 2)

        && request.resource.data.servicioNombre is string

        && request.resource.data.servicioNombre.size() <= 200

        && request.resource.data.vehiculoId is string

        && exists(/databases/$(database)/documents/usuarios/$(request.auth.uid)/vehiculos/$(request.resource.data.vehiculoId))

        && request.resource.data.vehiculoNombre is string

        && request.resource.data.vehiculoNombre.size() <= 200

        && request.resource.data.direccion is string

        && request.resource.data.direccion.size() <= 500

        && (request.resource.data.modalidad == 'taller' ? request.resource.data.direccion == '' : request.resource.data.direccion.size() > 0)

        && request.resource.data.observaciones is string

        && request.resource.data.observaciones.size() <= 1000

        && (!('ubicacionMecanica' in request.resource.data) || mecUbicacionValida(request.resource.data))

        && mecTurnoNuevoVinculado(citaId,request.resource.data);

      // El cliente puede cancelar únicamente su propia cita, antes de la atención.

      allow update: if signedIn() && resource.data.uidCliente == request.auth.uid

        && resource.data.estado in ['solicitada','confirmada']

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          'estado','canceladaPor','fechaCancelacion','actualizadoEn'

        ])

        && request.resource.data.estado == 'cancelada'

        && request.resource.data.canceladaPor == 'cliente'

        && request.resource.data.fechaCancelacion == request.time

        && request.resource.data.actualizadoEn == request.time

        && mecTurnoLiberado(citaId,resource.data);

      // Cabina puede confirmar, asignar, iniciar y finalizar citas activas.

      allow update: if esAdmin()

        && resource.data.estado in ['solicitada','confirmada','en_proceso']

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          'estado','actualizadoEn','uidProveedor','nombreProveedor'

        ])

        && request.resource.data.estado in ['solicitada','confirmada','en_proceso','finalizada'];

      // Si cabina cancela o rechaza libera también el turno en la misma transacción.

      allow update: if esAdmin()

        && resource.data.estado in ['solicitada','confirmada','en_proceso']

        && request.resource.data.diff(resource.data).affectedKeys().hasOnly([

          'estado','actualizadoEn','motivoCancelacion','canceladaPor','fechaCancelacion'

        ])

        && request.resource.data.estado in ['cancelada','rechazada']

        && request.resource.data.canceladaPor == 'admin'

        && request.resource.data.fechaCancelacion == request.time

        && request.resource.data.actualizadoEn == request.time

        && mecTurnoLiberado(citaId,resource.data);

      allow delete: if false;

    }

  }

}
