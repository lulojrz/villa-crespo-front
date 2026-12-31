import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import Swal from 'sweetalert2';
import { NumerosContext } from '../context/NumerosContext';

const AdminSalidas = () => {
    const api = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
    const { authFetch } = useContext(NumerosContext);

    const [disponibilidades, setDisponibilidades] = useState([]);
    const [salidas, setSalidas] = useState([]);
    const [territorios, setTerritorios] = useState([]);
    const [loading, setLoading] = useState(true);
    const [mostrarMapa, setMostrarMapa] = useState(false);

    const [fecha, setFecha] = useState('');
    const [hora, setHora] = useState('');
    const [puntoEncuentro, setPuntoEncuentro] = useState('');
    const [conductorId, setConductorId] = useState('');
    const [territorioId, setTerritorioId] = useState('');
    const [territorio2Id, setTerritorio2Id] = useState('');
    const [territorio3Id, setTerritorio3Id] = useState('');
    const [grupos, setGrupos] = useState('Toda la congregación');
    const [conductores, setConductores] = useState([]);

    const Toast = useMemo(() => Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true
    }), []);

    const normalizarDia = (dia) =>
        String(dia || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [resDisp, resConductores, resSalidas, resTerr] = await Promise.all([
                authFetch(`${api}/api/salidas/disponibilidades/todas`),
                authFetch(`${api}/usuarios/conductores`),
                authFetch(`${api}/api/salidas/traer`),
                authFetch(`${api}/api/territorios/traer?page=0&size=100`)
            ]);

            let listaDisp = [];
            if (resDisp.ok) {
                const dataDisp = await resDisp.json();
                listaDisp = Array.isArray(dataDisp)
                    ? dataDisp
                    : Array.isArray(dataDisp?.content) ? dataDisp.content : [];
            } else {
                console.error('Error disponibilidades:', resDisp.status);
            }

            let listaCond = [];
            if (resConductores.ok) {
                const dataCond = await resConductores.json();
                listaCond = Array.isArray(dataCond)
                    ? dataCond
                    : Array.isArray(dataCond?.content) ? dataCond.content : [];
            } else {
                console.error('Error conductores:', resConductores.status);
            }
            setConductores(listaCond);

            // Cruzar disponibilidades con los datos del conductor en una sola pasada
            const conductoresMap = new Map(listaCond.map(c => [c.id, c]));
            setDisponibilidades(
                listaDisp.map(d => ({
                    ...d,
                    conductor: conductoresMap.get(d.usuarioId) || null
                }))
            );

            if (resSalidas.ok) {
                const dataSal = await resSalidas.json();
                setSalidas(
                    Array.isArray(dataSal)
                        ? dataSal
                        : Array.isArray(dataSal?.content) ? dataSal.content : []
                );
            } else {
                console.error('Error salidas:', resSalidas.status);
                setSalidas([]);
            }

            if (resTerr.ok) {
                const dataTerr = await resTerr.json();
                setTerritorios(
                    Array.isArray(dataTerr)
                        ? dataTerr
                        : Array.isArray(dataTerr?.content) ? dataTerr.content : []
                );
            } else {
                console.error('Error territorios:', resTerr.status);
                setTerritorios([]);
            }
        } catch (e) {
            console.error('Error cargando datos en AdminSalidas:', e);
            Toast.fire({ icon: 'error', title: 'Error al cargar los datos' });
        } finally {
            setLoading(false);
        }
    }, [api, authFetch, Toast]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const crearSalida = async (e) => {
        e.preventDefault();
        try {
            const body = {
                fecha,
                hora,
                puntoEncuentro,
                grupos,
                conductor: { id: conductorId }
            };
            if (territorioId) body.territorio = { id: territorioId };
            if (territorio2Id) body.territorio2 = { id: territorio2Id };
            if (territorio3Id) body.territorio3 = { id: territorio3Id };

            const res = await authFetch(`${api}/api/salidas/agregar`, {
                method: 'POST',
                body: JSON.stringify(body)
            });

            if (!res.ok) throw new Error('Error al crear salida');

            Toast.fire({ icon: 'success', title: 'Salida programada' });
            setFecha('');
            setHora('');
            setPuntoEncuentro('');
            setConductorId('');
            setTerritorioId('');
            setTerritorio2Id('');
            setTerritorio3Id('');
            setGrupos('Toda la congregación');
            fetchData();
        } catch (e) {
            console.error(e);
            Toast.fire({ icon: 'error', title: 'No se pudo programar la salida' });
        }
    };

    const borrarSalida = async (id) => {
        try {
            const res = await authFetch(`${api}/api/salidas/borrar/${id}`, {
                method: 'DELETE'
            });

            if (!res.ok) throw new Error('Error al borrar salida');

            Toast.fire({ icon: 'success', title: 'Borrada' });
            fetchData();
        } catch (e) {
            console.error(e);
            Toast.fire({ icon: 'error', title: 'No se pudo borrar la salida' });
        }
    };

    const renderOpcionesTerritorios = () => {
        const territoriosOrdenados = [...territorios].sort((a, b) => {
            if (!a.ultimaFechaTrabajada) return -1;
            if (!b.ultimaFechaTrabajada) return 1;
            return new Date(a.ultimaFechaTrabajada) - new Date(b.ultimaFechaTrabajada);
        });
        const territoriosSugeridos = territoriosOrdenados.slice(0, 3);
        const sugeridosIds = territoriosSugeridos.map(t => t.id);
        const otrosTerritorios = territorios.filter(t => !sugeridosIds.includes(t.id));

        return (
            <>
                {territoriosSugeridos.length > 0 && (
                    <optgroup label="Sugeridos (Hace mucho no se trabajan)">
                        {territoriosSugeridos.map(t => (
                            <option key={t.id} value={t.id}>
                                Territorio {t.numero} - {t.manzanas?.length || 0} manzanas{' '}
                                {t.ultimaFechaTrabajada
                                    ? `(Última vez: ${new Date(t.ultimaFechaTrabajada).toLocaleDateString('es-AR')})`
                                    : '(Nunca trabajado)'}
                            </option>
                        ))}
                    </optgroup>
                )}
                {otrosTerritorios.length > 0 && (
                    <optgroup label="Otros Territorios">
                        {otrosTerritorios.map(t => (
                            <option key={t.id} value={t.id}>
                                Territorio {t.numero} - {t.manzanas?.length || 0} manzanas{' '}
                                {t.ultimaFechaTrabajada
                                    ? `(Última vez: ${new Date(t.ultimaFechaTrabajada).toLocaleDateString('es-AR')})`
                                    : ''}
                            </option>
                        ))}
                    </optgroup>
                )}
            </>
        );
    };

    if (loading) {
        return (
            <div className="text-center mt-5">
                <div className="spinner-border text-primary"></div>
            </div>
        );
    }

    // Agrupar disponibilidades por día para una mejor visualización
    const dispPorDia = disponibilidades.reduce((acc, d) => {
        const clave = normalizarDia(d.diaSemana);
        if (!acc[clave]) acc[clave] = [];
        acc[clave].push(d);
        return acc;
    }, {});

    return (
        <div className="container mt-4 mb-5">
            <h2 className="h4 text-primary fw-bold mb-4">
                <i className="bi bi-calendar-range me-2"></i>Armar Programa de Salidas
            </h2>

            <div className="row g-4">
                {/* Columna Izquierda: Disponibilidades */}
                <div className="col-12 col-lg-5">
                    <div className="card shadow-sm border-0 h-100">
                        <div className="card-header bg-info bg-opacity-10 border-bottom-0 pt-3 pb-2">
                            <h5 className="fw-bold m-0 text-info-emphasis">
                                <i className="bi bi-person-lines-fill me-2"></i>Disponibilidad de Hermanos
                            </h5>
                        </div>
                        <div className="card-body p-0">
                            {Object.keys(dispPorDia).length === 0 ? (
                                <div className="p-4 text-center text-muted">
                                    Ningún hermano ha cargado disponibilidades aún.
                                </div>
                            ) : (
                                <div className="accordion accordion-flush" id="accordionDisp">
                                    {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(dia => {
                                        const clave = normalizarDia(dia);
                                        const lista = dispPorDia[clave];
                                        if (!lista) return null;
                                        return (
                                            <div className="accordion-item" key={dia}>
                                                <h2 className="accordion-header">
                                                    <button
                                                        className="accordion-button collapsed fw-bold"
                                                        type="button"
                                                        data-bs-toggle="collapse"
                                                        data-bs-target={`#col-${clave}`}
                                                    >
                                                        {dia}s ({lista.length})
                                                    </button>
                                                </h2>
                                                <div
                                                    id={`col-${clave}`}
                                                    className="accordion-collapse collapse"
                                                    data-bs-parent="#accordionDisp"
                                                >
                                                    <div className="accordion-body p-0">
                                                        <ul className="list-group list-group-flush">
                                                            {lista.map(d => (
                                                                <li
                                                                    key={d.id}
                                                                    className="list-group-item d-flex justify-content-between align-items-center"
                                                                >
                                                                    <span>
                                                                        <i className="bi bi-person-fill me-2 text-primary"></i>
                                                                        {d.nombreCompleto}
                                                                    </span>
                                                                    <span className="badge bg-secondary rounded-pill">
                                                                        {d.hora} hs
                                                                    </span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Columna Derecha: Formulario y Programa */}
                <div className="col-12 col-lg-7">
                    <div className="card shadow-sm border-0 mb-4 bg-body-tertiary">
                        <div className="card-body">
                            <h5 className="fw-bold mb-3">
                                <i className="bi bi-plus-circle me-2"></i>Programar Nueva Salida
                            </h5>
                            <form onSubmit={crearSalida} className="row g-3">
                                <div className="col-md-6">
                                    <label className="form-label small fw-bold">Fecha</label>
                                    <input
                                        type="date"
                                        className="form-control"
                                        required
                                        value={fecha}
                                        onChange={e => setFecha(e.target.value)}
                                    />
                                </div>
                                <div className="col-md-6">
                                    <label className="form-label small fw-bold">Hora</label>
                                    <input
                                        type="time"
                                        className="form-control"
                                        required
                                        value={hora}
                                        onChange={e => setHora(e.target.value)}
                                    />
                                </div>
                                <div className="col-md-6">
                                    <label className="form-label small fw-bold">Punto de Encuentro</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        required
                                        value={puntoEncuentro}
                                        onChange={e => setPuntoEncuentro(e.target.value)}
                                        placeholder="Ej: Salón, Casa hno Juan..."
                                    />
                                </div>
                                <div className="col-md-6">
                                    <label className="form-label small fw-bold text-primary">Grupo(s) Destinatario(s)</label>
                                    <input
                                        type="text"
                                        className="form-control border-primary"
                                        required
                                        value={grupos}
                                        onChange={e => setGrupos(e.target.value)}
                                        placeholder="Ej: Toda la congregación, Grupo 1 y 2..."
                                    />
                                </div>
                                <div className="col-md-12">
                                    <label className="form-label small fw-bold">Conductor</label>
                                    <select
                                        className="form-select"
                                        required
                                        value={conductorId}
                                        onChange={e => setConductorId(e.target.value)}
                                    >
                                        <option value="">Seleccione...</option>
                                        {conductores.map(c => (
                                            <option key={c.id} value={c.id}>
                                                {c.nombre} {c.apellido}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="col-md-12">
                                    <div className="d-flex justify-content-between align-items-center mb-1">
                                        <label className="form-label small fw-bold text-success m-0">
                                            <i className="bi bi-map-fill me-1"></i> Territorios Asignados (Opcionales, hasta 3)
                                        </label>
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-success fw-bold py-0"
                                            onClick={() => setMostrarMapa(true)}
                                        >
                                            <i className="bi bi-map me-1"></i> Ver Mapa
                                        </button>
                                    </div>
                                    <div className="row g-2">
                                        <div className="col-12 col-md-4">
                                            <select
                                                className="form-select"
                                                value={territorioId}
                                                onChange={e => setTerritorioId(e.target.value)}
                                            >
                                                <option value="">Territorio 1...</option>
                                                {renderOpcionesTerritorios()}
                                            </select>
                                        </div>
                                        <div className="col-12 col-md-4">
                                            <select
                                                className="form-select"
                                                value={territorio2Id}
                                                onChange={e => setTerritorio2Id(e.target.value)}
                                            >
                                                <option value="">Territorio 2...</option>
                                                {renderOpcionesTerritorios()}
                                            </select>
                                        </div>
                                        <div className="col-12 col-md-4">
                                            <select
                                                className="form-select"
                                                value={territorio3Id}
                                                onChange={e => setTerritorio3Id(e.target.value)}
                                            >
                                                <option value="">Territorio 3...</option>
                                                {renderOpcionesTerritorios()}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="col-12 text-end">
                                    <button type="submit" className="btn btn-primary fw-bold px-4">
                                        Guardar Salida
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>

                    <h5 className="fw-bold mb-3">Programa Armado</h5>
                    <div className="list-group shadow-sm">
                        {salidas.length === 0 ? (
                            <div className="list-group-item text-center text-muted py-4">
                                No hay salidas programadas.
                            </div>
                        ) : (
                            [...salidas]
                                .sort((a, b) => a.fecha.localeCompare(b.fecha))
                                .map(s => (
                                    <div
                                        key={s.id}
                                        className="list-group-item list-group-item-action d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2"
                                    >
                                        <div>
                                            <h6 className="fw-bold mb-1 d-flex flex-wrap align-items-center gap-2">
                                                <span>
                                                    {new Date(s.fecha + 'T12:00:00').toLocaleDateString('es-AR')} a las {s.hora} hs
                                                </span>
                                                <span className="badge bg-primary">
                                                    {s.grupos || 'Toda la congregación'}
                                                </span>
                                            </h6>
                                            <div className="small text-muted d-flex flex-wrap align-items-center gap-1">
                                                <span>
                                                    <i className="bi bi-geo-alt-fill text-danger me-1"></i>
                                                    {s.puntoEncuentro}
                                                </span>
                                                {[s.territorio, s.territorio2, s.territorio3]
                                                    .filter(Boolean)
                                                    .map((t, idx) => (
                                                        <span key={`${s.id}-t-${idx}`} className="badge bg-success ms-1">
                                                            <i className="bi bi-map-fill me-1"></i>
                                                            Territorio {t.numero}
                                                        </span>
                                                    ))}
                                            </div>
                                            <div className="small text-muted mt-1">
                                                <i className="bi bi-person-fill text-primary me-1"></i> Conduce: {s.conductor?.nombre}{' '}
                                                {s.conductor?.apellido}
                                            </div>
                                        </div>
                                        <button
                                            className="btn btn-sm btn-outline-danger"
                                            onClick={() => borrarSalida(s.id)}
                                        >
                                            <i className="bi bi-trash"></i>
                                        </button>
                                    </div>
                                ))
                        )}
                    </div>
                </div>
            </div>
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
        </div>
        
    );
};

export default AdminSalidas;