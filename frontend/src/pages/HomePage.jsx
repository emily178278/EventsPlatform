import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { Plus, Calendar, Users, MapPin, Trash2, Edit, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PANEL_PASSWORD = "Emilyyh56%";

export default function HomePage() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteEventId, setDeleteEventId] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    // Check if already authenticated
    const auth = sessionStorage.getItem("panel_authenticated");
    if (auth === "true") {
      setIsAuthenticated(true);
      fetchEvents();
    } else {
      setLoading(false);
    }
  }, []);

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (password === PANEL_PASSWORD) {
      sessionStorage.setItem("panel_authenticated", "true");
      setIsAuthenticated(true);
      setPasswordError("");
      fetchEvents();
    } else {
      setPasswordError("Contraseña incorrecta");
    }
  };

  const fetchEvents = async () => {
    try {
      const response = await axios.get(`${API}/events`);
      setEvents(response.data);
    } catch (error) {
      toast.error("Error al cargar los eventos");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!deleteEventId) return;
    try {
      await axios.delete(`${API}/events/${deleteEventId}`);
      toast.success("Evento eliminado exitosamente");
      fetchEvents();
    } catch (error) {
      toast.error("Error al eliminar el evento");
    } finally {
      setDeleteEventId(null);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-ES', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
  };

  // Password Screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <Card className="w-full max-w-md rounded-2xl shadow-lg">
          <CardContent className="p-8">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Lock className="w-8 h-8 text-stone-600" />
              </div>
              <h1 className="text-2xl font-serif text-stone-900">Panel de Eventos</h1>
              <p className="text-stone-500 mt-2">Ingresa la contraseña para acceder</p>
            </div>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="panel-password">Contraseña</Label>
                <Input
                  id="panel-password"
                  type="password"
                  data-testid="panel-password-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa la contraseña"
                  className="rounded-xl"
                />
                {passwordError && (
                  <p className="text-sm text-red-500">{passwordError}</p>
                )}
              </div>
              <Button
                type="submit"
                data-testid="panel-login-btn"
                className="w-full bg-stone-900 text-white hover:bg-stone-800 rounded-full"
              >
                Acceder
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl md:text-4xl font-serif text-stone-900 tracking-tight">
              Mis Eventos
            </h1>
            <p className="text-stone-500 mt-1">Panel de Eventos creado por Emily Hajar</p>
          </div>
          <Link to="/evento/nuevo">
            <Button 
              data-testid="create-event-btn"
              className="bg-stone-900 text-white hover:bg-stone-800 rounded-full px-6 py-3 transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4 mr-2" />
              Nuevo Evento
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-12">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900"></div>
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-20 animate-fade-in">
            <div className="w-20 h-20 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Calendar className="w-10 h-10 text-stone-400" />
            </div>
            <h2 className="text-2xl font-serif text-stone-800 mb-2">
              Sin eventos todavía
            </h2>
            <p className="text-stone-500 mb-8 max-w-md mx-auto">
              Crea tu primer evento y comienza a enviar invitaciones digitales elegantes.
            </p>
            <Link to="/evento/nuevo">
              <Button 
                data-testid="create-first-event-btn"
                className="bg-stone-900 text-white hover:bg-stone-800 rounded-full px-8 py-3"
              >
                <Plus className="w-4 h-4 mr-2" />
                Crear Primer Evento
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event, index) => (
              <Card 
                key={event.id}
                data-testid={`event-card-${event.id}`}
                className="bg-white border border-stone-100 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl overflow-hidden cursor-pointer group animate-slide-up"
                style={{ animationDelay: `${index * 0.1}s` }}
                onClick={() => navigate(`/evento/${event.id}`)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-xl font-serif text-stone-900 group-hover:text-stone-700 transition-colors">
                          {event.name}
                        </h3>
                        <Lock className="w-4 h-4 text-stone-400" />
                      </div>
                      {event.couple_names && (
                        <p className="text-sm font-accent italic text-stone-500">
                          {event.couple_names}
                        </p>
                      )}
                    </div>
                  </div>
                  
                  <div className="space-y-2 text-sm text-stone-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-stone-400" />
                      <span>{formatDate(event.date)} • {event.time}</span>
                    </div>
                    {event.location?.title && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-stone-400" />
                        <span className="truncate">{event.location.title}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-6 pt-4 border-t border-stone-100">
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid={`edit-event-${event.id}`}
                      className="flex-1 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/evento/${event.id}/editar`);
                      }}
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid={`delete-event-${event.id}`}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 rounded-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteEventId(event.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteEventId} onOpenChange={() => setDeleteEventId(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl">
              ¿Eliminar este evento?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminarán todos los invitados y sus respuestas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel 
              data-testid="cancel-delete-btn"
              className="rounded-full"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-delete-btn"
              onClick={handleDeleteEvent}
              className="bg-red-600 hover:bg-red-700 rounded-full"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
