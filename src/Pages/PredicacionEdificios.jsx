import React, { useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import Swal from 'sweetalert2';
import Header from '../Components/Header';
import { NumerosContext } from '../context/NumerosContext';
import { AuthContext } from '../context/AuthContext';
import { useSearchParams } from 'react-router-dom';

const ESTADOS_DPTO = [
    { valor: 'No visitado', label: 'No visitado', icono: 'bi-circle', clase: 'btn-outline-secondary' },
    { valor: 'Contesta', label: 'Contesta / Visitado', icono: 'bi-check-circle-fill', clase: 'btn-outline-success' },
    { valor: 'No contesta', label: 'No contesta', icono: 'bi-clock-fill', clase: 'btn-outline-warning' },
    { valor: 'Revisita', label: 'Revisita', icono: 'bi-star-fill', clase: 'btn-outline-primary' },
    { valor: 'No tocar', label: 'No tocar', icono: 'bi-slash-circle-fill', clase: 'btn-outline-danger' }
];

const PredicacionEdificios = () => {
    const {
        territorios,
        loadingTerritorios,
        cargarTerritorios,
        authFetch
    } = useContext(NumerosContext);

    const { currentUser } = useContext(AuthContext);


    const esConductor = useMemo(() => {
        const raw =
            currentUser?.conductor ??
            currentUser?.esConductor ??
            (() => {
                try {
                    const u = JSON.parse(localStorage.getItem('userData') || 'null');
                    return u?.conductor ?? u?.esConductor;
                } catch {
                    return false;
                }
            })();

        return raw === true || raw === 'true' || raw === 1;
    }, [currentUser]);

    const api = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

    const [territorioSelId, setTerritorioSelId] = useState(null);
    const [manzanaSelId, setManzanaSelId] = useState(null);
    const [edificioSelId, setEdificioSelId] = useState(null);

    const [busqueda, setBusqueda] = useState('');
    const [filtroEstado, setFiltroEstado] = useState('todos'); // todos | pendiente | tocado | no_tocar
    const [actualizandoDptoId, setActualizandoDptoId] = useState(null);
    const [actualizandoTerritorioId, setActualizandoTerritorioId] = useState(null);
    const [actualizandoManzanaId, setActualizandoManzanaId] = useState(null);

    const [manzanas, setManzanas] = useState([]);
    const [loadingManzanas, setLoadingManzanas] = useState(false);

    const [edificios, setEdificios] = useState([]);
    const [loadingEdificios, setLoadingEdificios] = useState(false);

    const [edificioDetalle, setEdificioDetalle] = useState(null);
    const [loadingDetalleEdificio, setLoadingDetalleEdificio] = useState(false);
    const [searchParams,setSearchParams] = useSearchParams();
    const territorioIdParam = searchParams.get('territorioId');
    const yaAbrioPorUrlRef = useRef(false);

    // Estado del modal de Bootstrap
    const [dptoModal, setDptoModal] = useState(null);
    const [estadoForm, setEstadoForm] = useState('No visitado');
    const [observacionesForm, setObservacionesForm] = useState('');

    const yaCargoRef = useRef(false);

    const Toast = useMemo(() => Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true
    }), []);

    const cargarManzanas = useCallback(async (territorioId) => {
        if (!territorioId) {
            setManzanas([]);
            return;
        }
        setLoadingManzanas(true);
        try {
            const res = await authFetch(`${api}/api/manzanas/territorio/${territorioId}`);
            const data = await res.json();
            setManzanas(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error cargando manzanas:', error);
            setManzanas([]);
        } finally {
            setLoadingManzanas(false);
        }
    }, [api, authFetch]);
   

    const cargarEdificios = useCallback(async (manzanaId) => {
        if (!manzanaId) {
            setEdificios([]);
            return;
        }
        setLoadingEdificios(true);
        try {
            const res = await authFetch(`${api}/api/edificios?manzanaId=${manzanaId}&page=0&size=50`);
            const data = await res.json();
            const lista = Array.isArray(data)
                ? data
                : Array.isArray(data?.content) ? data.content : [];
            setEdificios(lista);
        } catch (error) {
            console.error('Error cargando edificios:', error);
            setEdificios([]);
            Toast.fire({ icon: 'error', title: 'Error al cargar edificios' });
        } finally {
            setLoadingEdificios(false);
        }
    }, [api, authFetch, Toast]);

    const cargarDetalleEdificio = useCallback(async (edificioId) => {
        if (!edificioId) {
            setEdificioDetalle(null);
            return;
        }
        setLoadingDetalleEdificio(true);
        try {
            const res = await authFetch(`${api}/api/edificios/${edificioId}`);
            if (!res.ok) throw new Error('No se pudo cargar el edificio');
            const data = await res.json();
            setEdificioDetalle(data);
        } catch (error) {
            console.error('Error cargando detalle del edificio:', error);
            Toast.fire({ icon: 'error', title: 'Error al cargar timbres del edificio' });
        } finally {
            setLoadingDetalleEdificio(false);
        }
    }, [api, authFetch, Toast]);

    // Carga inicial única
    useEffect(() => {
        if (!yaCargoRef.current && cargarTerritorios) {
            yaCargoRef.current = true;
            cargarTerritorios();
        }
    }, [cargarTerritorios]);

    const listaTerritorios = useMemo(() => {
        if (Array.isArray(territorios)) return territorios;
        if (Array.isArray(territorios?.content)) return territorios.content;
        return [];
    }, [territorios]);
     useEffect(() => {
    if (
        !yaAbrioPorUrlRef.current &&
        territorioIdParam &&
        listaTerritorios.length > 0
    ) {
        const idNum = Number(territorioIdParam);
        const existe = listaTerritorios.find(t => t.id === idNum);
        if (existe) {
            yaAbrioPorUrlRef.current = true;
            setTerritorioSelId(idNum);
            setManzanaSelId(null);
            setEdificioSelId(null);
            cargarManzanas(idNum);
        }
    }
}, [territorioIdParam, listaTerritorios, cargarManzanas]);

    const territorioActual = useMemo(
        () => listaTerritorios.find(t => t.id === territorioSelId) || null,
        [listaTerritorios, territorioSelId]
    );

    const manzanaActual = useMemo(
        () => manzanas.find(m => m.id === manzanaSelId) || null,
        [manzanas, manzanaSelId]
    );

    const edificioActual = useMemo(() => {
        if (!edificioSelId) return null;
        if (edificioDetalle?.id === edificioSelId) return edificioDetalle;
        return edificios.find(e => e.id === edificioSelId) || null;
    }, [edificioSelId, edificioDetalle, edificios]);

    const calcularStatsDepartamentos = useCallback((departamentos = []) => {
        let total = 0;
        let visitados = 0;
        let noTocar = 0;

        departamentos.forEach(d => {
            total++;
            if (d.tocar === false || d.estado === 'No tocar') {
                noTocar++;
            } else if (d.estado && d.estado !== 'No visitado') {
                visitados++;
            }
        });

        const pendientes = Math.max(0, total - visitados - noTocar);
        const porcentaje = total - noTocar > 0 ? Math.round((visitados / (total - noTocar)) * 100) : 0;
        return { total, visitados, pendientes, noTocar, porcentaje };
    }, []);

    const abrirModalEstadoDpto = (dpto) => {
        const estadoInicial = dpto.tocar === false || dpto.estado === 'No tocar'
            ? 'No tocar'
            : (dpto.estado || 'No visitado');
        setDptoModal(dpto);
        setEstadoForm(estadoInicial);
        setObservacionesForm(dpto.observaciones || '');
    };

    const cerrarModalDpto = () => {
        if (actualizandoDptoId) return;
        setDptoModal(null);
    };

    const guardarEstadoDpto = async (e) => {
        if (e) e.preventDefault();
        if (!dptoModal || !edificioActual) return;

        const tocar = estadoForm !== 'No tocar';
        setActualizandoDptoId(dptoModal.id);

        try {
            const payload = {
                estado: estadoForm,
                tocar,
                observaciones: observacionesForm.trim(),
                edificio: { id: edificioActual.id },
                ...(currentUser?.id && { publicador: { id: currentUser.id } })
            };

            const res = await authFetch(`${api}/departamentos/editar/${dptoModal.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error('Error al actualizar');
            const actualizado = await res.json();

            Toast.fire({ icon: 'success', title: `Actualizado: ${dptoModal.piso}-${dptoModal.letra}` });

            // Actualización local en memoria: 0 requests extra al servidor
            setEdificioDetalle(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    departamentos: (prev.departamentos || []).map(d =>
                        d.id === dptoModal.id
                            ? {
                                ...d,
                                estado: estadoForm,
                                tocar,
                                observaciones: payload.observaciones,
                                publicador: actualizado.publicador || (currentUser?.id ? currentUser : d.publicador),
                                ultimaFechaTrabajada: actualizado.ultimaFechaTrabajada || d.ultimaFechaTrabajada
                            }
                            : d
                    )
                };
            });
            setDptoModal(null);
        } catch (err) {
            console.error(err);
            Toast.fire({ icon: 'error', title: 'No se pudo actualizar el timbre' });
        } finally {
            setActualizandoDptoId(null);
        }
    };

    const toggleCompletadoTerritorio = async (e, territorio) => {
        e.stopPropagation(); // Evita entrar al territorio al tocar el botón
        if (!esConductor) return;

        const nuevoEstado = !territorio.completado;

        setActualizandoTerritorioId(territorio.id);
        try {
            const res = await authFetch(`${api}/api/territorios/completado/${territorio.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ completado: nuevoEstado })
            });
            if (!res.ok) throw new Error('Error al actualizar territorio');

            // Refresca la lista del contexto para ver el nuevo estado y fecha
            await cargarTerritorios(true);

            Toast.fire({
                icon: 'success',
                title: nuevoEstado
                    ? `Territorio ${territorio.numero} completado`
                    : `Territorio ${territorio.numero} marcado como pendiente`
            });
        } catch (err) {
            console.error(err);
            Toast.fire({ icon: 'error', title: 'No se pudo actualizar el territorio' });
        } finally {
            setActualizandoTerritorioId(null);
        }
    };

    const toggleCompletadaManzana = async (e, manzana) => {
        e.stopPropagation(); // Evita entrar a la manzana al tocar el botón
        if (!esConductor || !territorioActual) return;

        const nuevoEstado = !manzana.completada;

        setActualizandoManzanaId(manzana.id);
        try {
            const res = await authFetch(`${api}/api/manzanas/completada/${manzana.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ completada: nuevoEstado })
            });
            if (!res.ok) throw new Error('Error al actualizar manzana');
            const data = await res.json();

            // Actualización local en memoria: 0 requests extra
            setManzanas(prev =>
                prev.map(m =>
                    m.id === manzana.id
                        ? {
                            ...m,
                            completada: data.completada,
                            ultimaFechaTrabajada: data.ultimaFechaTrabajada ?? m.ultimaFechaTrabajada
                        }
                        : m
                )
            );

            Toast.fire({
                icon: 'success',
                title: nuevoEstado
                    ? `${manzana.nombre} completada`
                    : `${manzana.nombre} marcada como pendiente`
            });
        } catch (err) {
            console.error(err);
            Toast.fire({ icon: 'error', title: 'No se pudo actualizar la manzana' });
        } finally {
            setActualizandoManzanaId(null);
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
    setManzanas([]);
    setEdificios([]);
    setEdificioDetalle(null);
    setDptoModal(null);
    setBusqueda('');
    setSearchParams({}, { replace: true });
};

    const irAManzanas = () => {
        setManzanaSelId(null);
        setEdificioSelId(null);
        setEdificios([]);
        setEdificioDetalle(null);
        setDptoModal(null);
        setBusqueda('');
    };

    const irAEdificios = () => {
        setEdificioSelId(null);
        setEdificioDetalle(null);
        setDptoModal(null);
        setBusqueda('');
        setFiltroEstado('todos');
    };

    const actualizarVistaActual = () => {
        if (edificioSelId) {
            cargarDetalleEdificio(edificioSelId);
        } else if (manzanaSelId) {
            cargarEdificios(manzanaSelId);
        } else if (territorioSelId) {
            cargarManzanas(territorioSelId);
        } else {
            cargarTerritorios(true);
        }
    };

    const territoriosFiltrados = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        if (!q) return listaTerritorios;
        return listaTerritorios.filter(t =>
            String(t.numero || '').toLowerCase().includes(q)
        );
    }, [listaTerritorios, busqueda]);

    const manzanasFiltradas = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        if (!q) return manzanas;
        return manzanas.filter(m =>
            `${m.nombre} ${m.calleNorte} ${m.calleSur} ${m.calleEste} ${m.calleOeste}`
                .toLowerCase()
                .includes(q)
        );
    }, [manzanas, busqueda]);

    const edificiosFiltrados = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        if (!q) return edificios;
        return edificios.filter(e =>
            `${e.direccion} ${e.categoria}`.toLowerCase().includes(q)
        );
    }, [edificios, busqueda]);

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

    const statsEdificioActual = useMemo(
        () => calcularStatsDepartamentos(edificioActual?.departamentos || []),
        [edificioActual, calcularStatsDepartamentos]
    );

    const cargandoActual = loadingTerritorios || loadingManzanas || loadingEdificios || loadingDetalleEdificio;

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
                                onClick={actualizarVistaActual}
                                disabled={cargandoActual}
                            >
                                <i className="bi bi-arrow-clockwise me-1"></i>
                                {cargandoActual ? 'Actualizando...' : 'Actualizar'}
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
                                    territoriosFiltrados.map(t => (
                                        <div key={t.id} className="col-12 col-sm-6 col-lg-4">
                                            <div
                                                className="card h-100 shadow-sm border-0 rounded-3"
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => {
                                                    setTerritorioSelId(t.id);
                                                    setManzanaSelId(null);
                                                    setEdificioSelId(null);
                                                    setEdificios([]);
                                                    setEdificioDetalle(null);
                                                    setBusqueda('');
                                                    cargarManzanas(t.id);
                                                }}
                                            >
                                                <div className="card-body p-3">
                                                    <div className="d-flex justify-content-between align-items-center mb-1 gap-2">
                                                        <div className="d-flex align-items-center gap-2 flex-wrap">
                                                            <h5 className="fw-bold text-success mb-0 h6 h5-md">
                                                                Territorio {t.numero}
                                                            </h5>
                                                            {t.completado && (
                                                                <span className="badge bg-success-subtle text-success-emphasis rounded-pill">
                                                                    <i className="bi bi-check-circle-fill me-1"></i>Completado
                                                                </span>
                                                            )}
                                                        </div>
                                                        <i className="bi bi-chevron-right text-muted"></i>
                                                    </div>
                                                    <div className="d-flex justify-content-between align-items-end mt-2">
                                                        <div>
                                                            <div className="small text-muted">
                                                                {t.manzanas?.length ?? 0} manzanas
                                                            </div>
                                                            {t.ultimaFechaTrabajada && (
                                                                <small className="text-body-secondary d-block mt-1">
                                                                    <i className="bi bi-calendar-check me-1"></i>
                                                                    {t.completado ? 'Completado el ' : 'Última vez: '}
                                                                    {new Date(t.ultimaFechaTrabajada).toLocaleDateString('es-AR', {
                                                                        day: '2-digit',
                                                                        month: '2-digit',
                                                                        year: 'numeric'
                                                                    })}
                                                                </small>
                                                            )}
                                                        </div>
                                                        {esConductor && (
                                                            <button
                                                                type="button"
                                                                className={`btn btn-sm rounded-pill py-0 px-2 fw-semibold ${t.completado ? 'btn-success' : 'btn-outline-success'}`}
                                                                disabled={actualizandoTerritorioId === t.id}
                                                                onClick={(e) => toggleCompletadoTerritorio(e, t)}
                                                            >
                                                                {actualizandoTerritorioId === t.id ? (
                                                                    <span className="spinner-border spinner-border-sm"></span>
                                                                ) : (
                                                                    <>
                                                                        <i className={`bi ${t.completado ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>
                                                                        {t.completado ? 'Listo' : 'Completar'}
                                                                    </>
                                                                )}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {/* NIVEL 2: MANZANAS */}
                        {territorioActual && !manzanaActual && (
                            <>
                                <button className="btn btn-sm btn-light mb-3 rounded-pill w-100 w-sm-auto" onClick={irATerritorios}>
                                    <i className="bi bi-arrow-left me-1"></i> Volver a Territorios
                                </button>

                                {loadingManzanas ? (
                                    <div className="text-center py-4">
                                        <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
                                        <span className="ms-2 text-muted small">Cargando manzanas...</span>
                                    </div>
                                ) : manzanasFiltradas.length === 0 ? (
                                    <div className="alert alert-light border text-center text-muted py-4">
                                        No hay manzanas en este territorio.
                                    </div>
                                ) : (
                                    <div className="row g-2 g-md-3">
                                        {manzanasFiltradas.map(m => (
                                            <div key={m.id} className="col-12 col-md-6">
                                                <div
                                                    className="card h-100 shadow-sm border-0 rounded-3"
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={() => {
                                                        setManzanaSelId(m.id);
                                                        setEdificioSelId(null);
                                                        setEdificioDetalle(null);
                                                        setBusqueda('');
                                                        cargarEdificios(m.id);
                                                    }}
                                                >
                                                    <div className="card-body p-3">
                                                        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                                            <div className="d-flex align-items-center gap-2 flex-wrap">
                                                                <h5 className="fw-bold text-primary mb-0 h6">{m.nombre}</h5>
                                                                {m.completada && (
                                                                    <span className="badge bg-success-subtle text-success-emphasis rounded-pill">
                                                                        <i className="bi bi-check-circle-fill me-1"></i>Completada
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="badge bg-success-subtle text-success-emphasis text-nowrap">
                                                                {m.cantidadEdificios ?? m.edificios?.length ?? 0} edificios
                                                            </span>
                                                        </div>

                                                        <div className="d-flex justify-content-between align-items-end gap-2 mt-2">
                                                            <div>
                                                                <p className="small text-muted mb-0 text-break">
                                                                    <i className="bi bi-signpost-2 me-1"></i>
                                                                    {[m.calleNorte, m.calleSur, m.calleEste, m.calleOeste]
                                                                        .filter(Boolean)
                                                                        .join(' · ') || 'Calles no especificadas'}
                                                                </p>
                                                                {m.ultimaFechaTrabajada && (
                                                                    <small className="text-body-secondary d-block mt-1">
                                                                        <i className="bi bi-calendar-check me-1"></i>
                                                                        {m.completada ? 'Completada el ' : 'Última vez: '}
                                                                        {new Date(m.ultimaFechaTrabajada).toLocaleDateString('es-AR', {
                                                                            day: '2-digit',
                                                                            month: '2-digit',
                                                                            year: 'numeric'
                                                                        })}
                                                                    </small>
                                                                )}
                                                            </div>
                                                            {esConductor && (
                                                                <button
                                                                    type="button"
                                                                    className={`btn btn-sm rounded-pill py-0 px-2 fw-semibold text-nowrap ${m.completada ? 'btn-success' : 'btn-outline-success'}`}
                                                                    disabled={actualizandoManzanaId === m.id}
                                                                    onClick={(e) => toggleCompletadaManzana(e, m)}
                                                                >
                                                                    {actualizandoManzanaId === m.id ? (
                                                                        <span className="spinner-border spinner-border-sm"></span>
                                                                    ) : (
                                                                        <>
                                                                            <i className={`bi ${m.completada ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>
                                                                            {m.completada ? 'Lista' : 'Completar'}
                                                                        </>
                                                                    )}
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}

                        {/* NIVEL 3: EDIFICIOS */}
                        {manzanaActual && !edificioActual && (
                            <>
                                <button className="btn btn-sm btn-light mb-3 rounded-pill w-100 w-sm-auto" onClick={irAManzanas}>
                                    <i className="bi bi-arrow-left me-1"></i> Volver a Manzanas
                                </button>

                                {loadingEdificios ? (
                                    <div className="text-center py-4">
                                        <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
                                        <span className="ms-2 text-muted small">Cargando edificios...</span>
                                    </div>
                                ) : edificiosFiltrados.length === 0 ? (
                                    <div className="alert alert-light border text-center text-muted py-4">
                                        No hay edificios cargados en esta manzana.
                                    </div>
                                ) : (
                                    <div className="row g-2 g-md-3">
                                        {edificiosFiltrados.map(ed => (
                                            <div key={ed.id} className="col-12 col-sm-6 col-lg-4">
                                                <div
                                                    className="card h-100 shadow-sm border-0 rounded-3"
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={() => {
                                                        setEdificioSelId(ed.id);
                                                        setFiltroEstado('todos');
                                                        cargarDetalleEdificio(ed.id);
                                                    }}
                                                >
                                                    <div className="card-body p-3">
                                                        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                                            <h6 className="fw-bold mb-0 text-break">{ed.direccion}</h6>
                                                            <span className="badge bg-secondary text-nowrap">{ed.categoria || 'Edificio'}</span>
                                                        </div>
                                                        <div className="small text-muted">
                                                            {ed.totalDepartamentos ?? 0} timbres configurados
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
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
                                        <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                                            <div>
                                                <h5 className="fw-bold mb-0 h6 h5-md text-break">{edificioActual.direccion}</h5>
                                                <small className="text-muted">Tocá un timbre para actualizar su estado</small>
                                            </div>
                                            {!loadingDetalleEdificio && statsEdificioActual.total > 0 && (
                                                <span className="badge bg-success-subtle text-success-emphasis">
                                                    {statsEdificioActual.porcentaje}% completado ({statsEdificioActual.visitados}/{statsEdificioActual.total - statsEdificioActual.noTocar})
                                                </span>
                                            )}
                                        </div>
                                        {!loadingDetalleEdificio && statsEdificioActual.total > 0 && (
                                            <div className="progress mt-2" style={{ height: '6px' }}>
                                                <div
                                                    className="progress-bar bg-success"
                                                    style={{ width: `${statsEdificioActual.porcentaje}%` }}
                                                ></div>
                                            </div>
                                        )}
                                    </div>
                                    <div className="card-body p-2 p-sm-3">
                                        {loadingDetalleEdificio ? (
                                            <div className="text-center py-4">
                                                <div className="spinner-border spinner-border-sm text-primary" role="status"></div>
                                                <span className="ms-2 text-muted small">Cargando timbres...</span>
                                            </div>
                                        ) : departamentosFiltrados.length === 0 ? (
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
                                                            className={`btn w-100 py-2 px-1 shadow-sm rounded-3 position-relative ${badgeClaseEstado(dpto)}`}
                                                            title={dpto.observaciones ? `Nota: ${dpto.observaciones}` : undefined}
                                                        >
                                                            {dpto.observaciones && (
                                                                <i
                                                                    className="bi bi-chat-left-text-fill position-absolute top-0 end-0 m-1 opacity-75"
                                                                    style={{ fontSize: '0.6rem' }}
                                                                ></i>
                                                            )}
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

            {/* Modal de estado de timbre */}
            {dptoModal && edificioActual && (
                <>
                    <div
                        className="modal-backdrop fade show"
                        style={{ backdropFilter: 'blur(2px)' }}
                        onClick={cerrarModalDpto}
                    ></div>
                    <div
                        className="modal fade show d-block"
                        tabIndex="-1"
                        role="dialog"
                        aria-modal="true"
                        onClick={cerrarModalDpto}
                    >
                        <div
                            className="modal-dialog modal-dialog-centered modal-sm modal-fullscreen-sm-down"
                            style={{ maxWidth: '420px' }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <form
                                onSubmit={guardarEstadoDpto}
                                className="modal-content border-0 shadow-lg rounded-4 bg-body overflow-hidden"
                            >
                                <div className="modal-header border-bottom-0 pb-2 px-4 pt-4">
                                    <div>
                                        <span className="badge bg-success-subtle text-success-emphasis rounded-pill mb-1">
                                            <i className="bi bi-building me-1"></i>
                                            {edificioActual.direccion}
                                        </span>
                                        <h5 className="modal-title fw-bold text-body mb-0">
                                            Timbre {dptoModal.piso}-{dptoModal.letra}
                                        </h5>
                                        {dptoModal.ultimaFechaTrabajada && (
                                            <small className="text-body-secondary">
                                                Última vez:{' '}
                                                {new Date(dptoModal.ultimaFechaTrabajada).toLocaleDateString('es-AR', {
                                                    day: '2-digit',
                                                    month: '2-digit',
                                                    year: 'numeric'
                                                })}
                                            </small>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className="btn-close"
                                        aria-label="Cerrar"
                                        onClick={cerrarModalDpto}
                                        disabled={actualizandoDptoId === dptoModal.id}
                                    ></button>
                                </div>

                                <div className="modal-body px-4 py-2">
                                    <label className="form-label small fw-semibold text-body-secondary mb-2">
                                        Estado del timbre
                                    </label>
                                    <div className="d-grid gap-2 mb-3">
                                        {ESTADOS_DPTO.map((op) => {
                                            const activo = estadoForm === op.valor;
                                            return (
                                                <button
                                                    key={op.valor}
                                                    type="button"
                                                    onClick={() => setEstadoForm(op.valor)}
                                                    className={`btn d-flex align-items-center justify-content-between rounded-3 px-3 py-2 fw-semibold ${activo ? op.clase.replace('btn-outline-', 'btn-') : op.clase}`}
                                                >
                                                    <span>
                                                        <i className={`bi ${op.icono} me-2`}></i>
                                                        {op.label}
                                                    </span>
                                                    {activo && <i className="bi bi-check2-circle"></i>}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <label htmlFor="dpto-obs" className="form-label small fw-semibold text-body-secondary mb-1">
                                        Observaciones <span className="fw-normal">(opcional)</span>
                                    </label>
                                    <textarea
                                        id="dpto-obs"
                                        className="form-control bg-body-tertiary border-0 rounded-3"
                                        rows="2"
                                        placeholder="Ej: Volver a la tarde, atendió por portero..."
                                        value={observacionesForm}
                                        onChange={(e) => setObservacionesForm(e.target.value)}
                                    />
                                </div>

                                <div className="modal-footer border-top-0 px-4 pb-4 pt-2 d-flex gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary rounded-pill flex-grow-1"
                                        onClick={cerrarModalDpto}
                                        disabled={actualizandoDptoId === dptoModal.id}
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn btn-success rounded-pill flex-grow-1 fw-semibold"
                                        disabled={actualizandoDptoId === dptoModal.id}
                                    >
                                        {actualizandoDptoId === dptoModal.id ? (
                                            <>
                                                <span className="spinner-border spinner-border-sm me-2"></span>
                                                Guardando...
                                            </>
                                        ) : (
                                            <>
                                                <i className="bi bi-check-lg me-1"></i>
                                                Guardar
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </>
            )}
        </>
    );
};

export default PredicacionEdificios;