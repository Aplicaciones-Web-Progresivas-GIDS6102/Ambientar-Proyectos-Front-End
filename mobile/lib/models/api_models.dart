/// Modelos y DTOs en Dart sincronizados con los contratos JSON del Backend Spring Boot (GESTO PAGO).
/// Respuesta de /auth/login y /auth/2fa/*. Con la verificación en dos pasos obligatoria, `token` (JWT de acceso)
/// solo llega con estado AUTENTICADO; en los demás estados llega `tokenPendiente`, que no da acceso a la API.
class AuthResponse {
  static const String autenticadoEstado = 'AUTENTICADO';
  static const String segundoFactorRequerido = 'SEGUNDO_FACTOR_REQUERIDO';
  static const String configuracionRequerida = 'CONFIGURACION_2FA_REQUERIDA';

  final String token;
  final String tokenType;
  final String username;
  final int clienteId;
  final int expiresInSeconds;
  final String? estado;
  final String? tokenPendiente;
  final List<String> metodos;
  final String? metodoSugerido;
  final String? correoEnmascarado;
  /// false si el proveedor de correo no confirmó el envío del código al iniciar sesión.
  final bool? correoEnviado;
  final String? mensaje;

  const AuthResponse({
    required this.token,
    required this.tokenType,
    required this.username,
    required this.clienteId,
    required this.expiresInSeconds,
    this.estado,
    this.tokenPendiente,
    this.metodos = const [],
    this.metodoSugerido,
    this.correoEnmascarado,
    this.correoEnviado,
    this.mensaje,
  });

  /// True solo cuando el backend validó contraseña y segundo factor.
  bool get autenticado => estado == autenticadoEstado && token.isNotEmpty;

  factory AuthResponse.fromJson(Map<String, dynamic> json) {
    return AuthResponse(
      token: (json['token'] ?? '').toString(),
      tokenType: (json['tokenType'] ?? 'Bearer').toString(),
      username: (json['username'] ?? '').toString(),
      clienteId: int.tryParse(json['clienteId']?.toString() ?? '0') ?? 0,
      expiresInSeconds: int.tryParse(json['expiresInSeconds']?.toString() ?? '86400') ?? 86400,
      estado: json['estado']?.toString(),
      tokenPendiente: json['tokenPendiente']?.toString(),
      metodos: (json['metodos'] is List)
          ? (json['metodos'] as List).map((e) => e.toString()).toList()
          : const [],
      metodoSugerido: json['metodoSugerido']?.toString(),
      correoEnmascarado: json['correoEnmascarado']?.toString(),
      correoEnviado: json['correoEnviado'] is bool ? json['correoEnviado'] as bool : null,
      mensaje: json['mensaje']?.toString(),
    );
  }
}

/// Datos para vincular Google Authenticator (POST /auth/2fa/totp/configurar).
class TotpConfiguracion {
  final String secreto;
  final String qrBase64;
  final String cuenta;

  const TotpConfiguracion({required this.secreto, required this.qrBase64, required this.cuenta});

  factory TotpConfiguracion.fromJson(Map<String, dynamic> json) {
    return TotpConfiguracion(
      secreto: (json['secreto'] ?? '').toString(),
      qrBase64: (json['qrBase64'] ?? '').toString(),
      cuenta: (json['cuenta'] ?? '').toString(),
    );
  }
}

class SaldoDto {
  final int? id;
  final int? cuentaId;
  final double saldoDisponible;
  final double saldoContable;
  final String moneda;
  final String? fechaActualizacion;

  const SaldoDto({
    this.id,
    this.cuentaId,
    required this.saldoDisponible,
    required this.saldoContable,
    required this.moneda,
    this.fechaActualizacion,
  });

  factory SaldoDto.fromJson(Map<String, dynamic> json) {
    return SaldoDto(
      id: json['id'] != null ? int.tryParse(json['id'].toString()) : null,
      cuentaId: json['cuentaId'] != null ? int.tryParse(json['cuentaId'].toString()) : null,
      saldoDisponible: double.tryParse(json['saldoDisponible']?.toString() ?? '0') ?? 0.0,
      saldoContable: double.tryParse(json['saldoContable']?.toString() ?? '0') ?? 0.0,
      moneda: (json['moneda'] ?? 'MXN').toString(),
      fechaActualizacion: json['fechaActualizacion']?.toString(),
    );
  }
}

