import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import { NumerosContext } from '../context/NumerosContext';
import { useAuth } from '../context/AuthContext';
import { 
    ROLES, 
    ASIGNACIONES, 
    normalizarRol, 
    normalizarAsignacion, 
    esAnciano, 
    puedeAdministrarUsuarios 
} from '../utils/permisos';
import { exportarInformePublicaPDF } from '../utils/exportPublicaPDF';

const INITIAL_FORM = {
    nombre: '',
    apellido: '',
    usuario: '',
    telefono: '',
    contrasena: 'prueba123',
    privilegio: ROLES.PUBLICADOR,
    asignacion: '',
    grupo_servicio: '',
    carrito: false,
    banner: false,
    habilitacionPublica: false
};

const AdminUsuarios = () => {
    const { numeros, authFetch } = useContext(NumerosContext);
    const { currentUser } = useAuth();

    const [usuarios, setUsuarios] = useState([]);
    const [loading, setLoading] = useState(true);
    const [clickAgregar, setClickAgregar] = useState(false);
    const [usuarioEditando, setUsuarioEditando] = useState(null);

    // Filtros
    const [busqueda, setBusqueda] = useState('');
    const [filtroRol, setFiltroRol] = useState('todos');
    const [filtroGrupo, setFiltroGrupo] = useState('todos');
    const [filtroReservas, setFiltroReservas] = useState('todos');
    const [filtroInventario, setFiltroInventario] = useState('todos');

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    // Paginación
    const [paginaActual, setPaginaActual] = useState(0);
    const [totalPaginas, setTotalPaginas] = useState(0);
    const [totalElementos, setTotalElementos] = useState(0);
    const pageSize = 15;

    const [formData, setFormData] = useState(INITIAL_FORM);

    const api = import.meta.env.VITE_API_URL;

    const loggedInUsername = currentUser?.usuario || '';
    const loggedInPrivilegio = currentUser?.privilegio || '';
    const loggedInAsignacion = currentUser?.asignacion || '';

    const tienePermisoGestion =
        puedeAdministrarUsuarios(loggedInPrivilegio, loggedInAsignacion) ||
        esAnciano(loggedInPrivilegio);

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true,
        didOpen: (toast) => {
            toast.onmouseenter = Swal.stopTimer;
            toast.onmouseleave = Swal.resumeTimer;
        }
    });

    const mapearUsuarioAForm = (user, passwordDefault = '') => {
        const grupoRaw = user.grupoServicio ?? user.grupo_servicio ?? user.grupo ?? '';
        const grupoNum = String(grupoRaw).replace(/\D/g, '');

        return {
            nombre: user.nombre || '',
            apellido: user.apellido || '',
            usuario: user.usuario || '',
            telefono: user.telefono || '',
            contrasena: passwordDefault,
            privilegio: normalizarRol(user.privilegio),
            asignacion: normalizarAsignacion(user.asignacion),
            grupo_servicio: grupoNum && grupoNum !== '0' ? `Grupo ${grupoNum}` : '',
            carrito: Boolean(user.carrito),
            banner: Boolean(user.banner),
            habilitacionPublica: Boolean(user.habilitacionPublica)
        };
    };

    const construirPayload = (esEdicion = false) => {
        const grupoNumero = formData.grupo_servicio
            ? parseInt(String(formData.grupo_servicio).replace(/\D/g, ''), 10) || null
            : null;

        const payload = {
            nombre: formData.nombre.trim(),
            apellido: formData.apellido.trim(),
            usuario: formData.usuario.trim(),
            telefono: formData.telefono.trim(),
            privilegio: normalizarRol(formData.privilegio),
            asignacion: normalizarAsignacion(formData.asignacion) || 'NINGUNA',
            grupoServicio: grupoNumero,
            carrito: Boolean(formData.carrito),
            banner: Boolean(formData.banner),
            habilitacionPublica: Boolean(formData.habilitacionPublica)
        };

        if (!esEdicion || (formData.contrasena && formData.contrasena.trim() !== '')) {
            payload.contrasena = (formData.contrasena || 'prueba123').trim();
        }

        return payload;
    };

    const cargarUsuarios = useCallback(async (page = paginaActual) => {
        setLoading(true);
        try {
            if (!tienePermisoGestion) {
                const response = await authFetch(`${api}/usuarios`);
                const data = await response.json();
                const lista = Array.isArray(data) ? data : [];
                setUsuarios(lista);

                const loggedUser = lista.find(u => u.usuario === loggedInUsername);
                if (loggedUser) {
                    setUsuarioEditando(loggedUser);
                    setFormData(mapearUsuarioAForm(loggedUser, ''));
                }
                return;
            }

            const params = new URLSearchParams({
                page: String(page),
                size: String(pageSize)
            });
            if (busqueda.trim()) params.append('busqueda', busqueda.trim());
            if (filtroRol !== 'todos') params.append('rol', filtroRol);
            if (filtroGrupo !== 'todos') params.append('grupo', filtroGrupo);
            if (filtroInventario === 'conCarrito') params.append('carrito', 'true');
            if (filtroInventario === 'conBanner') params.append('banner', 'true');

            const response = await authFetch(`${api}/usuarios/paginado?${params.toString()}`);
            const data = await response.json();

            if (Array.isArray(data)) {
                setUsuarios(data);
                setTotalPaginas(1);
                setTotalElementos(data.length);
            } else {
                setUsuarios(data.content || []);
                setTotalPaginas(data.totalPages || 0);
                setTotalElementos(data.totalElements || 0);
                setPaginaActual(data.number || 0);
            }
        } catch (error) {
            console.error("Error al cargar usuarios:", error);
        } finally {
            setLoading(false);
        }
    }, [api, authFetch, busqueda, filtroGrupo, filtroInventario, filtroRol, loggedInUsername, paginaActual, tienePermisoGestion]);

    useEffect(() => {
        if (loggedInUsername) {
            cargarUsuarios(paginaActual);
        }
    }, [loggedInUsername, paginaActual, cargarUsuarios]);

    const handleInputChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleAgregar = async (e) => {
        e.preventDefault();

        if (!formData.nombre.trim() || !formData.apellido.trim() || !formData.usuario.trim() || !formData.telefono.trim()) {
            Toast.fire({ icon: 'warning', title: 'Por favor, no dejes campos obligatorios en blanco.' });
            return;
        }

        setIsSubmitting(true);
        try {
            await authFetch(`${api}/usuarios/crear`, {
                method: 'POST',
                body: JSON.stringify(construirPayload(false))
            });

            Toast.fire({
                icon: 'success',
                title: 'Usuario agregado con éxito'
            });
            setFormData(INITIAL_FORM);
            setClickAgregar(false);
            setPaginaActual(0);
            cargarUsuarios(0);
        } catch (error) {
            Toast.fire({
                icon: 'error',
                title: error.message || 'Error al agregar usuario'
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEditar = async (e) => {
        e.preventDefault();

        if (!formData.nombre.trim() || !formData.apellido.trim() || !formData.usuario.trim() || !formData.telefono.trim()) {
            Toast.fire({ icon: 'warning', title: 'Por favor, no dejes campos obligatorios en blanco.' });
            return;
        }

        setIsSubmitting(true);
        try {
            await authFetch(`${api}/usuarios/editar/${usuarioEditando.id}`, {
                method: 'PUT',
                body: JSON.stringify(construirPayload(true))
            });

            Toast.fire({
                icon: 'success',
                title: 'Usuario editado con éxito'
            });

            if (tienePermisoGestion) {
                setFormData(INITIAL_FORM);
                setUsuarioEditando(null);
            }
            cargarUsuarios(paginaActual);
        } catch (error) {
            Toast.fire({
                icon: 'error',
                title: error.message || 'Error al editar usuario'
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const eliminarUsuario = async (id) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "¿Deseas eliminar este usuario? Esta acción no se puede revertir.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: 'var(--bs-primary)',
            cancelButtonColor: 'var(--bs-danger)',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (!result.isConfirmed) return;

        setDeletingId(id);
        try {
            await authFetch(`${api}/usuarios/borrar/${id}`, {
                method: 'DELETE'
            });
            Toast.fire({
                icon: 'success',
                title: 'Usuario eliminado con éxito'
            });
            cargarUsuarios(paginaActual);
        } catch (error) {
            Toast.fire({
                icon: 'error',
                title: 'Error al eliminar usuario'
            });
        } finally {
            setDeletingId(null);
        }
    };

    const abrirFormularioEditar = (user) => {
        setUsuarioEditando(user);
        setFormData(mapearUsuarioAForm(user, ''));
        setClickAgregar(false);
    };

    const cancelarEdicion = () => {
        setUsuarioEditando(null);
        setFormData(INITIAL_FORM);
    };

    const limpiarFiltros = () => {
        setBusqueda('');
        setFiltroRol('todos');
        setFiltroGrupo('todos');
        setFiltroReservas('todos');
        setFiltroInventario('todos');
        setPaginaActual(0);
    };

    const hayFiltrosActivos =
        busqueda.trim() !== '' ||
        filtroRol !== 'todos' ||
        filtroGrupo !== 'todos' ||
        filtroReservas !== 'todos' ||
        filtroInventario !== 'todos';

    const renderBadgeRol = (rol) => {
        const r = normalizarRol(rol);
        switch (r) {
            case ROLES.ANCIANO:
                return <span className="badge bg-primary">ANCIANO</span>;
            case ROLES.SIERVO_MINISTERIAL:
                return <span className="badge bg-info text-dark">SIERVO_MINISTERIAL</span>;
            case ROLES.PRECURSOR_REGULAR:
                return <span className="badge bg-warning text-dark">PRECURSOR_REGULAR</span>;
            case ROLES.PUBLICADOR:
            default:
                return <span className="badge bg-secondary">PUBLICADOR</span>;
        }
    };

    const renderBadgeAsignacion = (asig) => {
        const a = normalizarAsignacion(asig);
        switch (a) {
            case ASIGNACIONES.SOPORTE:
                return <span className="badge bg-danger">Soporte (Todo)</span>;
            case ASIGNACIONES.SERVICIO:
                return <span className="badge bg-success">Servicio (Todo)</span>;
            case ASIGNACIONES.TERRITORIOS:
                return <span className="badge bg-warning text-dark">Territorios</span>;
            case ASIGNACIONES.PUBLICA:
                return <span className="badge bg-info text-dark">Pública</span>;
            default:
                return <span className="text-muted small fst-italic">Ninguna</span>;
        }
    };

    const formatearGrupoBadge = (u) => {
        const raw = u.grupoServicio ?? u.grupo_servicio ?? u.grupo;
        const num = String(raw || '').replace(/\D/g, '');
        if (!num || num === '0') return <span className="text-muted small">-</span>;
        return <span className="badge border border-primary text-primary">Grupo {num}</span>;
    };

    const usuariosFiltrados = usuarios.filter(u => {
        if (filtroRol !== 'todos' && normalizarRol(u.privilegio) !== filtroRol) {
            return false;
        }
        if (filtroGrupo !== 'todos') {
            const raw = u.grupoServicio ?? u.grupo_servicio ?? u.grupo;
            const num = String(raw || '').replace(/\D/g, '');
            if (num !== filtroGrupo) return false;
        }
        if (filtroReservas === 'todos') return true;
        const tieneReservas = numeros.some(n => n.reservado === true && n.reservadoA?.usuario === u.usuario);
        if (filtroReservas === 'conReservas') return tieneReservas;
        if (filtroReservas === 'sinReservas') return !tieneReservas;
        return true;
    });

    return (
        <div className='container my-4 my-md-5 px-2 px-sm-3'>
            <div className='card shadow-lg p-3 p-md-4'>
                {/* Cabecera */}
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 mb-md-4">
                    <h1 className="h3 h2-md mb-0">{!tienePermisoGestion ? 'Mi Perfil' : 'Gestión de Usuarios'}</h1>
                    <Link to="/admin" className='btn btn-secondary btn-sm btn-md-normal'>
                        Volver al Panel
                    </Link>
                </div>

                {/* Pestañas Lista / Agregar */}
                {tienePermisoGestion && (
                    <div className='container-buttons d-grid gap-2 gap-md-3 d-sm-flex mt-2 mb-3 mb-md-4'>
                        <button
                            className={`btn flex-fill fw-semibold ${!clickAgregar && !usuarioEditando ? 'btn-primary' : 'btn-outline-primary'}`}
                            onClick={() => { setClickAgregar(false); setUsuarioEditando(null); setFormData(INITIAL_FORM); }}
                        >
                            Lista de Usuarios
                        </button>
                        <button
                            className={`btn flex-fill fw-semibold ${clickAgregar && !usuarioEditando ? 'btn-success' : 'btn-outline-success'}`}
                            onClick={() => { setClickAgregar(true); setUsuarioEditando(null); setFormData(INITIAL_FORM); }}
                        >
                            Agregar Nuevo
                        </button>
                    </div>
                )}

                {tienePermisoGestion && <hr />}

                {/* Vista Lista de Usuarios */}
                {(!clickAgregar && !usuarioEditando && tienePermisoGestion) && (
                    <div className="mb-4">
                        {/* Título + Acción PDF */}
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                            <h4 className="mb-0 d-flex align-items-center gap-2">
                                <span>Lista de Usuarios</span>
                                <span className="badge bg-secondary fs-6">{totalElementos}</span>
                            </h4>
                            <button 
                                type="button"
                                className="btn btn-sm btn-outline-danger fw-semibold w-100 w-sm-auto"
                                onClick={() => exportarInformePublicaPDF(api)}
                                title="Descargar informe PDF de hermanos aptos para pública y puntos de la congregación"
                            >
                                <i className="bi bi-file-earmark-pdf-fill me-1"></i> PDF Aptos Pública
                            </button>
                        </div>

                        {/* Barra de Filtros Responsive */}
                        <div className="bg-body-tertiary border rounded p-3 mb-3">
                            <div className="row g-2 align-items-end">
                                <div className="col-12 col-md-4 col-lg-3">
                                    <label className="form-label fw-semibold text-muted small mb-1">Buscar:</label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Nombre, apellido o usuario..."
                                        value={busqueda}
                                        onChange={(e) => {
                                            setBusqueda(e.target.value);
                                            setPaginaActual(0);
                                        }}
                                    />
                                </div>

                                <div className="col-6 col-sm-4 col-md-2">
                                    <label className="form-label fw-semibold text-muted small mb-1">Rol:</label>
                                    <select 
                                        className="form-select form-select-sm" 
                                        value={filtroRol}
                                        onChange={(e) => {
                                            setFiltroRol(e.target.value);
                                            setPaginaActual(0);
                                        }}
                                    >
                                        <option value="todos">Todos</option>
                                        <option value={ROLES.ANCIANO}>Anciano</option>
                                        <option value={ROLES.SIERVO_MINISTERIAL}>Siervo Min.</option>
                                        <option value={ROLES.PRECURSOR_REGULAR}>Precursor Reg.</option>
                                        <option value={ROLES.PUBLICADOR}>Publicador</option>
                                    </select>
                                </div>

                                <div className="col-6 col-sm-4 col-md-2">
                                    <label className="form-label fw-semibold text-muted small mb-1">Grupo:</label>
                                    <select 
                                        className="form-select form-select-sm" 
                                        value={filtroGrupo}
                                        onChange={(e) => {
                                            setFiltroGrupo(e.target.value);
                                            setPaginaActual(0);
                                        }}
                                    >
                                        <option value="todos">Todos</option>
                                        <option value="1">Grupo 1</option>
                                        <option value="2">Grupo 2</option>
                                        <option value="3">Grupo 3</option>
                                        <option value="4">Grupo 4</option>
                                        <option value="5">Grupo 5</option>
                                    </select>
                                </div>

                                <div className="col-6 col-sm-4 col-md-2">
                                    <label className="form-label fw-semibold text-muted small mb-1">Reservas:</label>
                                    <select 
                                        className="form-select form-select-sm" 
                                        value={filtroReservas}
                                        onChange={(e) => setFiltroReservas(e.target.value)}
                                    >
                                        <option value="todos">Todos</option>
                                        <option value="conReservas">Con reservas</option>
                                        <option value="sinReservas">Sin reservas</option>
                                    </select>
                                </div>

                                <div className="col-6 col-sm-6 col-md-2">
                                    <label className="form-label fw-semibold text-muted small mb-1">Inventario:</label>
                                    <select 
                                        className="form-select form-select-sm" 
                                        value={filtroInventario}
                                        onChange={(e) => {
                                            setFiltroInventario(e.target.value);
                                            setPaginaActual(0);
                                        }}
                                    >
                                        <option value="todos">Todos</option>
                                        <option value="conCarrito">Con Carrito 🛒</option>
                                        <option value="conBanner">Con Banner 🏳️</option>
                                    </select>
                                </div>

                                {hayFiltrosActivos && (
                                    <div className="col-12 col-sm-6 col-md-12 col-lg-1 d-grid">
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-secondary"
                                            onClick={limpiarFiltros}
                                            title="Limpiar filtros"
                                        >
                                            <i className="bi bi-x-circle me-1 d-lg-none"></i>
                                            <span className="d-lg-none">Limpiar</span>
                                            <i className="bi bi-arrow-counterclockwise d-none d-lg-inline"></i>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {loading ? (
                            <div className="text-center py-4">
                                <div className="spinner-border text-primary" role="status">
                                    <span className="visually-hidden">Cargando...</span>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Vista Desktop (sin columna ID) */}
                                <div className="table-responsive shadow-sm rounded d-none d-lg-block">
                                    <table className="table table-hover table-striped align-middle mb-0">
                                        <thead className="table-light">
                                            <tr>
                                                <th className="text-body-secondary fw-semibold">Nombre</th>
                                                <th className="text-body-secondary fw-semibold">Apellido</th>
                                                <th className="text-body-secondary fw-semibold">Usuario</th>
                                                <th className="text-body-secondary fw-semibold text-center">Teléfono</th>
                                                <th className="text-body-secondary fw-semibold text-center">Inv.</th>
                                                <th className="text-body-secondary fw-semibold">Rol</th>
                                                <th className="text-body-secondary fw-semibold">Asignación</th>
                                                <th className="text-body-secondary fw-semibold">Grupo</th>
                                                <th className="text-body-secondary fw-semibold text-center">Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {usuariosFiltrados.map(u => {
                                                const tieneNumero = u.telefono && u.telefono.trim() !== "";
                                                const numLimpiado = tieneNumero ? u.telefono.replace(/\D/g, '') : '';
                                                return (
                                                    <tr key={u.id}>
                                                        <td className="fw-medium">{u.nombre}</td>
                                                        <td className="fw-medium">{u.apellido}</td>
                                                        <td className="text-muted">{u.usuario}</td>
                                                        <td className="text-center">
                                                            {tieneNumero ? (
                                                                <a 
                                                                    href={`https://wa.me/${numLimpiado}?text=${encodeURIComponent(`Hola ${u.nombre}, `)}`}
                                                                    target="_blank" rel="noopener noreferrer"
                                                                    className="btn btn-sm btn-success rounded-pill fw-semibold shadow-sm px-2 py-0"
                                                                    title={u.telefono}
                                                                >
                                                                    <i className="bi bi-whatsapp"></i>
                                                                </a>
                                                            ) : (
                                                                <span className="text-muted small fst-italic">Sin tel</span>
                                                            )}
                                                        </td>
                                                        <td className="text-center">
                                                            {u.carrito && <span title="Tiene Carrito" className="me-1">🛒</span>}
                                                            {u.banner && <span title="Tiene Banner">🏳️</span>}
                                                            {!u.carrito && !u.banner && <span className="text-muted small">-</span>}
                                                        </td>
                                                        <td>{renderBadgeRol(u.privilegio)}</td>
                                                        <td>{renderBadgeAsignacion(u.asignacion)}</td>
                                                        <td>{formatearGrupoBadge(u)}</td>
                                                        <td className="text-center text-nowrap">
                                                            <button className="btn btn-sm btn-primary me-2" onClick={() => abrirFormularioEditar(u)}>
                                                                <i className="bi bi-pencil"></i> Editar
                                                            </button>
                                                            {tienePermisoGestion && u.usuario !== loggedInUsername && (
                                                                <button className="btn btn-sm btn-danger" onClick={() => eliminarUsuario(u.id)} disabled={deletingId === u.id}>
                                                                    {deletingId === u.id ? <span className="spinner-border spinner-border-sm"></span> : <i className="bi bi-trash"></i>}
                                                                </button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {usuariosFiltrados.length === 0 && (
                                                <tr>
                                                    <td colSpan="9" className="text-center py-4 text-muted">No se encontraron usuarios.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Vista Mobile & Tablet (sin ID) */}
                                <div className="d-lg-none row g-3">
                                    {usuariosFiltrados.map(u => {
                                        const tieneNumero = u.telefono && u.telefono.trim() !== "";
                                        const numLimpiado = tieneNumero ? u.telefono.replace(/\D/g, '') : '';
                                        return (
                                            <div key={u.id} className="col-12 col-md-6">
                                                <div className="card shadow-sm h-100">
                                                    <div className="card-body d-flex flex-column justify-content-between">
                                                        <div>
                                                            <div className="d-flex justify-content-between align-items-start mb-2 flex-wrap gap-2">
                                                                <div>
                                                                    <h5 className="card-title mb-0 text-primary fw-bold text-break">
                                                                        {u.apellido}, {u.nombre}
                                                                    </h5>
                                                                    <small className="text-muted">@{u.usuario}</small>
                                                                </div>
                                                                <div className="d-flex flex-wrap gap-1">
                                                                    {renderBadgeRol(u.privilegio)}
                                                                    {renderBadgeAsignacion(u.asignacion)}
                                                                    {formatearGrupoBadge(u)}
                                                                </div>
                                                            </div>

                                                            <div className="d-flex justify-content-between align-items-center my-3">
                                                                <div className="small text-muted">
                                                                    {(u.carrito || u.banner) ? (
                                                                        <>
                                                                            <strong>Inv:</strong> {u.carrito && '🛒 Carrito '} {u.banner && '🏳️ Banner'}
                                                                        </>
                                                                    ) : (
                                                                        <span className="fst-italic">Sin equipamiento</span>
                                                                    )}
                                                                </div>
                                                                {tieneNumero && (
                                                                    <a 
                                                                        href={`https://wa.me/${numLimpiado}?text=${encodeURIComponent(`Hola ${u.nombre}, `)}`}
                                                                        target="_blank" rel="noopener noreferrer"
                                                                        className="btn btn-sm btn-success rounded-pill fw-semibold shadow-sm px-3 py-1"
                                                                        title={u.telefono}
                                                                    >
                                                                        <i className="bi bi-whatsapp me-1"></i> WhatsApp
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div className="d-flex gap-2 mt-2">
                                                            <button className="btn btn-outline-primary btn-sm flex-fill fw-semibold" onClick={() => abrirFormularioEditar(u)}>
                                                                <i className="bi bi-pencil me-1"></i> Editar
                                                            </button>
                                                            {tienePermisoGestion && u.usuario !== loggedInUsername && (
                                                                <button className="btn btn-outline-danger btn-sm flex-fill fw-semibold" onClick={() => eliminarUsuario(u.id)} disabled={deletingId === u.id}>
                                                                    {deletingId === u.id ? <><span className="spinner-border spinner-border-sm me-1"></span> Borrando...</> : <><i className="bi bi-trash me-1"></i> Eliminar</>}
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {usuariosFiltrados.length === 0 && (
                                        <div className="col-12">
                                            <div className="text-center py-4 text-muted border rounded shadow-sm bg-body">
                                                No se encontraron usuarios.
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Controles de Paginación Responsive */}
                                {totalPaginas > 1 && (
                                    <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 mt-4">
                                        <small className="text-muted text-center text-sm-start">
                                            Mostrando {usuariosFiltrados.length} de {totalElementos} usuarios (Página {paginaActual + 1} de {totalPaginas})
                                        </small>
                                        <nav aria-label="Paginación de usuarios" className="overflow-auto mw-100">
                                            <ul className="pagination pagination-sm mb-0 flex-wrap justify-content-center">
                                                <li className={`page-item ${paginaActual === 0 ? 'disabled' : ''}`}>
                                                    <button
                                                        className="page-link"
                                                        onClick={() => setPaginaActual(prev => Math.max(0, prev - 1))}
                                                        disabled={paginaActual === 0}
                                                    >
                                                        Anterior
                                                    </button>
                                                </li>
                                                {[...Array(totalPaginas)].map((_, idx) => (
                                                    <li key={idx} className={`page-item ${paginaActual === idx ? 'active' : ''}`}>
                                                        <button className="page-link" onClick={() => setPaginaActual(idx)}>
                                                            {idx + 1}
                                                        </button>
                                                    </li>
                                                ))}
                                                <li className={`page-item ${paginaActual + 1 >= totalPaginas ? 'disabled' : ''}`}>
                                                    <button
                                                        className="page-link"
                                                        onClick={() => setPaginaActual(prev => Math.min(totalPaginas - 1, prev + 1))}
                                                        disabled={paginaActual + 1 >= totalPaginas}
                                                    >
                                                        Siguiente
                                                    </button>
                                                </li>
                                            </ul>
                                        </nav>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* Formulario Crear / Editar Responsive */}
                {(clickAgregar || usuarioEditando) && (
                    <form onSubmit={usuarioEditando ? handleEditar : handleAgregar} className="mt-3">
                        <h4 className="mb-3">{usuarioEditando ? (tienePermisoGestion ? 'Editar Usuario' : 'Editar Mi Perfil') : 'Nuevo Usuario'}</h4>
                        
                        <div className="row g-3">
                            <div className="col-12 col-md-6">
                                <label className="form-label">Nombre</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="nombre"
                                    value={formData.nombre}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="col-12 col-md-6">
                                <label className="form-label">Apellido</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="apellido"
                                    value={formData.apellido}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>

                            <div className="col-12 col-md-6">
                                <label className="form-label">Usuario</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="usuario"
                                    value={formData.usuario}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>
                            <div className="col-12 col-md-6">
                                <label className="form-label">Teléfono</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    name="telefono"
                                    placeholder="Ej: 1139562904"
                                    value={formData.telefono}
                                    onChange={handleInputChange}
                                    required
                                />
                            </div>

                            <div className="col-12 col-md-6">
                                <label className="form-label">Contraseña</label>
                                <input
                                    type="password"
                                    className="form-control"
                                    name="contrasena"
                                    value={formData.contrasena}
                                    onChange={handleInputChange}
                                    required={!usuarioEditando}
                                    placeholder={usuarioEditando ? 'Dejar en blanco para no cambiar' : ''}
                                    disabled
                                />
                            </div>
                            <div className="col-12 col-md-6">
                                <label className="form-label">Grupo de Servicio</label>
                                <select
                                    className="form-select"
                                    name="grupo_servicio"
                                    value={formData.grupo_servicio}
                                    onChange={handleInputChange}
                                    disabled={!tienePermisoGestion}
                                >
                                    <option value="">Ninguno</option>
                                    <option value="Grupo 1">Grupo 1</option>
                                    <option value="Grupo 2">Grupo 2</option>
                                    <option value="Grupo 3">Grupo 3</option>
                                    <option value="Grupo 4">Grupo 4</option>
                                    <option value="Grupo 5">Grupo 5</option>
                                </select>
                            </div>

                            <div className="col-12 col-md-6">
                                <label className="form-label fw-semibold">Rol</label>
                                <select
                                    className="form-select"
                                    name="privilegio"
                                    value={normalizarRol(formData.privilegio)}
                                    onChange={handleInputChange}
                                    required
                                    disabled={!tienePermisoGestion}
                                >
                                    <option value="ANCIANO">ANCIANO</option>
                                    <option value="SIERVO_MINISTERIAL">SIERVO_MINISTERIAL</option>
                                    <option value="PRECURSOR_REGULAR">PRECURSOR_REGULAR</option>
                                    <option value="PUBLICADOR">PUBLICADOR</option>
                                </select>
                            </div>
                            <div className="col-12 col-md-6">
                                <label className="form-label fw-semibold">Asignación</label>
                                <select
                                    className="form-select"
                                    name="asignacion"
                                    value={normalizarAsignacion(formData.asignacion)}
                                    onChange={handleInputChange}
                                    disabled={!tienePermisoGestion}
                                >
                                    <option value="">Ninguna</option>
                                    <option value="soporte">soporte (Administra Todo)</option>
                                    <option value="servicio">servicio (Administra Todo)</option>
                                    <option value="territorios">territorios (Telefónica y Edificios)</option>
                                    <option value="publica">publica (Solo Predicación Pública)</option>
                                </select>
                                <div className="form-text small text-muted">
                                    Solo los <strong>ANCIANO</strong> y <strong>SIERVO_MINISTERIAL</strong> con asignación tendrán permisos en administración.
                                </div>
                            </div>
                        </div>

                        <div className="my-4 d-flex flex-column flex-sm-row gap-3 gap-sm-4">
                            <div className="form-check form-switch">
                                <input className="form-check-input" type="checkbox" name="carrito" id="checkCarrito" checked={formData.carrito} onChange={(e) => setFormData({ ...formData, carrito: e.target.checked })} />
                                <label className="form-check-label" htmlFor="checkCarrito">Tiene Carrito 🛒</label>
                            </div>
                            <div className="form-check form-switch">
                                <input className="form-check-input" type="checkbox" name="banner" id="checkBanner" checked={formData.banner} onChange={(e) => setFormData({ ...formData, banner: e.target.checked })} />
                                <label className="form-check-label" htmlFor="checkBanner">Tiene Banner 🏳️</label>
                            </div>
                            <div className="form-check form-switch">
                                <input 
                                    className="form-check-input border-primary" 
                                    type="checkbox" 
                                    name="habilitacionPublica" 
                                    id="checkHabilitacion" 
                                    checked={formData.habilitacionPublica} 
                                    onChange={(e) => setFormData({ ...formData, habilitacionPublica: e.target.checked })} 
                                    disabled={!tienePermisoGestion}
                                />
                                <label className="form-check-label fw-semibold text-primary" htmlFor="checkHabilitacion">Apto Pública 🌟</label>
                            </div>
                        </div>

                        <div className="d-flex flex-column flex-sm-row gap-2">
                            <button type="submit" className={`btn ${usuarioEditando ? 'btn-primary' : 'btn-success'} w-100 w-sm-auto`} disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <><span className="spinner-border spinner-border-sm me-2"></span> Cargando...</>
                                ) : (
                                    usuarioEditando ? 'Guardar Cambios' : 'Agregar Usuario'
                                )}
                            </button>
                            {usuarioEditando && tienePermisoGestion && (
                                <button type="button" className="btn btn-secondary w-100 w-sm-auto" onClick={cancelarEdicion}>
                                    Cancelar
                                </button>
                            )}
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default AdminUsuarios;