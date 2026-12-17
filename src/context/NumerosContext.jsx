import React, { createContext, useState, useEffect, useCallback, useMemo } from 'react';
import Swal from 'sweetalert2';

export const NumerosContext = createContext();

const hasValidToken = () => {
    const token = localStorage.getItem('token');
    if (!token) return false;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return !payload.exp || payload.exp * 1000 > Date.now();
    } catch {
        return false;
    }
};

export const NumerosProvider = ({ children }) => {
    const [numero, setNumero] = useState(null);
    const [numeros, setNumeros] = useState([]);
    const [error, setError] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuth] = useState(() => hasValidToken());
    const [seleccionado, setSeleccionado] = useState(null);

    const [busqueda, setBusqueda] = useState('');
    const [filtroTerritorio, setFiltroTerritorio] = useState('');
    const [filtroEdificio, setFiltroEdificio] = useState('');
    const [filtroUltUsuario, setFiltroUltUsuario] = useState('');
    const [filtroFechaDesde, setFiltroFechaDesde] = useState('');
    const [filtroFechaHasta, setFiltroFechaHasta] = useState('');

    const [theme, setTheme] = useState(() => {
        return localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    });

    // Estado del Buscador Inteligente Global
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const abrirBuscador = useCallback(() => setIsSearchOpen(true), []);
    const cerrarBuscador = useCallback(() => setIsSearchOpen(false), []);

    // Territorios en caché global
    const [territorios, setTerritorios] = useState([]);
    const [loadingTerritorios, setLoadingTerritorios] = useState(false);

    const api = `${import.meta.env.VITE_API_URL}`.replace(/\/+$/, '');

    // Fetch autenticado con JWT
    const authFetch = useCallback(async (url, options = {}) => {
        const token = localStorage.getItem('token');
        const headers = {
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...options.headers,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        };

        const response = await fetch(url, { ...options, headers });

        if (response.status === 401) {
            [
                'token', 'isAuth', 'usuario', 'nombre', 'apellido',
                'usuarioId', 'asignacion', 'privilegio', 'grupo_servicio', 'habilitacionPublica'
            ].forEach(key => localStorage.removeItem(key));

            setIsAuth(false);
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
            throw new Error('Sesión expirada');
        }

        if (!response.ok) {
            throw new Error(`Error HTTP ${response.status}`);
        }

        return response;
    }, []);

    // Helper para no saturar Railway con cientos de PUT simultáneos
    const ejecutarEnLotes = async (items, fn, tamanoLote = 15) => {
        for (let i = 0; i < items.length; i += tamanoLote) {
            const lote = items.slice(i, i + tamanoLote);
            await Promise.all(lote.map(fn));
        }
    };

    useEffect(() => {
        document.documentElement.setAttribute('data-bs-theme', theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

    // Atajo global Ctrl+K / Cmd+K para abrir/cerrar buscador
    useEffect(() => {
        const handleGlobalKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsSearchOpen(prev => !prev);
            }
        };
        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, []);

    const Toast = useMemo(() => Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true,
        didOpen: (toast) => {
            toast.onmouseenter = Swal.stopTimer;
            toast.onmouseleave = Swal.resumeTimer;
        }
    }), []);

    const cargarTerritorios = useCallback(async (force = false) => {
        if (!force && territorios.length > 0) return territorios;
        setLoadingTerritorios(true);
        try {
            const timestamp = new Date().getTime();
            const res = await authFetch(`${api}/territorios/traer?t=${timestamp}`);
            const data = await res.json();
            setTerritorios(data);
            return data;
        } catch (e) {
            console.error('Error al cargar territorios:', e);
        } finally {
            setLoadingTerritorios(false);
        }
        return [];
    }, [api, authFetch, territorios]);

    const cargarProductos = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const response = await authFetch(`${api}/api/numeros`);
            const data = await response.json();
            setNumeros(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(true);
            setNumeros([]);
        } finally {
            setLoading(false);
        }
    }, [api, authFetch]);

    // Selecciona un número aleatorio disponible (prioriza tocar !== false)
    const obtenerNumeroAleatorio = useCallback(() => {
        setNumeros(actuales => {
            const candidatos = actuales.filter(n => n.tocar !== false);
            const pool = candidatos.length > 0 ? candidatos : actuales;
            if (pool.length === 0) {
                setNumero(null);
                return actuales;
            }
            const indice = Math.floor(Math.random() * pool.length);
            setNumero(pool[indice]);
            return actuales;
        });
    }, []);

    useEffect(() => {
        if (isAuthenticated && hasValidToken()) {
            cargarProductos();
        } else {
            setNumeros([]);
            setNumero(null);
            setTerritorios([]);
            setLoading(false);
        }
    }, [isAuthenticated, cargarProductos]);

    const actualizarNumero = async (objetoActualizado) => {
        setNumeros(prev => prev.map(n => n.id === objetoActualizado.id ? objetoActualizado : n));
        setNumero(prev => (prev?.id === objetoActualizado.id ? objetoActualizado : prev));

        try {
            await authFetch(`${api}/api/editar/${objetoActualizado.id}`, {
                method: 'PUT',
                body: JSON.stringify(objetoActualizado)
            });
            Toast.fire({
                icon: 'success',
                title: 'Número actualizado con éxito'
            });
            cargarProductos();
        } catch (err) {
            Toast.fire({
                icon: 'error',
                title: 'Error al actualizar el número'
            });
            cargarProductos();
        }
    };

    const productosFiltrados = useMemo(() => {
        return numeros.filter((num) => {
            const matchesDireccion = num?.direccion?.toLowerCase().includes(busqueda.toLowerCase()) ?? false;
            const matchesTerritorio = filtroTerritorio === '' || (num?.territorio && num.territorio.toString().toLowerCase() === filtroTerritorio.toLowerCase());
            const matchesEdificio = filtroEdificio === '' || (num?.edificio && num.edificio.toString().toLowerCase() === filtroEdificio.toLowerCase());
            const matchesUltUsuario = filtroUltUsuario === '' || (num?.ultUsuario?.usuario && num.ultUsuario.usuario.toLowerCase() === filtroUltUsuario.toLowerCase());

            let matchesFecha = true;
            if (filtroFechaDesde || filtroFechaHasta) {
                if (!num.ultimaFecha) {
                    matchesFecha = false;
                } else {
                    const fechaNum = num.ultimaFecha.slice(0, 10);
                    if (filtroFechaDesde && fechaNum < filtroFechaDesde) matchesFecha = false;
                    if (filtroFechaHasta && fechaNum > filtroFechaHasta) matchesFecha = false;
                }
            }

            return matchesDireccion && matchesTerritorio && matchesEdificio && matchesUltUsuario && matchesFecha;
        }).sort((a, b) => {
            const terrA = String(a.territorio || '');
            const terrB = String(b.territorio || '');
            const diffTerr = terrA.localeCompare(terrB, undefined, { numeric: true, sensitivity: 'base' });
            if (diffTerr !== 0) return diffTerr;

            const edificioA = String(a.edificio || '');
            const edificioB = String(b.edificio || '');
            return edificioA.localeCompare(edificioB, undefined, { numeric: true, sensitivity: 'base' });
        });
    }, [numeros, busqueda, filtroTerritorio, filtroEdificio, filtroUltUsuario, filtroFechaDesde, filtroFechaHasta]);

    const eliminarNumero = async (id) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: '¿Deseas eliminar este número? Esta acción no se puede revertir.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: 'var(--bs-primary)',
            cancelButtonColor: 'var(--bs-danger)',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (!result.isConfirmed) return;

        try {
            await authFetch(`${api}/api/borrar/${id}`, {
                method: 'DELETE'
            });
            Toast.fire({
                icon: 'success',
                title: 'Número eliminado con éxito'
            });
            cargarProductos();
        } catch (err) {
            Toast.fire({
                icon: 'error',
                title: 'Error al eliminar el número'
            });
        }
    };

    const agregarNumero = async (number) => {
        try {
            await authFetch(`${api}/api/agregar`, {
                method: 'POST',
                body: JSON.stringify(number)
            });
            Toast.fire({
                icon: 'success',
                title: 'Número agregado con éxito'
            });
            cargarProductos();
        } catch (err) {
            Toast.fire({
                icon: 'error',
                title: 'Error al agregar el número'
            });
        }
    };

    const reiniciarContesta = async (filtrados) => {
        const reiniciados = filtrados.map((num) => ({
            ...num,
            contesta: false,
            tocar: num.tocar !== undefined ? num.tocar : true,
            ultUsuario: num.ultUsuario?.usuario ? { usuario: num.ultUsuario.usuario } : null
        }));

        setNumeros(prev => prev.map(n => {
            const updated = reiniciados.find(f => f.id === n.id);
            return updated ? updated : n;
        }));

        try {
            await ejecutarEnLotes(reiniciados, (num) =>
                authFetch(`${api}/api/editar/${num.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(num)
                })
            );
            Toast.fire({ icon: 'success', title: 'Números marcados como "No contesta"' });
        } catch (err) {
            Toast.fire({ icon: 'error', title: 'Error al reiniciar contesta' });
            cargarProductos();
        }
    };

    return (
        <NumerosContext.Provider value={{
            numero, setNumero, obtenerNumeroAleatorio,
            actualizarNumero, numeros, setNumeros, error, loading,
            isAuthenticated, setIsAuth, eliminarNumero, seleccionado, setSeleccionado,
            agregarNumero, cargarProductos, productosFiltrados, busqueda, setBusqueda,
            filtroTerritorio, setFiltroTerritorio, filtroEdificio, setFiltroEdificio,
            filtroUltUsuario, setFiltroUltUsuario,
            filtroFechaDesde, setFiltroFechaDesde, filtroFechaHasta, setFiltroFechaHasta,
            reiniciarContesta, theme, setTheme,
            isSearchOpen, setIsSearchOpen, abrirBuscador, cerrarBuscador,
            territorios, setTerritorios, loadingTerritorios, cargarTerritorios,
            authFetch
        }}>
            {children}
        </NumerosContext.Provider>
    );
};