class CuentaResponse {
  final int id;
  final int clienteId;
  final String numeroCuenta;
  final String estatusNombre;
  final SaldoDto? saldo;

  const CuentaResponse({
    required this.id,
    required this.clienteId,
    required this.numeroCuenta,
    required this.estatusNombre,
    this.saldo,
  });

  CuentaResponse copyWith({SaldoDto? saldo}) {
    return CuentaResponse(
      id: id,
      clienteId: clienteId,
      numeroCuenta: numeroCuenta,
      estatusNombre: estatusNombre,
      saldo: saldo ?? this.saldo,
    );
  }

  factory CuentaResponse.fromJson(Map<String, dynamic> json) {
    final estatus = json['estatusCuenta'] as Map<String, dynamic>?;
    final saldoMap = json['saldo'] as Map<String, dynamic>?;
    return CuentaResponse(
      id: int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      clienteId: int.tryParse(json['clienteId']?.toString() ?? '0') ?? 0,
      numeroCuenta: (json['numeroCuenta'] ?? '').toString(),
      estatusNombre: (estatus?['nombre'] ?? 'ACTIVA').toString(),
      saldo: saldoMap != null ? SaldoDto.fromJson(saldoMap) : null,
    );
  }
}

class ProductoDto {
  final String servicio;
  final String producto;
  final String idServicio;
  final String idProducto;
  final String idCatTipoServicio;
  final String tipoFront;
  final bool hasDigitoVerificador;
  final double precio;
  final bool showAyuda;
  final String tipoReferencia;
  final String legend;

  const ProductoDto({
    required this.servicio,
    required this.producto,
    required this.idServicio,
    required this.idProducto,
    required this.idCatTipoServicio,
    required this.tipoFront,
    required this.hasDigitoVerificador,
    required this.precio,
    required this.showAyuda,
    required this.tipoReferencia,
    required this.legend,
  });

  factory ProductoDto.fromJson(Map<String, dynamic> json) {
    return ProductoDto(
      servicio: (json['servicio'] ?? '').toString(),
      producto: (json['producto'] ?? '').toString(),
      idServicio: (json['idServicio'] ?? '').toString(),
      idProducto: (json['idProducto'] ?? '').toString(),
      idCatTipoServicio: (json['idCatTipoServicio'] ?? '').toString(),
      tipoFront: (json['tipoFront'] ?? '0').toString(),
      hasDigitoVerificador: json['hasDigitoVerificador'] == true,
      precio: double.tryParse(json['precio']?.toString() ?? '0') ?? 0.0,
      showAyuda: json['showAyuda'] == true,
      tipoReferencia: (json['tipoReferencia'] ?? '').toString(),
      legend: (json['legend'] ?? '').toString(),
    );
  }
}

class ConsultaProductosResponse {
  final String codigo;
  final String mensaje;
  final List<ProductoDto> productos;

  const ConsultaProductosResponse({
    required this.codigo,
    required this.mensaje,
    required this.productos,
  });

