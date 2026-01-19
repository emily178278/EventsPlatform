import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { Calendar, Clock, MapPin, Gift, ExternalLink, Users, Check, X, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function InvitationPage() {
  const { uniqueLink } = useParams();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const [rsvpForm, setRsvpForm] = useState({
    attending: null,
    num_guests: 1,
    message: ""
  });

  useEffect(() => {
    fetchInvitation();
  }, [uniqueLink]);

  const fetchInvitation = async () => {
    try {
      const response = await axios.get(`${API}/invitation/${uniqueLink}`);
      setInvitation(response.data);
      
      // If already responded, set the form values
      if (response.data.guest.rsvp_status !== "pending") {
        setRsvpForm({
          attending: response.data.guest.rsvp_status === "confirmed",
          num_guests: response.data.guest.confirmed_guests || 1,
          message: response.data.guest.congratulations_response || ""
        });
      }
    } catch (err) {
      setError("Invitación no encontrada");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitRSVP = async () => {
    if (rsvpForm.attending === null) {
      toast.error("Por favor selecciona si asistirás o no");
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${API}/invitation/${uniqueLink}/rsvp`, {
        attending: rsvpForm.attending,
        num_guests: rsvpForm.attending ? rsvpForm.num_guests : 0,
        message: rsvpForm.message
      });
      
      setSuccessMessage(response.data.message);
      setShowSuccess(true);
      
      // Refresh invitation data
      fetchInvitation();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al enviar la respuesta");
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-ES', { 
      weekday: 'long',
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <Card className="max-w-md w-full rounded-2xl text-center p-8">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">{error}</h1>
          <p className="text-stone-500">El enlace de invitación no es válido o ha expirado.</p>
        </Card>
      </div>
    );
  }

  const { guest, event } = invitation;
  const hasResponded = guest.rsvp_status !== "pending";

  // Success Screen
  if (showSuccess) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center p-6">
        <Card className="max-w-lg w-full rounded-2xl text-center animate-scale-in overflow-hidden">
          <div className="bg-gradient-to-b from-stone-100 to-transparent p-8">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
              {rsvpForm.attending ? (
                <Heart className="w-10 h-10 text-rose-500" />
              ) : (
                <Heart className="w-10 h-10 text-stone-400" />
              )}
            </div>
            <h1 className="text-3xl font-serif text-stone-900 mb-4">
              ¡Gracias, {guest.name}!
            </h1>
            <p className="text-stone-600 text-lg leading-relaxed mb-6">
              {successMessage}
            </p>
            <Button
              data-testid="close-success-btn"
              variant="outline"
              onClick={() => setShowSuccess(false)}
              className="rounded-full"
            >
              Ver Invitación
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Hero Section with Invitation Image */}
      <div className="relative">
        {event.invitation_image ? (
          <div className="w-full">
            <img
              src={event.invitation_image}
              alt="Invitación"
              className="w-full h-auto max-h-[70vh] object-contain bg-stone-100"
            />
          </div>
        ) : (
          <div className="w-full bg-gradient-to-b from-stone-100 to-stone-50 py-16 md:py-24">
            <div className="text-center px-6">
              <p className="font-accent italic text-stone-400 text-lg mb-4 animate-fade-in">
                Estás invitado a
              </p>
              <h1 className="text-4xl md:text-6xl lg:text-7xl font-serif text-stone-800 mb-4 animate-slide-up">
                {event.name}
              </h1>
              {event.couple_names && (
                <p className="text-xl md:text-2xl font-accent italic text-stone-600 animate-fade-in stagger-2">
                  {event.couple_names}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Content Section */}
      <div className="max-w-2xl mx-auto px-6 py-12 space-y-8">
        {/* Welcome Message */}
        <div className="text-center animate-fade-in">
          <p className="text-stone-500 font-accent italic text-lg mb-2">Querido/a</p>
          <h2 className="text-3xl md:text-4xl font-serif text-stone-900 mb-2">
            {guest.name}
          </h2>
          <p className="text-stone-500">Te invitamos a celebrar con nosotros</p>
        </div>

        {/* Event Details Card */}
        <Card className="rounded-2xl border-stone-100 shadow-sm animate-slide-up">
          <CardContent className="p-6 md:p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex items-center gap-4 md:flex-col md:text-center">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5 text-stone-600" />
                </div>
                <div>
                  <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">Fecha</p>
                  <p className="text-stone-900 font-medium capitalize">{formatDate(event.date)}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 md:flex-col md:text-center">
                <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-5 h-5 text-stone-600" />
                </div>
                <div>
                  <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">Hora</p>
                  <p className="text-stone-900 font-medium">{event.time} hrs</p>
                </div>
              </div>

              {event.location?.title && (
                <div className="flex items-center gap-4 md:flex-col md:text-center">
                  <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-stone-600" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-500 uppercase tracking-wider mb-1">Ubicación</p>
                    <p className="text-stone-900 font-medium">{event.location.title}</p>
                    {event.location.subtitle && (
                      <p className="text-stone-500 text-sm">{event.location.subtitle}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* RSVP Form Card */}
        <Card className="rounded-2xl border-stone-100 shadow-sm animate-slide-up stagger-2">
          <CardContent className="p-6 md:p-8 space-y-6">
            <div className="text-center">
              <h3 className="text-2xl font-serif text-stone-900 mb-1">
                {hasResponded ? "Tu Respuesta" : "Confirma tu Asistencia"}
              </h3>
              {hasResponded && (
                <p className="text-sm text-stone-500">Puedes cambiar tu respuesta si lo necesitas</p>
              )}
            </div>

            {/* Attendance Selection */}
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                data-testid="rsvp-yes-btn"
                onClick={() => setRsvpForm({ ...rsvpForm, attending: true })}
                className={`p-6 rounded-2xl border-2 transition-all duration-300 ${
                  rsvpForm.attending === true
                    ? "border-green-500 bg-green-50 text-green-800 shadow-md"
                    : "border-stone-200 hover:border-stone-300 text-stone-600 hover:bg-stone-50"
                }`}
              >
                <Check className={`w-8 h-8 mx-auto mb-3 ${rsvpForm.attending === true ? "text-green-600" : ""}`} />
                <p className="font-medium text-lg">Sí, asistiré</p>
              </button>
              <button
                type="button"
                data-testid="rsvp-no-btn"
                onClick={() => setRsvpForm({ ...rsvpForm, attending: false })}
                className={`p-6 rounded-2xl border-2 transition-all duration-300 ${
                  rsvpForm.attending === false
                    ? "border-red-400 bg-red-50 text-red-800 shadow-md"
                    : "border-stone-200 hover:border-stone-300 text-stone-600 hover:bg-stone-50"
                }`}
              >
                <X className={`w-8 h-8 mx-auto mb-3 ${rsvpForm.attending === false ? "text-red-500" : ""}`} />
                <p className="font-medium text-lg">No podré asistir</p>
              </button>
            </div>

            {/* Number of Guests */}
            {rsvpForm.attending === true && (
              <div className="space-y-3 animate-slide-up">
                <Label className="flex items-center gap-2 text-stone-700">
                  <Users className="w-4 h-4" />
                  ¿Cuántas personas asistirán?
                </Label>
                <Select
                  value={rsvpForm.num_guests.toString()}
                  onValueChange={(value) => setRsvpForm({ ...rsvpForm, num_guests: parseInt(value) })}
                >
                  <SelectTrigger data-testid="num-guests-select" className="rounded-xl h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: guest.max_guests }, (_, i) => i + 1).map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num} {num === 1 ? "persona" : "personas"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-stone-500">
                  Máximo permitido: {guest.max_guests} {guest.max_guests === 1 ? "persona" : "personas"}
                </p>
              </div>
            )}

            {/* Message */}
            {rsvpForm.attending !== null && (
              <div className="space-y-3 animate-slide-up">
                <Label className="text-stone-700">
                  {rsvpForm.attending 
                    ? "Mensaje para los novios (opcional)" 
                    : "Mensaje de felicitaciones (opcional)"}
                </Label>
                <Textarea
                  data-testid="rsvp-message"
                  value={rsvpForm.message}
                  onChange={(e) => setRsvpForm({ ...rsvpForm, message: e.target.value })}
                  placeholder={rsvpForm.attending 
                    ? "Escribe un mensaje de felicitaciones..." 
                    : "Escribe un mensaje para los novios..."}
                  className="rounded-xl min-h-[120px] resize-none"
                />
              </div>
            )}

            {/* Submit Button */}
            <Button
              data-testid="submit-rsvp-btn"
              onClick={handleSubmitRSVP}
              disabled={submitting || rsvpForm.attending === null}
              className="w-full bg-stone-900 text-white hover:bg-stone-800 rounded-full py-6 text-lg shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-50"
            >
              {submitting ? "Enviando..." : hasResponded ? "Actualizar Respuesta" : "Confirmar"}
            </Button>
          </CardContent>
        </Card>

        {/* Registry Section */}
        {event.registry?.length > 0 && (
          <Card className="rounded-2xl border-stone-100 shadow-sm animate-slide-up stagger-3">
            <CardContent className="p-6 md:p-8">
              <div className="flex items-center justify-center gap-2 mb-6">
                <Gift className="w-5 h-5 text-stone-600" />
                <h3 className="font-serif text-xl text-stone-900">Mesa de Regalos</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {event.registry.map((item, index) => (
                  <a
                    key={index}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-4 bg-stone-50 rounded-xl hover:bg-stone-100 transition-colors group"
                  >
                    <div>
                      <p className="font-medium text-stone-900 group-hover:text-stone-700">{item.name}</p>
                      {item.description && (
                        <p className="text-sm text-stone-500">{item.description}</p>
                      )}
                    </div>
                    <ExternalLink className="w-4 h-4 text-stone-400 group-hover:text-stone-600" />
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center py-8">
          <p className="font-accent italic text-stone-400">
            Con cariño, {event.couple_names || "los novios"}
          </p>
        </div>
      </div>
    </div>
  );
}
