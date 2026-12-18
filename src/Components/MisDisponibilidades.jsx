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

const HORARIOS_SUGERIDOS = ['09:00', '09:30', '10:00', '15:00', '16:00', '17:00', '18:00', '19:00'];

const normalizarHora = (hora) => {
    if (!hora) return '';
    return String(hora).slice(0, 5); // "09:30:00" -> "09:30"
};

const MisDisponibilidades = () => {
    const { authFetch } = useContext(NumerosContext);

    const [seleccionadas, setSeleccionadas] = useState([]); // [{ diaSemana: 'LUNES', hora: '09:30' }]
    const [loading, setLoading] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [cambiosPendientes, setCambiosPendientes] = useState(false);
    const [error, setError] = useState(null);

    // Estado para agregar un horario personalizado en cualquier día
    const [diaNuevo, setDiaNuevo] = useState('LUNES');
    const [horaNueva, setHoraNueva] = useState('10:00');

    const cargarDisponibilidades = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await authFetch(`${API}/api/salidas/mis-disponibilidades`);
            if (!res.ok) throw new Error('No se pudieron obtener tus disponibilidades.');
            const data = await res.json();
            const normalizadas = Array.isArray(data)
                ? data.map(d => ({
                    diaSemana: String(d.diaSemana || '').toUpperCase(),
                    hora: normalizarHora(d.hora)
                }))
                : [];
            setSeleccionadas(normalizadas);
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

    const estaSeleccionado = (diaKey, hora) => {
        return seleccionadas.some(
            item => item.diaSemana === diaKey && item.hora === hora
        );
    };

    const toggleHorario = (diaKey, hora) => {
        setSeleccionadas(prev => {
            const existe = prev.some(i => i.diaSemana === diaKey && i.hora === hora);
            if (existe) {
                return prev.filter(i => !(i.diaSemana === diaKey && i.hora === hora));
            }
            return [...prev, { diaSemana: diaKey, hora }];
        });
        setCambiosPendientes(true);
    };

    const agregarHorarioPersonalizado = (e) => {
        e.preventDefault();
        const horaLimpia = normalizarHora(horaNueva);
        if (!horaLimpia) return;

        if (!estaSeleccionado(diaNuevo, horaLimpia)) {
            setSeleccionadas(prev => [...prev, { diaSemana: diaNuevo, hora: horaLimpia }]);
            setCambiosPendientes(true);
        }
    };

    const guardarCambios = async () => {
        setGuardando(true);
        try {
            const payload = seleccionadas.map(item => ({
                diaSemana: item.diaSemana,
                hora: `${item.hora}:00` // LocalTime compatible (HH:mm:ss)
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

    const horariosDeDia = (diaKey) => {
        const personalizados = seleccionadas
            .filter(i => i.diaSemana === diaKey)
            .map(i => i.hora);
        return Array.from(new Set([...HORARIOS_SUGERIDOS, ...personalizados])).sort();
    };

    return (
        <>
            <Header />
            <main className="bg-body-tertiary min-vh-100 pb-5">
                <div className="container py-3 py-md-4 px-3" style={{ maxWidth: '950px' }}>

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
                                <h2 className="fw-bold mb-0 text-body fs-4 fs-md-2 d-flex align-items-center gap-2">
                                    <i className="bi bi-clock-history text-primary"></i>
                                    Mis Días de Salida
                                </h2>
                                <p className="text-body-secondary small mb-0">
                                    Marcá los días y horarios en los que podés conducir salidas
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
                            {/* Agregar horario personalizado */}
                            <div className="card border-0 shadow-sm rounded-4 bg-body mb-4">
                                <div className="card-body p-3">
                                    <form
                                        onSubmit={agregarHorarioPersonalizado}
                                        className="row g-2 align-items-end"
                                    >
                                        <div className="col-6 col-sm-5">
                                            <label className="form-label small fw-semibold text-body-secondary mb-1">
                                                Día
                                            </label>
                                            <select
                                                className="form-select form-select-sm rounded-3"
                                                value={diaNuevo}
                                                onChange={(e) => setDiaNuevo(e.target.value)}
                                            >
                                                {DIAS_SEMANA.map(d => (
                                                    <option key={d.key} value={d.key}>{d.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="col-6 col-sm-4">
                                            <label className="form-label small fw-semibold text-body-secondary mb-1">
                                                Otro horario
                                            </label>
                                            <input
                                                type="time"
                                                className="form-control form-control-sm rounded-3"
                                                value={horaNueva}
                                                onChange={(e) => setHoraNueva(e.target.value)}
                                                required
                                            />
                                        </div>
                                        <div className="col-12 col-sm-3">
                                            <button
                                                type="submit"
                                                className="btn btn-outline-primary btn-sm w-100 rounded-3 fw-semibold"
                                            >
                                                <i className="bi bi-plus-lg me-1"></i>
                                                Agregar
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            </div>

                            {/* Lista de días y horarios */}
                            <div className="row g-3">
                                {DIAS_SEMANA.map(dia => {
                                    const horas = horariosDeDia(dia.key);
                                    const cantidadActiva = seleccionadas.filter(i => i.diaSemana === dia.key).length;

                                    return (
                                        <div key={dia.key} className="col-12 col-md-6">
                                            <div className="card border-0 shadow-sm rounded-4 bg-body h-100">
                                                <div className="card-body p-3">
                                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                                        <h6 className="fw-bold mb-0 text-body">{dia.label}</h6>
                                                        {cantidadActiva > 0 && (
                                                            <span className="badge bg-primary-subtle text-primary rounded-pill">
                                                                {cantidadActiva} {cantidadActiva === 1 ? 'horario' : 'horarios'}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="d-flex flex-wrap gap-2">
                                                        {horas.map(hora => {
                                                            const activo = estaSeleccionado(dia.key, hora);
                                                            return (
                                                                <button
                                                                    key={hora}
                                                                    type="button"
                                                                    onClick={() => toggleHorario(dia.key, hora)}
                                                                    className={`btn btn-sm rounded-pill px-3 fw-semibold ${
                                                                        activo
                                                                            ? 'btn-primary shadow-sm'
                                                                            : 'btn-outline-secondary'
                                                                    }`}
                                                                >
                                                                    {activo && <i className="bi bi-check2 me-1"></i>}
                                                                    {hora}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </main>
        </>
    );
};

export default MisDisponibilidades;