  factory ConsultaProductosResponse.fromJson(Map<String, dynamic> json) {
    final list = (json['productos'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(ProductoDto.fromJson)
        .toList();
    return ConsultaProductosResponse(
      codigo: (json['codigo'] ?? '01').toString(),
      mensaje: (json['mensaje'] ?? '').toString(),
      productos: list,
    );
  }
}

class Solicitud2FAResponseData {
  final int vigenciaSegundos;
  final String correoEnmascarado;
  final double monto;

  const Solicitud2FAResponseData({
    required this.vigenciaSegundos,
    required this.correoEnmascarado,
    required this.monto,
  });

  factory Solicitud2FAResponseData.fromJson(Map<String, dynamic> json) {
    return Solicitud2FAResponseData(
      vigenciaSegundos: int.tryParse(json['vigenciaSegundos']?.toString() ?? '300') ?? 300,
      correoEnmascarado: (json['correoEnmascarado'] ?? '***').toString(),
      monto: double.tryParse(json['monto']?.toString() ?? '0') ?? 0.0,
    );
  }
}

/// Comprobante de una operación rechazada por GestoPago (p. ej. código '01', operación no válida).
/// Solo contiene datos reales: UPC de nuestro sistema, fecha, resultado, respuesta de GestoPago,
/// autorización solo si el proveedor la envió y la leyenda del producto del catálogo.
/// Información de validación del servicio: código y resultado reales de GestoPago (getProductList.do).
/// Es la validación de origen, no el resultado del pago.
class ValidacionServicio {
  final String? codigoRespuesta;
  final String? resultado;
  final bool? validacionCompletada;
  /// isValid tal como lo respondió GestoPago (false si la IP no está autorizada; no es un error del pago).
  final bool? isValid;
  /// message de GestoPago (p. ej. "Origen Valido").
  final String? mensajeProveedor;
  /// NUM_AUTORIZACION de la validación de origen tal como llegó (p. ej. "-1"); no es una autorización del pago.
  final String? numAutorizacion;
  /// idDistribuidor, codigoDispositivo e IP de origen de la respuesta (nunca la lista de IP autorizadas).
  final String? idDistribuidor;
  final String? codigoDispositivo;
  final String? ipOrigen;
  final String? fechaConsulta;
  final String? leyenda;

  const ValidacionServicio({
    this.codigoRespuesta,
    this.resultado,
    this.validacionCompletada,
    this.isValid,
    this.mensajeProveedor,
    this.numAutorizacion,
    this.idDistribuidor,
    this.codigoDispositivo,
    this.ipOrigen,
    this.fechaConsulta,
    this.leyenda,
  });

  static ValidacionServicio? fromJson(dynamic json) {
    if (json is! Map) return null;
    final v = ValidacionServicio(
      codigoRespuesta: ComprobantePago._texto(json['codigoRespuesta']),
      resultado: ComprobantePago._texto(json['resultado']),
      validacionCompletada: json['validacionCompletada'] is bool ? json['validacionCompletada'] as bool : null,
      isValid: json['isValid'] is bool ? json['isValid'] as bool : null,
      mensajeProveedor: ComprobantePago._texto(json['mensajeProveedor']),
      numAutorizacion: ComprobantePago._texto(json['numAutorizacion']),
      idDistribuidor: ComprobantePago._texto(json['idDistribuidor']),
      codigoDispositivo: ComprobantePago._texto(json['codigoDispositivo']),
      ipOrigen: ComprobantePago._texto(json['ipOrigen']),
      fechaConsulta: ComprobantePago._texto(json['fechaConsulta']),
      leyenda: ComprobantePago._texto(json['leyenda']),
    );
    return (v.codigoRespuesta == null && v.resultado == null) ? null : v;
  }

  Map<String, dynamic> toJson() => {
        'codigoRespuesta': codigoRespuesta,
        'resultado': resultado,
        'validacionCompletada': validacionCompletada,
        'isValid': isValid,
        'mensajeProveedor': mensajeProveedor,
        'numAutorizacion': numAutorizacion,
        'idDistribuidor': idDistribuidor,
        'codigoDispositivo': codigoDispositivo,
        'ipOrigen': ipOrigen,
        'fechaConsulta': fechaConsulta,
        'leyenda': leyenda,
      };
}

class ComprobantePago {
  final String tipo;
  final String upc;
  final String fechaHora;
  final String? numAutorizacion;
  final String resultado;
  final String? codigoProveedor;
  final String? mensajeProveedor;
  final String? producto;
  final String? leyendaProducto;
  final double? monto;
  final String moneda;
  final String leyenda;
  final ValidacionServicio? validacionServicio;

  const ComprobantePago({
    required this.tipo,
    required this.upc,
    required this.fechaHora,
    this.numAutorizacion,
    required this.resultado,
    this.codigoProveedor,
    this.mensajeProveedor,
    this.producto,
    this.leyendaProducto,
    this.monto,
    this.moneda = 'MXN',
    required this.leyenda,
    this.validacionServicio,
  });

  static String? _texto(dynamic v) {
    final t = v?.toString();
    return (t == null || t.trim().isEmpty) ? null : t;
  }

  factory ComprobantePago.fromJson(Map<String, dynamic> json) {
    return ComprobantePago(
      tipo: (json['tipo'] ?? 'PAGO_NO_VALIDO').toString(),
      upc: (json['upc'] ?? '').toString(),
      fechaHora: (json['fechaHora'] ?? '').toString(),
      numAutorizacion: _texto(json['numAutorizacion']),
      resultado: (json['resultado'] ?? 'RECHAZADO').toString(),
      codigoProveedor: _texto(json['codigoProveedor']),
      mensajeProveedor: _texto(json['mensajeProveedor']),
      producto: _texto(json['producto']),
      leyendaProducto: _texto(json['leyendaProducto']),
      monto: json['monto'] != null ? double.tryParse(json['monto'].toString()) : null,
      moneda: (json['moneda'] ?? 'MXN').toString(),
      leyenda: (json['leyenda'] ?? '').toString(),
      validacionServicio: ValidacionServicio.fromJson(json['validacionServicio']),
    );
  }

  Map<String, dynamic> toJson() => {
        'tipo': tipo,
        'upc': upc,
        'fechaHora': fechaHora,
        'numAutorizacion': numAutorizacion,
        'resultado': resultado,
        'codigoProveedor': codigoProveedor,
        'mensajeProveedor': mensajeProveedor,
        'producto': producto,
        'leyendaProducto': leyendaProducto,
        'monto': monto,
        'moneda': moneda,
        'leyenda': leyenda,
        'validacionServicio': validacionServicio?.toJson(),
      };
}

class PagoServicioResponse {
  final String estado; // APLICADO | PENDIENTE_CONFIRMACION | RECHAZADO
  final String upc;
  final String idServicio;
  final String idProducto;
  final double monto;
  final String mensaje;
  final int codigoInterno;
  /// Código funcional tal como lo devolvió GestoPago ('01' = operación no válida).
  final String? codigoProveedor;
  /// Solo si GestoPago envió un número de autorización real.
  final String? numAutorizacion;
  final String? fechaOperacion;
  /// Solo en operaciones rechazadas.
  final ComprobantePago? comprobante;
  /// Validación de origen que respondió GestoPago para esta operación (código y resultado reales).
  final ValidacionServicio? validacionServicio;
  /// Operación no realizada: true si el correo con la explicación fue aceptado por el proveedor de correo.
  final bool? correoExplicacionEnviado;
  /// Correo (enmascarado) al que se envió la explicación.
  final String? correoEnmascarado;

  const PagoServicioResponse({
    required this.estado,
    required this.upc,
    required this.idServicio,
    required this.idProducto,
    required this.monto,
    required this.mensaje,
    required this.codigoInterno,
    this.codigoProveedor,
    this.numAutorizacion,
    this.fechaOperacion,
    this.comprobante,
    this.validacionServicio,
    this.correoExplicacionEnviado,
    this.correoEnmascarado,
  });

  factory PagoServicioResponse.fromEnvelope(Map<String, dynamic> envelope) {
    final int codigo = int.tryParse(envelope['codigo']?.toString() ?? '0') ?? 0;
    final String msgEnvelope = (envelope['mensaje'] ?? '').toString();
    final data = envelope['data'] as Map<String, dynamic>? ?? {};

    String estado = (data['estado'] ?? '').toString();
    if (estado.isEmpty) {
      if (codigo == 0) {
        estado = 'APLICADO';
      } else if (codigo == 82) {
        estado = 'PENDIENTE_CONFIRMACION';
      } else {
        estado = 'RECHAZADO';
      }
    }

    return PagoServicioResponse(
      estado: estado,
      upc: (data['upc'] ?? '').toString(),
      idServicio: (data['idServicio'] ?? '').toString(),
      idProducto: (data['idProducto'] ?? '').toString(),
      monto: double.tryParse(data['monto']?.toString() ?? '0') ?? 0.0,
      mensaje: (data['mensaje'] ?? msgEnvelope).toString(),
      codigoInterno: codigo,
      codigoProveedor: data['codigoProveedor']?.toString(),
      numAutorizacion: ComprobantePago._texto(data['numAutorizacion']),
      fechaOperacion: data['fechaOperacion']?.toString(),
      comprobante: data['comprobante'] is Map<String, dynamic>
          ? ComprobantePago.fromJson(data['comprobante'] as Map<String, dynamic>)
          : null,
      validacionServicio: ValidacionServicio.fromJson(data['validacionServicio']),
      correoExplicacionEnviado: data['correoExplicacionEnviado'] is bool ? data['correoExplicacionEnviado'] as bool : null,
      correoEnmascarado: ComprobantePago._texto(data['correoEnmascarado']),
    );
  }
}

class TransaccionRegistro {
  final String upc;
  final int clienteId;
  final String username;
  final String numCuenta;
  final String idServicio;
  final String idProducto;
  final String nombreServicio;
  final String nombreProducto;
  final String categoriaId;
  final String? referencia;
  final String? telefono;
  final double monto;
  final String moneda;
  final String estado;
  final int codigoRespuesta;
  final String mensaje;
  final String fechaHora;
  final String? codigoProveedor;
  final String? numAutorizacion;
  final String? leyendaProducto;
  final ComprobantePago? comprobante;
  /// Validación del servicio de GestoPago (message, isValid, código) recibida al realizar la compra.
  final ValidacionServicio? validacionServicio;

  const TransaccionRegistro({
    required this.upc,
    required this.clienteId,
    required this.username,
    required this.numCuenta,
    required this.idServicio,
    required this.idProducto,
    required this.nombreServicio,
    required this.nombreProducto,
    required this.categoriaId,
    this.referencia,
    this.telefono,
    required this.monto,
    required this.moneda,
    required this.estado,
    required this.codigoRespuesta,
    required this.mensaje,
    required this.fechaHora,
    this.codigoProveedor,
    this.numAutorizacion,
    this.leyendaProducto,
    this.comprobante,
    this.validacionServicio,
  });

  Map<String, dynamic> toJson() => {
        'upc': upc,
        'clienteId': clienteId,
        'username': username,
        'numCuenta': numCuenta,
        'idServicio': idServicio,
        'idProducto': idProducto,
        'nombreServicio': nombreServicio,
        'nombreProducto': nombreProducto,
        'categoriaId': categoriaId,
        'referencia': referencia,
        'telefono': telefono,
        'monto': monto,
        'moneda': moneda,
        'estado': estado,
        'codigoRespuesta': codigoRespuesta,
        'mensaje': mensaje,
        'fechaHora': fechaHora,
        'codigoProveedor': codigoProveedor,
        'numAutorizacion': numAutorizacion,
        'leyendaProducto': leyendaProducto,
        'comprobante': comprobante?.toJson(),
        'validacionServicio': validacionServicio?.toJson(),
      };

  factory TransaccionRegistro.fromJson(Map<String, dynamic> json) {
    return TransaccionRegistro(
      upc: (json['upc'] ?? '').toString(),
      clienteId: int.tryParse(json['clienteId']?.toString() ?? '0') ?? 0,
      username: (json['username'] ?? '').toString(),
      numCuenta: (json['numCuenta'] ?? '').toString(),
      idServicio: (json['idServicio'] ?? '').toString(),
      idProducto: (json['idProducto'] ?? '').toString(),
      nombreServicio: (json['nombreServicio'] ?? '').toString(),
      nombreProducto: (json['nombreProducto'] ?? '').toString(),
      categoriaId: (json['categoriaId'] ?? '0').toString(),
      referencia: json['referencia']?.toString(),
      telefono: json['telefono']?.toString(),
      monto: double.tryParse(json['monto']?.toString() ?? '0') ?? 0.0,
      moneda: (json['moneda'] ?? 'MXN').toString(),
      estado: (json['estado'] ?? 'PENDIENTE_CONFIRMACION').toString(),
      codigoRespuesta: int.tryParse(json['codigoRespuesta']?.toString() ?? '0') ?? 0,
      mensaje: (json['mensaje'] ?? '').toString(),
      fechaHora: (json['fechaHora'] ?? '').toString(),
      codigoProveedor: json['codigoProveedor']?.toString(),
      numAutorizacion: ComprobantePago._texto(json['numAutorizacion']),
      leyendaProducto: ComprobantePago._texto(json['leyendaProducto']),
      validacionServicio: ValidacionServicio.fromJson(json['validacionServicio']),
      comprobante: json['comprobante'] is Map<String, dynamic>
          ? ComprobantePago.fromJson(json['comprobante'] as Map<String, dynamic>)
          : null,
    );
  }
}
