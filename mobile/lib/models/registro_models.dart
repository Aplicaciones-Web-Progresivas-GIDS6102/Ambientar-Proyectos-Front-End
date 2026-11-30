// Modelos del registro integral y de la gestión de la verificación en dos pasos
// (mismos contratos que usa la web: /api/v1/catalogos, /api/v1/registro, /api/v1/usuarios/*).

class Profesion {
  final String clave;
  final String nombre;
  final String divisionNombre;

  const Profesion({required this.clave, required this.nombre, required this.divisionNombre});

  factory Profesion.fromJson(Map<String, dynamic> j) => Profesion(
        clave: (j['clave'] ?? '').toString(),
        nombre: (j['nombre'] ?? '').toString(),
        divisionNombre: (j['divisionNombre'] ?? '').toString(),
      );
}

class RangoSalarial {
  final String clave;
  final String descripcion;
  final double montoMinimo;
  final double? montoMaximo;

  const RangoSalarial({required this.clave, required this.descripcion, required this.montoMinimo, this.montoMaximo});

  factory RangoSalarial.fromJson(Map<String, dynamic> j) => RangoSalarial(
        clave: (j['clave'] ?? '').toString(),
        descripcion: (j['descripcion'] ?? '').toString(),
        montoMinimo: double.tryParse(j['montoMinimo']?.toString() ?? '0') ?? 0,
        montoMaximo: j['montoMaximo'] != null ? double.tryParse(j['montoMaximo'].toString()) : null,
      );

  bool contiene(double ingreso) => ingreso >= montoMinimo && (montoMaximo == null || ingreso <= montoMaximo!);
}

class OpcionCatalogo {
  final String clave;
  final String nombre;

  const OpcionCatalogo({required this.clave, required this.nombre});
}

class CodigoPostalInfo {
  final String codigoPostal;
  final String estado;
  final String municipio;
  final String ciudad;
  final List<String> colonias;
  final String fuente;

  const CodigoPostalInfo({
    required this.codigoPostal,
    required this.estado,
    required this.municipio,
    required this.ciudad,
    required this.colonias,
    required this.fuente,
  });

  factory CodigoPostalInfo.fromJson(Map<String, dynamic> j) => CodigoPostalInfo(
        codigoPostal: (j['codigoPostal'] ?? '').toString(),
        estado: (j['estado'] ?? '').toString(),
        municipio: (j['municipio'] ?? '').toString(),
        ciudad: (j['ciudad'] ?? '').toString(),
        colonias: (j['colonias'] is List)
            ? (j['colonias'] as List)
                .whereType<Map<String, dynamic>>()
                .map((c) => (c['nombre'] ?? '').toString())
                .where((c) => c.isNotEmpty)
                .toSet()
                .toList()
            : const [],
        fuente: (j['fuente'] ?? '').toString(),
      );
}

class ClavesIdentidad {
  final String curp;
  final String rfc;
  final bool validadaOficialmente;
  final String advertencia;

  const ClavesIdentidad({required this.curp, required this.rfc, required this.validadaOficialmente, required this.advertencia});

  factory ClavesIdentidad.fromJson(Map<String, dynamic> j) => ClavesIdentidad(
        curp: (j['curp'] ?? '').toString(),
        rfc: (j['rfc'] ?? '').toString(),
        validadaOficialmente: j['validadaOficialmente'] == true,
        advertencia: (j['advertencia'] ?? '').toString(),
      );
}

class RegistroResultado {
  final String username;
  final String? numeroCuenta;
  final double? saldoInicial;
  final String moneda;
  final String curp;
  final String rfc;
  final bool clavesValidadasOficialmente;
  final String mensaje;

  const RegistroResultado({
    required this.username,
    this.numeroCuenta,
    this.saldoInicial,
    this.moneda = 'MXN',
    required this.curp,
    required this.rfc,
    required this.clavesValidadasOficialmente,
    required this.mensaje,
  });

  factory RegistroResultado.fromJson(Map<String, dynamic> j) => RegistroResultado(
        username: (j['username'] ?? '').toString(),
        numeroCuenta: j['numeroCuenta']?.toString(),
        saldoInicial: j['saldoInicial'] != null ? double.tryParse(j['saldoInicial'].toString()) : null,
        moneda: (j['moneda'] ?? 'MXN').toString(),
        curp: (j['curp'] ?? '').toString(),
        rfc: (j['rfc'] ?? '').toString(),
        clavesValidadasOficialmente: j['clavesValidadasOficialmente'] == true,
        mensaje: (j['mensaje'] ?? 'Registro completado.').toString(),
      );
}
