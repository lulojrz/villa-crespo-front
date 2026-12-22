import React, { useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import Swal from 'sweetalert2';
import Header from '../Components/Header';
import { NumerosContext } from '../context/NumerosContext';

const PredicacionEdificios = () => {
    const {
        territorios,
        loadingTerritorios,
        cargarTerritorios,
        authFetch
    } = useContext(NumerosContext);

    const api = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

    const [territorioSelId, setTerritorioSelId] = useState(null);
    const [manzanaSelId, setManzanaSelId] = useState(null);
    const [edificioSelId, setEdificioSelId] = useState(null);

    const [busqueda, setBusqueda] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('todos'); // todos | pendiente | tocado | no_tocar
    const [actualizandoDptoId, setActualizandoDptoId] = useState(null);

    const yaCargoRef = useRef(false);

    const Toast = useMemo(() => Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true
    }), []);

    // Carga inicial única (evita el bucle infinito cuando cargarTerritorios cambia de referencia)
    useEffect(() => {
        if (!yaCargoRef.current && cargarTerritorios) {
            yaCargoRef.current = true;
            cargarTerritorios();
        }
    }, [cargarTerritorios]);

    // Soporta tanto array directo como Page<Territorio> ({ content: [...] })
    const listaTerritorios = useMemo(() => {
        if (Array.isArray(territorios)) return territorios;
        if (Array.isArray(territorios?.content)) return territorios.content;
        return [];
    }, [territorios]);

    const territorioActual = useMemo(
        () => listaTerritorios.find(t => t.id === territorioSelId) || null,
        [listaTerritorios, territorioSelId]
    );

    const manzanaActual = useMemo(
        () => territorioActual?.manzanas?.find(m => m.id === manzanaSelId) || null,
        [territorioActual, manzanaSelId]
    );

    const edificioActual = useMemo(
        () => manzanaActual?.edificios?.find(e => e.id === edificioSelId) || null,
        [manzanaActual, edificioSelId]
    );

    const calcularStatsEdificios = useCallback((edificios = []) => {
        let total = 0;
        let visitados = 0;
        let noTocar = 0;

        edificios.forEach(ed => {
            (ed.departamentos || []).forEach(d => {
                total++;
                if (d.tocar === false || d.estado === 'No tocar') {
                    noTocar++;
                } else if (d.estado && d.estado !== 'No visitado') {
                    visitados++;
                }
            });
        });

        const pendientes = Math.max(0, total - visitados - noTocar);
        const porcentaje = total - noTocar > 0 ? Math.round((visitados / (total - noTocar)) * 100) : 0;
        return { total, visitados, pendientes, noTocar, porcentaje };
    }, []);

    const cambiarEstadoDpto = async (dpto, nuevoEstado, tocar = true) => {
        setActualizandoDptoId(dpto.id);
        try {
            const payload = {
                ...dpto,
                estado: nuevoEstado,
                tocar,
                edificio: { id: edificioActual.id }
            };

            const res = await authFetch(`${api}/departamentos/editar/${dpto.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                Toast.fire({ icon: 'success', title: `Actualizado: ${dpto.piso}-${dpto.letra}` });
                await cargarTerritorios(true);
            } else {
                throw new Error('Error al actualizar');
            }
        } catch (err) {
            console.error(err);
            Toast.fire({ icon: 'error', title: 'No se pudo actualizar el timbre' });
        } finally {
            setActualizandoDptoId(null);
        }
    };

    const abrirModalEstadoDpto = async (dpto) => {
        const { value: accion } = await Swal.fire({
            title: `${edificioActual.direccion} · ${dpto.piso}-${dpto.letra}`,
            input: 'radio',
            inputOptions: {
                'No visitado': '⬜ No visitado',
                'Contesta': '✅ Contesta / Visitado',
                'No contesta': '🟨 No contesta',
                'Revisita': '⭐ Revisita',
                'No tocar': '⛔ No tocar'
            },
            inputValue: dpto.tocar === false ? 'No tocar' : (dpto.estado || 'No visitado'),
            showCancelButton: true,
            confirmButtonText: 'Guardar',
            cancelButtonText: 'Cancelar'
        });

        if (accion) {
            await cambiarEstadoDpto(dpto, accion, accion !== 'No tocar');
        }
    };

    const badgeClaseEstado = (dpto) => {
        if (dpto.tocar === false || dpto.estado === 'No tocar') return 'bg-danger text-white';
        if (dpto.estado === 'Contesta' || dpto.estado === 'Visitado') return 'bg-success text-white';
        if (dpto.estado === 'Revisita') return 'bg-primary text-white';
        if (dpto.estado === 'No contesta') return 'bg-warning text-dark';
        return 'bg-body-tertiary text-body border';
    };

    const irATerritorios = () => {
        setTerritorioSelId(null);
        setManzanaSelId(null);
        setEdificioSelId(null);
        setBusqueda('');
    };

    const irAManzanas = () => {
        setManzanaSelId(null);
        setEdificioSelId(null);
        setBusqueda('');
    };

    const irAEdificios = () => {
        setEdificioSelId(null);
        setBusqueda('');
        setFiltroEstado('todos');
    };

    const territoriosFiltrados = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        if (!q) return listaTerritorios;
        return listaTerritorios.filter(t =>
            String(t.numero || '').toLowerCase().includes(q)
        );
    }, [listaTerritorios, busqueda]);

    const manzanasFiltradas = useMemo(() => {
        const lista = territorioActual?.manzanas || [];
        const q = busqueda.trim().toLowerCase();
        if (!q) return lista;
        return lista.filter(m =>
            `${m.nombre} ${m.calleNorte} ${m.calleSur} ${m.calleEste} ${m.calleOeste}`
                .toLowerCase()
                .includes(q)
        );
    }, [territorioActual, busqueda]);

    const edificiosFiltrados = useMemo(() => {
        const lista = manzanaActual?.edificios || [];
        const q = busqueda.trim().toLowerCase();
        if (!q) return lista;
        return lista.filter(e =>
            `${e.direccion} ${e.categoria}`.toLowerCase().includes(q)
        );
    }, [manzanaActual, busqueda]);

    const departamentosFiltrados = useMemo(() => {
        const lista = [...(edificioActual?.departamentos || [])].sort((a, b) => {
            const pA = a.piso === 'PB' ? -1 : parseInt(a.piso, 10);
            const pB = b.piso === 'PB' ? -1 : parseInt(b.piso, 10);
            if (!isNaN(pA) && !isNaN(pB) && pA !== pB) return pA - pB;
            return String(a.piso).localeCompare(String(b.piso)) || String(a.letra).localeCompare(String(b.letra));
        });

        return lista.filter(d => {
            if (filtroEstado === 'no_tocar') return d.tocar === false || d.estado === 'No tocar';
            if (filtroEstado === 'pendiente') return d.tocar !== false && (!d.estado || d.estado === 'No visitado');
            if (filtroEstado === 'tocado') return d.tocar !== false && d.estado && d.estado !== 'No visitado';
            return true;
        });
    }, [edificioActual, filtroEstado]);

    return (
        <>
            <Header />

            <div className="container my-3 my-md-4 px-2 px-sm-3 pb-5">
                {loadingTerritorios && listaTerritorios.length === 0 ? (
                    <div className="text-center my-5 py-5">
                        <div className="spinner-border text-success" role="status"></div>
                        <p className="text-muted mt-2 mb-0">Cargando territorios...</p>
                    </div>
                ) : (
                    <>
                        {/* Cabecera y Breadcrumb */}
                        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 mb-3">
                            <div className="w-100">
                                <h2 className="h4 fw-bold text-success mb-1">
                                    <i className="bi bi-building me-2"></i>Predicación en Edificios
                                </h2>
                                <nav aria-label="breadcrumb">
                                    <ol className="breadcrumb small mb-0 flex-wrap">
                                        <li className={`breadcrumb-item ${!territorioActual ? 'active' : ''}`}>
                                            {!territorioActual ? (
                                                'Territorios'
                                            ) : (
                                                <button className="btn btn-link p-0 small text-decoration-none align-baseline" onClick={irATerritorios}>
                                                    Territorios
                                                </button>
                                            )}
                                        </li>
                                        {territorioActual && (
                                            <li className={`breadcrumb-item ${!manzanaActual ? 'active' : ''}`}>
                                                {!manzanaActual ? (
                                                    `Territorio ${territorioActual.numero}`
                                                ) : (
                                                    <button className="btn btn-link p-0 small text-decoration-none align-baseline" onClick={irAManzanas}>
                                                        Territorio {territorioActual.numero}
                                                    </button>
                                                )}
                                            </li>
                                        )}
                                        {manzanaActual && (
                                            <li className={`breadcrumb-item ${!edificioActual ? 'active' : ''}`}>
                                                {!edificioActual ? (
                                                    manzanaActual.nombre
                                                ) : (
                                                    <button className="btn btn-link p-0 small text-decoration-none align-baseline" onClick={irAEdificios}>
                                                        {manzanaActual.nombre}
                                                    </button>
                                                )}
                                            </li>
                                        )}
                                        {edificioActual && (
                                            <li className="breadcrumb-item active text-break">{edificioActual.direccion}</li>
                                        )}
                                    </ol>
                                </nav>
                            </div>

                            <button
                                className="btn btn-sm btn-outline-success w-100 w-sm-auto text-nowrap"
                                onClick={() => cargarTerritorios(true)}
                                disabled={loadingTerritorios}
                            >
                                <i className="bi bi-arrow-clockwise me-1"></i>
                                {loadingTerritorios ? 'Actualizando...' : 'Actualizar'}
                            </button>
                        </div>

                        {/* Buscador (para Territorios, Manzanas y Edificios) */}
                        {!edificioActual && (
                            <div className="mb-3">
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder={
                                        !territorioActual
                                            ? 'Buscar territorio por número...'
                                            : !manzanaActual
                                            ? 'Buscar manzana o calle...'
                                            : 'Buscar edificio por dirección...'
                                    }
                                    value={busqueda}
                                    onChange={(e) => setBusqueda(e.target.value)}
                                />
                            </div>
                        )}

                        {/* NIVEL 1: TERRITORIOS */}
                        {!territorioActual && (
                            <div className="row g-2 g-md-3">
                                {territoriosFiltrados.length === 0 ? (
                                    <div className="col-12">
                                        <div className="alert alert-light border text-center text-muted py-4">
                                            No hay territorios disponibles.
                                        </div>
                                    </div>
                                ) : (
                                    territoriosFiltrados.map(t => {
                                        const todosEdificios = (t.manzanas || []).flatMap(m => m.edificios || []);
                                        const stats = calcularStatsEdificios(todosEdificios);

                                        return (
                                            <div key={t.id} className="col-12 col-sm-6 col-lg-4">
                                                <div
                                                    className="card h-100 shadow-sm border-0 rounded-3"
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={() => {
                                                        setTerritorioSelId(t.id);
                                                        setBusqueda('');
                                                    }}
                                                >
                                                    <div className="card-body p-3">
                                                        <div className="d-flex justify-content-between align-items-center mb-2">
                                                            <h5 className="fw-bold text-success mb-0 h6 h5-md">
                                                                Territorio {t.numero}
                                                            </h5>
                                                            <i className="bi bi-chevron-right text-muted"></i>
                                                        </div>
                                                        <div className="small text-muted mb-2">
                                                            {t.manzanas?.length || 0} manzanas · {todosEdificios.length} edificios
                                                        </div>
                                                        {stats.total > 0 && (
                                                            <>
                                                                <div className="progress mb-1" style={{ height: '6px' }}>
                                                                    <div
                                                                        className="progress-bar bg-success"
                                                                        style={{ width: `${stats.porcentaje}%` }}
                                                                    ></div>
                                                                </div>
                                                                <div className="d-flex justify-content-between small text-muted">
                                                                    <span>{stats.porcentaje}% completado</span>
                                                                    <span>{stats.pendientes} pend.</span>
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}

                        {/* NIVEL 2: MANZANAS */}
                        {territorioActual && !manzanaActual && (
                            <>
                                <button className="btn btn-sm btn-light mb-3 rounded-pill w-100 w-sm-auto" onClick={irATerritorios}>
                                    <i className="bi bi-arrow-left me-1"></i> Volver a Territorios
                                </button>

                                <div className="row g-2 g-md-3">
                                    {manzanasFiltradas.length === 0 ? (
                                        <div className="col-12">
                                            <div className="alert alert-light border text-center text-muted py-4">
                                                No hay manzanas en este territorio.
                                            </div>
                                        </div>
                                    ) : (
                                        manzanasFiltradas.map(m => {
                                            const stats = calcularStatsEdificios(m.edificios || []);
                                            return (
                                                <div key={m.id} className="col-12 col-md-6">
                                                    <div
                                                        className="card h-100 shadow-sm border-0 rounded-3"
                                                        style={{ cursor: 'pointer' }}
                                                        onClick={() => {
                                                            setManzanaSelId(m.id);
                                                            setBusqueda('');
                                                        }}
                                                    >
                                                        <div className="card-body p-3">
                                                            <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                                                <h5 className="fw-bold text-primary mb-0 h6">{m.nombre}</h5>
                                                                <span className="badge bg-success-subtle text-success-emphasis text-nowrap">
                                                                    {m.edificios?.length || 0} edificios
                                                                </span>
                                                            </div>
                                                            <p className="small text-muted mb-2 text-break">
                                                                <i className="bi bi-signpost-2 me-1"></i>
                                                                {[m.calleNorte, m.calleSur, m.calleEste, m.calleOeste]
                                                                    .filter(Boolean)
                                                                    .join(' · ') || 'Calles no especificadas'}
                                                            </p>
                                                            {stats.total > 0 && (
                                                                <>
                                                                    <div className="progress mb-1" style={{ height: '6px' }}>
                                                                        <div
                                                                            className="progress-bar bg-primary"
                                                                            style={{ width: `${stats.porcentaje}%` }}
                                                                        ></div>
                                                                    </div>
                                                                    <div className="small text-muted">
                                                                        {stats.visitados}/{stats.total - stats.noTocar} timbres visitados ({stats.porcentaje}%)
                                                                    </div>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </>
                        )}

                        {/* NIVEL 3: EDIFICIOS */}
                        {manzanaActual && !edificioActual && (
                            <>
                                <button className="btn btn-sm btn-light mb-3 rounded-pill w-100 w-sm-auto" onClick={irAManzanas}>
                                    <i className="bi bi-arrow-left me-1"></i> Volver a Manzanas
                                </button>

                                <div className="row g-2 g-md-3">
                                    {edificiosFiltrados.length === 0 ? (
                                        <div className="col-12">
                                            <div className="alert alert-light border text-center text-muted py-4">
                                                No hay edificios cargados en esta manzana.
                                            </div>
                                        </div>
                                    ) : (
                                        edificiosFiltrados.map(ed => {
                                            const stats = calcularStatsEdificios([ed]);
                                            return (
                                                <div key={ed.id} className="col-12 col-sm-6 col-lg-4">
                                                    <div
                                                        className="card h-100 shadow-sm border-0 rounded-3"
                                                        style={{ cursor: 'pointer' }}
                                                        onClick={() => {
                                                            setEdificioSelId(ed.id);
                                                            setFiltroEstado('todos');
                                                        }}
                                                    >
                                                        <div className="card-body p-3">
                                                            <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                                                <h6 className="fw-bold mb-0 text-break">{ed.direccion}</h6>
                                                                <span className="badge bg-secondary text-nowrap">{ed.categoria || 'Edificio'}</span>
                                                            </div>
                                                            <div className="small text-muted mb-2">
                                                                {stats.total} timbres · {stats.noTocar > 0 ? `${stats.noTocar} no tocar` : 'Sin restricciones'}
                                                            </div>
                                                            <div className="progress mb-1" style={{ height: '6px' }}>
                                                                <div
                                                                    className="progress-bar bg-success"
                                                                    style={{ width: `${stats.porcentaje}%` }}
                                                                ></div>
                                                            </div>
                                                            <div className="d-flex justify-content-between small text-muted">
                                                                <span>{stats.visitados} visitados</span>
                                                                <span>{stats.pendientes} pendientes</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </>
                        )}

                        {/* NIVEL 4: DEPARTAMENTOS / TIMBRES */}
                        {edificioActual && (
                            <>
                                <div className="d-flex flex-column flex-md-row justify-content-between align-items-stretch align-items-md-center gap-2 mb-3">
                                    <button className="btn btn-sm btn-light rounded-pill" onClick={irAEdificios}>
                                        <i className="bi bi-arrow-left me-1"></i> Volver a Edificios
                                    </button>

                                    <div className="d-flex flex-wrap gap-1 justify-content-between justify-content-md-end">
                                        <button
                                            className={`btn btn-sm flex-fill flex-md-grow-0 ${filtroEstado === 'todos' ? 'btn-dark' : 'btn-outline-dark'}`}
                                            onClick={() => setFiltroEstado('todos')}
                                        >
                                            Todos
                                        </button>
                                        <button
                                            className={`btn btn-sm flex-fill flex-md-grow-0 ${filtroEstado === 'pendiente' ? 'btn-secondary' : 'btn-outline-secondary'}`}
                                            onClick={() => setFiltroEstado('pendiente')}
                                        >
                                            Pendientes
                                        </button>
                                        <button
                                            className={`btn btn-sm flex-fill flex-md-grow-0 ${filtroEstado === 'tocado' ? 'btn-success' : 'btn-outline-success'}`}
                                            onClick={() => setFiltroEstado('tocado')}
                                        >
                                            Visitados
                                        </button>
                                        <button
                                            className={`btn btn-sm flex-fill flex-md-grow-0 ${filtroEstado === 'no_tocar' ? 'btn-danger' : 'btn-outline-danger'}`}
                                            onClick={() => setFiltroEstado('no_tocar')}
                                        >
                                            No tocar
                                        </button>
                                    </div>
                                </div>

                                <div className="card shadow-sm border-0 rounded-3">
                                    <div className="card-header bg-body border-bottom-0 pt-3 px-3">
                                        <h5 className="fw-bold mb-0 h6 h5-md text-break">{edificioActual.direccion}</h5>
                                        <small className="text-muted">Tocá un timbre para actualizar su estado</small>
                                    </div>
                                    <div className="card-body p-2 p-sm-3">
                                        {departamentosFiltrados.length === 0 ? (
                                            <p className="text-center text-muted my-3">
                                                No hay timbres para mostrar con este filtro.
                                            </p>
                                        ) : (
                                            <div className="row g-2">
                                                {departamentosFiltrados.map(dpto => (
                                                    <div key={dpto.id} className="col-4 col-sm-3 col-md-2">
                                                        <button
                                                            type="button"
                                                            disabled={actualizandoDptoId === dpto.id}
                                                            onClick={() => abrirModalEstadoDpto(dpto)}
                                                            className={`btn w-100 py-2 px-1 shadow-sm rounded-3 ${badgeClaseEstado(dpto)}`}
                                                        >
                                                            <div className="fw-bold small">
                                                                {actualizandoDptoId === dpto.id ? (
                                                                    <span className="spinner-border spinner-border-sm"></span>
                                                                ) : (
                                                                    `${dpto.piso}-${dpto.letra}`
                                                                )}
                                                            </div>
                                                            <div style={{ fontSize: '0.68rem' }} className="opacity-75 text-truncate">
                                                                {dpto.tocar === false ? 'No tocar' : (dpto.estado || 'No visitado')}
                                                            </div>
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </>
                )}
            </div>
        </>
    );
};

export default PredicacionEdificios;