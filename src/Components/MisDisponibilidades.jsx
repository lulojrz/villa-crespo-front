import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import Header from './Header';
import Loading from './Loading';
import { NumerosContext } from '../context/NumerosContext';

const API = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

const DIAS_SEMANA = [
    { key: 'LUNES', label: 'Lunes' },
    { key: 'MARTES', label: 'Martes' },
    { key: 'MIERCOLES', label: 'Miércoles' },
    { key: 'JUEVES', label: 'Jueves' },
    { key: 'VIERNES', label: 'Viernes' },
    { key: 'SABADO', label: 'Sábado' },
    { key: 'DOMINGO', label: 'Domingo' }
];

const ORDEN_DIAS = DIAS_SEMANA.reduce((acc, d, i) => ({ ...acc, [d.key]: i }), {});
const LABEL_DIAS = DIAS_SEMANA.reduce((acc, d) => ({ ...acc, [d.key]: d.label }), {});

const normalizarHora = (hora) => (hora ? String(hora).slice(0, 5) : '');

const MisDisponibilidades = () => {
    const { authFetch } = useContext(NumerosContext);

    const [disponibilidades, setDisponibilidades] = useState([]);
    const [loading, setLoading] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [cambiosPendientes, setCambiosPendientes] = useState(false);
    const [error, setError] = useState(null);

    const [dia, setDia] = useState('LUNES');
    const [hora, setHora] = useState('09:30');

    const cargarDisponibilidades = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await authFetch(`${API}/api/salidas/mis-disponibilidades`);
            if (!res.ok) throw new Error('Error al obtener disponibilidades');
            const data = await res.json();
            const normalizadas = Array.isArray(data)
                ? data.map(d => ({
                    diaSemana: String(d.diaSemana || '').toUpperCase(),
                    hora: normalizarHora(d.hora)
                }))
                : [];
            setDisponibilidades(normalizadas);
            setCambiosPendientes(false);
        } catch (err) {
            console.error('Error al cargar disponibilidades:', err);
            setError('No se pudieron cargar tus días de salida. Intentá nuevamente.');
        } finally {
            setLoading(false);
        }
    }, [authFetch]);

    useEffect(() => {
        cargarDisponibilidades();
    }, [cargarDisponibilidades]);

    const agregarHorario = (e) => {
        e.preventDefault();
        const horaLimpia = normalizarHora(hora);
        if (!horaLimpia) return;

        const yaExiste = disponibilidades.some(
            item => item.diaSemana === dia && item.hora === horaLimpia
        );
        if (yaExiste) return;

        setDisponibilidades(prev => [...prev, { diaSemana: dia, hora: horaLimpia }]);
        setCambiosPendientes(true);
    };

    const eliminarHorario = (diaKey, horaItem) => {
        setDisponibilidades(prev =>
            prev.filter(item => !(item.diaSemana === diaKey && item.hora === horaItem))
        );
        setCambiosPendientes(true);
    };

    const guardarCambios = async () => {
        setGuardando(true);
        try {
            const payload = disponibilidades.map(item => ({
                diaSemana: item.diaSemana,
                hora: `${item.hora}:00`
            }));

            const res = await authFetch(`${API}/api/salidas/mis-disponibilidades`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error('Error al guardar');

            setCambiosPendientes(false);
            Swal.fire({
                icon: 'success',
                title: '¡Guardado!',
                text: 'Tus días y horarios de salida fueron actualizados.',
                timer: 1800,
                showConfirmButton: false
            });
        } catch (err) {
            console.error('Error al guardar disponibilidades:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: 'No se pudieron guardar tus disponibilidades. Intentá nuevamente.',
                confirmButtonColor: 'var(--bs-primary)'
            });
        } finally {
            setGuardando(false);
        }
    };

    const listaOrdenada = [...disponibilidades].sort((a, b) => {
        const diffDia = (ORDEN_DIAS[a.diaSemana] ?? 99) - (ORDEN_DIAS[b.diaSemana] ?? 99);
        return diffDia !== 0 ? diffDia : a.hora.localeCompare(b.hora);
    });

    return (
        <>
            <Header />
            <main className="bg-body-tertiary min-vh-100 pb-5">
                <div className="container py-3 py-md-4 px-3" style={{ maxWidth: '720px' }}>

                    {/* Encabezado */}
                    <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 mb-4">
                        <div className="d-flex align-items-center gap-3">
                            <Link
                                to="/"
                                className="btn btn-outline-secondary rounded-circle shadow-sm d-flex justify-content-center align-items-center flex-shrink-0"
                                style={{ width: '40px', height: '40px' }}
                                title="Volver al inicio"
                                aria-label="Volver al inicio"
                            >
                                <i className="bi bi-arrow-left fs-5"></i>
                            </Link>
                            <div>
                                <h2 className="fw-bold mb-0 text-body fs-4 d-flex align-items-center gap-2">
                                    <i className="bi bi-clock-history text-primary"></i>
                                    Mis Días de Salida
                                </h2>
                                <p className="text-body-secondary small mb-0">
                                    Agregá los días y horarios en los que estás disponible
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="btn btn-primary rounded-pill px-4 fw-semibold shadow-sm d-flex align-items-center justify-content-center gap-2"
                            disabled={guardando || loading || !cambiosPendientes}
                            onClick={guardarCambios}
                        >
                            {guardando ? (
                                <>
                                    <span className="spinner-border spinner-border-sm" role="status"></span>
                                    Guardando...
                                </>
                            ) : (
                                <>
                                    <i className="bi bi-check2-circle"></i>
                                    {cambiosPendientes ? 'Guardar cambios' : 'Al día'}
                                </>
                            )}
                        </button>
                    </div>

                    {loading ? (
                        <Loading />
                    ) : error ? (
                        <div className="alert alert-danger rounded-4 text-center" role="alert">
                            <p className="mb-2">{error}</p>
                            <button
                                type="button"
                                className="btn btn-outline-danger btn-sm rounded-pill px-3"
                                onClick={cargarDisponibilidades}
                            >
                                Reintentar
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* Formulario Día + Hora */}
                            <div className="card border-0 shadow-sm rounded-4 bg-body mb-4">
                                <div className="card-body p-3 p-md-4">
                                    <form onSubmit={agregarHorario} className="row g-3 align-items-end">
                                        <div className="col-12 col-sm-5">
                                            <label className="form-label small fw-semibold text-body-secondary mb-1">
                                                Día
                                            </label>
                                            <select
                                                className="form-select rounded-3"
                                                value={dia}
                                                onChange={(e) => setDia(e.target.value)}
                                            >
                                                {DIAS_SEMANA.map(d => (
                                                    <option key={d.key} value={d.key}>{d.label}</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="col-12 col-sm-4">
                                            <label className="form-label small fw-semibold text-body-secondary mb-1">
                                                Hora
                                            </label>
                                            <input
                                                type="time"
                                                className="form-control rounded-3"
                                                value={hora}
                                                onChange={(e) => setHora(e.target.value)}
                                                required
                                            />
                                        </div>

                                        <div className="col-12 col-sm-3">
                                            <button
                                                type="submit"
                                                className="btn btn-outline-primary w-100 rounded-3 fw-semibold"
                                            >
                                                <i className="bi bi-plus-lg me-1"></i>
                                                Agregar
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>

                            {/* Lista de horarios agregados */}
                            <div className="card border-0 shadow-sm rounded-4 bg-body">
                                <div className="card-body p-3 p-md-4">
                                    <div className="d-flex justify-content-between align-items-center mb-3">
                                        <h6 className="fw-bold mb-0 text-body">Horarios cargados</h6>
                                        <span className="badge bg-body-tertiary text-body-secondary border rounded-pill">
                                            {listaOrdenada.length}
                                        </span>
                                    </div>

                                    {listaOrdenada.length === 0 ? (
                                        <div className="text-center py-4 text-body-secondary small">
                                            <i className="bi bi-calendar-x fs-3 d-block mb-2 text-body-tertiary"></i>
                                            Todavía no agregaste ningún día ni horario.
                                        </div>
                                    ) : (
                                        <div className="list-group list-group-flush">
                                            {listaOrdenada.map(item => (
                                                <div
                                                    key={`${item.diaSemana}-${item.hora}`}
                                                    className="list-group-item bg-transparent px-0 py-2 d-flex justify-content-between align-items-center"
                                                >
                                                    <div className="d-flex align-items-center gap-2">
                                                        <span className="fw-semibold text-body">
                                                            {LABEL_DIAS[item.diaSemana] || item.diaSemana}
                                                        </span>
                                                        <span className="badge bg-primary-subtle text-primary rounded-pill">
                                                            {item.hora} hs
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-danger rounded-circle d-flex align-items-center justify-content-center"
                                                        style={{ width: '32px', height: '32px' }}
                                                        onClick={() => eliminarHorario(item.diaSemana, item.hora)}
                                                        title="Quitar horario"
                                                        aria-label="Quitar horario"
                                                    >
                                                        <i className="bi bi-trash3"></i>
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </main>
        </>
    );
};

export default MisDisponibilidades;