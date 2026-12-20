import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { NumerosContext } from '../context/NumerosContext';
import { useAuth } from '../context/AuthContext';
import Numeros from '../Components/Numeros';
import Header from '../Components/Header';
import Loading from '../Components/Loading';

const PredicacionTelefonica = ({ defaultTab = 'llamar' }) => {
    const location = useLocation();
    const {
        loading,
        error,
        setNumero,
        obtenerNumeroAleatorio,
        cargarProductos,
        authFetch,
        numeros,
        setNumeros,
        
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
    const conteoInicialCargadoRef = useRef(false);

    const usuarioActual = currentUser?.usuario || localStorage.getItem('usuario') || '';
    const api = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

    useEffect(() => {
        cargarProductos();
    }, []);

    useEffect(() => {
        if (location.state?.tab) {
            setTabActiva(location.state.tab);
        } else if (location.state?.activeTab) {
            setTabActiva(location.state.activeTab === 'mis-llamados' ? 'mis-llamados' : 'llamar');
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

    // Carga el contador una sola vez al montar y recarga al abrir "Mis llamados"
    useEffect(() => {
        if (tabActiva === 'mis-llamados' || !conteoInicialCargadoRef.current) {
            conteoInicialCargadoRef.current = true;
            cargarMisLlamados(0);
        }
    }, [tabActiva, cargarMisLlamados]);

    const obtenerUsuarioLocal = (currentUser) => {
    if (currentUser?.usuario) return currentUser.usuario;
    try {
        const userData = JSON.parse(localStorage.getItem('userData'));
        if (userData?.usuario) return userData.usuario;
    } catch {
        // ignorar si no es JSON válido
    }
    return localStorage.getItem('usuario') || '';
};

    return (
        <>
            <Header />
            <main className="bg-body-tertiary min-vh-100 pb-5">
                <div className="container py-3 py-md-4 px-3" style={{ maxWidth: '950px' }}>

                    {/* Encabezado */}
                    <div className="d-flex align-items-center gap-3 mb-4">
                        <Link
                            to="/"
                            className="btn btn-outline-secondary rounded-circle shadow-sm d-flex justify-content-center align-items-center flex-shrink-0"
                            style={{ width: '40px', height: '40px' }}
                            title="Volver al inicio"
                            aria-label="Volver al inicio"
                        >
                            <i className="bi bi-arrow-left fs-5"></i>
                        </Link>
                        <div className="min-w-0">
                            <h2 className="fw-bold mb-0 text-body fs-4 fs-md-2 d-flex align-items-center gap-2">
                                <i className="bi bi-telephone-fill text-primary flex-shrink-0"></i>
                                <span className="text-truncate">Predicación Telefónica</span>
                            </h2>
                            <p className="text-body-secondary small mb-0">
                                Llamados telefónicos e historial personal
                            </p>
                        </div>
                    </div>

                    {/* Pestañas responsivas */}
                    <div className="mb-4">
                        <ul className="nav nav-pills gap-2 p-1 bg-body rounded-4 rounded-sm-pill border shadow-sm d-flex d-sm-inline-flex w-100 w-sm-auto">
                            <li className="nav-item flex-fill flex-sm-grow-0">
                                <button
                                    type="button"
                                    className={`nav-link w-100 rounded-pill fw-semibold px-3 py-2 d-flex align-items-center justify-content-center gap-2 border-0 ${tabActiva === 'llamar' ? 'active shadow-sm' : 'text-body-secondary bg-transparent'}`}
                                    onClick={() => setTabActiva('llamar')}
                                >
                                    <i className="bi bi-telephone-outbound-fill"></i>
                                    <span className="text-nowrap">Llamadas</span>
                                </button>
                            </li>
                            <li className="nav-item flex-fill flex-sm-grow-0">
                                <button
                                    type="button"
                                    className={`nav-link w-100 rounded-pill fw-semibold px-3 py-2 d-flex align-items-center justify-content-center gap-2 border-0 ${tabActiva === 'mis-llamados' ? 'active shadow-sm' : 'text-body-secondary bg-transparent'}`}
                                    onClick={() => setTabActiva('mis-llamados')}
                                >
                                    <i className="bi bi-clock-history"></i>
                                    <span className="text-nowrap">Mis llamados</span>
                                    {misLlamadosTotal > 0 && (
                                        <span className={`badge rounded-pill ${tabActiva === 'mis-llamados' ? 'bg-white text-primary' : 'bg-primary text-white'}`}>
                                            {misLlamadosTotal}
                                        </span>
                                    )}
                                </button>
                            </li>
                        </ul>
                    </div>

                    {/* Contenido */}
                    {tabActiva === 'llamar' && (
                        <div>
                            <div className="text-center mb-3 mb-md-4">
                                <h4 className="fw-semibold text-body-secondary fs-5">Número a llamar:</h4>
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
                                <div className="d-flex justify-content-between align-items-center mb-3">
                                    <h5 className="fw-bold mb-0 fs-6 fs-md-5">Números que llamaste</h5>
                                    <span className="badge bg-body-tertiary text-body-secondary border rounded-pill">
                                        {misLlamadosTotal}
                                    </span>
                                </div>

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
                                                    className="list-group-item bg-transparent px-0 py-3 d-flex flex-column flex-sm-row justify-content-between align-items-stretch align-items-sm-center gap-2"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="fw-bold text-body d-flex align-items-center flex-wrap gap-2">
                                                            <span>{num.numero}</span>
                                                            {num.territorio && (
                                                                <span className="badge bg-body-tertiary text-body-secondary border small fw-normal">
                                                                    Terr. {num.territorio}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="small text-body-secondary text-break">
                                                            {num.direccion}{num.edificio ? ` • ${num.edificio}` : ''}
                                                        </div>
                                                        {num.ultimaFecha && (
                                                            <div className="small text-muted">
                                                                Último llamado: {new Date(num.ultimaFecha).toLocaleString('es-AR')}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="d-flex align-items-center justify-content-between justify-content-sm-end gap-2 flex-shrink-0 pt-1 pt-sm-0">
                                                        <span className={`badge rounded-pill ${num.contesta ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border border-secondary-subtle'}`}>
                                                            {num.contesta ? 'Contestó' : 'No contestó'}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-outline-primary rounded-pill px-3"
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
                                            <div className="d-flex justify-content-between align-items-center gap-2 mt-3 pt-3 border-top">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                                                    disabled={page === 0}
                                                    onClick={() => cargarMisLlamados(page - 1)}
                                                >
                                                    Anterior
                                                </button>
                                                <span className="small text-body-secondary text-center">
                                                    Página {page + 1} de {totalPages}
                                                </span>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-secondary rounded-pill px-3"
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

                </div>
            </main>
        </>
    );
};

export default PredicacionTelefonica;