import React, { useContext, useEffect, useState } from 'react'
import Header from '../Components/Header'
import { NumerosContext } from '../context/NumerosContext'
import { useAuth } from '../context/AuthContext'
import {
  esAnciano,
  esSiervoMinisterial,
  puedeAdministrar,
  obtenerNombreRol,
  obtenerNombreAsignacion
} from '../utils/permisos'
import { Link } from 'react-router-dom'

const API = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const Home = () => {
  const { isAuthenticated, abrirBuscador, authFetch } = useContext(NumerosContext)
  const { currentUser } = useAuth()

  const usuarioNombre = currentUser?.nombre || currentUser?.usuario || 'Usuario';
  const usuarioActual = currentUser?.usuario || (() => {
    try {
      return JSON.parse(localStorage.getItem('userData'))?.usuario || '';
    } catch {
      return '';
    }
  })();
  const privilegio = currentUser?.privilegio || 'PUBLICADOR';
  const asignacion = currentUser?.asignacion || '';

  const isSMAorANC = esAnciano(privilegio) || esSiervoMinisterial(privilegio);
  const tieneAccesoAdmin = puedeAdministrar(privilegio, asignacion);

  const [proximoTurno, setProximoTurno] = useState(null);
  const [proximaSalida, setProximaSalida] = useState(null);

 

  const formatearFechaTurno = (fechaStr) => {
    if (!fechaStr) return '';
    const d = new Date(`${String(fechaStr).slice(0, 10)}T12:00:00`);
    return d.toLocaleDateString('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  };

  const companerosTurno = proximoTurno
    ? [
      proximoTurno.publicador1,
      proximoTurno.publicador2,
      proximoTurno.publicador3,
      proximoTurno.publicador4
    ]
      .filter(Boolean)
      .filter(p => p.usuario?.toLowerCase() !== usuarioActual.toLowerCase())
    : [];

  const territoriosSalida = proximaSalida
    ? [proximaSalida.territorio, proximaSalida.territorio2, proximaSalida.territorio3].filter(Boolean)
    : [];

  useEffect(() => {
    if (!isAuthenticated || !usuarioActual) {
      setProximoTurno(null);
      setProximaSalida(null);
      return;
    }

    let activo = true;
    const cargarProximos = async () => {
      try {
        const [resTurno, resSalida] = await Promise.all([
          authFetch(`${API}/api/turnos/proximo?usuario=${encodeURIComponent(usuarioActual)}`),
          authFetch(`${API}/api/salidas/mia`)
        ]);

        if (!activo) return;

        if (resTurno.status === 204 || !resTurno.ok) {
          setProximoTurno(null);
        } else {
          const dataTurno = await resTurno.json();
          setProximoTurno(dataTurno || null);
        }

        if (resSalida.status === 204 || !resSalida.ok) {
          setProximaSalida(null);
        } else {
          const dataSalida = await resSalida.json();
          setProximaSalida(dataSalida || null);
        }
      } catch (err) {
        if (activo) {
          setProximoTurno(null);
          setProximaSalida(null);
        }
      }
    };

    cargarProximos();
    return () => {
      activo = false;
    };
  }, [isAuthenticated, usuarioActual, authFetch]);

  return (
    <>
      <Header />
      <main className="min-vh-100 bg-body-tertiary pb-5">
        {!isAuthenticated ? (
          <div className="container py-5 mt-5 text-center">
            <div className="row justify-content-center">
              <div className="col-lg-8">
                <div className="mb-4">
                  <i className="bi bi-geo-alt-fill text-primary" style={{ fontSize: '3.5rem' }}></i>
                </div>
                <h1 className="display-5 fw-bold text-primary mb-2">Congregación Villa Crespo</h1>
                <p className="text-body-secondary mb-1 fw-semibold" style={{ fontSize: '1.05rem' }}>
                  Sistema de organización de la predicación
                </p>
                <p className="lead text-body-secondary mb-5 px-3">
                  Accedé a los turnos de predicación pública, territorios, revisitas y más.
                  Iniciá sesión con tu usuario para continuar.
                </p>
                <Link to="/login" className="btn btn-primary btn-lg px-5 rounded-pill shadow">
                  <i className="bi bi-box-arrow-in-right me-2"></i>
                  Iniciar Sesión
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="container py-5" style={{ maxWidth: '900px' }}>
            <div className="mb-4">
              <p className="text-primary fw-bold text-uppercase mb-1" style={{ fontSize: '0.85rem', letterSpacing: '1px' }}>
                BIENVENIDO A VILLA CRESPO CRM
              </p>
              <h1 className="fw-bold text-body" style={{ fontSize: '2.5rem' }}>
                ¡Hola, {usuarioNombre}!
              </h1>
              <div className="d-flex flex-wrap gap-2 align-items-center mt-2">
                <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-3 py-2 rounded-pill fw-semibold shadow-sm" title="Tu rol asignado (sólo administradores pueden modificarlo)">
                  <i className="bi bi-person-badge-fill me-1"></i> Rol: {obtenerNombreRol(privilegio)}
                </span>
                {asignacion && (
                  <span className="badge bg-info bg-opacity-10 text-info-emphasis border border-info border-opacity-25 px-3 py-2 rounded-pill fw-semibold shadow-sm" title="Tu asignación congregacional (sólo administradores pueden modificarlo)">
                    <i className="bi bi-briefcase-fill me-1"></i> Asignación: {obtenerNombreAsignacion(asignacion)}
                  </span>
                )}
              </div>
            </div>

            {/* Tarjeta: Tu próximo turno */}
            {proximoTurno && (
              <div className="card border-0 shadow-sm rounded-4 mb-4 bg-body border-start border-4 border-primary">
                <div className="card-body p-3 p-md-4 d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3">
                  <div className="min-w-0">
                    <div className="text-primary fw-bold text-uppercase mb-1" style={{ fontSize: '0.75rem', letterSpacing: '0.8px' }}>
                      <i className="bi bi-calendar-check-fill me-1"></i>
                      Tu próximo turno
                    </div>
                    <h5 className="fw-bold text-body mb-1 text-capitalize">
                      {formatearFechaTurno(proximoTurno.fecha)} · {proximoTurno.horaInicio?.slice(0, 5)} a {proximoTurno.horaFin?.slice(0, 5)}
                    </h5>
                    <div className="small text-body-secondary">
                      <i className="bi bi-geo-alt-fill text-primary me-1"></i>
                      <strong>{proximoTurno.punto?.nombre || 'Punto sin nombre'}</strong>
                      {proximoTurno.punto?.direccion ? ` (${proximoTurno.punto.direccion})` : ''}
                    </div>
                    {companerosTurno.length > 0 ? (
                      <div className="small text-body-secondary mt-1">
                        <i className="bi bi-people-fill me-1"></i>
                        Con: {companerosTurno.map(p => p.nombre ? `${p.nombre} ${p.apellido || ''}`.trim() : p.usuario).join(', ')}
                      </div>
                    ) : (
                      <div className="small text-warning-emphasis mt-1">
                        <i className="bi bi-exclamation-triangle-fill me-1"></i>
                        Todavía sos el único anotado en este turno.
                      </div>
                    )}
                  </div>
                  <Link
                    to="/predicacion"
                    className="btn btn-outline-primary rounded-pill btn-sm px-3 fw-semibold flex-shrink-0 align-self-start align-self-sm-center"
                  >
                    Ver turnos
                  </Link>
                </div>
              </div>
            )}
            {/* Tarjeta: Tu próxima salida */}
            {proximaSalida && (
              <div className="card border-0 shadow-sm rounded-4 mb-4 bg-body border-start border-4 border-success">
                <div className="card-body p-3 p-md-4 d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3">
                  <div className="min-w-0">
                    <div className="text-success fw-bold text-uppercase mb-1" style={{ fontSize: '0.75rem', letterSpacing: '0.8px' }}>
                      <i className="bi bi-calendar-range-fill me-1"></i>
                      Tu próxima salida (conducís vos)
                    </div>
                    <h5 className="fw-bold text-body mb-1 text-capitalize">
                      {formatearFechaTurno(proximaSalida.fecha)} · {String(proximaSalida.hora || '').slice(0, 5)} hs
                    </h5>
                    <div className="small text-body-secondary">
                      <i className="bi bi-geo-alt-fill text-danger me-1"></i>
                      <strong>{proximaSalida.puntoEncuentro}</strong>
                      {proximaSalida.grupos ? ` · ${proximaSalida.grupos}` : ''}
                    </div>
                    {territoriosSalida.length > 0 && (
                      <div className="d-flex flex-wrap gap-1 mt-2">
                        {territoriosSalida.map((t, idx) => (
                          <Link
                            key={`${proximaSalida.id}-t-${idx}`}
                            to={`/edificios?territorioId=${t.id}`}
                            className="badge bg-success-subtle text-success-emphasis text-decoration-none rounded-pill px-2 py-1"
                            title={`Ir a manzanas del Territorio ${t.numero}`}
                          >
                            <i className="bi bi-map-fill me-1"></i>
                            Territorio {t.numero}
                            <i className="bi bi-box-arrow-up-right ms-1" style={{ fontSize: '0.65rem' }}></i>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                  <Link
                    to="/programa"
                    className="btn btn-outline-success rounded-pill btn-sm px-3 fw-semibold flex-shrink-0 align-self-start align-self-sm-center"
                  >
                    Ver programa
                  </Link>
                </div>
              </div>
            )}

            {/* Buscador Rápido en Inicio */}
            <div
              className="card border-0 shadow-sm rounded-4 mb-4 p-3 bg-body"
              onClick={abrirBuscador}
              style={{ cursor: 'pointer', transition: 'transform 0.15s ease, box-shadow 0.15s ease' }}
              onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.classList.add('shadow'); }}
              onMouseOut={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.classList.remove('shadow'); }}
            >
              <div className="d-flex align-items-center gap-3">
                <div className="bg-primary bg-opacity-10 text-primary rounded-circle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '44px', height: '44px' }}>
                  <i className="bi bi-search fs-5"></i>
                </div>
                <div className="flex-grow-1 overflow-hidden">
                  <div className="fw-bold text-body mb-0 text-truncate">
                    Buscar calle, edificio o territorio...
                  </div>
                  <small className="text-body-secondary d-none d-sm-block">
                    Escribe una dirección para saltar directo a su portero o manzana
                  </small>
                </div>
                <span className="badge bg-body-tertiary text-body-secondary border px-2 py-1 d-none d-sm-inline">
                  Ctrl + K
                </span>
              </div>
            </div>

            <div className="row g-3">
              {/* Botón Predicación Pública (Turnos) */}
              <div className="col-12 col-md-6">
                <Link
                  to="/predicacion"
                  className="btn btn-primary w-100 text-start shadow-sm d-flex justify-content-between align-items-center text-decoration-none"
                  style={{ borderRadius: '12px', padding: '24px 20px', transition: 'transform 0.2s' }}
                  onMouseOver={e => e.currentTarget.style.transform = 'scale(1.02)'}
                  onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <div className="d-flex align-items-center fw-bold fs-5">
                    <i className="bi bi-calendar3 me-3 fs-4"></i>
                    Predicación Pública
                  </div>
                  <i className="bi bi-chevron-right fs-5 fw-bold"></i>
                </Link>
              </div>

              {/* Botón Predicación Edificios */}
              <div className="col-12 col-md-6">
                <Link
                  to="/edificios"
                  className="btn btn-primary w-100 text-start shadow-sm d-flex justify-content-between align-items-center text-decoration-none"
                  style={{ borderRadius: '12px', padding: '24px 20px', transition: 'transform 0.2s' }}
                  onMouseOver={e => e.currentTarget.style.transform = 'scale(1.02)'}
                  onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <div className="d-flex align-items-center fw-bold fs-5">
                    <i className="bi bi-building me-3 fs-4"></i>
                    Predicación Edificios
                  </div>
                  <i className="bi bi-chevron-right fs-5 fw-bold"></i>
                </Link>
              </div>

              {/* Botón Programa de Salidas */}
              <div className="col-12 col-md-6">
                <Link
                  to="/programa"
                  className="btn btn-primary w-100 text-start shadow-sm d-flex justify-content-between align-items-center text-decoration-none"
                  style={{ borderRadius: '12px', padding: '24px 20px', transition: 'transform 0.2s' }}
                  onMouseOver={e => e.currentTarget.style.transform = 'scale(1.02)'}
                  onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <div className="d-flex align-items-center fw-bold fs-5">
                    <i className="bi bi-calendar-range me-3 fs-4"></i>
                    Programa de Salidas
                  </div>
                  <i className="bi bi-chevron-right fs-5 fw-bold"></i>
                </Link>
              </div>

              {/* Botón Mis Días de Salida (Disponibilidad) */}
              {isSMAorANC && (
                <div className="col-12 col-md-6">
                  <Link
                    to="/admin/disponibilidad"
                    className="btn btn-primary w-100 text-start shadow-sm d-flex justify-content-between align-items-center text-decoration-none"
                    style={{ borderRadius: '12px', padding: '24px 20px', transition: 'transform 0.2s' }}
                    onMouseOver={e => e.currentTarget.style.transform = 'scale(1.02)'}
                    onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    <div className="d-flex align-items-center fw-bold fs-5">
                      <i className="bi bi-clock-history me-3 fs-4"></i>
                      Mis Días de Salida
                    </div>
                    <i className="bi bi-chevron-right fs-5 fw-bold"></i>
                  </Link>
                </div>
              )}

              {/* Botón Mis Revisitas */}
              <div className="col-12 col-md-6">
                <Link
                  to="/revisitas"
                  className="btn btn-primary w-100 text-start shadow-sm d-flex justify-content-between align-items-center text-decoration-none"
                  style={{ borderRadius: '12px', padding: '24px 20px', transition: 'transform 0.2s' }}
                  onMouseOver={e => e.currentTarget.style.transform = 'scale(1.02)'}
                  onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <div className="d-flex align-items-center fw-bold fs-5">
                    <i className="bi bi-star-fill text-warning me-3 fs-4"></i>
                    Mis Revisitas
                  </div>
                  <i className="bi bi-chevron-right fs-5 fw-bold"></i>
                </Link>
              </div>

              {/* Botón Llamados Telefónicos */}
              <div className="col-12 col-md-6">
                <Link
                  to="/telefonica"
                  className="btn btn-primary w-100 text-start shadow-sm d-flex justify-content-between align-items-center text-decoration-none"
                  style={{ borderRadius: '12px', padding: '24px 20px', transition: 'transform 0.2s' }}
                  onMouseOver={e => e.currentTarget.style.transform = 'scale(1.02)'}
                  onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                >
                  <div className="d-flex align-items-center fw-bold fs-5">
                    <i className="bi bi-telephone-fill me-3 fs-4"></i>
                    Predicación telefónica
                  </div>
                  <i className="bi bi-chevron-right fs-5 fw-bold"></i>
                </Link>
              </div>


              {/* Botón Administración (visible solo si tiene rol y asignación válidos) */}
              {tieneAccesoAdmin && (
                <div className="col-12 col-md-6">
                  <Link
                    to="/admin"
                    className="btn btn-primary w-100 text-start shadow-sm d-flex justify-content-between align-items-center text-decoration-none"
                    style={{ borderRadius: '12px', padding: '24px 20px', transition: 'transform 0.2s' }}
                    onMouseOver={e => e.currentTarget.style.transform = 'scale(1.02)'}
                    onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    <div className="d-flex align-items-center fw-bold fs-5">
                      <i className="bi bi-gear-fill me-3 fs-4"></i>
                      Administración
                    </div>
                    <i className="bi bi-chevron-right fs-5 fw-bold"></i>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  )
}

export default Home;