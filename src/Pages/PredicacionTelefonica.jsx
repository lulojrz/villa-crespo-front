import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { NumerosContext } from '../context/NumerosContext';
import { useAuth } from '../context/AuthContext';
import Numeros from "../Components/Numeros";
import TerritoriosPersonales from '../Components/TerritoriosPersonales';
import Loading from '../Components/Loading';

const PredicacionTelefonica = ({ defaultTab = 'llamar' }) => {
    const location = useLocation();
    const {
        loading,
        error,
        setNumero,
        obtenerNumeroAleatorio,
        cargarProductos,
        authFetch
    } = useContext(NumerosContext);
    const { currentUser } = useAuth();

    const [tabActiva, setTabActiva] = useState(() => {
        return location.state?.tab || location.state?.activeTab || defaultTab;
    });
    const [numeroSeleccionadoId, setNumeroSeleccionadoId] = useState(location.state?.numeroId || null);

    // Estado para la pestaña "Mis llamados" (paginado en BD)
    const [misLlamados, setMisLlamados] = useState([]);
    const [misLlamadosTotal, setMisLlamadosTotal] = useState(0);
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [cargandoMisLlamados, setCargandoMisLlamados] = useState(false);

    const inicializadoAleatorioRef = useRef(false);

    const usuarioActual = currentUser?.usuario || localStorage.getItem('usuario') || '';
    const api = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

    useEffect(() => {
        if (location.state?.tab) {
            setTabActiva(location.state.tab);
        } else if (location.state?.activeTab) {
            setTabActiva(location.state.activeTab === 'territorios' ? 'territorios' : 'llamar');
        }
        if (location.state?.numeroId) {
            setNumeroSeleccionadoId(location.state.numeroId);
            setTabActiva('llamar');
        }
    }, [location.state]);

    // Cargar un número aleatorio al entrar a la pestaña 'llamar' (si no viene un ID puntual)
    useEffect(() => {
        if (tabActiva !== 'llamar') {
            inicializadoAleatorioRef.current = false;
            return;
        }
        if (!loading && !numeroSeleccionadoId && !inicializadoAleatorioRef.current) {
            inicializadoAleatorioRef.current = true;
            obtenerNumeroAleatorio();
        }
    }, [tabActiva, loading, numeroSeleccionadoId, obtenerNumeroAleatorio]);

    const cargarMisLlamados = useCallback(async (pagina = 0) => {
        if (!usuarioActual) return;
        setCargandoMisLlamados(true);
        try {
            const params = new URLSearchParams({
                page: String(pagina),
                size: '15',
                ultUsuario: usuarioActual,
                sortBy: 'ultimaFecha',
                sortDir: 'desc'
            });
            const res = await authFetch(`${api}/api/numeros/paginado?${params.toString()}`);
            const data = await res.json();
            setMisLlamados(Array.isArray(data.content) ? data.content : []);
            setMisLlamadosTotal(data.totalElements || 0);
            setTotalPages(data.totalPages || 0);
            setPage(pagina);
        } catch (err) {
            console.error('Error al cargar mis llamados:', err);
        } finally {
            setCargandoMisLlamados(false);
        }
    }, [api, authFetch, usuarioActual]);

    useEffect(() => {
        if (tabActiva === 'mis-llamados' || misLlamadosTotal === 0) {
            cargarMisLlamados(0);
        }
    }, [tabActiva, cargarMisLlamados, misLlamadosTotal]);

    return (
        <div className="container py-4 px-3" style={{ maxWidth: '950px' }}>
            {/* Header */}
            <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center mb-4 gap-3">
                <div className="d-flex align-items-center gap-3">
                    <Link
                        to="/"
                        className="btn btn-outline-secondary rounded-circle shadow-sm d-flex justify-content-center align-items-center flex-shrink-0"
                        style={{ width: '42px', height: '42px' }}
                        title="Volver al inicio"
                    >
                        <i className="bi bi-arrow-left fs-5"></i>
                    </Link>
                    <div>
                        <h2 className="fw-bold mb-0 text-body d-flex align-items-center gap-2">
                            <i className="bi bi-telephone-fill text-primary"></i>
                            Predicación Telefónica
                        </h2>
                        <p className="text-body-secondary small mb-0">
                            Llamados telefónicos, historial personal y territorios
                        </p>
                    </div>
                </div>
            </div>

            {/* Pestañas */}
            <div className="mb-4">
                <ul className="nav nav-pills gap-2 p-1 bg-body rounded-4 rounded-sm-pill border shadow-sm d-inline-flex flex-wrap">
                    <li className="nav-item">
                        <button
                            type="button"
                            className={`nav-link rounded-pill fw-semibold px-3 py-2 d-flex align-items-center gap-2 border-0 ${tabActiva === 'llamar' ? 'active shadow-sm' : 'text-body-secondary bg-transparent'}`}
                            onClick={() => setTabActiva('llamar')}
                        >
                            <i className="bi bi-telephone-outbound-fill"></i>
                            <span>Llamadas Telefónicas</span>
                        </button>
                    </li>
                    <li className="nav-item">
                        <button
                            type="button"
                            className={`nav-link rounded-pill fw-semibold px-3 py-2 d-flex align-items-center gap-2 border-0 ${tabActiva === 'mis-llamados' ? 'active shadow-sm' : 'text-body-secondary bg-transparent'}`}
                            onClick={() => setTabActiva('mis-llamados')}
                        >
                            <i className="bi bi-clock-history"></i>
                            <span>Mis llamados</span>
                            {misLlamadosTotal > 0 && (
                                <span className={`badge rounded-pill ${tabActiva === 'mis-llamados' ? 'bg-white text-primary' : 'bg-primary text-white'}`}>
                                    {misLlamadosTotal}
                                </span>
                            )}
                        </button>
                    </li>
                    <li className="nav-item">
                        <button
                            type="button"
                            className={`nav-link rounded-pill fw-semibold px-3 py-2 d-flex align-items-center gap-2 border-0 ${tabActiva === 'territorios' ? 'active shadow-sm' : 'text-body-secondary bg-transparent'}`}
                            onClick={() => setTabActiva('territorios')}
                        >
                            <i className="bi bi-map-fill"></i>
                            <span>Territorios Personales</span>
                        </button>
                    </li>
                </ul>
            </div>

            {/* Contenido */}
            {tabActiva === 'llamar' && (
                <div>
                    <div className="text-center mb-4">
                        <h4 className="fw-semibold text-body-secondary">Número a llamar:</h4>
                    </div>
                    {loading ? (
                        <Loading />
                    ) : error ? (
                        <div className="alert alert-danger text-center rounded-4" role="alert">
                            <p className="mb-2">No se pudieron cargar los números telefónicos.</p>
                            <button
                                type="button"
                                className="btn btn-outline-danger btn-sm"
                                onClick={cargarProductos}
                            >
                                Reintentar
                            </button>
                        </div>
                    ) : (
                        <Numeros
                            setNumero={setNumero}
                            numeroSeleccionadoId={numeroSeleccionadoId}
                            onLimpiarSeleccionado={() => {
                                setNumeroSeleccionadoId(null);
                                inicializadoAleatorioRef.current = true;
                                obtenerNumeroAleatorio();
                            }}
                            onPedirOtro={obtenerNumeroAleatorio}
                        />
                    )}
                </div>
            )}

            {tabActiva === 'mis-llamados' && (
                <div className="card border-0 shadow-sm rounded-4 bg-body">
                    <div className="card-body p-3 p-md-4">
                        <h5 className="fw-bold mb-3">Números que llamaste</h5>

                        {cargandoMisLlamados ? (
                            <Loading />
                        ) : misLlamados.length === 0 ? (
                            <div className="text-center py-4 text-body-secondary">
                                <i className="bi bi-telephone-x fs-2 d-block mb-2 text-body-tertiary"></i>
                                Todavía no registraste llamados telefónicos.
                            </div>
                        ) : (
                            <>
                                <div className="list-group list-group-flush">
                                    {misLlamados.map(num => (
                                        <div
                                            key={num.id}
                                            className="list-group-item bg-transparent px-0 py-3 d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2"
                                        >
                                            <div>
                                                <div className="fw-bold text-body">
                                                    {num.numero}
                                                    {num.territorio && (
                                                        <span className="badge bg-body-tertiary text-body-secondary border ms-2 small">
                                                            Terr. {num.territorio}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="small text-body-secondary">
                                                    {num.direccion} {num.edificio ? `• ${num.edificio}` : ''}
                                                </div>
                                                {num.ultimaFecha && (
                                                    <div className="small text-muted">
                                                        Último llamado: {new Date(num.ultimaFecha).toLocaleString('es-AR')}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="d-flex align-items-center gap-2">
                                                <span className={`badge rounded-pill ${num.contesta ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}>
                                                    {num.contesta ? 'Contestó' : 'No contestó'}
                                                </span>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-primary rounded-pill"
                                                    onClick={() => {
                                                        setNumeroSeleccionadoId(num.id);
                                                        setTabActiva('llamar');
                                                    }}
                                                >
                                                    Ver
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {totalPages > 1 && (
                                    <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-secondary"
                                            disabled={page === 0}
                                            onClick={() => cargarMisLlamados(page - 1)}
                                        >
                                            Anterior
                                        </button>
                                        <span className="small text-body-secondary">
                                            Página {page + 1} de {totalPages}
                                        </span>
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-secondary"
                                            disabled={page + 1 >= totalPages}
                                            onClick={() => cargarMisLlamados(page + 1)}
                                        >
                                            Siguiente
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}

            {tabActiva === 'territorios' && (
                <div>
                    <TerritoriosPersonales />
                </div>
            )}
        </div>
    );
};

export default PredicacionTelefonica;