/**
 * Gestión centralizada de Roles y Asignaciones:
 * - Roles: ANCIANO, SIERVO_MINISTERIAL, PRECURSOR_REGULAR, PUBLICADOR.
 * - Todos los ANCIANO (sin importar asignación) y cualquiera con asignación 'soporte' administran todo.
 * - SIERVO_MINISTERIAL con otras asignaciones administran según su área:
 *    * servicio: administra todo.
 *    * publica: solo administra predicación pública.
 *    * territorios: solo telefónica y edificios.
 */

export const ROLES = {
  ANCIANO: 'ANCIANO',
  SIERVO_MINISTERIAL: 'SIERVO_MINISTERIAL',
  PRECURSOR_REGULAR: 'PRECURSOR_REGULAR',
  PUBLICADOR: 'PUBLICADOR'
};

export const ASIGNACIONES = {
  PUBLICA: 'publica',
  SOPORTE: 'soporte',
  TERRITORIOS: 'territorios',
  SERVICIO: 'servicio'
};

/**
 * Normaliza cualquier variante de rol (con o sin prefijo ROLE_, espacios, tildes o abreviaturas).
 */
export const normalizarRol = (rol) => {
  if (!rol || rol === 'undefined' || rol === 'null') return ROLES.PUBLICADOR;

  const r = String(rol)
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, '_')
    .replace(/^ROLE_/, '');

  if (r === 'ANCIANO' || r === 'ANC') return ROLES.ANCIANO;
  if (r === 'SIERVO_MINISTERIAL' || r === 'SIERVO' || r === 'SM') return ROLES.SIERVO_MINISTERIAL;
  if (r === 'PRECURSOR_REGULAR' || r === 'PRECURSOR' || r === 'PR') return ROLES.PRECURSOR_REGULAR;
  if (r === 'PUBLICADOR' || r === 'PUB') return ROLES.PUBLICADOR;

  return ROLES.PUBLICADOR;
};

export const esAnciano = (rol) => normalizarRol(rol) === ROLES.ANCIANO;
export const esSiervoMinisterial = (rol) => normalizarRol(rol) === ROLES.SIERVO_MINISTERIAL;
export const esPrecursorRegular = (rol) => normalizarRol(rol) === ROLES.PRECURSOR_REGULAR;
export const esPublicador = (rol) => normalizarRol(rol) === ROLES.PUBLICADOR;

/**
 * Normaliza cualquier variante de asignación.
 */
export const normalizarAsignacion = (asig) => {
  if (!asig || asig === 'undefined' || asig === 'null') return '';

  const a = String(asig)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (a === 'ninguna' || a === 'ninguno' || a === 'sin asignacion' || a === 'sin_asignacion' || a === '-') {
    return '';
  }

  if (a.includes('publica')) return ASIGNACIONES.PUBLICA;
  if (a.includes('soporte')) return ASIGNACIONES.SOPORTE;
  if (a.startsWith('territorio')) return ASIGNACIONES.TERRITORIOS;
  if (a.startsWith('servicio')) return ASIGNACIONES.SERVICIO;

  return a;
};

/**
 * Helper interno: permite llamar a los permisos tanto con (rol, asignacion) como con ({ privilegio, asignacion })
 */
const extraerCredenciales = (rolOUsuario, asignacion) => {
  if (rolOUsuario && typeof rolOUsuario === 'object') {
    return {
      rol: rolOUsuario.privilegio ?? rolOUsuario.rol ?? '',
      asig: rolOUsuario.asignacion ?? ''
    };
  }
  return { rol: rolOUsuario, asig: asignacion };
};

/**
 * ANCIANO (con o sin asignación), asignación 'soporte' o SIERVO_MINISTERIAL con 'servicio' administran todo.
 */
export const puedeAdministrarTodo = (rolOUsuario, asignacion) => {
  const { rol, asig } = extraerCredenciales(rolOUsuario, asignacion);
  const r = normalizarRol(rol);
  const a = normalizarAsignacion(asig);

  if (r === ROLES.ANCIANO) return true;
  if (a === ASIGNACIONES.SOPORTE) return true;
  if (r === ROLES.SIERVO_MINISTERIAL && a === ASIGNACIONES.SERVICIO) return true;

  return false;
};

/**
 * Determina si tiene acceso al panel de administración.
 */
export const puedeAdministrar = (rolOUsuario, asignacion) => {
  if (puedeAdministrarTodo(rolOUsuario, asignacion)) return true;

  const { rol, asig } = extraerCredenciales(rolOUsuario, asignacion);
  const r = normalizarRol(rol);
  const a = normalizarAsignacion(asig);

  return r === ROLES.SIERVO_MINISTERIAL && [
    ASIGNACIONES.PUBLICA,
    ASIGNACIONES.TERRITORIOS
  ].includes(a);
};

/**
 * Administra predicación pública: ANCIANO, soporte, servicio o Siervo Ministerial con 'publica'.
 */
export const puedeAdministrarPublica = (rolOUsuario, asignacion) => {
  if (puedeAdministrarTodo(rolOUsuario, asignacion)) return true;
  const { rol, asig } = extraerCredenciales(rolOUsuario, asignacion);
  return normalizarRol(rol) === ROLES.SIERVO_MINISTERIAL && normalizarAsignacion(asig) === ASIGNACIONES.PUBLICA;
};

/**
 * Administra telefónica: ANCIANO, soporte, servicio o Siervo Ministerial con 'territorios'.
 */
export const puedeAdministrarTelefonica = (rolOUsuario, asignacion) => {
  if (puedeAdministrarTodo(rolOUsuario, asignacion)) return true;
  const { rol, asig } = extraerCredenciales(rolOUsuario, asignacion);
  return normalizarRol(rol) === ROLES.SIERVO_MINISTERIAL && normalizarAsignacion(asig) === ASIGNACIONES.TERRITORIOS;
};

/**
 * Administra edificios: ANCIANO, soporte, servicio o Siervo Ministerial con 'territorios'.
 */
export const puedeAdministrarEdificios = (rolOUsuario, asignacion) => {
  if (puedeAdministrarTodo(rolOUsuario, asignacion)) return true;
  const { rol, asig } = extraerCredenciales(rolOUsuario, asignacion);
  return normalizarRol(rol) === ROLES.SIERVO_MINISTERIAL && normalizarAsignacion(asig) === ASIGNACIONES.TERRITORIOS;
};

/**
 * Gestión de usuarios: ANCIANO, soporte o servicio.
 */
export const puedeAdministrarUsuarios = (rolOUsuario, asignacion) => {
  return puedeAdministrarTodo(rolOUsuario, asignacion);
};

export const obtenerNombreRol = (rol) => {
  const r = normalizarRol(rol);
  switch (r) {
    case ROLES.ANCIANO: return 'Anciano';
    case ROLES.SIERVO_MINISTERIAL: return 'Siervo Ministerial';
    case ROLES.PRECURSOR_REGULAR: return 'Precursor Regular';
    case ROLES.PUBLICADOR: default: return 'Publicador';
  }
};

export const obtenerNombreAsignacion = (asig) => {
  const a = normalizarAsignacion(asig);
  switch (a) {
    case ASIGNACIONES.PUBLICA: return 'Predicación Pública';
    case ASIGNACIONES.SOPORTE: return 'Soporte';
    case ASIGNACIONES.TERRITORIOS: return 'Territorios';
    case ASIGNACIONES.SERVICIO: return 'Servicio';
    default: return 'Sin Asignación';
  }
};