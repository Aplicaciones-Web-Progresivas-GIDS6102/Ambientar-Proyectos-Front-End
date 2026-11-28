import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Sparkles, UserPlus } from 'lucide-react';
import { authService } from '../services/authService';
import { ClienteRequestDTO } from '../interfaces/api.types';

/**
 * Pantalla de Registro integrada con los endpoints reales del backend:
 * - Modo A: Asociar credenciales a un clienteId existente (POST /auth/register).
 * - Modo B: Onboarding completo (POST /api/v1/clientes + POST /auth/register).
 * Evita errores 409 Conflict guardando el clienteId apenas se crea el cliente en el Paso 1.
 */
export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'existing_client' | 'full_onboarding'>('existing_client');

  // Campos de credenciales (/auth/register)
  const [clienteId, setClienteId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Campos de onboarding (/api/v1/clientes)
  const [nombre, setNombre] = useState('');
  const [apellidoPaterno, setApellidoPaterno] = useState('');
  const [apellidoMaterno, setApellidoMaterno] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('1995-05-15');
  const [curp, setCurp] = useState('');
  const [rfc, setRfc] = useState('');
  const [sexo, setSexo] = useState<'M' | 'F' | 'X'>('F');
  const [correo, setCorreo] = useState('');
  const [telefonoMovil, setTelefonoMovil] = useState('');
  const [calle, setCalle] = useState('');
  const [numeroExterior, setNumeroExterior] = useState('');
  const [colonia, setColonia] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [estadoDom, setEstadoDom] = useState('');
  const [codigoPostal, setCodigoPostal] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const generarDatosUnicosDemo = () => {
    const rand2 = String(Math.floor(10 + Math.random() * 89));
    const randDigit = String(Math.floor(1 + Math.random() * 8));
    setNombre('Carlos');
    setApellidoPaterno('Hernandez');
    setApellidoMaterno('Lopez');
    setFechaNacimiento('1995-05-15');
    setSexo('M');
    setCurp(`HELC950515HDFRRL${rand2}`);
    setRfc(`HELC950515A${rand2}`);
    setCorreo(`carlos.demo.${rand2}${randDigit}@example.com`);
    setTelefonoMovil(`55123456${rand2}`);
    setCalle('Avenida Insurgentes');
    setNumeroExterior('123');
    setColonia('Del Valle');
    setMunicipio('Benito Juarez');
    setEstadoDom('Ciudad de Mexico');
    setCodigoPostal('03100');
    setUsername(`carlos_${rand2}${randDigit}`);
    setPassword('Password123!');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (username.trim().length < 4) {
      setErrorMsg('El nombre de usuario debe tener entre 4 y 50 caracteres.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      let targetClienteId = Number(clienteId);

      if (mode === 'full_onboarding') {
        const clientePayload: ClienteRequestDTO = {
          nombre: nombre.trim(),
          apellidoPaterno: apellidoPaterno.trim(),
          apellidoMaterno: apellidoMaterno.trim(),
          fechaNacimiento,
          curp: curp.trim().toUpperCase(),
          rfc: rfc.trim().toUpperCase(),
          sexo,
          nacionalidad: 'MEXICANA',
          estadoCivil: 'SOLTERA',
          correo: correo.trim(),
          telefonoMovil: telefonoMovil.trim(),
          domicilio: {
            calle: calle.trim(),
            numeroExterior: numeroExterior.trim(),
            colonia: colonia.trim(),
            municipio: municipio.trim(),
            estado: estadoDom.trim(),
            codigoPostal: codigoPostal.trim(),
            pais: 'MEXICO',
          },
        };
        const nuevoCliente = await authService.registrarCliente(clientePayload);
        targetClienteId = nuevoCliente.id;
        // Guardamos el clienteId creado y pasamos a modo 'existing_client' para que si falla
        // el registro de usuario no se vuelva a enviar POST /api/v1/clientes (evitando 409 Conflict).
        setClienteId(String(nuevoCliente.id));
        setMode('existing_client');
      } else {
        if (!targetClienteId || targetClienteId <= 0) {
          setErrorMsg('Ingrese un ID de cliente válido mayor a cero.');
          setLoading(false);
          return;
        }
      }

      const usuarioCreado = await authService.registrarUsuario({
        clienteId: targetClienteId,
        username: username.trim(),
        password,
      });

      setSuccessMsg(
        `Usuario "${usuarioCreado.username}" registrado exitosamente para el cliente #${usuarioCreado.clienteId}. Redirigiendo al inicio de sesión...`
      );
      setTimeout(() => {
        navigate('/login');
      }, 2200);
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : 'No fue posible completar el registro en el servidor.';
      setErrorMsg(
        rawMsg.includes('ya está registrado') || rawMsg.includes('duplicad')
          ? `${rawMsg} (Error 409: la CURP, RFC, correo o usuario ya existe en la base de datos. Si el cliente ya fue creado, usa la pestaña "Tengo ID de Cliente" o inicia sesión con el usuario de prueba "lizet").`
          : rawMsg
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '40px 20px', backgroundColor: 'var(--gp-bg)' }}>
      <div className="gp-card" style={{ maxWidth: 680, margin: '0 auto', padding: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <Link to="/login" className="btn btn-outline" style={{ padding: '7px 12px', fontSize: 13 }}>
            <ArrowLeft size={15} />
            <span>Volver al Login</span>
          </Link>
          <span className="badge badge-info">API Onboarding &amp; Auth</span>
        </div>

        <h1 style={{ fontSize: 23, fontWeight: 800, marginBottom: 6 }}>
          Registro de Cuenta en GESTO PAGO
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)', marginBottom: 20 }}>
          Puedes asociar un usuario a un ID de cliente existente (<code>POST /auth/register</code>) o
          dar de alta un nuevo cliente bancario con cuenta y saldo inicial (<code>POST /api/v1/clientes</code>).
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 22 }}>
          <button
            type="button"
            className={`btn ${mode === 'existing_client' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('existing_client')}
          >
            Tengo ID de Cliente
          </button>
          <button
            type="button"
            className={`btn ${mode === 'full_onboarding' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setMode('full_onboarding')}
          >
            Alta de Nuevo Cliente + Usuario
          </button>
          {mode === 'full_onboarding' && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={generarDatosUnicosDemo}
              style={{ marginLeft: 'auto' }}
            >
              <Sparkles size={15} />
              <span>Autocompletar Datos Únicos</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="alert alert-error">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <div>{errorMsg}</div>
          </div>
        )}

        {successMsg && (
          <div className="alert alert-success">
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <div>{successMsg}</div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === 'existing_client' ? (
            <div className="form-group">
              <label className="form-label">ID del Cliente Bancario (clienteId)</label>
              <input
                type="number"
                className="form-input"
                placeholder="Ej. 1"
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
                required
              />
              <span className="form-hint">
                Si ya creaste el cliente con <code>POST /api/v1/clientes</code>, ingresa aquí su ID
                numérico para asignarle usuario y contraseña sin duplicar el cliente.
              </span>
            </div>
          ) : (
            <div style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: 'var(--gp-navy)' }}>
                1. Datos Personales y Fiscales (CURP, RFC y Correo deben ser únicos)
              </h3>
              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Nombre</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="María"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Apellido Paterno</label>
                  <input
                    type="text"
                    className="form-input"
                    value={apellidoPaterno}
                    onChange={(e) => setApellidoPaterno(e.target.value)}
                    placeholder="García"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Apellido Materno</label>
                  <input
                    type="text"
                    className="form-input"
                    value={apellidoMaterno}
                    onChange={(e) => setApellidoMaterno(e.target.value)}
                    placeholder="López"
                    required
                  />
                </div>
              </div>

              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Fecha de Nacimiento</label>
                  <input
                    type="date"
                    className="form-input"
                    value={fechaNacimiento}
                    onChange={(e) => setFechaNacimiento(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Sexo</label>
                  <select
                    className="form-select"
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value as 'M' | 'F' | 'X')}
                  >
                    <option value="F">Femenino (F)</option>
                    <option value="M">Masculino (M)</option>
                    <option value="X">Otro (X)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Teléfono Móvil (10 dígitos)</label>
                  <input
                    type="text"
                    className="form-input"
                    maxLength={10}
                    value={telefonoMovil}
                    onChange={(e) => setTelefonoMovil(e.target.value)}
                    placeholder="5512345678"
                    required
                  />
                </div>
              </div>

              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">CURP (18 caracteres)</label>
                  <input
                    type="text"
                    className="form-input"
                    maxLength={18}
                    value={curp}
                    onChange={(e) => setCurp(e.target.value.toUpperCase())}
                    placeholder="GODE900115MDFRRL09"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">RFC (13 caracteres)</label>
                  <input
                    type="text"
                    className="form-input"
                    maxLength={13}
                    value={rfc}
                    onChange={(e) => setRfc(e.target.value.toUpperCase())}
                    placeholder="GODE9001151A2"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Correo Electrónico (donde llegará el 2FA)</label>
                  <input
                    type="email"
                    className="form-input"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="tu_correo@ejemplo.com"
                    required
                  />
                </div>
              </div>

              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '10px 0 12px', color: 'var(--gp-navy)' }}>
                2. Domicilio
              </h3>
              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Calle</label>
                  <input
                    type="text"
                    className="form-input"
                    value={calle}
                    onChange={(e) => setCalle(e.target.value)}
                    placeholder="Av. Insurgentes"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Número Exterior</label>
                  <input
                    type="text"
                    className="form-input"
                    value={numeroExterior}
                    onChange={(e) => setNumeroExterior(e.target.value)}
                    placeholder="123"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Código Postal (5 dígitos)</label>
                  <input
                    type="text"
                    className="form-input"
                    maxLength={5}
                    value={codigoPostal}
                    onChange={(e) => setCodigoPostal(e.target.value)}
                    placeholder="03100"
                    required
                  />
                </div>
              </div>
              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Colonia</label>
                  <input
                    type="text"
                    className="form-input"
                    value={colonia}
                    onChange={(e) => setColonia(e.target.value)}
                    placeholder="Del Valle"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Municipio / Alcaldía</label>
                  <input
                    type="text"
                    className="form-input"
                    value={municipio}
                    onChange={(e) => setMunicipio(e.target.value)}
                    placeholder="Benito Juárez"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Estado</label>
                  <input
                    type="text"
                    className="form-input"
                    value={estadoDom}
                    onChange={(e) => setEstadoDom(e.target.value)}
                    placeholder="Ciudad de México"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: 'var(--gp-navy)' }}>
            Credenciales de Acceso
          </h3>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Usuario (4 a 50 caracteres)</label>
              <input
                type="text"
                className="form-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="usuario_nuevo"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Contraseña (mín. 6 caracteres)</label>
              <input
                type="password"
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px', marginTop: 10 }}
            disabled={loading}
          >
            <UserPlus size={17} />
            <span>{loading ? 'Procesando registro en API...' : 'Completar Registro'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
