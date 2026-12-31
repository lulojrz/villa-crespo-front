import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import Header from '../Components/Header';
import { NumerosContext } from '../context/NumerosContext';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from "react-router-dom";

const ProgramaPredicacion = () => {
    const api = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
    const { authFetch } = useContext(NumerosContext);
    const { currentUser } = useContext(AuthContext);

    const [salidas, setSalidas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filtro, setFiltro] = useState('proximas'); // proximas | todas
    const [mostrarMapa, setMostrarMapa] = useState(false);
    const navigate = useNavigate();

    const cargarSalidas = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await authFetch(`${api}/api/salidas/traer`);
            if (!res.ok) throw new Error(`Error ${res.status}`);
            const data = await res.json();
            const lista = Array.isArray(data)
                ? data
                : Array.isArray(data?.content) ? data.content : [];
            setSalidas(lista);
        } catch (err) {
            console.error('Error cargando programa de salidas:', err);
            setError('No se pudo cargar el programa de salidas.');
            setSalidas([]);
        } finally {
            setLoading(false);
        }
    }, [api, authFetch]);

    useEffect(() => {
        cargarSalidas();
    }, [cargarSalidas]);

    // Fecha de hoy en formato YYYY-MM-DD (hora local)
    const hoyStr = useMemo(() => {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }, []);

    const salidasFiltradas = useMemo(() => {
        const base = filtro === 'proximas'
            ? salidas.filter(s => s.fecha >= hoyStr)
            : salidas;

        return [...base].sort((a, b) => {
            const compFecha = String(a.fecha).localeCompare(String(b.fecha));
            if (compFecha !== 0) return compFecha;
            return String(a.hora || '').localeCompare(String(b.hora || ''));
        });
    }, [salidas, filtro, hoyStr]);

    const formatearFecha = (fechaStr) => {
        if (!fechaStr) return '';
        const d = new Date(`${fechaStr}T12:00:00`);
        return d.toLocaleDateString('es-AR', {
            weekday: 'long',
            day: '2-digit',
            month: 'long'
        });
    };

    const formatearHora = (horaStr) => {
        if (!horaStr) return '';
        return String(horaStr).slice(0, 5); // De "09:30:00" a "09:30"
    };

    return (
        <>
            <Header />

            <div className="container my-3 my-md-4 px-2 px-sm-3 pb-5">
                {/* Cabecera */}
                <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 mb-3">
                    <div>
                        <h2 className="h4 fw-bold text-info-emphasis mb-1">
                            <i className="bi bi-calendar-range me-2 text-info"></i>
                            Programa de Salidas
                        </h2>
                        <small className="text-muted">
                            Consultá horarios, puntos de encuentro y territorios asignados
                        </small>
                    </div>

                    <div className="d-flex gap-2 w-100 w-sm-auto">
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-success fw-semibold flex-fill flex-sm-grow-0"
                            onClick={() => setMostrarMapa(true)}
                        >
                            <i className="bi bi-map me-1"></i> Ver Mapa
                        </button>
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-info flex-fill flex-sm-grow-0"
                            onClick={cargarSalidas}
                            disabled={loading}
                        >
                            <i className="bi bi-arrow-clockwise me-1"></i>
                            {loading ? 'Actualizando...' : 'Actualizar'}
                        </button>
                    </div>
                </div>

                {/* Filtros */}
                <div className="btn-group mb-3 shadow-sm" role="group">
                    <button
                        type="button"
                        className={`btn btn-sm ${filtro === 'proximas' ? 'btn-info text-dark fw-bold' : 'btn-outline-info'}`}
                        onClick={() => setFiltro('proximas')}
                    >
                        Próximas
                    </button>
                    <button
                        type="button"
                        className={`btn btn-sm ${filtro === 'todas' ? 'btn-info text-dark fw-bold' : 'btn-outline-info'}`}
                        onClick={() => setFiltro('todas')}
                    >
                        Todas
                    </button>
                </div>

                {/* Estado de carga / error / lista */}
                {loading ? (
                    <div className="text-center my-5 py-5">
                        <div className="spinner-border text-info" role="status"></div>
                        <p className="text-muted mt-2 mb-0">Cargando programa...</p>
                    </div>
                ) : error ? (
                    <div className="alert alert-danger border-0 shadow-sm text-center py-4">
                        <i className="bi bi-exclamation-triangle-fill me-2"></i>
                        {error}
                    </div>
                ) : salidasFiltradas.length === 0 ? (
                    <div className="alert alert-light border text-center text-muted py-5 rounded-3">
                        <i className="bi bi-calendar-x fs-1 d-block mb-2 opacity-50"></i>
                        No hay salidas {filtro === 'proximas' ? 'próximas' : ''} programadas.
                    </div>
                ) : (
                    <div className="row g-3">
                        {salidasFiltradas.map(s => {
                            const esHoy = s.fecha === hoyStr;
                            const esMiSalida = currentUser?.id && s.conductor?.id === currentUser.id;
                            const territoriosSalida = [s.territorio, s.territorio2, s.territorio3].filter(Boolean);

                            return (
                                <div key={s.id} className="col-12 col-md-6 col-lg-4">
                                    <div
                                        className={`card h-100 shadow-sm rounded-3 border-0 ${esMiSalida ? 'border-start border-4 border-primary' : esHoy ? 'border-start border-4 border-info' : ''}`}
                                    >
                                        <div className="card-body p-3 d-flex flex-column gap-2">
                                            {/* Fecha y badges */}
                                            <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                                                <div>
                                                    <div className="fw-bold text-capitalize">
                                                        {formatearFecha(s.fecha)}
                                                    </div>
                                                    <div className="small text-info-emphasis fw-semibold">
                                                        <i className="bi bi-clock me-1"></i>
                                                        {formatearHora(s.hora)} hs
                                                    </div>
                                                </div>
                                                <div className="d-flex flex-column align-items-end gap-1">
                                                    {esHoy && (
                                                        <span className="badge bg-info text-dark rounded-pill">
                                                            Hoy
                                                        </span>
                                                    )}
                                                    {esMiSalida && (
                                                        <span className="badge bg-primary rounded-pill">
                                                            <i className="bi bi-person-check-fill me-1"></i>
                                                            Conducís vos
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Punto de encuentro y grupo */}
                                            <div className="small text-body-secondary">
                                                <div className="mb-1">
                                                    <i className="bi bi-geo-alt-fill text-danger me-1"></i>
                                                    <span className="fw-semibold text-body">{s.puntoEncuentro}</span>
                                                </div>
                                                <div className="mb-1">
                                                    <i className="bi bi-people-fill text-secondary me-1"></i>
                                                    {s.grupos || 'Toda la congregación'}
                                                </div>
                                                <div>
                                                    <i className="bi bi-person-fill text-primary me-1"></i>
                                                    Conduce:{' '}
                                                    <span className="fw-semibold text-body">
                                                        {s.conductor?.nombre} {s.conductor?.apellido}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Territorios */}
                                            {territoriosSalida.length > 0 && (
                                                <div className="d-flex flex-wrap gap-1 mt-auto pt-2 border-top">
                                                    {territoriosSalida.map((t, idx) => (
                                                        <button
                                                            key={`${s.id}-t-${idx}`}
                                                            type="button"
                                                            onClick={() => navigate(`/predicacion-edificios?territorioId=${t.id}`)}
                                                            className="btn btn-sm badge bg-success-subtle text-success-emphasis border-0 rounded-pill px-2 py-1"
                                                            title={`Ir a manzanas del Territorio ${t.numero}`}
                                                        >
                                                            <i className="bi bi-map-fill me-1"></i>
                                                            Territorio {t.numero}
                                                            <i className="bi bi-box-arrow-up-right ms-1" style={{ fontSize: '0.65rem' }}></i>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal del Mapa */}
            {mostrarMapa && (
                <>
                    <div
                        className="modal-backdrop fade show"
                        onClick={() => setMostrarMapa(false)}
                    ></div>
                    <div
                        className="modal fade show d-block"
                        tabIndex="-1"
                        role="dialog"
                        onClick={() => setMostrarMapa(false)}
                    >
                        <div
                            className="modal-dialog modal-dialog-centered modal-lg modal-fullscreen-sm-down"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
                                <div className="modal-header py-2 px-3">
                                    <h6 className="modal-title fw-bold mb-0">
                                        <i className="bi bi-map-fill text-success me-2"></i>
                                        Mapa de Territorios
                                    </h6>
                                    <button
                                        type="button"
                                        className="btn-close"
                                        onClick={() => setMostrarMapa(false)}
                                    ></button>
                                </div>
                                <div className="modal-body p-0">
                                    <iframe
                                        src="https://www.google.com/maps/d/embed?mid=1BTjC7zSZfh3oatjxt3VJVsovEp5kV5w"
                                        width="100%"
                                        height="480"
                                        style={{ border: 0, display: 'block' }}
                                        loading="lazy"
                                        title="Mapa de Territorios"
                                    ></iframe>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </>
    );
};

export default ProgramaPredicacion;