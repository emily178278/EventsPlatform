# Dashboard de Eventos Sin Papel - PRD

## Problema Original
Crear un dashboard de eventos sin papel para gestionar invitaciones digitales con:
- Lista de invitados (nombre, email, notas)
- Subir diseño de invitación personalizado
- Generar link único para cada invitado
- RSVP (Sí/No) con número de invitados
- Limitar máximo de invitados por guest
- Permitir cambiar respuesta después de confirmar
- Exportar/importar CSV
- Mesa de regalos (registry)
- Ubicación con título y subtítulo
- Editar evento después de creado
- Contraseña para proteger el evento
- Soporte múltiples eventos
- Todo en español
- Estilo elegante minimalista

## Arquitectura
- **Frontend**: React + Tailwind CSS + Shadcn/UI
- **Backend**: FastAPI + Python
- **Base de datos**: MongoDB
- **Diseño**: Elegante minimalista (Playfair Display + Manrope)

## User Personas
1. **Organizador de eventos/bodas**: Crea eventos, gestiona invitados, ve estadísticas
2. **Invitado**: Recibe link único, confirma asistencia, ve detalles del evento

## Funcionalidades Implementadas ✅
- [x] CRUD completo de eventos (crear, editar, eliminar)
- [x] Contraseña para proteger acceso al panel de evento
- [x] CRUD de invitados con max_guests personalizable
- [x] Generación de links únicos por invitado
- [x] Página pública de invitación con RSVP
- [x] Selección de número de invitados (limitado por max_guests)
- [x] Posibilidad de cambiar respuesta RSVP
- [x] Mensajes personalizados al confirmar/declinar
- [x] Mesa de regalos (registry) con links
- [x] Ubicación con título y subtítulo
- [x] Estadísticas en tiempo real
- [x] Filtros por estado (todos, confirmados, pendientes, declinados)
- [x] Búsqueda de invitados
- [x] Importar lista CSV
- [x] Exportar lista CSV
- [x] Subir imagen de invitación personalizada
- [x] Soporte múltiples eventos
- [x] Interfaz 100% en español
- [x] Diseño elegante minimalista

## Backlog - Próximas Mejoras
### P0 (Crítico)
- Ninguno pendiente

### P1 (Alta prioridad)
- [ ] Integración SendGrid para envío de emails
- [ ] Notificaciones cuando un invitado confirma

### P2 (Media prioridad)
- [ ] QR code para cada invitación
- [ ] Recordatorios automáticos para pendientes
- [ ] Galería de plantillas de invitación
- [ ] Exportar a PDF

## Fecha de creación: Enero 2025
## Última actualización: Enero 2025
