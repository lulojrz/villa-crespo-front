import { useContext, lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import './App.css'

import { NumerosContext } from './context/NumerosContext'
import RutasProtegidas from './rutas/RutasProtegidas'
import BuscadorGlobal from './Components/BuscadorGlobal'
import { puedeAdministrar, puedeAdministrarUsuarios } from './utils/permisos'

// Componentes estáticos (carga inicial inmediata)
import Home from './Pages/Home'
import Login from './Pages/Login'

// Componentes perezosos (lazy loading por ruta)
const Admin = lazy(() => import('./Pages/Admin'))
const AdminUsuarios = lazy(() => import('./Pages/AdminUsuarios'))
const CambiarContrasena = lazy(() => import('./Pages/CambiarContrasena'))

const PredicacionPublica = lazy(() => import('./Pages/PredicacionPublica'))
const PredicacionEdificios = lazy(() => import('./Pages/PredicacionEdificios'))
const PredicacionTelefonica = lazy(() => import('./Pages/PredicacionTelefonica'))
const MisRevisitas = lazy(() => import('./Pages/MisRevisitas'))
const MisDisponibilidades = lazy(() => import('./Components/MisDisponibilidades'))
const ProgramaPredicacion = lazy(() => import('./Components/ProgramaPredicacion'))

function App() {
  const { isAuthenticated } = useContext(NumerosContext)

  return (
    <>
      <BuscadorGlobal />
      <Suspense fallback={
        <div className="d-flex min-vh-100 justify-content-center align-items-center bg-body-tertiary">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Cargando sección...</span>
          </div>
        </div>
      }>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />

          {/* Panel de Administración: solo Ancianos y Siervos Ministeriales con asignación (o Soporte) */}
          <Route path="/admin" element={
            <RutasProtegidas isAuthenticated={isAuthenticated} permisoRequerido={puedeAdministrar}>
              <Admin />
            </RutasProtegidas>
          } />

          {/* Gestión de Usuarios: solo Ancianos, Soporte o Servicio */}
          <Route path="/admin/usuarios" element={
            <RutasProtegidas isAuthenticated={isAuthenticated} permisoRequerido={puedeAdministrarUsuarios}>
              <AdminUsuarios />
            </RutasProtegidas>
          } />

          <Route path="/admin/perfil" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <CambiarContrasena />
            </RutasProtegidas>
          } />

          <Route path="/admin/disponibilidad" element={
            <RutasProtegidas isAuthenticated={isAuthenticated} rolesPermitidos={['ANCIANO', 'SIERVO_MINISTERIAL']}>
              <MisDisponibilidades />
            </RutasProtegidas>
          } />

          <Route path="/predicacion" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <PredicacionPublica />
            </RutasProtegidas>
          } />

          <Route path="/edificios" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <PredicacionEdificios />
            </RutasProtegidas>
          } />

          <Route path="/revisitas" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <MisRevisitas />
            </RutasProtegidas>
          } />

          <Route path="/programa" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <ProgramaPredicacion />
            </RutasProtegidas>
          } />

          <Route path="/telefonica" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <PredicacionTelefonica defaultTab="llamar" />
            </RutasProtegidas>
          } />

          <Route path="/llamados" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <PredicacionTelefonica defaultTab="llamar" />
            </RutasProtegidas>
          } />

          <Route path="/territorios-personales" element={
            <RutasProtegidas isAuthenticated={isAuthenticated}>
              <PredicacionTelefonica defaultTab="territorios" />
            </RutasProtegidas>
          } />

          {/* Cualquier ruta desconocida redirige al inicio */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  )
}

export default App