// Leyenda del producto que acompaña a todos los tickets (texto proporcionado por el negocio; se reproduce tal cual).
// Es el mismo texto que web/src/utils/leyendaProducto.ts.

class BloqueLeyenda {
  final String titulo;
  final List<String> parrafos;
  const BloqueLeyenda(this.titulo, this.parrafos);
}

const String tituloInformacionProducto = 'Información del producto';

const List<BloqueLeyenda> leyendaProducto = [
  BloqueLeyenda('Declaracion bajo protesta de decir verdad', [
    'Mediante la realizacion de la presente operacion de envio de recursos declaro bajo protesta de decir verdad que (i) actuo en nombre y por cuenta propia y que el origen de los recursos son de mi propiedad y de procedencia licita; (ii) consiento el tratamiento de mis datos personales, y (iii) acepto lo dispuesto en los Terminos y Condiciones aplicables al envio de recursos, mismos que pude consultar en https://puntored.mx.',
  ]),
  BloqueLeyenda('Aviso de Privacidad', [
    'Punto Red Transmisor, S.A. de C.V. (el "Responsable"), con domicilio en Avenida Insurgentes Sur 1228, Interior Oficina 105, Tlacoquemecatl, Benito Juarez, Ciudad de Mexico, Codigo Postal 03200 (el "Domicilio"), utilizara sus datos personales recabados a efecto de prestar los servicios de transmision de dinero solicitados, asi como dar cumplimiento a la relacion juridica que tenemos con Usted. Para mayor informacion acerca del tratamiento y de los derechos que puede hacer valer, usted puede acceder al aviso de privacidad integral a traves de: https://puntored.mx.',
  ]),
  BloqueLeyenda('Advertencias para evitar fraudes al consumidor:', [
    '*No comparta los datos del envio a una persona distinta al beneficiario.',
    '*Nunca envie dinero a un desconocido por instrucciones de alguien que no conoce.',
    '*Nunca envie dinero con la promesa de recibir un premio por haber ganado una loteria o sorteo, o para procesar una tarjeta de credito o prestamo.',
  ]),
  BloqueLeyenda('Estimado cliente', [
    'Conserve este comprobante para cualquier duda o aclaracion. Si tiene una duda o aclaracion favor de comunicarse al correo eletronico contacto@puntored.mx o Whatsapp: +52 (565) 122-4276',
    'Punto Red Transmisor, S.A. de C.V. es un transmisor de dinero registrado ante la Comision Nacional Bancaria y de Valores bajo el numero de registro 22477 de fecha 8 de julio de 2024.',
  ]),
];
