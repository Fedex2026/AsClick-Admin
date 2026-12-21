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

  }
}
